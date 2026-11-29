#!/usr/bin/env python3
"""Gera build/icon.png (1024x1024) e build/icon.icns a partir de pixel art 16x16.
Usa só a biblioteca padrão + sips/iconutil do macOS."""
import os
import shutil
import struct
import subprocess
import zlib

ART = [
    "..kkkkkkkkkkkk..",
    ".kkkkkkkkkkkkkk.",
    "kkkrrooyyggcckkk",
    "kkkrrooyyggcckkk",
    "kkkppmmmmmmookkk",
    "kkkppmmllmmookkk",
    "kkkbbmllllmrrkkk",
    "kkkbbmlwwlmrrkkk",
    "kkkccmlwwlmppkkk",
    "kkkccmllllmppkkk",
    "kkkggmmllmmbbkkk",
    "kkkggmmmmmmbbkkk",
    "kkkyymmmmmmcckkk",
    "kkkffffffffffkkk",
    ".kkkkkkkkkkkkkk.",
    "..kkkkkkkkkkkk..",
]

COLORS = {
    "k": (20, 14, 46), "r": (255, 77, 109), "o": (255, 159, 28), "y": (255, 210, 63),
    "g": (74, 222, 128), "c": (51, 214, 255), "b": (59, 130, 246), "p": (176, 92, 255),
    "m": (58, 22, 110), "l": (124, 58, 237), "w": (255, 236, 160), "f": (200, 200, 220),
}
BLOCKS = set("roygcbpf")

SIZE, PX = 1024, 56
MARGIN = (SIZE - 16 * PX) // 2
BEVEL = 7


def mix(c, t, p):
    return tuple(round(a + (b - a) * p) for a, b in zip(c, t))


def pixel(x, y):
    gx, gy = (x - MARGIN) // PX, (y - MARGIN) // PX
    if not (0 <= gx < 16 and 0 <= gy < 16):
        return (0, 0, 0, 0)
    ch = ART[gy][gx]
    if ch == ".":
        return (0, 0, 0, 0)
    c = COLORS[ch]
    lx, ly = (x - MARGIN) % PX, (y - MARGIN) % PX
    if ch in BLOCKS:
        if lx < BEVEL or ly < BEVEL:
            c = mix(c, (255, 255, 255), 0.4)
        elif lx >= PX - BEVEL or ly >= PX - BEVEL:
            c = mix(c, (0, 0, 0), 0.35)
    return (*c, 255)


def write_png(path):
    raw = bytearray()
    for y in range(SIZE):
        raw.append(0)
        for x in range(SIZE):
            raw.extend(pixel(x, y))

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", SIZE, SIZE, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    build = os.path.join(root, "build")
    os.makedirs(build, exist_ok=True)
    png = os.path.join(build, "icon.png")
    write_png(png)
    print("ok:", png)

    if shutil.which("iconutil") and shutil.which("sips"):
        iconset = os.path.join(build, "icon.iconset")
        os.makedirs(iconset, exist_ok=True)
        for s in (16, 32, 128, 256, 512):
            for scale in (1, 2):
                name = f"icon_{s}x{s}{'@2x' if scale == 2 else ''}.png"
                px = s * scale
                subprocess.run(["sips", "-z", str(px), str(px), png, "--out", os.path.join(iconset, name)],
                               check=True, capture_output=True)
        subprocess.run(["iconutil", "-c", "icns", iconset, "-o", os.path.join(build, "icon.icns")], check=True)
        shutil.rmtree(iconset)
        print("ok:", os.path.join(build, "icon.icns"))


if __name__ == "__main__":
    main()
