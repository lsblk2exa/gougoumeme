#!/usr/bin/env python3
"""Génère le logo pixel art de gougou (SVG + PNG + favicon).

Usage : python3 design/logo.py            -> écrit dans app/public/logo/ et app/public/favicon.ico
        python3 design/logo.py --preview  -> écrit aussi un aperçu dans /tmp/gougou-logo-preview.png
Tout est dessiné ici en ASCII : modifier les grilles puis relancer.
"""
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'app', 'public', 'logo')

# palette du site (style.css)
PAL = {
    'O': '#3b2a73',  # contour (encre)
    'V': '#6a5cf0',  # bleu-violet (bord des fenêtres)
    'P': '#ff8fe0',  # rose
    'L': '#ffc8f1',  # rose clair
    'W': '#ffffff',
    'B': '#ff5fb8',  # joues
    'C': '#8ff0ff',  # cyan
    'G': '#7cff4f',  # vert néon
    'K': '#0b0b0f',
}

# ---------- mascotte : petite boule rose à oreilles de chat (16 x 16) ----------
MASCOT = """
................
..OO........OO..
.OPLO......OLPO.
.OPPPOOOOOOPPPO.
.OPPPPPPPPPPPPO.
OPWLPPPPPPPPPPPO
OPLPOWPPPPOWPPPO
OPPPOOPPPPOOPPPO
OPPPOOPPPPOOPPPO
OPBBPPPPPPPPBBPO
OPPPPPOPPOPPPPPO
OPPPPPPOOPPPPPPO
.OPPPPPPPPPPPPO.
.OPPPPPPPPPPPPO.
..OOPPPPPPPPOO..
....OOOOOOOO....
"""

# ---------- lettres (x-height 6, jambage de 3) ----------
GLYPHS = {
    'g': """
.#####
##..##
##..##
##..##
##..##
.#####
....##
##..##
.####.
""",
    'o': """
.####.
##..##
##..##
##..##
##..##
.####.
""",
    'u': """
##..##
##..##
##..##
##..##
##..##
.#####
""",
}


def grid(art):
    rows = [r for r in art.strip('\n').split('\n')]
    w = max(len(r) for r in rows)
    return [r.ljust(w, '.') for r in rows]


def wordmark(text, gap=2):
    """Lettres blanches -> rose (dégradé par lignes), contour violet, ombre rose puis cyan."""
    glyphs = [grid(GLYPHS[c]) for c in text]
    xh = 6
    h = max(len(g) for g in glyphs)
    w = sum(len(g[0]) for g in glyphs) + gap * (len(glyphs) - 1)
    fill = set()
    x = 0
    for g in glyphs:
        for y, row in enumerate(g):
            for i, ch in enumerate(row):
                if ch == '#':
                    fill.add((x + i, y))
        x += len(g[0]) + gap
    m = 1  # marge pour le contour
    fill = {(a + m, b + m) for a, b in fill}
    outline = set()
    for a, b in fill:
        for da in (-1, 0, 1):
            for db in (-1, 0, 1):
                q = (a + da, b + db)
                if q not in fill:
                    outline.add(q)
    shape = fill | outline
    W, H = w + 2 * m + 2, h + 2 * m + 2
    px = {}
    for a, b in shape:  # ombres portées dures (comme les text-shadow du site)
        px[(a + 2, b + 2)] = 'C'
    for a, b in shape:
        px[(a + 1, b + 1)] = 'P'
    for q in outline:
        px[q] = 'O'
    for a, b in fill:
        row = b - m
        px[(a, b)] = 'W' if row < 2 else ('L' if row < 3 else 'P')
    return W, H, px


def art_pixels(art):
    g = grid(art)
    return len(g[0]), len(g), {(x, y): ch for y, row in enumerate(g) for x, ch in enumerate(row) if ch != '.'}


