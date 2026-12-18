#!/usr/bin/env python3
"""Génère le logo pixel art de gougou (SVG + PNG + favicon).

Usage : python3 design/logo.py            -> écrit dans app/public/logo/ et app/public/favicon.ico
        python3 design/logo.py --preview  -> écrit aussi un aperçu dans $TMPDIR/gougou-logo-preview.png
Tout est dessiné ici en ASCII : modifier les grilles puis relancer.
"""
import os
import sys
import tempfile

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'app', 'public', 'logo')

# Les reflets de la frange et les ombres des lettres partagent les mêmes violets.
PAL = {
    'K': '#140e24', 'H': '#251b38', 'D': '#3e2d60',  # encre et cheveux
    'V': '#7451a4', 'A': '#b68bfa', 'X': '#c293f1',
    'S': '#ffede8', 'T': '#ffc4c9', 'R': '#ff94a7',  # teint et joues
    'M': '#70236c', 'U': '#a344a8',                 # maquillage
    'W': '#fffaff', 'L': '#ffbce6', 'P': '#ff73bc', 'F': '#da388b',
    'G': '#eadbff', 'N': '#ff9bdf', 'B': '#fa53a1',  # lettres
    'O': '#221533', 'J': '#ae61e4', 'E': '#7145c9',
}

# Portrait 32 × 32. Le liseré rose puis lilas détache les cheveux de la barre noire.
MASCOT = """
............LLLLLLLL............
..........LLKKKKKKKKLL..........
..LLLL..LLKKDDHHHHDDKKLL..LLLL..
.LKKKKLLKKDHHHHHHHHHHDKKLLKKKKL.
.LKLLPKKKHHHHHHHHHHHHHHKKKPLLKL.
.LKPPFPKPKHHHDHHHHHHHHKPKPFPPKL.
.LKPFKPLKKDVVAHHDHHDVDKKLPKFPKL.
.LKKKLPFKHVDDDHVDVDHHDHKFPLKKKL.
..LKFPKDDDDHHHHHDHHHHHDDDKPFKL..
..LKKLHDHHHHHHHHHHHHHHHHDHKKKL..
.LKKHWHHHHHKHHHHHHHHKHHHVHAHKKL.
.LKLWWWPHHHKHHHKHHHHKHHHKAHDHKL.
LKHDKLHKKHKKKKKHKKKKHHKKVHAKDHKL
LKVHKPHKTKTTTTTKTTTTKKTTKHHKHVKL
LKDHKPHKMMURRTSSSSTRRUMMKHHKHDKL
LKHKKHHKKKKKKKSSSSKKKKKKKHHKKHKL
LKHKDHKSKKWKKKSSSSKWKKKKSKHDKHKL
LKKKVHKSSKWKDKSSSSKWKDKSSKHVKKKL
.XKKDHKSSKMUPKSSSSKMUPKSSKHDKKX.
.XKKDHKTSSKPLKSSSSKLPKSSTKHDKKX.
.XKKDHKRRRTTTSSSSSSTTTRRRKHDKKX.
.XKKDHKTWTSSSSMMMMSSSSTWTKHDKKX.
.XKHHHKKTTSSSSSUUSSSSSTTKKHHHKX.
XKHDHKKHKKTSSSSSSSSSSTKKHKKHDHKX
XKKHKKHHHDKKTTTTTTTTKKDHHHKKHKKX
.XKKKHDKHHHHKKKKKKKKHHHHKDHKKKX.
..XXXKKKHHHKTSSSSSSTKHHHKKKXXX..
.....XKKKKKKKKKKKKKKKKKKKKX.....
......XKHHKDKLPKKPPKDKHHKX......
.....XKHDHKHKKPPPPKKHKHDHKX.....
......XKKKKKKKKFFKKKKKKKKX......
.......XXXXXXXXXXXXXXXXXX.......
"""

# À 16 px, redessiner les mèches et les yeux plutôt que réduire le portrait.
MINI = """
.....KKKKKK.....
.KKKKHHHHHHKKKK.
KLPKHHHHHHHHKPLK
KPFKDVVDHVDHKFPK
.KHKHHHHHHHHKHK.
.KHWKHHKHHKHHHK.
KKLLLKKTKKTTKHHK
KHDPTTSSSTTTKHHK
KHHKKKKSSKKKKHHK
KHKSWKKSSWKKSKHK
KHKSKPKSSKPKSKHK
KHKRRSSSSSSRRKHK
KHKKTSSMMSSTKKHK
.KHKKTTSSTTKKHK.
..KKKKKKKKKKKK..
....KKKPPKKK....
"""

# Le 48 × 48 de l’ICO reprend ce dessin intermédiaire en double.
SMALL = """
.........KKKKKK.........
..KKK..KKDHHHHDKK..KKK..
.KLLPKKHHHHHHHHHHKKPLLK.
.KPPFPKHHHHHHHHHHKPFPPK.
.KFKLPKDVVAHHDVDDKPLKFK.
..KPPKDVDDHVDDHVVDKPPK..
..KKWHHHHHHHHHHHHKHDKK..
.KHLWLHHKHHKKHHHHVHADHK.
KKDKLHHHKHHKKHHHKHAHKDKK
KHHKPHKKKHKKKKKKHVHAKHHK
KHDKHKTTTKTTTTTTKTKHKDHK
KHKHHKMRRRTSSTRRRMKHHKHK
KHKHKKKKKKSSSSKKKKKKHKHK
KHKHKSKWKKSSSSKWKKSKHKHK
KKKHKSKKUKSSSSKKUKSKHKKK
.KKHKSKUPKSSSSKUPKSKHKK.
.KKHKRRSTSSSSSSTSRRKHKK.
.KHHKTWSSSMMMMSSSWTKHHK.
KHDHKKTTSSSUUSSSTTKKHDHK
KKHKKHKKTTTTTTTTKKHKKHKK
.KKKHHHHKKKKKKKKHHHHKKK.
....KKKKKTSSSSTKKKKK....
.....KHDKKPLLPKKDHK.....
....KKKKKKKFFKKKKKKK....
"""

