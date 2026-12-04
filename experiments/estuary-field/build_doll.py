#!/usr/bin/env python3
"""Generate doll.bin — 3D bas-relief point sculpture of SCTA's Shanghai Doll
matched 1:1 in index order to field.bin (N = 10,918 estuary dots).

Record layout (8 bytes, little-endian, same N as field.bin):
  int16  sx10   : world X * 10 (in field.json world space)
  int16  sy10   : world Y * 10
  uint8  sz     : 3D bas-relief height (0..255 -> 0..42 world units)
  uint8  sr     : dot radius fraction of spacing S (0..255 -> 0..1.0 * S)
  uint8  shade  : NW studio relief shading (0..255 -> 0.55..1.18 brightness)
  uint8  pack   : bits 0..1 = color (0=crimson, 1=gold, 2=blue)
                  bits 2..7 = wavefront delay (0..63)
"""
import json, math, os, struct
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "../.."))
LOGO_PNG = os.path.join(REPO, "public/Logos/上海.png")
FIELD_JSON = os.path.join(HERE, "field.json")
FIELD_BIN = os.path.join(HERE, "field.bin")
DOLL_BIN = os.path.join(HERE, "doll.bin")


def load_estuary():
    meta = json.load(open(FIELD_JSON, "r", encoding="utf-8"))
    S = meta["meta"]["spacing"]
    crop = meta["meta"]["crop"]
    cx = (crop[0] + crop[2]) / 2.0
    cy = (crop[1] + crop[3]) / 2.0
    hw = (crop[2] - crop[0]) / 2.0
    hh = (crop[3] - crop[1]) / 2.0
    raw = open(FIELD_BIN, "rb").read()
    N = len(raw) // 8
    ex = np.empty(N, dtype=np.float32)
    ey = np.empty(N, dtype=np.float32)
    ekind = np.empty(N, dtype=np.uint8)
    for i in range(N):
        x10, y10, kind, rad, tone, _ = struct.unpack_from("<hhBBBB", raw, i * 8)
        ex[i] = x10 / 10.0 - cx
        ey[i] = -(y10 / 10.0 - cy)
        ekind[i] = kind
    campuses = np.array([[c["x"] - cx, -(c["y"] - cy)] for c in meta["campuses"]], dtype=np.float32)
    return meta, S, hw, hh, ex, ey, ekind, campuses


def segment_doll():
    im = Image.open(LOGO_PNG).convert("RGBA")
    arr = np.array(im)
    H, W = arr.shape[:2]
    alpha = arr[:, :, 3] > 120
    r = arr[:, :, 0].astype(np.float32)
    g = arr[:, :, 1].astype(np.float32)
    b = arr[:, :, 2].astype(np.float32)

    # Strict hue/chroma segmentation — zero anti-aliased pink->blue bleed!
    is_gold = alpha & (r > 170) & (g > 115) & (b < 110) & ((r - b) > 75)
    is_blue = alpha & (b > 125) & ((b - r) > 22) & (g > 95)
    is_red = alpha & (r > 95) & ((r - g) > 38) & (g < 130) & (b < 135) & (~is_gold) & (~is_blue)

    cls = np.full((H, W), 3, dtype=np.int8)
    cls[is_red] = 0
    cls[is_gold] = 1
    cls[is_blue] = 2
    return cls, W, H


