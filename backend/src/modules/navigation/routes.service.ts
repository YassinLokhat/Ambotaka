import {
  BadGatewayException, Inject, Injectable, NotFoundException, UnprocessableEntityException,
} from '@nestjs/common';
import { Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EstimationService } from './estimation.service';
import { SourceEstimation } from './estimation.types';
import { ParametersService, PARAM_DEFAULTS } from '../../shared/parameters/parameters.service';
import { scoreRoutes } from '../recommendations/multicriteria-logic';
import {
  GEOCODING_PROVIDER, GeocodingProvider, LatLon, ProviderUnavailableError, ROUTING_PROVIDER, RoutingProvider,
} from './providers/types';

function distanceM(a: LatLon, b: LatLon): number {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

@Injectable()
export class RoutesService {
  constructor(
    @Inject(ROUTING_PROVIDER) private readonly routing: RoutingProvider,
    @Inject(GEOCODING_PROVIDER) private readonly geocoding: GeocodingProvider,
    private readonly config: ConfigService,
    private readonly estimation: EstimationService,
    @Optional() private readonly params?: ParametersService,
  ) {}

  private wrap<T>(p: Promise<T>, code: string): Promise<T> {
    return p.catch((e) => {
      if (e instanceof ProviderUnavailableError) {
        throw new BadGatewayException({ code, message: 'Le service cartographique est momentanément indisponible.' });
      }
      throw e;
    });
  }

  /** NAV-007 : une recherche ne crée jamais de session de navigation. */
  async searchRoutes(origin: LatLon, destination: LatLon, accuracy?: number) {
    const maxAcc = this.config.get<number>('maxGpsAccuracyMeters') ?? 100;
    if (accuracy !== undefined && accuracy > maxAcc) {
      throw new UnprocessableEntityException({
        code: 'POSITION_NOT_RELIABLE',
        message: 'La position GPS n’est pas assez précise pour calculer un itinéraire.',
      });
    }
    if (distanceM(origin, destination) < 20) {
      throw new UnprocessableEntityException({
        code: 'ORIGIN_EQUALS_DESTINATION',
        message: 'Le départ et la destination sont identiques.',
      });
    }
    const routes = await this.wrap(this.routing.calculateRoutes(origin, destination), 'ROUTING_PROVIDER_UNAVAILABLE');
    if (!routes.length) {
      throw new NotFoundException({ code: 'NO_ROUTE_FOUND', message: 'Aucun itinéraire disponible.' });
    }

    // RM-24/RM-30 : chaque itinéraire est estimé avec la même méthode (récent, puis profil, puis référence).
    // Le fournisseur peut déjà intégrer un trafic validé ; dans ce cas seulement, une durée de référence
    // sans donnée communautaire reste marquée comme estimation avec trafic du fournisseur.
    const providerTraffic = this.routing.trafficAware && this.config.get<boolean>('trafficCoverageValidated') === true;
    const estimates = await Promise.all(routes.map((r) => this.estimation.estimate(r)));
    const enriched = routes.map((r, i) => {
      const est = estimates[i];
      const source: SourceEstimation = est.dataInsufficient && providerTraffic ? 'TRAFIC_RECENT' : est.estimationSource;
      return {
        ...r,
        estimationSource: source,
        estimationSources: est.dataInsufficient && providerTraffic ? ['TRAFIC_RECENT' as const] : est.estimationSources,
        estimatedDurationSeconds: Math.round(est.estimatedDurationSeconds),
        estimationConfidence: est.confidence,
        coverage: est.coverage,
        dataInsufficient: est.dataInsufficient && !providerTraffic,
        trafficDataMode: est.trafficDataMode,
        congestionSegments: est.congestionSegments ?? 0,
        incidentCount: est.incidentCount ?? 0,
        realCoverage: est.realCoverage ?? 0,
        simulatedCoverage: est.simulatedCoverage ?? 0,
        realDelaySeconds: est.realDelaySeconds ?? 0,
        simulatedDelaySeconds: est.simulatedDelaySeconds ?? 0,
      };
    });
    const p = this.params ? await this.params.get() : PARAM_DEFAULTS;
    const scored = scoreRoutes(
      routes.map((route, i) => ({
        route,
        estimation: estimates[i],
      })),
      p,
    ).filter((item) => !item.blocked);
    const usable = scored.length ? scored : scoreRoutes(routes.map((route, i) => ({ route, estimation: estimates[i] })), p);
    usable.sort((a, b) => b.total - a.total
      || a.estimation.estimatedDurationSeconds - b.estimation.estimatedDurationSeconds
      || a.route.durationSeconds - b.route.durationSeconds);
    const ranked = usable.map((item) => {
      const rich = enriched.find((route) => route.id === item.route.id)!;
      return {
        ...rich,
        recommended: item === usable[0],
        score: Math.round(item.total * 100) / 100,
        criteriaScores: item.criteria,
        explanation: item.explanation,
      };
    });

    return {
      provider: this.routing.name,
      computedAt: new Date().toISOString(),
      routes: ranked,
    };
  }

  async searchPlaces(q: string, near?: LatLon) {
    const places = await this.wrap(this.geocoding.searchPlaces(q, near), 'GEOCODING_PROVIDER_UNAVAILABLE');
    return { provider: this.geocoding.name, places };
  }
}
