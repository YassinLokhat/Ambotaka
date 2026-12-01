#!/usr/bin/env python3
import json
import sys

import osmium

PBF = sys.argv[1] if len(sys.argv) > 1 else "madagascar-261130.osm.pbf"
OUTPUT = sys.argv[2] if len(sys.argv) > 2 else "antananarivo-roads.geojson"
BBOX = (47.45, -19.02, 47.62, -18.78)
DRIVABLE_HIGHWAYS = {
    "motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link",
    "secondary", "secondary_link", "tertiary", "tertiary_link", "unclassified",
    "residential", "living_street", "service",
}

index = osmium.index.create_map("sparse_mem_array")
locations = osmium.NodeLocationsForWays(index)


class RoadHandler(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.features = []

    def way(self, w):
        highway = w.tags.get("highway")
        if highway not in DRIVABLE_HIGHWAYS:
            return
        if w.nodes:
            coords = []
            inside = False
            for node in w.nodes:
                location = node.location
                if not location.valid():
                    continue
                lon, lat = location.lon, location.lat
                if BBOX[0] <= lon <= BBOX[2] and BBOX[1] <= lat <= BBOX[3]:
                    inside = True
                coords.append([lon, lat])
            if inside and len(coords) >= 2:
                self.features.append({
                    "type": "Feature",
                    "properties": {
                        "id": w.id,
                        "highway": highway,
                        "name": w.tags.get("name"),
                        "oneway": w.tags.get("oneway"),
                    },
                    "geometry": {"type": "LineString", "coordinates": coords},
                })


handler = RoadHandler()
handler.apply_file(PBF, locations=locations)

with open(OUTPUT, "w", encoding="utf-8") as f:
    json.dump({"type": "FeatureCollection", "features": handler.features}, f)

print(f"{len(handler.features)} routes exportees vers {OUTPUT}")
