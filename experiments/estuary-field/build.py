"""Build the Estuary Field point data and static poster.

Inputs (all already archived in ../estuary-atlas):
  geo/source/cover.png      ESA WorldCover 2021 classes, 2000x1440 over the 1000x720 atlas frame
  geo/source/waterways.json OSM centerlines of Huangpu / Wusong (Suzhou Creek)
  registry/atlas.json       schools, campuses, venues, events

Frame: the atlas local equirectangular frame (1 unit ~ 227 m),
  x = 500 + (lon - 121.54) * 490 * cos(31.23deg),  y = 360 - (lat - 31.23) * 490

Outputs:
  field.bin   packed dots: int16 x*10, int16 y*10, uint8 kind, uint8 radius (1/255 of spacing), uint8 tone, uint8 pad
  field.json  meta + campuses + venues + event arcs
  poster.svg  static top-down rendering of the same dots (no-JS fallback, print check)
"""
import json, math, struct, pathlib
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

HERE = pathlib.Path(__file__).parent
ATLAS = HERE.parent / "estuary-atlas"

# ---------------- frame & crop ----------------
COS = math.cos(math.radians(31.23))
def proj(lon, lat):
    return 500 + (lon - 121.54) * 490 * COS, 360 - (lat - 31.23) * 490

CROP = (150.0, 20.0, 870.0, 650.0)  # x0 y0 x1 y1 in frame units
S = 5.0                              # lattice spacing (frame units)
PX = 2.0                             # raster pixels per frame unit

cover = np.array(Image.open(ATLAS / "geo/source/cover.png"))
water = (cover == 80) | (cover == 0)
land = ~water
built = (cover == 50).astype(np.float32)

# smooth water fraction to suppress single fish-pond pixels, then threshold
wfrac = ndimage.uniform_filter(water.astype(np.float32), size=int(S * PX))
landm = wfrac < 0.5
inland = ndimage.distance_transform_edt(landm) / PX      # units to nearest water
seadist = ndimage.distance_transform_edt(~landm) / PX    # units to nearest land

# OSM river centerlines -> distance raster
ways = json.load(open(ATLAS / "geo/source/waterways.json"))
riv = Image.new("L", (cover.shape[1], cover.shape[0]), 0)
dr = ImageDraw.Draw(riv)
river_lines = []
for w in ways:
    pts = [proj(*p) for p in w["points"]]
    river_lines.append({"name": w["name"], "pts": [[round(x, 2), round(y, 2)] for x, y in pts]})
    dr.line([(x * PX, y * PX) for x, y in pts], fill=255, width=2)
rivdist = ndimage.distance_transform_edt(np.array(riv) == 0) / PX

# height field: urban mass + gentle inland rise; light from the north-west
bsm = ndimage.gaussian_filter(built, 10 * PX)
bloc = ndimage.gaussian_filter(built, 2.5 * PX)
H = 0.62 * bsm + 0.38 * (1 - np.exp(-inland / 35.0))
H = ndimage.gaussian_filter(H, 3 * PX)
gy, gx = np.gradient(H * 90.0, 1 / PX)
nx, ny, nz = -gx, -gy, np.ones_like(gx)
nl = np.sqrt(nx * nx + ny * ny + nz * nz)
L = np.array([-0.55, -0.62, 0.56]); L = L / np.linalg.norm(L)
lam = (nx * L[0] + ny * L[1] + nz * L[2]) / nl
lam0 = L[2]
shade = np.clip(0.5 + 2.2 * (lam - lam0), 0, 1)

def sample(a, x, y):
    i = min(max(int(y * PX), 0), a.shape[0] - 1)
    j = min(max(int(x * PX), 0), a.shape[1] - 1)
    return a[i, j]

_rng = np.random.default_rng(7)
_g = ndimage.gaussian_filter(_rng.standard_normal((64, 64)), 3); _g /= np.abs(_g).max()
def noise(x, y):
    return float(_g[int(y / 12) % 64, int(x / 12) % 64])

