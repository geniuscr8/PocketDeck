#!/usr/bin/env python3
"""PocketDeck icon: gradient rounded tile + deck card + phone glyph."""
import math, struct, zlib, pathlib

S = 128
def span(y, y0, y1, x0, x1, r):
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

def blend(row, a, b, color, alpha):
    a = max(0, int(math.ceil(a))); b = min(len(row) // 4, int(math.floor(b)))
    for x in range(a, b):
        o = x * 4
        if row[o+3] == 0:
            row[o:o+4] = bytes(color[:3]) + bytes([int(alpha * 255)])
        else:
            for c in range(3):
                row[o+c] = int(row[o+c] * (1 - alpha) + color[c] * alpha)
            row[o+3] = 255

def lerp(c1, c2, t):
    return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3)) + (255,)

TOP = (47, 107, 255, 255); BOT = (124, 58, 237, 255)
raw = bytearray()
for y in range(S):
    row = bytearray(S * 4)
    g = lerp(TOP, BOT, y / (S - 1))
    x0, x1 = span(y, 0, S, 0, S, 28)
    fill(row, x0, x1, g)
    # deck card behind phone (translucent white)
    if 20 <= y < 84:
        cx0, cx1 = span(y, 20, 84, 16, 76, 10)
        blend(row, cx0, cx1, (255, 255, 255), 0.38)
        # card lines
        if y in (34, 35, 46, 47, 58, 59):
            blend(row, cx0 + 8, cx1 - 14, (255, 255, 255), 0.85)
    # phone body
    if 16 <= y < 112:
        px0, px1 = span(y, 16, 112, 52, 104, 12)
        fill(row, px0, px1, (15, 23, 42, 255))
        # screen
        if 22 <= y < 104:
            sx0, sx1 = span(y, 22, 104, 57, 99, 8)
            fill(row, sx0, sx1, lerp((219, 234, 254, 255), (147, 197, 253, 255), (y - 22) / 82))
            # dynamic island
            if 26 <= y < 34:
                fill(row, 70, 86, (15, 23, 42, 255))
            # app dots 2x3
            dots = [(63, 40, (37, 99, 235, 255)), (80, 40, (22, 163, 74, 255)),
                    (63, 58, (245, 158, 11, 255)), (80, 58, (236, 72, 153, 255)),
                    (63, 76, (124, 58, 237, 255)), (80, 76, (14, 165, 233, 255))]
            for (dx, dy, col) in dots:
                if dy <= y < dy + 12:
                    fill(row, dx, dx + 12, col)
            # home bar
            if 96 <= y < 100:
                fill(row, 69, 87, (15, 23, 42, 255))
    raw.append(0); raw.extend(row)

comp = zlib.compress(bytes(raw), 6)
def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xffffffff)
png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", S, S, 8, 6, 0, 0, 0)) + chunk(b"IDAT", comp) + chunk(b"IEND", b"")
out = pathlib.Path("/data/user/0/com.oc.ide/files/usr/tmp/pocketdeck-icon-128.png")
out.write_bytes(png)
print("wrote", out, len(png), "bytes")
