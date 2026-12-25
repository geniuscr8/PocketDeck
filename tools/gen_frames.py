#!/usr/bin/env python3
"""Generate local device.png frames for profiles whose frames were cloud-delivered."""
import json, math, os, struct, sys, zlib, shutil
from pathlib import Path

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else "/storage/emulated/0/Documents/x/mobileFirstExtension")
TMP = Path(os.environ.get("PREFIX", "/data/user/0/com.oc.ide/files/usr")) / "tmp"
spec = {d["slug"]: d for d in json.loads((TMP / "spec-catalog.json").read_text())}
ui = json.loads((TMP / "ui-catalog.json").read_text())
locked = [k for k, v in ui.items() if v.get("locked")]
spec_ci = {k.lower(): k for k in spec}
assets = ROOT / "assets" / "devices"

def clamp(v, lo, hi): return max(lo, min(hi, v))
def fmt(n):
    n = round(float(n), 1)
    return str(int(n)) if n == int(n) else str(n)

def rr_path(x, y, w, h, r):
    k = r * 0.5523
    return (f"M{fmt(x+r)} {fmt(y)}H{fmt(x+w-r)}C{fmt(x+w-r+k)} {fmt(y)} {fmt(x+w)} {fmt(y+k)} {fmt(x+w)} {fmt(y+r)}"
            f"V{fmt(y+h-r)}C{fmt(x+w)} {fmt(y+h-k)} {fmt(x+w-r+k)} {fmt(y+h)} {fmt(x+w-r)} {fmt(y+h)}"
            f"H{fmt(x+r)}C{fmt(x+k)} {fmt(y+h)} {fmt(x)} {fmt(y+h-k)} {fmt(x)} {fmt(y+h-r)}"
            f"V{fmt(y+r)}C{fmt(x)} {fmt(y+k)} {fmt(x+k)} {fmt(y)} {fmt(x+r)} {fmt(y)}Z")

def circle_path(cx, cy, r):
    k = r * 0.5523
    return (f"M{fmt(cx-r)} {fmt(cy)}C{fmt(cx-r)} {fmt(cy-k)} {fmt(cx-k)} {fmt(cy-r)} {fmt(cx)} {fmt(cy-r)}"
            f"C{fmt(cx+k)} {fmt(cy-r)} {fmt(cx+r)} {fmt(cy-k)} {fmt(cx+r)} {fmt(cy)}"
            f"C{fmt(cx+r)} {fmt(cy+k)} {fmt(cx+k)} {fmt(cy+r)} {fmt(cx)} {fmt(cy+r)}"
            f"C{fmt(cx-k)} {fmt(cy+r)} {fmt(cx-r)} {fmt(cy+k)} {fmt(cx-r)} {fmt(cy)}Z")

def classify(slug, s, u):
    cat = (s or {}).get("category") or u.get("ui_category") or "smartphone"
    low = slug.lower()
    if any(w in low for w in ("macbook", "chromebook", "thinkpad", "latitude", "omnibook")):
        return "laptop"
    if any(w in low for w in ("imac", "studio-display", "smart-tv", "the-frame", "monitor")):
        return "display"
    if cat == "tablet":
        return "tablet"
    if cat == "computer":
        return "display"
    if cat == "smartphone":
        return "phone"
    return "other"

import statistics
_donor_lists = {}
for _slug, _u in ui.items():
    if _u.get("locked"): continue
    _vp = _u.get("viewport") or {}
    _paths = ((_vp.get("paths") or {}).get("portrait") or "")
    if not _paths or not _vp.get("left"): continue
    _spec = spec.get(_slug) or {}
    _vw = (_spec.get("viewport") or {}).get("width")
    if not _vw: continue
    _brand = _slug.split("-")[0]; _cat = _u.get("ui_category")
    for _key in ((_brand, _cat), (None, _cat)):
        _g = _donor_lists.setdefault(_key, {"left": [], "top": [], "w": []})
        _g["left"].append(_vp["left"]); _g["top"].append(_vp["top"]); _g["w"].append(_vw)
