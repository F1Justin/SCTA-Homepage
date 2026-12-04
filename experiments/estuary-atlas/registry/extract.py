"""Rebuild the ODbL-licensed local coordinate, footprint and venue extracts."""

import csv
import hashlib
import json
import sys
from pathlib import Path
import osmium
from shapely import from_wkb, to_geojson, transform
from shapely.affinity import scale
import numpy as np

HERE = Path(__file__).resolve().parent
source = Path(sys.argv[1])
digest = hashlib.sha256(source.read_bytes()).hexdigest()
if digest != "96593ade2be36b65285e6175d62dff5f5991c798e3ba2896d0f2b3f9c87aed81":
    raise SystemExit(
        "Use Geofabrik shanghai-261203.osm.pbf or review selections against the new release."
    )


def read_tsv(file):
    with (HERE / file).open() as f:
        return list(csv.DictReader(f, delimiter="\t"))


def save(file, payload):
    (HERE / file).write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n"
    )


campuses = {}
for r in read_tsv("selections.tsv"):
    short = r["osm"]
    obj = ("way/" if short[0] == "w" else "relation/") + short[1:]
    campuses[obj] = r["schoolId"] + "-" + r["key"]
venue_keys = {r["object"] for r in read_tsv("venue-objects.tsv")}
factory = osmium.geom.WKBFactory()
anchors, venues, features = {}, {}, []
for area in (
    osmium.FileProcessor(str(source))
    .with_areas()
    .with_filter(osmium.filter.EntityFilter(osmium.osm.AREA))
):
    obj = ("way" if area.from_way() else "relation") + "/" + str(area.orig_id())
    if obj not in campuses and obj not in venue_keys:
        continue
    geom = from_wkb(bytes.fromhex(factory.create_multipolygon(area)))
    point = geom.representative_point()
    record = dict(
        name=area.tags["name"],
        lon=round(point.x, 6),
        lat=round(point.y, 6),
        source="https://www.openstreetmap.org/" + obj,
        version=area.version,
        modified=area.timestamp.isoformat(),
    )
    if obj in venue_keys:
        venues[obj] = record
    if obj in campuses:
        anchors[obj] = record
        # Local metric scale at 31°N. Limit horizontal displacement to about 4 m.
        metres = scale(geom, xfact=95400, yfact=110870, origin=(0, 0))
        simple = scale(
            metres.simplify(4, preserve_topology=True),
            xfact=1 / 95400,
            yfact=1 / 110870,
            origin=(0, 0),
        )
        geometry = transform(simple, lambda xy: np.round(xy, 6))
        assert geometry.is_valid and geometry.covers(point), obj
        features.append(
            dict(
                type="Feature",
                properties=dict(campusId=campuses[obj], source=record["source"]),
                geometry=json.loads(to_geojson(geometry)),
            )
        )
assert anchors.keys() == campuses.keys() and venues.keys() == venue_keys
save("osm-campus-anchors.json", anchors)
save("osm-venue-anchors.json", venues)
save("footprints.json", dict(type="FeatureCollection", features=features))