def smooth(e0, e1, v):
    t = min(max((v - e0) / (e1 - e0), 0), 1)
    return t * t * (3 - 2 * t)

x0, y0, x1, y1 = CROP
FX, FY = proj(121.4737, 31.2304)
dots = []
rowh = S * math.sqrt(3) / 2
row = 0
y = y0
while y <= y1:
    x = x0 + (S / 2 if row % 2 else 0)
    while x <= x1:
        # inland edges dissolve stochastically; the open sea keeps its natural coastline
        n = noise(x, y)
        west = smooth(0, 120, x - x0 + 40 * n)
        north = smooth(28, 100, y - y0 + 30 * n)
        south = smooth(0, 70, y1 - y + 30 * n)
        east = smooth(0, 40, x1 - x)
        fade = west * north * south * east
        if fade > 0.02:
            if sample(landm, x, y):
                if sample(rivdist, x, y) < 0.62 * S:
                    x += S; continue
                b = float(sample(bloc, x, y)); sh = float(sample(shade, x, y))
                tone = 0.07 + 0.66 * b + 0.27 * sh
                # focus + context: the city around People's Square carries full weight
                foc = math.exp(-((x - FX) ** 2 + ((y - FY) * 1.15) ** 2) / (2 * 230 ** 2))
                tone *= 0.5 + 0.5 * foc
                r = 0.5 * S * 0.80 * math.sqrt(tone) * (fade ** 0.8)
                kind = 0
            else:
                d = float(sample(seadist, x, y))
                if d > 13:
                    x += S; continue
                f = (1 - d / 13) ** 1.2
                tone = f
                r = 0.5 * S * (0.10 + 0.34 * f) * (fade ** 0.8)
                kind = 1
            if r > 0.06 * S:
                dots.append((x, y, kind, r / S, tone))
        x += S
    y += rowh; row += 1

buf = bytearray()
for x, y, k, r, t in dots:
    buf += struct.pack("<hhBBBB", int(round(x * 10)), int(round(y * 10)), k,
                       min(255, int(round(r * 255))), min(255, int(round(t * 255))), 0)
(HERE / "field.bin").write_bytes(bytes(buf))

# ---------------- registry -> campuses, venues, arcs ----------------
reg = json.load(open(ATLAS / "registry/atlas.json"))
schools = {s["id"]: s for s in reg["schools"]}
communities = {c["id"]: c for c in reg["communities"]}
campuses = []
for c in reg["campuses"]:
    x, y = proj(c["lon"], c["lat"])
    campuses.append({"id": c["id"], "school": c["schoolId"], "name": c["name"], "x": round(x, 2), "y": round(y, 2)})
cmap = {c["id"]: c for c in campuses}

# Venues missing coordinates in the registry. Street-address estimates (~0.5-1 km), flagged approx.
APPROX = {
    "金山嘴渔村": (121.3905, 30.7080),
    "桂平路 471": (121.4060, 31.1660),
    "龙腾路 58": (121.2180, 31.0620),
    "中央美术学院": (121.9330, 30.8880),
    "国泰路 11": (121.503764, 31.289943),
}
def venue_xy(v):
    if v is None:
        return None, None
    if v.get("lon") is not None:
        return proj(v["lon"], v["lat"]), False
    if v.get("campusId") and v["campusId"] in cmap:
        c = cmap[v["campusId"]]; return (c["x"], c["y"]), False
    for k, ll in APPROX.items():
        if k in v["name"]:
            return proj(*ll), True
    return None, None