def _donor_insets(brand, cat, vw):
    # Donor left/top from unlocked siblings in the same brand+category
    # (fallback: same category), scaled by viewport width ratio.
    for _key in ((brand, cat), (None, cat)):
        _g = _donor_lists.get(_key)
        if _g and _g["left"]:
            _scale = max(0.6, min(1.6, vw / statistics.median(_g["w"])))
            return (max(4, round(statistics.median(_g["left"]) * _scale)),
                    max(4, round(statistics.median(_g["top"]) * _scale)))
    return None

def geometry(cls, vw, vh, slug):
    cat = {"phone": "smartphone", "tablet": "tablet", "laptop": "computer", "display": "computer", "other": "others"}[cls]
    brand = slug.split("-")[0]
    # Donor insets are only trusted for phone/tablet siblings, whose catalog
    # geometry is consistent; computers/TVs keep the heuristic bezels.
    donor = _donor_insets(brand, cat, vw) if cls in ("phone", "tablet") else None
    if cls == "phone":
        if donor: L, T = donor
        else: L = clamp(round(vw * 0.05), 10, 22); T = clamp(round(L * 0.85), 10, 20)
        r = clamp(round(vw * 0.13), 16, 58) if "duo" not in slug and "fold" not in slug else clamp(round(vw * 0.07), 12, 30)
        return L, T, T, r
    if cls == "tablet":
        if donor: L, T = donor
        else: L = clamp(round(vw * 0.065), 18, 56); T = L
        return L, T, T, clamp(round(vw * 0.025), 10, 22)
    if cls == "laptop":
        L = clamp(round(vw * 0.04), 20, 64); T = clamp(round(vh * 0.045), 12, 40)
        return L, T, T + clamp(round(vh * 0.07), 18, 70), clamp(round(vw * 0.008), 4, 12)
    if cls == "display":
        L = clamp(round(vw * 0.025), 14, 48); T = clamp(round(vh * 0.04), 12, 36)
        return L, T, T, clamp(round(vw * 0.006), 3, 10)
    L = clamp(round(vw * 0.055), 12, 28); T = clamp(round(L * 1.1), 14, 30)
    return L, T, T, clamp(round(vw * 0.04), 8, 18)

BODY = {"phone": (16, 16, 22, 255), "tablet": (23, 24, 28, 255), "laptop": (17, 17, 20, 255),
        "display": (8, 8, 10, 255), "other": (38, 43, 51, 255)}
EDGE = {"phone": (58, 58, 72, 255), "tablet": (74, 78, 88, 255), "laptop": (70, 72, 80, 255),
        "display": (46, 46, 52, 255), "other": (96, 104, 116, 255)}
CLEAR = (0, 0, 0, 0)
BLACK = (2, 2, 4, 255)
DECK1 = (150, 157, 168, 255); DECK2 = (104, 110, 120, 255)

def span(y, y0, y1, x0, x1, r):
    """x span of rounded rect row y (floats ok)."""
    inset = 0.0
    if r > 0:
        if y < y0 + r:
            d = y0 + r - y
            inset = r - math.sqrt(max(0.0, r * r - d * d))
        elif y > y1 - r:
            d = y - (y1 - r)
            inset = r - math.sqrt(max(0.0, r * r - d * d))
    return x0 + inset, x1 - inset