def combine(parts, gap):
    """Place des blocs de pixels côte à côte, centrés verticalement."""
    H = max(p[1] for p in parts)
    W = sum(p[0] for p in parts) + gap * (len(parts) - 1)
    out = {}
    x = 0
    for w, h, px in parts:
        dy = (H - h) // 2
        for (a, b), c in px.items():
            out[(a + x, b + dy)] = c
        x += w + gap
    return W, H, out


def to_svg(W, H, px, scale=1, bg=None):
    rects = []
    # regroupe les pixels identiques par lignes pour un SVG léger
    for y in range(H):
        x = 0
        while x < W:
            c = px.get((x, y))
            if not c:
                x += 1
                continue
            x2 = x
            while px.get((x2 + 1, y)) == c:
                x2 += 1
            rects.append(f'<rect x="{x}" y="{y}" width="{x2 - x + 1}" height="1" fill="{PAL[c]}"/>')
            x = x2 + 1
    back = f'<rect width="{W}" height="{H}" fill="{bg}"/>' if bg else ''
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W * scale}" height="{H * scale}" '
        f'shape-rendering="crispEdges">{back}{"".join(rects)}</svg>\n'
    )


def to_png(W, H, px, scale, bg=None, pad=0):
    im = Image.new('RGBA', ((W + 2 * pad) * scale, (H + 2 * pad) * scale), bg or (0, 0, 0, 0))
    for (x, y), c in px.items():
        col = PAL[c]
        rgb = tuple(int(col[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
        for i in range(scale):
            for j in range(scale):
                im.putpixel(((x + pad) * scale + i, (y + pad) * scale + j), rgb)
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    mascot = art_pixels(MASCOT)
    word = wordmark('gougou')
    full = combine([mascot, word], gap=3)

    with open(os.path.join(OUT, 'logo.svg'), 'w') as f:
        f.write(to_svg(*full, scale=3))
    with open(os.path.join(OUT, 'mascot.svg'), 'w') as f:
        f.write(to_svg(*mascot, scale=4))
    # favicon : mascotte sur une petite fenêtre rose
    fav = {(x + 1, y + 1): c for (x, y), c in mascot[2].items()}
    tile = (18, 18, fav)
    with open(os.path.join(OUT, 'favicon.svg'), 'w') as f:
        f.write(to_svg(*tile, scale=2, bg=PAL['L']))
    # PNG aux tailles exactes (multiples entiers : pas de flou sur le pixel art)
    to_png(*mascot, scale=2, bg=PAL['L']).save(os.path.join(OUT, 'favicon-32.png'))
    to_png(*mascot, scale=10, bg=PAL['L'], pad=1).save(os.path.join(OUT, 'apple-touch-icon.png'))  # 180 px
    sizes = [to_png(*mascot, scale=k, bg=PAL['L']) for k in (1, 2, 3)]  # 16, 32, 48
    sizes[2].save(os.path.join(ROOT, 'app', 'public', 'favicon.ico'), format='ICO', sizes=[(16, 16), (32, 32), (48, 48)], append_images=sizes[:2])
    to_png(*full, scale=6).save(os.path.join(OUT, 'logo.png'))

    if '--preview' in sys.argv:
        big = to_png(*full, scale=8)
        prev = Image.new('RGBA', (big.width + 80, big.height * 2 + 120), '#a59bb0')
        dark = Image.new('RGBA', (big.width + 40, big.height + 40), '#0b0b0f')
        prev.paste(dark, (20, 20))
        prev.alpha_composite(big, (40, 40))
        light = Image.new('RGBA', (big.width + 40, big.height + 40), '#ffe6fa')
        prev.paste(light, (20, big.height + 80))
        prev.alpha_composite(big, (40, big.height + 100))
        prev.save('/tmp/gougou-logo-preview.png')
        print('aperçu : /tmp/gougou-logo-preview.png', full[0], 'x', full[1], 'pixels')


if __name__ == '__main__':
    main()