venues = {v["id"]: v for v in reg["venues"]}
events = []
for e in sorted(reg["events"], key=lambda e: e["date"]):
    v = venues.get(e.get("venueId"))
    xy, approx = venue_xy(v)
    sids = list(e["schoolIds"])
    kind = "joint" if len(sids) >= 2 else "single"
    if "明珠宴" in e["title"]:
        kind = "all"; sids = [s for s in schools if schools[s]["campusIds"]]
    if xy is None and sids:
        # no venue: anchor at the first listed school's campus that the venue record names, else its first campus
        cid = (v or {}).get("campusId") or schools[sids[0]]["campusIds"][0]
        xy = (cmap[cid]["x"], cmap[cid]["y"]); approx = True
    if xy is None:
        continue
    arcs = []
    if kind != "single":
        for sid in sids:
            best = min(schools[sid]["campusIds"], key=lambda c: (cmap[c]["x"] - xy[0]) ** 2 + (cmap[c]["y"] - xy[1]) ** 2)
            if math.hypot(cmap[best]["x"] - xy[0], cmap[best]["y"] - xy[1]) > 3:
                arcs.append(best)
    events.append({
        "id": e["id"], "title": e["title"], "date": e["date"], "kind": kind,
        "schools": sids, "venue": (v or {}).get("name"), "x": round(xy[0], 2), "y": round(xy[1], 2),
        "approx": bool(approx), "from": arcs, "url": e.get("url"),
    })

meta = {
    "spacing": S, "crop": CROP, "count": len(dots), "stride": 8,
    "frame": "atlas local equirectangular, 1 unit ~ 227 m, origin 121.54E 31.23N at (500,360)",
    "light": L.round(3).tolist(),
}
labels = [
    {"t": "Chongming", "zh": "崇明", "x": proj(121.55, 31.63)},
    {"t": "Yangtze Estuary", "zh": "长江口", "x": proj(121.98, 31.42)},
    {"t": "Hangzhou Bay", "zh": "杭州湾", "x": proj(121.40, 30.62)},
    {"t": "Huangpu", "zh": "黄浦江", "x": proj(121.515, 31.155)},
    {"t": "Dianshan Lake", "zh": "淀山湖", "x": proj(120.96, 31.11)},
]
for l in labels:
    l["x"], l["y"] = [round(v, 1) for v in l["x"]]
out = {
    "meta": meta, "rivers": river_lines, "labels": labels,
    "schools": {k: {"name": s["name"], "campuses": s["campusIds"],
                    "communities": [communities[c]["name"] for c in s["communityIds"] if c in communities],
                    "events": len(s["eventIds"])} for k, s in schools.items()},
    "campuses": campuses, "events": events,
}
(HERE / "field.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))

# ---------------- static poster (top-down, same dots) ----------------
W, Hh = x1 - x0, y1 - y0
parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {y0} {W} {Hh}" role="img" aria-label="长江口与上海点阵图，金色为成员高校校区">']
parts.append(f'<rect x="{x0}" y="{y0}" width="{W}" height="{Hh}" fill="#F3EFE7"/>')
parts.append('<g fill="#1F1C19">')
parts += [f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r*S:.2f}"/>' for x, y, k, r, t in dots if k == 0]
parts.append('</g><g fill="#3E7FB5">')
parts += [f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r*S:.2f}"/>' for x, y, k, r, t in dots if k == 1]
parts.append('</g><g fill="none" stroke="#3E7FB5" stroke-width=".7" stroke-linecap="round" stroke-linejoin="round">')
for rl in river_lines:
    parts.append('<polyline points="' + " ".join(f"{a:.1f},{b:.1f}" for a, b in rl["pts"]) + '"/>')
parts.append('</g><g fill="#E8A40C" stroke="#1F1C19" stroke-width=".6">')
for c in campuses:
    parts.append(f'<circle cx="{c["x"]}" cy="{c["y"]}" r="3.1"><title>{schools[c["school"]]["name"]} {c["name"]}</title></circle>')
parts.append('</g></svg>')
(HERE / "poster.svg").write_text("\n".join(parts))

print(f"dots {len(dots)}  land {sum(1 for d in dots if d[2]==0)}  water {sum(1 for d in dots if d[2]==1)}")
print(f"field.bin {len(buf)} B, events {len(events)}, arcs {sum(len(e['from']) for e in events)}")
print("approx venues:", [e['title'] for e in events if e['approx']])
