#!/usr/bin/env python3
"""Logo de gougou : python3 design/logo.py [--preview] (Pillow + CairoSVG)."""
import os
import sys
import tempfile
from io import BytesIO

from PIL import Image, ImageDraw, ImageFilter

from elfe import GREY, INK, PAPER, PINK, SILVER, SKIN, portrait

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'app', 'public', 'logo')
PAL = {'K': INK, 'W': PAPER, 'S': SILVER, 'G': GREY, 'F': SKIN, 'P': PINK}

# Le visage est agrandi par rapport au buste à l'encre. L'oreille dépasse
# de la silhouette ; la diagonale des yeux reprend la tête inclinée.
MASCOT = """
................................
...........WWWWWWWW.............
.........WWWWWWWWWWWW...........
.......WWWWWSSWWWWWWWW..........
......WWWWSKWWWWWWWWWWW.........
.....WWWWSKSKKWWWWWWSWWW........
....WWWWSKGFFSKKSWWWWKWW........
.WWWWWWSKFSFFFFFGKKWWWKWW.......
..SSWWSKGFFFFFFGGFFKKWWKW....WW.
..WWWWKSSSGGFFFFFFFFKSWK.WWWWW..
.WWSWWKFGGFFFFFGKKKKKWWKWWSSG...
.WWKWSKFFFFFFFKKKKKKKWWKWGSG....
..WWSKFFKKKFFFKGWKWWKWWKSGG.....
.WWSKFGKKKKFFFSKGFFFKWWKPP......
.WWKKKKGKWSFFGFFFFFFKWWKPKW.....
.WSKFKGSWWFGFKFFFFFFKWWKWKW.....
..WKFSFFFFFFFFFFFFFSKWWKWKWW....
..WSKFFFFFFFKKGFFFFSKWWKWKKW....
.WWWKFFFFFFKWFFFFFFSWWSWKKWW....
.WSW.KSFFFFFFFFFFFFKWWSWWWW.....
.SW..WKSFFFFFFFFFFKWWSWWSWW.....
WW....WKKGFFFFFFSKKWSWWKSWW.....
W.......WKKSSSSSKSKWSWWWWWW.....
...WW..KKSWKKKKKGSKWSWWSKWW.....
...W.KKKKWWKGGGSSSKWSSWWKWWW....
....KKKKKSWWKKKKKKKWWSWWWKWW....
...KKKKKWWSKKKKKKKKSWKWSWWSW....
..KKKKKWWSKKKGKKKKKKWKKWWWKW....
.KPKKKWWKKKKKKKGKKKKKKKKSWWW....
KKKKWSKKKKKKKKKKKGKKKWWKKKKWW...
KKKKWKKKKKKKKKKKKKKKKKWKKKKKWK..
KKKKKKKKKKKKKKKKKKKKKKKKKKKPKK..
"""

# À 16 px : une seule ligne par paupière et un pixel rose pour le bijou.
MINI = """
.....WWWW.......
...WWWWWWWW.....
..WWWKSWWWW..W..
.WWSKFGKGWSW....
WWKGFFFFSKWW..WW
WWKFSGGKKKWWWWG.
WSFGFFFKWFKWGS..
WKKKKKFFFSKWPW..
WKGKWFGFSFKWKW..
WWKFFFFFFSKWKW..
.WKFFGKKFSKWKW..
W..KSFFFFKWWWW..
....KKFSKKSW.W..
.P..WKKKGKWW.WW.
..WW......KWW.W.
..W.........SW..
"""

# Les biseaux font partie des lettres. Chaque point est transparent.
GLYPHS = {
    'g': """
..WWWWWWWWS
.WWWWWWWWWS
WWWWSSSWWWS
WWWS...WWWS
WWWS...WWWS
WWWG...WWWG
WFFG...WFFG
WSSG...WSSG
SSSG...SSSG
GSSSSSSSSSG
.GSSSSSSSSG
..GGGGGSSSG
.......SSSG
.......SSSG
SSSS...SSSG
WFFFFFFFFFG
.GFFFFFFFG.
..GGGGGGG..
""",
    'o': """
..WWWWWWS..
.WWWWWWWWS.
WWWWSSSWWWS
WWWS...WWWS
WWWS...WWWS
WWWG...WWWG
WFFG...WFFG
WSSG...WSSG
SSSG...SSSG
GSSSSSSSSSG
.GSSSSSSSG.
..GGGGGGG..
""",
    'u': """
WWWS...WWWS
WWWS...WWWS
WWWS...WWWS
WWWS...WWWS
WWWS...WWWS
WWWG...WWWG
WFFG...WFFG
WSSG...WSSG
SSSG...SSSG
GSSSSSSSSSG
.GSSSSSSSSG
..GGGGGGGGG
""",
}


def wordmark():
    """Lettres blanches biseautées, contour encre et ombre rose."""
    fill = {}
    x = 2
    for letter in 'gougou':
        width, _, pixels = art_pixels(GLYPHS[letter])
        for (a, b), color in pixels.items():
            fill[x + a, b + 2] = color
        x += width + 3
    # Épaissir le contour de deux pixels en biseautant les coins.
    shape = {(a + dx, b + dy) for a, b in fill
             for dx in range(-2, 3) for dy in range(-2, 3)
             if abs(dx) + abs(dy) <= 3}
    px = {}
    for offset, color in [(3, 'P'), (1, 'G'), (0, 'K')]:
        for a, b in shape:
            px[a + offset, b + offset] = color
    px.update(fill)
    # Deux reflets, sur le premier o et le dernier u.
    for a, b in [(17, 2), (81, 13)]:
        for i in range(-2, 3):
            px[a + i, b] = px[a, b + i] = 'P' if abs(i) == 2 else 'W'
    return max(a for a, b in px) + 1, max(b for a, b in px) + 1, px


