const databaseUrl = require('../scripts/database-url') as (env: NodeJS.ProcessEnv) => string;

describe('database URL resolution', () => {
  it('uses the local default in development', () => {
    expect(databaseUrl({ NODE_ENV: 'development' })).toBe('postgres://ambotaka:ambotaka@localhost:5432/ambotaka');
  });

  it('requires an explicit URL in production', () => {
    expect(() => databaseUrl({ NODE_ENV: 'production' })).toThrow(
      'DATABASE_URL is required in production; configure the managed PostgreSQL connection string.',
    );
  });

  it('uses the configured managed database URL in production', () => {
    expect(databaseUrl({ NODE_ENV: 'production', DATABASE_URL: 'postgresql://db.internal/ambotaka' }))
      .toBe('postgresql://db.internal/ambotaka');
  });
});