import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../shared/database/database.service';
import { ParametersService } from '../../shared/parameters/parameters.service';
import { localClock, PROFILE_DAY_LABELS, PROFILE_SLOT_LABELS } from '../profiles/profile-logic';
import {
  directionMatches, Evidence, evidenceConfidence, trafficDelaySeconds, TrafficRow,
} from '../traffic/evidence-logic';
import { RouteResult } from './providers/types';
import { RouteEstimation, SourceEstimation, TrafficDataMode } from './estimation.types';

type TrafficDbRow = {
  segment_id: string; direction: number; mean_speed_kph: number; confidence: number;
  simulated: boolean; state: 'FLUIDE' | 'RALENTI' | 'CONGESTIONNE' | 'INCONNU';
  free_flow_kph: number | null; seg_len: number; seg_az: number; route_az: number;
};

type ProfileDbRow = {
  segment_id: string; direction: number; typical_speed_kph: number; confidence: number;
  day_of_week: number; slot: string; free_flow_kph: number | null; seg_len: number; seg_az: number; route_az: number;
};

const TRAFFIC_SQL = `
WITH r AS (SELECT ST_SetSRID(ST_GeomFromGeoJSON($1), 4326) AS g),
     latest AS (
       SELECT DISTINCT ON (segment_id, direction) *
       FROM traffic_statistics
       WHERE valid_until > now()
         AND confidence >= $2
         -- RM-24 : fenêtre de calcul de 5 minutes.
         AND window_end - window_start = interval '5 minutes'
         -- RM-24 : au moins 5 observations. La simulation est exemptée : elle porte sample_count=0
         -- par construction et reste identifiée par simulated=true.
         AND (simulated = true OR sample_count >= 5)
       ORDER BY segment_id, direction, simulated ASC, window_start DESC
     )
SELECT t.segment_id, t.direction, t.mean_speed_kph, t.confidence, t.simulated, t.state, s.free_flow_kph,
       ST_Length(s.geom::geography) AS seg_len,
       degrees(ST_Azimuth(ST_StartPoint(s.geom), ST_EndPoint(s.geom))) AS seg_az,
       degrees(ST_Azimuth(ST_LineInterpolatePoint(r.g, GREATEST(l.f - 0.002, 0)),
                          ST_LineInterpolatePoint(r.g, LEAST(l.f + 0.002, 1)))) AS route_az
FROM r, latest t
JOIN road_segments s ON s.id = t.segment_id
CROSS JOIN LATERAL (SELECT ST_LineLocatePoint(r.g, ST_LineInterpolatePoint(s.geom, 0.5)) AS f) l
WHERE ST_DWithin(s.geom::geography, r.g::geography, 12)
  AND ST_DWithin(ST_StartPoint(s.geom)::geography, r.g::geography, 20)
  AND ST_DWithin(ST_EndPoint(s.geom)::geography, r.g::geography, 20)`;

const PROFILE_SQL = `
WITH r AS (SELECT ST_SetSRID(ST_GeomFromGeoJSON($1), 4326) AS g)
SELECT p.segment_id, p.direction, p.typical_speed_kph, p.confidence, p.day_of_week, p.slot,
       s.free_flow_kph,
       ST_Length(s.geom::geography) AS seg_len,
       degrees(ST_Azimuth(ST_StartPoint(s.geom), ST_EndPoint(s.geom))) AS seg_az,
       degrees(ST_Azimuth(ST_LineInterpolatePoint(r.g, GREATEST(l.f - 0.002, 0)),
                          ST_LineInterpolatePoint(r.g, LEAST(l.f + 0.002, 1)))) AS route_az
FROM r
JOIN historical_profiles p
  ON p.day_of_week = $2 AND p.slot = $3
 AND p.sample_count >= $4 AND p.confidence >= $5
JOIN road_segments s ON s.id = p.segment_id
CROSS JOIN LATERAL (SELECT ST_LineLocatePoint(r.g, ST_LineInterpolatePoint(s.geom, 0.5)) AS f) l
WHERE ST_DWithin(s.geom::geography, r.g::geography, 12)
  AND ST_DWithin(ST_StartPoint(s.geom)::geography, r.g::geography, 20)
  AND ST_DWithin(ST_EndPoint(s.geom)::geography, r.g::geography, 20)`;

/**
 * Estime la durée d'un itinéraire en appliquant, tronçon par tronçon, l'ordre de RM-24/RM-30 :
 * trafic récent fiable, puis profil historique exploitable, puis durée de référence.
 */
@Injectable()
export class EstimationService {
  constructor(private readonly db: DatabaseService, private readonly params: ParametersService) {}