def fill(row, a, b, color):
    a = max(0, int(math.ceil(a))); b = min(len(row) // 4, int(math.floor(b)))
    if b <= a: return
    row[a*4:b*4] = bytes(color) * (b - a)

def gen_png(slug, s, cls, L, T, B, rs, notch):
    vw = int(s["viewport"]["width"]); vh = int(s["viewport"]["height"])
    SS = 2 if vw <= 900 else 1
    Wc, Hc = vw + 2 * L, vh + T + B
    W, H = Wc * SS, Hc * SS
    body = BODY[cls]; edge = EDGE[cls]
    R_out = (rs + max(L, T)) * SS
    hx0, hy0, hx1, hy1 = L * SS, T * SS, (L + vw) * SS, (T + vh) * SS
    rr = rs * SS
    raw = bytearray()
    deck_y0 = (T + vh) * SS
    for y in range(H):
        row = bytearray(W * 4)
        bx0, bx1 = span(y, 0, H, 0, W, R_out)
        fill(row, bx0, bx1, body)
        # edge highlight: 2px inner/outer lines
        fill(row, bx0, bx0 + 2 * SS, edge); fill(row, bx1 - 2 * SS, bx1, edge)
        if hy0 <= y < hy1:
            hx0r, hx1r = span(y, hy0, hy1, hx0, hx1, rr)
            fill(row, hx0r, hx1r, CLEAR)
            # camera furniture inside the hole
            if cls == "phone":
                if notch:
                    iw = vw * 0.30 * SS; ih = max(26, vw * 0.075) * SS
                    ix0 = (vw * SS) / 2 - iw / 2 + hx0; iy0 = hy0 + 11 * SS; iy1 = iy0 + ih
                    if iy0 <= y < iy1:
                        sx0, sx1 = span(y, iy0, iy1, ix0, ix0 + iw, ih / 2)
                        fill(row, max(sx0, hx0r), min(sx1, hx1r), BLACK)
                else:
                    cx = hx0 + vw * SS / 2; cy = hy0 + 17 * SS; rad = max(8, vw * 0.026) * SS
                    dy = y - cy
                    if abs(dy) <= rad:
                        dx = math.sqrt(max(0.0, rad * rad - dy * dy))
                        fill(row, cx - dx, cx + dx, BLACK)
                    if abs(dy) <= rad * 0.45:
                        dx = math.sqrt(max(0.0, (rad * 0.45) ** 2 - dy * dy))
                        fill(row, cx - dx, cx + dx, (28, 38, 51, 255))
        if cls == "laptop" and y >= deck_y0:
            p = (y - deck_y0) / max(1, (H - deck_y0))
            grow = p * L * 0.55 * SS
            col = tuple(int(DECK1[i] + (DECK2[i] - DECK1[i]) * p) for i in range(3)) + (255,)
            fill(row, grow, W - grow, col)
            scoop_w = vw * 0.16 * SS
            if y < deck_y0 + 10 * SS:
                fill(row, W / 2 - scoop_w / 2, W / 2 + scoop_w / 2, body)
        raw.append(0); raw.extend(row)
    comp = zlib.compress(bytes(raw), 6)
    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xffffffff)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", W, H, 8, 6, 0, 0, 0)) + chunk(b"IDAT", comp) + chunk(b"IEND", b"")
    # paths (viewport coordinate space)
    pr = rr_path(0, 0, vw, vh, rs)
    pl = rr_path(0, 0, vh, vw, rs)
    if notch and cls == "phone":
        iw = vw * 0.30; ih = max(26, vw * 0.075)
        pr += rr_path(vw / 2 - iw / 2, 11, iw, ih, ih / 2)
        pl += circle_path(20, vw / 2, max(8, vw * 0.026))
    elif cls == "phone":
        rad = max(8, vw * 0.026)
        pr += circle_path(vw / 2, 17, rad)
        pl += circle_path(17, vw / 2, rad)
    return png, {"left": L, "top": T, "paths": {"portrait": pr, "landscape": pl}, "size": [W, H]}

meta = {}; skipped = []
for slug in locked:
    s = spec.get(slug) or spec.get(spec_ci.get(slug.lower(), ""), None)
    if not s:
        skipped.append(slug); continue
    u = ui[slug]
    cls = classify(slug, s, u)
    vw = int(s["viewport"]["width"]); vh = int(s["viewport"]["height"])
    L, T, B, rs = geometry(cls, vw, vh, slug)
    png, m = gen_png(slug, s, cls, L, T, B, rs, bool(s.get("notch")))
    d = assets / slug
    if not d.exists():
        # case-variant asset dir may hold terminal-mini.png
        for cand in assets.iterdir():
            if cand.is_dir() and cand.name.lower() == slug.lower():
                d.mkdir(parents=True, exist_ok=True)
                tm = cand / "terminal-mini.png"
                if tm.exists(): shutil.copy(tm, d / "terminal-mini.png")
                break
    d.mkdir(parents=True, exist_ok=True)
    (d / "device.png").write_bytes(png)
    meta[slug] = m
    print(f"{slug}: {cls} vp={vw}x{vh} L={L} T={T} canvas={m['size']}")
(TMP / "frames-meta.json").write_text(json.dumps(meta))
print(f"generated {len(meta)} frames; skipped(no spec): {skipped}")