# Les biseaux font partie des lettres. Chaque point est transparent.
GLYPHS = {
    'g': """
..WWWWWWWWA
.WGGGGGGGGA
WGGGAAAGGGA
WGGA...WGGA
WLLA...WLLA
WLLJ...WLLJ
LNNJ...LNNJ
LPPJ...LPPJ
PPPJ...PPPJ
JPPPPPPPPPJ
.JPPPPPPPPJ
..JJJJJBBBJ
.......BBBJ
.......PPPJ
PPPP...PPPJ
LXXXXXXXXXJ
.JXXXXXXXJ.
..JJJJJJJ..
""",
    'o': """
..WWWWWWA..
.WGGGGGGGA.
WGGGAAAGGGA
WGGA...WGGA
WLLA...WLLA
WLLJ...WLLJ
LNNJ...LNNJ
LPPJ...LPPJ
PPPJ...PPPJ
JPPPPPPPPPJ
.JPPPPPPPJ.
..JJJJJJJ..
""",
    'u': """
WWWA...WWWA
WGGA...WGGA
WGGA...WGGA
WGGA...WGGA
WLLA...WLLA
WLLJ...WLLJ
LNNJ...LNNJ
LPPJ...LPPJ
PPPJ...PPPJ
JPPPPPPPPPJ
.JPPPPPPPPJ
..JJJJJJJJJ
""",
}


def wordmark():
    """Lettres givrées, contour encre et double ombre franche."""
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
    for offset, color in [(3, 'X'), (2, 'E'), (0, 'O')]:
        for a, b in shape:
            px[a + offset, b + offset] = color
    px.update(fill)
    # Deux reflets, sur le premier o et le dernier u.
    for a, b in [(17, 2), (81, 13)]:
        for i in range(-2, 3):
            px[a + i, b] = px[a, b + i] = 'L' if abs(i) == 2 else 'W'
    return max(a for a, b in px) + 1, max(b for a, b in px) + 1, px


def art_pixels(art):
    g = art.strip().splitlines()
    if any(len(row) != len(g[0]) for row in g):
        raise ValueError('Grille de pixels irrégulière')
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


def to_png(W, H, px, scale, bg=None, pad=0):
    im = Image.new('RGBA', (W + 2 * pad, H + 2 * pad), bg or (0, 0, 0, 0))
    draw = ImageDraw.Draw(im)
    for (x, y), c in px.items():
        draw.point((x + pad, y + pad), PAL[c])
    return im.resize((im.width * scale, im.height * scale), Image.Resampling.NEAREST)


def preview(full, icons, apple):
    """Tailles d'affichage, favicon à 1:1 et détails à la loupe."""
    sheet = Image.new('RGBA', (1040, 676), '#ffe4f5')
    sheet.paste('#17132b', (0, 0, sheet.width, 408))
    sheet.alpha_composite(to_png(*full, scale=8), (24, 24))
    for scale, x in [(1, 24), (2, 188), (3, 464)]:
        sheet.alpha_composite(to_png(*full, scale=scale), (x, 344 - scale * 16))
    for icon, x in zip(icons, (862, 898, 950)):
        sheet.alpha_composite(icon, (x, 344 - icon.height // 2))
    for icon, x in [(icons[0], 24), (icons[1], 274), (icons[2], 524)]:
        sheet.alpha_composite(icon.resize((192, 192), Image.Resampling.NEAREST), (x, 446))
    sheet.alpha_composite(apple, (812, 452))
    path = os.path.join(tempfile.gettempdir(), 'gougou-logo-preview.png')
    sheet.save(path)
    print('aperçu :', path, full[0], 'x', full[1], 'pixels')


def main():
    os.makedirs(OUT, exist_ok=True)
    mascot = art_pixels(MASCOT)
    mini = art_pixels(MINI)
    small = art_pixels(SMALL)
    full = combine([mascot, wordmark()], gap=4)
    for name, art, scale, bg in [
        ('logo', full, 2, None),
        ('mascot', mascot, 2, None),
        ('mini', mini, 1, None),
        ('favicon', mini, 1, PAL['L']),
    ]:
        with open(os.path.join(OUT, name + '.svg'), 'w') as f:
            f.write(to_svg(*art, scale=scale, bg=bg))
    to_png(*full, scale=3).save(os.path.join(OUT, 'logo.png'))
    apple = to_png(*mascot, scale=5, bg=PAL['L'], pad=2)
    apple.save(os.path.join(OUT, 'apple-touch-icon.png'))
    # ICO : fournir les trois rasters exacts pour éviter le lissage par Pillow.
    icons = [to_png(*art, scale=k, bg=PAL['L']) for art, k in [(mini, 1), (mascot, 1), (small, 2)]]
    icons[1].save(os.path.join(OUT, 'favicon-32.png'))
    icons[2].save(os.path.join(ROOT, 'app', 'public', 'favicon.ico'), format='ICO',
                  sizes=[icon.size for icon in icons], append_images=icons[:2])
    if '--preview' in sys.argv:
        preview(full, icons, apple)


if __name__ == '__main__':
    main()
