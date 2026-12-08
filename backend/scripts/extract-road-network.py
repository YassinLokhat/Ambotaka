#!/usr/bin/env python3
"""Extract routable ways around Antananarivo from a Madagascar OSM PBF."""
import argparse
import gzip
import json
import os
import tempfile
from pathlib import Path

import osmium

BOUNDS = (47.30, -19.10, 47.80, -18.60)
HIGHWAYS = {
    "motorway", "trunk", "primary", "secondary", "tertiary", "unclassified",
    "residential", "living_street", "service", "road", "motorway_link",
    "trunk_link", "primary_link", "secondary_link", "tertiary_link",
}


def segment_intersects_bounds(a, b):
    left, bottom, right, top = BOUNDS
    dx, dy = b[0] - a[0], b[1] - a[1]
    low, high = 0.0, 1.0
    for p, q in ((-dx, a[0] - left), (dx, right - a[0]),
                 (-dy, a[1] - bottom), (dy, top - a[1])):
        if p == 0:
            if q < 0:
                return False
            continue
        ratio = q / p
        if p < 0:
            low = max(low, ratio)
        else:
            high = min(high, ratio)
        if low > high:
            return False
    return True


class RoadExtractor(osmium.SimpleHandler):
    def __init__(self, output):
        super().__init__()
        self.output = output
        self.count = 0

    def way(self, way):
        highway = way.tags.get("highway")
        if highway not in HIGHWAYS:
            return
        coordinates = []
        for node in way.nodes:
            if not node.location.valid():
                return
            coordinates.append([node.location.lon, node.location.lat])
        if len(coordinates) < 2:
            return

        left, bottom, right, top = BOUNDS
        intersects = any(left <= lon <= right and bottom <= lat <= top
                         for lon, lat in coordinates)
        if not intersects:
            intersects = any(segment_intersects_bounds(a, b)
                             for a, b in zip(coordinates, coordinates[1:]))
        if not intersects:
            return

        tags = way.tags
        properties = {
            "@id": f"way/{way.id}",
            "highway": highway,
            "oneway": tags.get("oneway", "no"),
        }
        name = tags.get("name")
        if name:
            properties["name"] = name
        maxspeed = tags.get("maxspeed")
        if maxspeed:
            properties["maxspeed"] = maxspeed
        feature = {
            "type": "Feature",
            "geometry": {"type": "LineString", "coordinates": coordinates},
            "properties": properties,
        }
        self.output.write("\x1e")
        self.output.write(json.dumps(feature, ensure_ascii=False, separators=(",", ":")))
        self.output.write("\n")
        self.count += 1


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path, help="Local Madagascar .osm.pbf extract")
    parser.add_argument(
        "output", type=Path,
        nargs="?",
        default=Path("backend/data/antananarivo-roads.geojsonseq.gz"),
        help="Compressed GeoJSON Text Sequence output",
    )
    args = parser.parse_args()
    if not args.pbf.is_file():
        parser.error(f"PBF introuvable : {args.pbf}")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    temporary_output = args.output.with_suffix(args.output.suffix + ".tmp")
    index_path = Path(tempfile.gettempdir()) / "ambotaka-osm-node-index"
    try:
        with gzip.open(temporary_output, "wt", encoding="utf-8", compresslevel=9) as output:
            extractor = RoadExtractor(output)
            extractor.apply_file(str(args.pbf), locations=True, idx=f"sparse_file_array,{index_path}")
        if temporary_output.stat().st_size == 0:
            raise RuntimeError("Aucune voie OSM exploitable trouvée dans la zone.")
        os.replace(temporary_output, args.output)
    finally:
        temporary_output.unlink(missing_ok=True)
        for suffix in (".idx", ".dat"):
            Path(str(index_path) + suffix).unlink(missing_ok=True)

    print(f"{extractor.count} voies routières écrites dans {args.output} ({args.output.stat().st_size} octets compressés).")


if __name__ == "__main__":
    main()