def sample_doll_points(cls, W, H, N_target, S, hh):
    # Per-region EDT for sculptural bas-relief & crisp contours
    edt = np.zeros((H, W), dtype=np.float32)
    for c in (0, 1, 2):
        mask = cls == c
        if mask.any():
            edt[mask] = distance_transform_edt(mask)[mask]

    # Clean layered 3D bas-relief depth (so 3D spatial turn reveals genuine sculptural parallax!)
    # Hardcover books proud in front, mortarboard raised, golden hair smoothly domed, blue skirt gently layered
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    yn = yy / H
    depth_base = np.zeros((H, W), dtype=np.float32)
    depth_base[(cls == 0) & (yn > 0.36)] = 0.62   # hardcover books proud in foreground
    depth_base[(cls == 0) & (yn <= 0.36)] = 0.44  # academic mortarboard cap
    depth_base[cls == 1] = 0.34                    # flowing golden hair
    depth_base[cls == 2] = 0.14                    # ruffled sky-blue dress

    dome = np.sqrt(np.clip(edt, 0, 120)) / math.sqrt(120.0)
    raw_h = np.where(cls < 3, depth_base + 0.38 * dome, 0.0)
    smooth_h = gaussian_filter(raw_h, sigma=4.5)
    smooth_h[cls == 3] = 0.0

    # Surface normals from smoothed relief for NW studio lighting
    gy, gx = np.gradient(smooth_h * 140.0)
    nz = np.full_like(gx, 0.60)
    inv_len = 1.0 / np.sqrt(gx * gx + gy * gy + nz * nz + 1e-6)
    nx, ny, nz = -gx * inv_len, gy * inv_len, nz * inv_len
    lx, ly, lz = -0.55, 0.52, 0.65
    lnorm = math.sqrt(lx * lx + ly * ly + lz * lz)
    ndotl = np.clip((nx * lx + ny * ly + nz * lz) / lnorm, 0.0, 1.0)
    shade_map = 0.68 + 0.42 * ndotl

    # Ultra-neat 0-degree horizontal hexagonal lattice (matches Opus's Estuary Field hex grain!)
    # Area-coverage halftone (smooth Gaussian disk coverage) -> edge dots taper cleanly instead of looking jagged or random!
    valid_mask = (cls < 3).astype(np.float32)
    # Soft coverage map for smooth anti-aliased halftone edges (sigma ~ 2.2px)
    cov_map = gaussian_filter(valid_mask, sigma=2.1)
    # Per-color soft maps so every boundary dot picks the cleanest dominant color without single-pixel noise
    col_maps = [gaussian_filter((cls == c).astype(np.float32), sigma=1.6) for c in (0, 1, 2)]

    def gen_hex_candidates(pitch):
        dy = pitch * math.sqrt(3) / 2.0
        pts = []
        row = 0
        y = 1.0
        while y < H - 1:
            x0 = (pitch * 0.5) if (row % 2 == 1) else 0.0
            xs = np.arange(x0 + 1.0, W - 1.0, pitch)
            iy = int(round(y))
            ixs = np.round(xs).astype(int)
            covs = cov_map[iy, ixs]
            # Keep every lattice cell with meaningful silhouette coverage (strictly ordered hex grid!)
            keep = covs >= 0.24
            if keep.any():
                for px, ix, cv in zip(xs[keep], ixs[keep], covs[keep]):
                    # Pick dominant clean color at this lattice center
                    c0, c1, c2 = col_maps[0][iy, ix], col_maps[1][iy, ix], col_maps[2][iy, ix]
                    c = 0 if (c0 >= c1 and c0 >= c2) else (1 if c1 >= c2 else 2)
                    pts.append((float(px), float(y), c, float(cv)))
            y += dy
            row += 1
        return pts

    # Solve exact hex pitch so candidate count lands cleanly right above N_target
    lo, hi = 2.0, 14.0
    for _ in range(30):
        mid = (lo + hi) / 2.0
        cnt = len(gen_hex_candidates(mid))
        if cnt > N_target:
            lo = mid
        else:
            hi = mid
    hex_pitch = lo
    cands = gen_hex_candidates(hex_pitch)

    # Deterministic coverage-ranked trimming (NEVER randomly delete interior or edge dots!)
    # Drops only the faintest sub-threshold outer fringe points to hit exact N_target.
    if len(cands) > N_target:
        cands.sort(key=lambda p: p[3], reverse=True)
        all_pts = cands[:N_target]
    else:
        all_pts = cands
    assert len(all_pts) == N_target

    # Map image coords -> estuary world coords (standing centered, noble scale)
    ys_nz, xs_nz = np.nonzero(cls < 3)
    x_min, x_max = xs_nz.min(), xs_nz.max()
    y_min, y_max = ys_nz.min(), ys_nz.max()
    dcx = (x_min + x_max) / 2.0
    dcy = (y_min + y_max) / 2.0
    doll_h_px = float(y_max - y_min)

    scale = (1.62 * hh) / doll_h_px
    world_pitch_ratio = (hex_pitch * scale) / S
    h_max = float(smooth_h.max()) + 1e-6

    sx = np.empty(N_target, dtype=np.float32)
    sy = np.empty(N_target, dtype=np.float32)
    sz = np.empty(N_target, dtype=np.float32)
    sr = np.empty(N_target, dtype=np.float32)
    sshade = np.empty(N_target, dtype=np.float32)
    scol = np.empty(N_target, dtype=np.uint8)
    sdelay = np.empty(N_target, dtype=np.float32)

    for i, (px, py, c, cov) in enumerate(all_pts):
        ipx = min(W - 1, max(0, int(round(px))))
        ipy = min(H - 1, max(0, int(round(py))))
        wx = (px - dcx) * scale
        wy = -(py - dcy) * scale  # world +Y is up!
        hn = smooth_h[ipy, ipx] / h_max
        sh = shade_map[ipy, ipx]

        sx[i] = wx
        sy[i] = wy
        # Generous 3D sculptural relief depth (0..66 world units!) so the 3D turn feels genuinely volumetric!
        sz[i] = (0.06 + 0.94 * hn) * 66.0
        # Ultra-neat Swiss halftone dot radius:
        # Interior dots stay crisp & disciplined (0.35..0.41 * pitch);
        # Boundary dots taper smoothly by sqrt(coverage) so edges look silky-clean, NEVER jagged or random!
        lit_t = np.clip((sh - 0.68) / 0.42, 0.0, 1.0)
        base_frac = 0.295 + 0.065 * (1.0 - lit_t)
        edge_taper = math.sqrt(min(1.0, max(0.18, cov)))
        sr[i] = float(np.clip(base_frac * edge_taper * world_pitch_ratio, 0.11, 0.37 * world_pitch_ratio))
        sshade[i] = sh
        scol[i] = c

        ux = (px - x_min) / max(1.0, x_max - x_min)
        uy = (py - y_min) / max(1.0, y_max - y_min)
        wave = (1.0 - uy) * 0.72 + (1.0 - ux) * 0.28
        ripple = 0.04 * math.sin(ux * 9.0 + uy * 7.0)
        sdelay[i] = float(np.clip(wave + ripple, 0.0, 1.0))

    print(f"Sampled Doll (0-deg coverage halftone hex, pitch={hex_pitch:.2f}px): total={N_target}, "
          f"crimson={(scol==0).sum()}, gold={(scol==1).sum()}, blue={(scol==2).sum()}")
    return sx, sy, sz, sr, sshade, scol, sdelay


