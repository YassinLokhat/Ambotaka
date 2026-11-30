const { copyFileSync, mkdirSync } = require('node:fs');
const path = require('node:path');

const source = require.resolve('maplibre-gl/dist/maplibre-gl-worker.mjs');
const destination = path.join(__dirname, '..', 'public', 'maplibre-gl-worker.mjs');

mkdirSync(path.dirname(destination), { recursive: true });
copyFileSync(source, destination);
