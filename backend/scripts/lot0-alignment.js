const fs = require('fs');
const path = require('path');

const roadsFile = process.argv[2] || path.resolve(__dirname, '..', 'antananarivo-roads.geojson');
const routesFile = process.argv[3] || path.resolve(__dirname, '..', 'lot0-tomtom-routes.geojson');
const roads = JSON.parse(fs.readFileSync(roadsFile, 'utf8')).features || [];
const routes = JSON.parse(fs.readFileSync(routesFile, 'utf8')).features || [];
const R = 6371000;

const rad = (x) => x * Math.PI / 180;
const distanceM = (a, b) => {
  const dLat = rad(b[1] - a[1]);
  const dLon = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

const projectPoint = (p, a, b) => {
  const cos = Math.cos(rad(p[1]));
  const x = rad(p[0]) * cos;
  const y = rad(p[1]);
  const ax = rad(a[0]) * cos;
  const ay = rad(a[1]);
  const bx = rad(b[0]) * cos;
  const by = rad(b[1]);
  const dx = bx - ax;
  const dy = by - ay;
  const denominator = dx * dx + dy * dy;
  if (!denominator) return [ax, ay];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / denominator));
  return [ax + t * dx, ay + t * dy];
};

const metersPerPointToSegment = (p, a, b) => {
  const cos = Math.cos(rad(p[1]));
  const q = projectPoint(p, a, b);
  return distanceM(p, [q[0] / cos / Math.PI * 180, q[1] / Math.PI * 180]);
};

const grid = new Map();
const cellSize = 0.005;
const cell = (lon, lat) => `${Math.floor(lon / cellSize)},${Math.floor(lat / cellSize)}`;
for (const feature of roads) {
  const coords = feature.geometry?.coordinates || [];
  for (const [a, b] of coords.slice(0, -1).map((v, i) => [v, coords[i + 1]])) {
    if (!b) continue;
    const minLon = Math.min(a[0], b[0]), maxLon = Math.max(a[0], b[0]);
    const minLat = Math.min(a[1], b[1]), maxLat = Math.max(a[1], b[1]);
    for (let lon = Math.floor(minLon / cellSize); lon <= Math.floor(maxLon / cellSize); lon++) {
      for (let lat = Math.floor(minLat / cellSize); lat <= Math.floor(maxLat / cellSize); lat++) {
        const key = `${lon},${lat}`;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push([a, b]);
      }
    }
  }
}

function candidateSegments(point) {
  const result = [];
  const cx = Math.floor(point[0] / cellSize), cy = Math.floor(point[1] / cellSize);
  for (let x = cx - 1; x <= cx + 1; x++) {
    for (let y = cy - 1; y <= cy + 1; y++) {
      result.push(...(grid.get(`${x},${y}`) || []));
    }
  }
  return result;
}

function densify(coords, stepMeters = 20) {
  const points = [];
  for (let i = 0; i < coords.length - 1; i++) {
    const a = coords[i], b = coords[i + 1];
    const length = distanceM(a, b);
    const count = Math.max(1, Math.ceil(length / stepMeters));
    for (let n = 0; n < count; n++) {
      const t = n / count;
      points.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  if (coords.length) points.push(coords[coords.length - 1]);
  return points;
}

function alignmentRatio(coords, tolerance) {
  const points = densify(coords);
  let matched = 0;
  for (const point of points) {
    let nearest = Infinity;
    for (const [a, b] of candidateSegments(point)) {
      nearest = Math.min(nearest, metersPerPointToSegment(point, a, b));
      if (nearest <= tolerance) break;
    }
    if (nearest <= tolerance) matched++;
  }
  return points.length ? matched / points.length : 0;
}

const freeFlow = {
  motorway: 90, trunk: 70, primary: 50, secondary: 40, tertiary: 35,
  unclassified: 30, residential: 25, living_street: 15, service: 15,
};

let withSpeed = 0;
for (const feature of roads) {
  if (freeFlow[feature.properties?.highway]) withSpeed++;
}
const freeFlowCoverage = roads.length ? withSpeed / roads.length : 0;

console.log(`Lot 0 - alignement OSM/TomTom`);
console.log(`Routes OSM: ${roads.length}`);
console.log(`Vitesses de référence couvertes: ${(freeFlowCoverage * 100).toFixed(1)}%`);
for (const route of routes) {
  const coords = route.geometry?.coordinates || [];
  const ratio12 = alignmentRatio(coords, 12);
  const ratio20 = alignmentRatio(coords, 20);
  console.log(`${route.properties.trip} [${route.properties.routeIndex}] - 12 m: ${(ratio12 * 100).toFixed(1)}%, 20 m: ${(ratio20 * 100).toFixed(1)}%`);
}