def snake_sort_indices(xs, ys, strips=14):
    """Coherent 2D space-filling snake sort so nearby dots travel together like silk."""
    n = len(xs)
    if n == 0:
        return np.array([], dtype=np.int32)
    x_min, x_max = xs.min(), xs.max()
    span = max(1e-5, x_max - x_min)
    bins = np.clip(((xs - x_min) / span * strips).astype(np.int32), 0, strips - 1)
    # Snake y direction on alternating strips
    y_key = np.where(bins % 2 == 0, ys, -ys)
    return np.lexsort((y_key, bins))


def pair_to_estuary(ex, ey, ekind, campuses, sx, sy, sz, sr, sshade, scol, sdelay):
    """Unified intermingled pairing (ZERO color ghettos, ZERO rigid snake-strip herds!).
    Every crimson, gold, and sky-blue petal is free to drift anywhere across Shanghai
    so mid-flight blooms into one unified, mingling tricolor blossom storm.
    """
    N = len(ex)
    rng = np.random.default_rng(202612)

    # Purely global shuffled pairing with subtle smooth radial-distance affinity (25%)
    # so there are NO color clumps, NO strip seams, and natural organic travel spans.
    d_rad = np.hypot(sx, sy)
    e_rad = np.hypot(ex, ey)
    d_norm = d_rad / (d_rad.max() + 1e-5)
    e_norm = e_rad / (e_rad.max() + 1e-5)

    # Strong stochastic mixing (0.85 random + 0.15 soft radial) completely breaks any visible bundles!
    d_ord = np.argsort(0.15 * d_norm + 0.85 * rng.random(N))
    e_ord = np.argsort(0.15 * e_norm + 0.85 * rng.random(N))

    out = np.zeros((N, 7), dtype=np.float32)  # sx, sy, sz, sr, sshade, scol, sdelay
    out[e_ord, 0] = sx[d_ord]
    out[e_ord, 1] = sy[d_ord]
    out[e_ord, 2] = sz[d_ord]
    out[e_ord, 3] = sr[d_ord]
    out[e_ord, 4] = sshade[d_ord]
    out[e_ord, 5] = scol[d_ord]
    out[e_ord, 6] = sdelay[d_ord]
    return out


def write_doll_bin(out):
    N = len(out)
    buf = bytearray(N * 8)
    for i in range(N):
        sx, sy, sz, sr, sh, col, delay = out[i]
        sx10 = int(max(-32767, min(32767, round(sx * 10.0))))
        sy10 = int(max(-32767, min(32767, round(sy * 10.0))))
        sz8 = int(max(0, min(255, round(sz / 68.0 * 255.0))))
        sr8 = int(max(0, min(255, round(sr * 255.0))))
        sh8 = int(max(0, min(255, round((sh - 0.55) / 0.65 * 255.0))))
        d6 = int(max(0, min(63, round(delay * 63.0))))
        pack = (int(col) & 3) | (d6 << 2)
        struct.pack_into("<hhBBBB", buf, i * 8, sx10, sy10, sz8, sr8, sh8, pack)
    with open(DOLL_BIN, "wb") as f:
        f.write(buf)
    print(f"Wrote {DOLL_BIN}: {len(buf):,} bytes ({N} dots)")


def main():
    meta, S, hw, hh, ex, ey, ekind, campuses = load_estuary()
    cls, W, H = segment_doll()
    sx, sy, sz, sr, sshade, scol, sdelay = sample_doll_points(cls, W, H, len(ex), S, hh)
    out = pair_to_estuary(ex, ey, ekind, campuses, sx, sy, sz, sr, sshade, scol, sdelay)
    write_doll_bin(out)


if __name__ == "__main__":
    main()
