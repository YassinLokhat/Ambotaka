import { getInstallationId } from "./installation";

const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, "");
const REQUEST_TIMEOUT_MS = 15_000;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type Coordinate = { lat: number; lon: number };
export type Place = Coordinate & { id: string; name: string; address: string };
export type RouteOption = {
  id: string;
  distanceMeters: number;
  durationSeconds: number;
  estimatedDurationSeconds?: number;
  geometry: { type: "LineString"; coordinates: [number, number][] };
  estimationSource: "TRAFIC_RECENT" | "PROFIL_HISTORIQUE" | "DUREE_REFERENCE" | "INDISPONIBLE";
  estimationConfidence?: number;
  dataInsufficient?: boolean;
  trafficDataMode?: "REEL" | "SIMULE" | "MIXTE" | "AUCUNE";
  simulatedDelaySeconds?: number;
  recommended?: boolean;
  explanation?: string[];
  steps?: { instruction: string; distanceMeters: number; location: [number, number] }[];
};
export type IncidentType =
  | "ACCIDENT"
  | "EMBOUTEILLAGE"
  | "ROUTE_BLOQUEE"
  | "TRAVAUX"
  | "DANGER"
  | "AUTRE";
export type Incident = {
  id: string;
  type: IncidentType;
  description: string | null;
  status: "DETECTE" | "CONFIRME" | "EN_COURS" | "RESOLU" | "EXPIRE";
  latitude: number;
  longitude: number;
  confidence: number;
  reporterCount: number;
  confirmationCount: number;
  contestationCount: number;
  startedAt: string;
  expiresAt: string;
  updatedAt: string;
  distanceMeters?: number;
  myResponse?: null | "REPORTER" | "CONFIRMATION" | "CONTESTATION";
};
export type TrafficSegment = {
  segmentId: string;
  direction: number;
  name: string | null;
  geometry: { type: "LineString"; coordinates: [number, number][] };
  state: "FLUIDE" | "RALENTI" | "CONGESTIONNE" | "INCONNU";
  meanSpeedKph: number;
  freeFlowKph: number | null;
  sampleCount: number;
  confidence: number;
  source: string;
  simulated: boolean;
  observedAt: string;
  computedAt: string;
  validUntil: string;
};
export type Recommendation = {
  id: string;
  sessionId: string;
  expiresAt: string;
  decision: "EN_ATTENTE" | "ACCEPTEE" | "IGNOREE" | "EXPIREE";
  gainSeconds: number;
  confidence: number;
  motif: string;
  reasons: { kind: "TRAFFIC" | "PROFILE" | "INCIDENT"; label: string; delaySeconds: number; simulated?: boolean }[];
  proposedRoute: {
    id: string;
    distanceMeters: number;
    durationSeconds: number;
    geometry: { type: "LineString"; coordinates: [number, number][] };
    steps: { instruction: string; distanceMeters: number; location: [number, number] }[];
  };
};
export type ApiIncidentResponse = { incidents: Incident[] };
export type FeedbackCategory = "GPS_IMPRECIS" | "ITINERAIRE_INCORRECT" | "NAVIGATION" | "AUTRE";

type RequestOptions = Omit<RequestInit, "headers"> & { headers?: HeadersInit };
type ErrorBody = { code?: unknown; message?: unknown };

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!API_URL) {
    throw new ApiError("L’adresse du serveur Ambotaka n’est pas configurée.", "API_URL_MISSING", 0);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Installation-Id": await getInstallationId(),
        ...options.headers,
      },
    });
  } catch (error) {
    const message = error instanceof Error && error.name === "AbortError"
      ? "Le serveur ne répond pas. Réessayez dans un instant."
      : "Impossible de joindre le serveur. Vérifiez votre connexion.";
    throw new ApiError(message, error instanceof Error && error.name === "AbortError" ? "REQUEST_TIMEOUT" : "NETWORK_ERROR", 0);
  } finally {
    clearTimeout(timeout);
  }

  const text = await response.text();
  let body: unknown;
  if (text) {
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      if (response.ok) {
        throw new ApiError("Le serveur a renvoyé une réponse illisible.", "INVALID_RESPONSE", response.status);
      }
    }
  }

  if (!response.ok) {
    const errorBody = body && typeof body === "object" ? body as ErrorBody : {};
    throw new ApiError(
      typeof errorBody.message === "string" ? errorBody.message : "La requête n’a pas abouti.",
      typeof errorBody.code === "string" ? errorBody.code : "API_ERROR",
      response.status,
    );
  }
  if (body === undefined) {
    throw new ApiError("Le serveur n’a pas renvoyé de données.", "EMPTY_RESPONSE", response.status);
  }
  return body as T;
}

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) search.set(key, String(value));
  }
  return search.toString();
}

