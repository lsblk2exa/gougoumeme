#!/usr/bin/env python3
"""Logo de gougou : python3 design/logo.py [--preview] (Pillow + CairoSVG)."""
import sys
import tempfile
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageChops

from elfe import INK, PAPER, PINK, portrait

PUBLIC = Path(__file__).resolve().parents[1] / 'app' / 'public'
OUT = PUBLIC / 'logo'
NAME = 'lsblk2exa'

# À 16 px, un rang noir sépare la pointe de la calotte. À 32 px, on peut
# ouvrir l’œil et ajourer le pavillon. Les deux grilles se lisent sur noir.
MINI = (
    '....######......',
    '..##########....',
    '.###########....',
    '.##.########...#',
    '.###..###...###.',
    '..####.##.####..',
    '..#...##.####...',
    '..##.###.##.##..',
    '.######.#...##..',
    '#######.#P.###..',
    '..####.##..#.##.',
    '..######.#.#.##.',
    '...###..###.#.##',
    '.......##...#.##',
    '.............#.#',
    '...............#',
)

PROFILE_32 = (
    '...........#########............',
    '........##############..........',
    '......##################........',
    '.....#########.##########.......',
    '....#####.#####..#########......',
    '...#######.######.########......',
    '...########.######..#####.......',
    '..###.#####..######...........##',
    '..###..#####.#######......#####.',
    '..######..###.#####....#######..',
    '..########..#.####..########....',
    '..###..#####..###.#########.....',
    '...#########.####.###..##.......',
    '...####.....#####.##.###.##.....',
    '...##...##.######.####..###.....',
    '...####.#.######......####......',
    '...#####.###.##..PP.###.###.....',
    '...#########.##..PP.###.###.....',
    '..#########.#..##..####.###.....',
    '.#########.##.###.####.#.###....',
    '##########...####.####.#.###....',
    '...######..#####...###.##.##....',
    '...#..##########...###.##.###...',
    '....########..###.####.##.###...',
    '....######.....#####..#.##.##...',
    '.....###..##..####...##.##.###..',
    '.........##.........###..##.##..',
    '........#.............##.##.##..',
    '........................#.##.##.',
    '..........................##.##.',
    '............................#.##',
    '..............................##',
)

# À 48 px, garder la pupille d’un pixel et le filet blanc entre le col
# et la goutte. Une réduction du dessin de la barre les ferme tous les deux.
PROFILE_48 = (
    '................................................',
    '................########........................',
    '.............##############.....................',
    '..........###################...................',
    '.........#######.....##########.................',
    '........####...........###.#####................',
    '.......####......#..#######..###................',
    '......######..#####..######...###...............',
    '.....#########.#############...###..............',
    '.....######.#################...##..............',
    '....########.#################...##.............',
    '....#########.##################.##.............',
    '....#.########.#######.#############............',
    '...##..#######.########..###########........#...',
    '...##...#######.#######...#######.......####....',
    '...##.##..##############...####......######.....',
    '...##.####...###########.........#########......',
    '....#.#######...#########.....##########........',
    '....#.#########..########...####...####.........',
    '....#.####..####..#######..###...#####..........',
    '......#########...#######.###..#####............',
    '......#####......#######.###..####..#...........',
    '......##....###..#######.########..###..........',
    '......#..##.#.#..######...####....####..........',
    '.....#####.###.##.#####...PP.....#####..........',
    '....#######...##.#####...PPPP...###.##..........',
    '...#############.#####.#..PP...####.###.........',
    '..############.##.###.####..##.#####.##.........',
    '....##########.#..##.#####.###.#####.##.........',
    '.....########....#..######.###.#####.##.........',
    '.....##..####......######...##.######.##........',
    '......#########...#######...##.######.##........',
    '.......########.#########...##.####.#.##........',
    '........##################.###.####.#.###.......',
    '........#########.###########.#####.##.##.......',
    '.........#####.....#######....#####.##.##.......',
    '...............#....###......#######.##.##......',
    '.............###............###..###.##.##......',
    '............###............###....###.##.##.....',
    '............##.....................##..#.##.....',
    '...........##.......................##..###.....',
    '...........#............................####....',
    '.........................................###....',
    '..........................................###...',
    '...........................................##...',
    '............................................##..',
    '.............................................#..',
    '................................................',
)


def svg(w, h, art, title=''):
    caption = f'<title>{title}</title>' if title else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
            f'viewBox="0 0 {w} {h}">\n{caption}\n{art}\n</svg>')