  async estimate(route: RouteResult, at: Date = new Date()): Promise<RouteEstimation> {
    const p = await this.params.get();
    const routeAvgKph = route.durationSeconds > 0 ? (route.distanceMeters / route.durationSeconds) * 3.6 : 30;
    const geometry = route.geometry;
    if (!geometry || !Array.isArray(geometry.coordinates) || geometry.coordinates.length < 2) {
      return referenceEstimation(route);
    }

    const offset = Number.isFinite(p['profiles.utcOffsetMinutes']) ? p['profiles.utcOffsetMinutes'] : 180;
    const clock = localClock(at, offset);
    const profileEnabled = p['profiles.enabled'] === 1;
    const geojson = JSON.stringify(geometry);
    const [traffic, profiles] = await Promise.all([
      this.db.query<TrafficDbRow>(TRAFFIC_SQL, [geojson, p['reco.minTrafficConfidence']]),
      profileEnabled
        ? this.db.query<ProfileDbRow>(PROFILE_SQL, [
          geojson, clock.dayOfWeek, clock.slot, p['profiles.minSamples'], p['profiles.minConfidence'],
        ])
        : Promise.resolve({ rows: [] as ProfileDbRow[] }),
    ]);

    // Sans vitesse libre de référence, un agrégat ne permet pas de chiffrer un retard : il ne doit pas
    // masquer le repli vers un profil ni faire croire à une estimation trafic exploitable.
    const trafficRows = traffic.rows.filter((r) =>
      r.free_flow_kph != null && r.free_flow_kph > 0 && directionMatches(r.direction, r.seg_az, r.route_az));
    const trafficSegments = new Set(trafficRows.map((r) => r.segment_id));
    let trafficDelay = 0, trafficLen = 0, trafficDelayW = 0, trafficDelayConf = 0, trafficLenConf = 0;
    let trafficSpeedW = 0, realTrafficLen = 0, simulatedTrafficLen = 0;
    let realDelay = 0, simulatedDelay = 0;
    let realDelayConf = 0, simulatedDelayConf = 0;
    const congestionSegments = trafficRows.filter((r) => r.state === 'CONGESTIONNE').length;
    for (const row of trafficRows) {
      const d = trafficDelaySeconds(row, routeAvgKph);
      trafficLen += row.seg_len;
      trafficLenConf += row.seg_len * row.confidence;
      if (row.simulated) simulatedTrafficLen += row.seg_len;
      else realTrafficLen += row.seg_len;
      if (d > 0) {
        trafficDelay += d; trafficDelayW += d; trafficDelayConf += d * row.confidence; trafficSpeedW += d * row.mean_speed_kph;
        if (row.simulated) {
          simulatedDelay += d; simulatedDelayConf += d * row.confidence;
        } else {
          realDelay += d; realDelayConf += d * row.confidence;
        }
      }
    }
    const trafficConfidence = trafficDelayW > 0
      ? trafficDelayConf / trafficDelayW
      : trafficLen > 0 ? trafficLenConf / trafficLen : 0;

    // Un tronçon déjà couvert par du trafic récent ne reçoit pas de profil : le récent est prioritaire (RM-24).
    const profileRows = profiles.rows.filter((r) =>
      r.free_flow_kph != null && r.free_flow_kph > 0
      && !trafficSegments.has(r.segment_id) && directionMatches(r.direction, r.seg_az, r.route_az));
    let profileDelay = 0, profileLen = 0, profileDelayW = 0, profileDelayConf = 0, profileLenConf = 0, profileSpeedW = 0;
    for (const row of profileRows) {
      const d = trafficDelaySeconds({
        mean_speed_kph: row.typical_speed_kph, free_flow_kph: row.free_flow_kph, direction: row.direction,
        seg_len: row.seg_len, seg_az: row.seg_az, route_az: row.route_az, confidence: row.confidence,
      } satisfies TrafficRow, routeAvgKph);
      profileLen += row.seg_len;
      profileLenConf += row.seg_len * row.confidence;
      if (d > 0) {
        profileDelay += d; profileDelayW += d; profileDelayConf += d * row.confidence; profileSpeedW += d * row.typical_speed_kph;
      }
    }
    const profileConfidence = profileDelayW > 0
      ? profileDelayConf / profileDelayW
      : profileLen > 0 ? profileLenConf / profileLen : 0;

    const evidence: Evidence[] = [];
    if (realDelay > 0) {
      const realRows = trafficRows.filter((r) => !r.simulated);
      const realLength = realRows.reduce((sum, r) => sum + r.seg_len, 0);
      const realSpeedW = realRows.reduce((sum, r) => {
        const d = trafficDelaySeconds(r, routeAvgKph);
        return sum + (d > 0 ? d * r.mean_speed_kph : 0);
      }, 0);
      evidence.push({
        kind: 'TRAFFIC', delaySeconds: realDelay,
        confidence: round2(realDelay > 0 ? realDelayConf / realDelay : trafficConfidence),
        simulated: false,
        label: `Ralentissements mesurés par d’autres conducteurs sur ${(realLength / 1000).toFixed(1)} km (environ ${Math.round(realSpeedW / realDelay)} km/h)`,
      });
    }
    if (simulatedDelay > 0) {
      const simulatedRows = trafficRows.filter((r) => r.simulated);
      const simulatedLength = simulatedRows.reduce((sum, r) => sum + r.seg_len, 0);
      const simulatedSpeedW = simulatedRows.reduce((sum, r) => {
        const d = trafficDelaySeconds(r, routeAvgKph);
        return sum + (d > 0 ? d * r.mean_speed_kph : 0);
      }, 0);
      evidence.push({
        kind: 'TRAFFIC', delaySeconds: simulatedDelay,
        confidence: round2(simulatedDelay > 0 ? simulatedDelayConf / simulatedDelay : trafficConfidence),
        simulated: true,
        label: `Ralentissements simulés pour la démonstration sur ${(simulatedLength / 1000).toFixed(1)} km (environ ${Math.round(simulatedSpeedW / simulatedDelay)} km/h)`,
      });
    }
    if (profileDelay > 0) {
      const day = PROFILE_DAY_LABELS[clock.dayOfWeek - 1] ?? '';
      evidence.push({
        kind: 'PROFILE', delaySeconds: profileDelay, confidence: round2(profileConfidence),
        label: `Profil historique du ${day} ${PROFILE_SLOT_LABELS[clock.slot]} : trafic typiquement ralenti sur ${(profileLen / 1000).toFixed(1)} km (environ ${Math.round(profileSpeedW / profileDelay)} km/h)`,
      });
    }

    const sources: SourceEstimation[] = [];
    if (trafficRows.length) sources.push('TRAFIC_RECENT');
    if (profileRows.length) sources.push('PROFIL_HISTORIQUE');
    const estimationSource: SourceEstimation = sources.length === 0
      ? (route.durationSeconds > 0 ? 'DUREE_REFERENCE' : 'INDISPONIBLE')
      : profileLen > trafficLen ? 'PROFIL_HISTORIQUE' : 'TRAFIC_RECENT';
    const totalDelay = trafficDelay + profileDelay;
    const confidence = totalDelay > 0
      ? evidenceConfidence(evidence)
      : (trafficLen + profileLen > 0
        ? (trafficLen * trafficConfidence + profileLen * profileConfidence) / (trafficLen + profileLen)
        : 0);

    return {
      providerDurationSeconds: route.durationSeconds,
      estimatedDurationSeconds: route.durationSeconds + totalDelay,
      estimationSource,
      estimationSources: sources,
      confidence: round2(confidence),
      coverage: Math.min(1, (trafficLen + profileLen) / Math.max(route.distanceMeters, 1)),
      dataInsufficient: sources.length === 0,
      trafficDataMode: trafficMode(trafficRows),
      evidence,
      profileSlot: profileEnabled ? { dayOfWeek: clock.dayOfWeek, slot: clock.slot } : null,
      congestionSegments,
      incidentCount: 0,
      realCoverage: Math.min(1, realTrafficLen / Math.max(route.distanceMeters, 1)),
      simulatedCoverage: Math.min(1, simulatedTrafficLen / Math.max(route.distanceMeters, 1)),
      realDelaySeconds: realDelay,
      simulatedDelaySeconds: simulatedDelay,
    };
  }
}

function trafficMode(rows: TrafficDbRow[]): TrafficDataMode {
  if (!rows.length) return 'AUCUNE';
  const sim = rows.some((r) => r.simulated);
  const real = rows.some((r) => !r.simulated);
  return sim && real ? 'MIXTE' : sim ? 'SIMULE' : 'REEL';
}

function referenceEstimation(route: RouteResult): RouteEstimation {
  return {
    providerDurationSeconds: route.durationSeconds,
    estimatedDurationSeconds: route.durationSeconds,
    estimationSource: route.durationSeconds > 0 ? 'DUREE_REFERENCE' : 'INDISPONIBLE',
    estimationSources: [],
    confidence: 0,
    coverage: 0,
    dataInsufficient: true,
    trafficDataMode: 'AUCUNE',
    evidence: [],
    profileSlot: null,
    congestionSegments: 0,
    incidentCount: 0,
    realCoverage: 0,
    simulatedCoverage: 0,
    realDelaySeconds: 0,
    simulatedDelaySeconds: 0,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