def art_pixels(art):
    g = art.strip().splitlines()
    if any(len(row) != len(g[0]) for row in g):
        raise ValueError('Grille de pixels irrégulière')
    return len(g[0]), len(g), {(x, y): ch for y, row in enumerate(g) for x, ch in enumerate(row) if ch != '.'}


def bust():
    """Détourer le buste à l'encre pour les fonds clairs du jeu."""
    w, h, pixels = art_pixels(MASCOT)
    outline = {(x + dx, y + dy): 'K' for x, y in pixels
               for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
               if 0 <= x + dx < w and 0 <= y + dy < h}
    return w, h, {**outline, **pixels}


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
    # Un seul tracé par couleur, un rectangle par suite de pixels contigus.
    paths = {}
    for y in range(H):
        x = 0
        while x < W:
            c = px.get((x, y))
            if not c:
                x += 1
                continue
            end = x + 1
            while px.get((end, y)) == c:
                end += 1
            paths.setdefault(c, []).append(f'M{x} {y}h{end - x}v1H{x}z')
            x = end
    back = f'<rect width="{W}" height="{H}" fill="{bg}"/>' if bg else ''
    art = ''.join(f'<path fill="{PAL[c]}" d="{"".join(runs)}"/>\n' for c, runs in paths.items())
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W * scale}" height="{H * scale}" '
        f'shape-rendering="crispEdges">\n{back}{art}</svg>\n'
    )


def to_png(W, H, px, scale, bg=None):
    im = Image.new('RGBA', (W, H), bg or (0, 0, 0, 0))
    draw = ImageDraw.Draw(im)
    for (x, y), c in px.items():
        draw.point((x, y), PAL[c])
    return im.resize((im.width * scale, im.height * scale), Image.Resampling.NEAREST)


def raster(svg, size):
    """Anticrénelage des traits de plume, jamais des grilles de pixels."""
    from cairosvg import svg2png

    data = svg2png(bytestring=svg.encode(), output_width=size * 4, output_height=size * 4)
    return Image.open(BytesIO(data)).convert('RGBA').resize((size, size), Image.Resampling.LANCZOS)


def preview(full, icons, apple, drawing):
    """Tailles d'affichage, favicon à 1:1 et détails à la loupe."""
    sheet = Image.new('RGBA', (1120, 780), '#ffe4f5')
    sheet.paste('#17132b', (0, 0, sheet.width, 508))
    sheet.alpha_composite(raster(drawing, 464), (22, 22))
    for scale, y in [(4, 30), (2, 188), (1, 287)]:
        sheet.alpha_composite(to_png(*full, scale=scale), (536, y))
    sheet.alpha_composite(apple, (880, 258))
    for x, icon in zip((536, 612, 706), icons):
        sheet.alpha_composite(icon, (x, 400 - icon.height // 2))
    for x, icon in zip((24, 308, 592), icons):
        sheet.alpha_composite(icon.resize((224, 224), Image.Resampling.NEAREST), (x, 532))
    sheet.alpha_composite(to_png(*full, scale=2), (854, 617))
    path = os.path.join(tempfile.gettempdir(), 'gougou-logo-preview.png')
    sheet.save(path)
    print('aperçu :', path, full[0], 'x', full[1], 'pixels')


def main():
    os.makedirs(OUT, exist_ok=True)
    drawing = portrait()
    mascot = bust()
    mini = art_pixels(MINI)
    letters = wordmark()
    full = combine([mascot, letters], gap=4)
    for name, svg in [
        ('mascot', drawing),
        ('wordmark', to_svg(*letters, scale=3)),
        ('logo', to_svg(*full, scale=2)),
        ('mini', to_svg(*mini, bg=INK)),
        ('favicon', to_svg(*mini, bg=INK)),
    ]:
        with open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8') as f:
            f.write(svg)
    to_png(*full, scale=3).save(os.path.join(OUT, 'logo.png'))
    apple = raster(drawing, 180)
    apple.convert('RGB').save(os.path.join(OUT, 'apple-touch-icon.png'))
    # Fournir les trois rasters exacts pour éviter le lissage par Pillow.
    # Resserrer le cadre à 48 px sans couper la pointe de l'oreille.
    closeup = raster(portrait('72 22 695 695'), 48).filter(ImageFilter.UnsharpMask(1, 85, 3))
    icons = [to_png(*mini, scale=1, bg=INK), to_png(*mascot, scale=1, bg=INK), closeup]
    icons[1].save(os.path.join(OUT, 'favicon-32.png'))
    icons[2].save(os.path.join(ROOT, 'app', 'public', 'favicon.ico'), format='ICO',
                  sizes=[icon.size for icon in icons], append_images=icons[:2])
    if '--preview' in sys.argv:
        preview(full, icons, apple, drawing)


if __name__ == '__main__':
    main()