def square(size, drawing):
    return svg(size, size, f'<rect width="{size}" height="{size}" fill="{INK}"/>\n{drawing}')


def pixel_icon(rows):
    size = len(rows)
    assert all(len(row) == size and set(row) <= set('.#P') for row in rows)
    art = []
    for mark, color in [('#', PAPER), ('P', PINK)]:
        dots = ''.join(f'M{x} {y}h1v1h-1z' for y, row in enumerate(rows)
                       for x, pixel in enumerate(row) if pixel == mark)
        art.append(f'<path fill="{color}" d="{dots}"/>')
    return square(size, '\n'.join(art))


def head(detail=False):
    """Buste vectoriel : grandes réserves, traits supplémentaires à 180 px."""
    art = []

    def fill(d, color=INK):
        art.append(f'<path fill="{color}" d="{d}"/>')

    def dot(x, y, r, color):
        art.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>')

    # La pointe déborde sur le fond, avec assez d’encre entre les cheveux,
    # le pavillon et le cou pour garder la goutte distincte dès 32 px.
    fill('M8 60C-3 20 24 0 56 0Q91 0 102 36L128 26Q125 39 106 54'
         'L128 128H10L31 99Q16 101 10 82L0 73Z')
    fill('M12 57C0 24 23 3 55 3Q84 2 97 36L74 44L57 26L66 48'
         'Q62 71 48 82L51 62Q47 75 40 77L44 48Q22 45 14 29Z'
         'M85 70L100 56Q103 84 124 126C116 124 100 104 90 84L101 113'
         'L86 97Q82 104 69 105Q85 95 85 70Z', PAPER)
    fill('M22 18L34 11L39 13L53 9L63 19L55 16L60 27L48 17L37 21L34 16Z'
         'M24 18Q38 25 42 44Q31 26 24 18M69 12L85 23L90 35L77 26L80 34Z'
         'M93 60Q99 94 118 117Q100 87 93 60')
    fill('M17 39Q26 47 39 50Q41 71 32 84L42 81L38 89Q56 83 63 68L64 74'
         'L71 67L79 70L80 91L54 100L48 91Q26 100 23 93Q21 85 18 84'
         'Q13 83 14 78Q14 76 6 72L17 61Q13 53 17 39ZM44 96Q42 105 27 113L35 99Z', PAPER)
    # Le haut de l’iris disparaît sous le trait de cils.
    fill('M17 64Q20 54 34 54L45 51L38 58L34 62L23 67L27 64L26 60Z'
         'M17 53Q22 48 32 51Q23 51 17 53M13 81Q20 77 25 79L16 83Z')
    fill('M29 63Q26 59 32 57Q37 56 36 59Z', PAPER)
    dot(31.5, 59.4, 1.15, INK)
    if detail:
        fill('M20 60L17 57L23 58L22 54L28 57L27 52L32 55L36 51L36 55'
             'M26 66L28 68L28 65L31 66L30 64L34 65L33 62L38 62L36 60Z'
             'M48 30Q57 54 49 69Q54 53 48 30M19 30Q27 41 41 46Q25 43 19 30')
    fill('M66 51Q72 44 99 37L125 29Q103 59 77 69L66 65Z')
    fill('M66 59Q69 48 91 43L118 34Q98 56 76 63L66 62Z', PAPER)
    fill('M73 56Q79 47 104 42L88 49Q84 55 74 59L77 54Z'
         'M72 69Q62 90 72 90Q81 90 72 69Z')
    dot(72, 66, 7.5, INK)
    dot(72, 66, 4.5, PINK)
    if detail:
        fill('M71 76Q67 87 71 88Q70 84 71 76M81 52L88 49L84 53Z', PAPER)
    return '\n'.join(art)


