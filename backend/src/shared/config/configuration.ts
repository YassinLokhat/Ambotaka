export interface AppConfig {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  redisUrl: string;
  corsOrigins: string[];
  mapProvider: string;
  mapApiKey: string;
  trafficCoverageValidated: boolean;
  simulationEnabled: boolean;
  simulationAllowProduction: boolean;
  maxGpsAccuracyMeters: number;
  jwtSecret: string;
  mapLanguage: string;
  adminBootstrapUsername: string;
  adminBootstrapPassword: string;
}

const requiredProductionVariables = ['DATABASE_URL', 'REDIS_URL', 'JWT_SECRET', 'METRICS_TOKEN', 'MAP_API_KEY'];

export default (): AppConfig => {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  if (nodeEnv === 'production') {
    const missing = requiredProductionVariables.filter((name) => !process.env[name]?.trim());
    if (missing.length) {
      throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
    }
  }

  return {
    nodeEnv,
    port: parseInt(process.env.PORT ?? '3000', 10),
    databaseUrl:
      process.env.DATABASE_URL ?? 'postgres://roadpulse:roadpulse@localhost:5432/roadpulse',
    redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
    corsOrigins: (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    mapProvider: process.env.MAP_PROVIDER ?? 'tomtom', // décision produit : TomTom (Orbis)
    mapApiKey: process.env.MAP_API_KEY ?? '',
    mapLanguage: process.env.MAP_LANGUAGE ?? 'fr-FR',
    // Ne passer à true qu'après validation terrain de la couverture trafic (spec §6.2).
    trafficCoverageValidated: process.env.MAP_TRAFFIC_VALIDATED === 'true',
    // Simulation de démonstration : double garde-fou (variable d'environnement + paramètre admin).
    simulationEnabled: process.env.SIMULATION_ENABLED === 'true',
    simulationAllowProduction: process.env.SIMULATION_ALLOW_PRODUCTION === 'true',
    maxGpsAccuracyMeters: parseInt(process.env.MAX_GPS_ACCURACY_METERS ?? '100', 10),
    // Obligatoire (≥ 32 car.) en production ; valeur de développement uniquement hors production.
    jwtSecret: process.env.JWT_SECRET ?? (nodeEnv === 'production' ? '' : 'dev-only-secret-change-me-dev-only-secret'),
    adminBootstrapUsername: process.env.ADMIN_BOOTSTRAP_USERNAME?.trim() ?? '',
    adminBootstrapPassword: process.env.ADMIN_BOOTSTRAP_PASSWORD ?? '',
  };
};