export const api = {
  searchPlaces(q: string, near?: Coordinate) {
    return request<{ provider: string; places: Place[] }>(
      `/places/search?${queryString({ q, lat: near?.lat, lon: near?.lon })}`,
    );
  },
  searchRoutes(origin: Coordinate, destination: Coordinate, originAccuracyMeters?: number) {
    return request<{ provider: string; computedAt: string; routes: RouteOption[] }>("/routes/search", {
      method: "POST",
      body: JSON.stringify({ origin, destination, originAccuracyMeters }),
    });
  },
  getTraffic(center: Coordinate, radiusMeters = 3000) {
    return request<{ status: "OK" | "DONNEES_INSUFFISANTES"; dataMode: "REEL" | "SIMULE" | "MIXTE" | "AUCUNE"; segments: TrafficSegment[] }>(
      `/traffic?${queryString({ lat: center.lat, lon: center.lon, radiusMeters })}`,
    );
  },
  listIncidents(center: Coordinate, radiusMeters = 5000) {
    return request<ApiIncidentResponse>(
      `/incidents?${queryString({ lat: center.lat, lon: center.lon, radiusMeters })}`,
    );
  },
  getIncident(id: string) {
    return request<Incident>(`/incidents/${encodeURIComponent(id)}`);
  },
  reportIncident(input: { type: IncidentType; description?: string; location: Coordinate; clientReportId: string }) {
    return request<{ report: { id: string; incidentId: string; mergedIntoExisting: boolean }; incident: Incident }>("/reports", {
      method: "POST",
      body: JSON.stringify({
        type: input.type,
        description: input.description,
        lat: input.location.lat,
        lon: input.location.lon,
        observedAt: new Date().toISOString(),
        clientReportId: input.clientReportId,
      }),
    });
  },
  respondToIncident(id: string, kind: "CONFIRMATION" | "CONTESTATION") {
    return request<{ incident: Incident }>(`/incidents/${encodeURIComponent(id)}/confirmations`, {
      method: "POST",
      body: JSON.stringify({ kind }),
    });
  },
  getStatisticsConsent() {
    return request<{ statistics: { granted: boolean | null; decidedAt: string | null; policyVersion: string | null } }>("/consents");
  },
  setStatisticsConsent(granted: boolean, policyVersion: string) {
    return request<{ statistics: { granted: boolean | null; decidedAt: string | null; policyVersion: string | null } }>("/consents/statistics", {
      method: "PUT",
      body: JSON.stringify({ granted, policyVersion }),
    });
  },
  createDeletionRequest(idempotencyKey: string, types: string[]) {
    return request<{ request: { id: string; status: "EN_COURS" | "CONFIRMEE" | "ECHEC"; types: string[] } }>("/deletion-requests", {
      method: "POST",
      body: JSON.stringify({ idempotencyKey, types }),
    });
  },
  listDeletionRequests() {
    return request<{ requests: { id: string; status: "EN_COURS" | "CONFIRMEE" | "ECHEC"; types: string[] }[] }>("/deletion-requests");
  },
  submitFeedback(input: { category: FeedbackCategory; description: string }) {
    return request<{ feedback: { id: string; category: FeedbackCategory; status: "NOUVEAU"; createdAt: string } }>("/feedback", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  postObservations(observations: {
    clientObsId: string;
    observedAt: string;
    lat: number;
    lon: number;
    accuracyMeters: number;
    speedMps: number;
    headingDeg?: number;
  }[]) {
    return request<{ accepted: number; duplicates: number; rejected: { clientObsId: string; reason: string }[] }>("/traffic-observations", {
      method: "POST",
      body: JSON.stringify({ observations, appVersion: "0.1.0" }),
    });
  },
  evaluateRecommendation(input: {
    sessionId: string;
    position: Coordinate;
    destination: Coordinate;
    currentRoute: [number, number][];
  }) {
    return request<{ recommendation: Recommendation | null; reason: string | null }>("/recommendations/evaluate", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  decideRecommendation(id: string, decision: "ACCEPTEE" | "IGNOREE") {
    return request<{ recommendation: Recommendation }>(`/recommendations/${encodeURIComponent(id)}/decision`, {
      method: "PATCH",
      body: JSON.stringify({ decision }),
    });
  },
};