# Bas de casse géométriques. Le retour du « l » le distingue d’un I et le
# pied du 2 reste horizontal, même dans la version de 32 px de haut.
GLYPHS = {
    'l': (24, 'M1 0H16V48Q16 54 22 54H24V67H16Q1 67 1 51Z'),
    's': (43, 'M41 23L36 33Q30 29 22 29Q15 29 15 33C15 39 43 34 43 52'
              'Q43 68 21 68Q8 68 0 62L6 51Q13 56 22 56Q28 56 28 53C28 46 1 52 1 34'
              'Q1 18 22 18Q34 18 41 23Z'),
    'b': (48, 'M1 0H16V23C26 12 48 18 48 43C48 66 28 75 15 62L14 67H1Z'
              'M15 43C15 59 33 59 33 43C33 27 15 27 15 43Z'),
    'k': (46, 'M0 0H15V37L29 19H46L29 40L46 67H28L18 50L15 54V67H0Z'),
    '2': (46, 'M0 17Q6 3 24 3C47 3 54 26 36 42L21 54H46V67H1V55L25 33'
              'C37 21 23 9 10 25Z'),
    'e': (46, 'M45 47H15Q17 61 36 53L43 62C29 74 0 69 0 43C0 10 51 9 45 47Z'
              'M15 38H32C32 26 16 26 15 38Z'),
    'x': (48, 'M0 19H18L25 32L32 19H48L33 42L48 67H31L23 53L16 67H0L15 43Z'),
    'a': (46, 'M3 23Q10 18 24 18Q45 18 45 38V67H32L31 62C22 73 0 70 0 53'
              'Q0 37 30 37Q30 25 7 34ZM30 46Q14 46 14 52C14 60 30 59 30 49Z'),
}


def wordmark():
    letters = []
    x = 6
    for letter in NAME:
        width, path = GLYPHS[letter]
        letters.append(f'<path transform="translate({x} 6)" d="{path}"/>')
        x += width + 6
    paths = '\n'.join(letters)
    # Le filet passe derrière toutes les lettres, sans recouvrir leurs voisines.
    return (f'<g fill="{INK}" stroke="{INK}" stroke-linejoin="round" stroke-width="10">{paths}</g>\n'
            f'<g fill="{PAPER}" fill-rule="evenodd">{paths}</g>')


def raster(drawing, width, height=None):
    from cairosvg import svg2png

    data = svg2png(bytestring=drawing.encode(), output_width=width, output_height=height or width)
    return Image.open(BytesIO(data)).convert('RGBA')


def flat(image):
    """Trois encres, sans tramage, même sur les bords des PNG et de l’ICO."""
    red, green, _, alpha = image.split()
    # Détecter le rose par sa saturation, jamais par sa luminosité : les
    # pixels de bord entre noir et blanc ne doivent pas devenir roses.
    pink = ImageChops.subtract(red, green).point([0] * 62 + [255] * 194)
    threshold = [0] * 128 + [255] * 128
    out = green.point(threshold).convert('RGBA')
    out.paste(PINK, mask=pink)
    out.putalpha(alpha.point(threshold))
    return out


def preview(art, icons, apple):
    sheet = Image.new('RGBA', (1120, 780), '#ffe4f5')
    sheet.paste('#17132b', (0, 0, sheet.width, 508))
    sheet.alpha_composite(raster(art['mascot'], 464), (22, 22))
    for scale, y in [(4, 30), (2, 188), (1, 287)]:
        sheet.alpha_composite(raster(art['logo'], 142 * scale, 32 * scale), (520, y))
    sheet.alpha_composite(apple, (880, 258))
    for x, icon in zip((536, 612, 706), icons):
        sheet.alpha_composite(icon, (x, 400 - icon.height // 2))
    for x, icon in zip((24, 308, 592), icons):
        sheet.alpha_composite(icon.resize((224, 224), Image.Resampling.NEAREST), (x, 532))
    sheet.alpha_composite(raster(art['logo'], 284, 64), (832, 617))
    path = Path(tempfile.gettempdir()) / 'gougou-logo-preview.png'
    sheet.save(path)
    print('aperçu :', path)


def main():
    OUT.mkdir(exist_ok=True)
    letters = wordmark()
    small = pixel_icon(MINI)
    full = head() + f'\n<g transform="translate(136 24)">{letters}</g>'
    art = {'mascot': portrait(), 'wordmark': svg(432, 80, letters, title=NAME),
           'logo': svg(568, 128, full, title=NAME), 'mini': small, 'favicon': small}
    for name, drawing in art.items():
        (OUT / f'{name}.svg').write_text(drawing.rstrip() + '\n', encoding='utf-8')
    flat(raster(art['logo'], 568, 128)).save(OUT / 'logo.png')
    apple = flat(raster(square(128, head(detail=True)), 180))
    apple.convert('RGB').save(OUT / 'apple-touch-icon.png')
    icons = [raster(small, 16), raster(pixel_icon(PROFILE_32), 32), raster(pixel_icon(PROFILE_48), 48)]
    icons[1].save(OUT / 'favicon-32.png')
    icons[2].save(PUBLIC / 'favicon.ico', format='ICO',
                  sizes=[icon.size for icon in icons], append_images=icons[:2])
    if '--preview' in sys.argv:
        preview(art, icons, apple)


if __name__ == '__main__':
    main()
