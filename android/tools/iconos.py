"""Genera los iconos del lanzador (PNG) a partir de la geometría de app/public/icon.svg, sin dependencias.

Uso: python android/tools/iconos.py   → android/res/mipmap-*/ic_launcher.png e ic_launcher_fg.png
"""
import math
import struct
import zlib
from pathlib import Path

RES = Path(__file__).resolve().parent.parent / 'res'
BG = (0x06, 0x0B, 0x18)
SKY = (0x38, 0xBD, 0xF8)
AMBER = (0xF5, 0x9E, 0x0B)
WHITE = (0xF8, 0xFA, 0xFC)


def shade(u, v, full):
    """Color (r, g, b, a) en el punto (u, v) del lienzo de 64×64 del SVG."""
    col = None
    if full:
        # rectángulo redondeado (rx = 14)
        dx = max(14 - u, 0, u - 50)
        dy = max(14 - v, 0, v - 50)
        if 0 <= u <= 64 and 0 <= v <= 64 and dx * dx + dy * dy <= 14 * 14:
            col = BG
    if (u - 32) ** 2 + (v - 32) ** 2 <= 49:
        col = SKY
    # anillo elíptico rx = 24, ry = 11, girado −25°, grosor 3
    a = math.radians(25)
    x, y = u - 32, v - 32
    xr = x * math.cos(a) - y * math.sin(a)
    yr = x * math.sin(a) + y * math.cos(a)
    for rx, ry in ((25.5, 12.5),):
        outer = (xr / rx) ** 2 + (yr / ry) ** 2 <= 1
        inner = (xr / (rx - 3)) ** 2 + (yr / (ry - 3)) ** 2 <= 1
        if outer and not inner:
            col = AMBER
    if (u - 52) ** 2 + (v - 22) ** 2 <= 16:
        col = WHITE
    return (*col, 255) if col else (0, 0, 0, 0)


def render(size, full):
    # full: icono completo (64 → size). fg: primer plano adaptativo (108 dp con el dibujo en los 66 centrales)
    ss = 4
    rows = []
    for py in range(size):
        row = bytearray([0])
        for px in range(size):
            acc = [0, 0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    fx = (px + (sx + 0.5) / ss) / size
                    fy = (py + (sy + 0.5) / ss) / size
                    if full:
                        u, v = fx * 64, fy * 64
                    else:
                        u, v = fx * 108 - 22, fy * 108 - 22
                    c = shade(u, v, full)
                    for k in range(3):
                        acc[k] += c[k] * c[3]
                    acc[3] += c[3]
            a = acc[3] / (ss * ss)
            if acc[3]:
                row += bytes([round(acc[0] / acc[3]), round(acc[1] / acc[3]), round(acc[2] / acc[3]), round(a)])
            else:
                row += bytes([0, 0, 0, 0])
        rows.append(bytes(row))
    raw = b''.join(rows)

    def chunk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xFFFFFFFF)

    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')


for name, full, fg in (('mdpi', 48, 108), ('hdpi', 72, 162), ('xhdpi', 96, 216), ('xxhdpi', 144, 324), ('xxxhdpi', 192, 432)):
    d = RES / f'mipmap-{name}'
    d.mkdir(parents=True, exist_ok=True)
    (d / 'ic_launcher.png').write_bytes(render(full, True))
    (d / 'ic_launcher_fg.png').write_bytes(render(fg, False))
    print('ok', name)
