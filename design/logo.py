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

# Une case par pixel à 16 px. Pas de réduction du portrait : le contour du
# visage, la pointe de l’oreille et les deux mèches restent séparés.
MINI = (
    '.....####.......',
    '...########.....',
    '..###..####.....',
    '.###.##..##...##',
    '###.#####.#.###.',
    '.##.###...#.##..',
    '##.####.#.#.#...',
    '#.#...###.#.....',
    '..##.####.#.P...',
    '..#######.##.#..',
    '.#.##..##.##.#..',
    '.##.####..##.#..',
    '..##......##.##.',
    '...##......##.#.',
    '..##........###.',
    '.#............#.',
)

# La grille de 32 px sert aussi aux scènes. Le point est transparent,
# K marque l’encre, # les réserves et P le clou rose.
BUST = (
    '..........KKKKKKK...............',
    '........KK#######KK.............',
    '.......K###########K............',
    '......K#####K###K###K...........',
    '.....K#######KK##KK##K..........',
    '....K#########KK##KK##K.........',
    '....K####KKK####KK#####K........',
    '...K####KK#KK##########K.....KKK',
    '..K####KK####KK#########K.KKK##K',
    '.K###K#K#######KKK######KK####K.',
    'K###K##K##########KK###KK####K..',
    '.KKK##K#########K#KK###K####K...',
    '..K###K######KKKKKKK###K##KK....',
    '.K###KK######KK#KK#K###KKKK.....',
    'K####KK##KK##KKKK##K###KPPK.....',
    '.K##KKKKKKK########K###KPPKK....',
    'K##KKKKK#K#########K###KKK#K....',
    'K#KKKK#KK##########K###K#K#K....',
    '.KK#KK#######KK####K###K#K#K....',
    '..K##KK####KK######K###K#K#K....',
    '..K###KK###########K###K#K##K...',
    '..KK###KK#########KK###K####K...',
    '..KKK###KKK#####KKKK###KK###K...',
    '.KKKKK####KKKKKKK##KK###K####K..',
    '.KKKKKK####KKKKK####K###KK###K..',
    'KKKKKKK####KKKKKKKKKKK###K####K.',
    'KKKKKKK###KKKKKKKKKKKKK##KK###K.',
    'KKKKKK###KKKKKKKKKKKKKKK##KK###K',
    'KKKKK##KKKKKKKKKKKKKKKKKK#KKK##K',
    'KKKK#KKKKKKKKKKKKKKKKKKKKKKKKK#K',
    '.KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK.',
    '..KKKKKKKKKKKKKKKKKKKKKKKKKKKK..',
)


def svg(w, h, art, title=''):
    caption = f'<title>{title}</title>' if title else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
            f'viewBox="0 0 {w} {h}">\n{caption}\n{art}\n</svg>')


def square(size, drawing):
    return svg(size, size, f'<rect width="{size}" height="{size}" fill="{INK}"/>\n{drawing}')


def mini():
    assert len(MINI) == 16 and all(len(row) == 16 for row in MINI)
    art = []
    for mark, color in [('#', PAPER), ('P', PINK)]:
        dots = ''.join(f'M{x} {y}h1v1h-1z' for y, row in enumerate(MINI)
                       for x, pixel in enumerate(row) if pixel == mark)
        art.append(f'<path fill="{color}" d="{dots}"/>')
    return square(16, '\n'.join(art))


def head(detail=False):
    """Buste vectoriel : grandes réserves, traits supplémentaires à 180 px."""
    art = []

    def fill(d, color=INK):
        art.append(f'<path fill="{color}" d="{d}"/>')

    def dot(x, y, r, color):
        art.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>')

    # Silhouette noire pour les fonds clairs du bureau. La diagonale de
    # l’oreille et la boucle de la frange définissent les bords du signe.
    fill('M0 41C18 36 14 2 50 1Q87-4 99 36L128 27Q127 44 108 57Q106 85 125 120'
         'L128 128H0Q-1 104 13 83L0 87L3 63L0 64L6 50L0 51Z')
    fill('M18 45L3 45C26 38 16 6 50 5Q83 0 95 39L86 35C98 58 78 88 103 116'
         'Q68 97 81 39Q57 33 42 19Q26 37 23 54'
         'Q22 65 3 76L14 56L3 60Z', PAPER)
    fill('M14 48Q26 42 33 23Q29 45 14 48M45 10Q58 13 73 30L61 24L63 29Z'
         'M62 9L75 19L76 15L88 33L77 25L79 32Z')
    # Pommette et menton levés, cou dégagé au-dessus du col.
    fill('M24 64Q27 46 43 26Q57 37 76 43Q69 65 73 82L58 95Q30 86 24 64Z'
         'M62 99L75 88L80 104ZM19 72C20 90 75 95 19 121C49 92-2 100 19 72Z', PAPER)
    # Les longs cils noirs débordent de chaque amande. Les deux éclats restent blancs.
    fill('M16 70Q25 65 27 60L24 55L30 58Q39 50 46 58Q37 68 16 70Z'
         'M50 57Q52 51 56 48L52 44L59 47Q63 43 71 46L81 42L71 53Q59 57 50 57Z')
    dot(33.5, 61.5, 2.6, PAPER)
    dot(60, 50, 2.55, PAPER)
    fill('M42 79Q47 68 60 72L51 75ZM30 53Q37 43 45 51Q37 49 30 53'
         'M49 45Q50 35 62 42Q54 40 49 45')
    # L’oreille passe au-dessus du rideau de cheveux. Réserver du noir
    # de part et d’autre du pendant pour qu’il se lise même à petite taille.
    fill('M96 46Q102 41 126 32Q108 54 96 59Z'
         'M94 72Q92 106 121 122Q106 98 109 57L104 61L103 83L98 89Z', PAPER)
    dot(97, 65, 4, PINK)
    if detail:
        fill('M99 53L115 40Q103 43 99 48ZM97 70Q105 83 99 88Q93 86 97 70'
             'M85 40Q92 54 82 81Q87 61 85 40'
             'M20 79Q24 87 36 97Q23 90 20 79')
        fill('M27 64L22 61L32 60L30 53L37 58M56 50L52 45L61 48L63 42L66 48L73 43L70 50'
             'M47 59Q44 65 49 68Q41 67 47 59M47 80L55 77L51 80Z')
        fill('M64 53L66 48L71 50ZM36 65L39 58L43 58ZM47 75L51 72L54 73Z', PAPER)
        dot(96, 64, 1.7, PAPER)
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


def bust():
    """Pour la manette et la télévision, avec contour sur fond transparent."""
    assert len(BUST) == 32 and all(len(row) == 32 for row in BUST)
    image = Image.new('RGBA', (32, 32))
    palette = {'#': PAPER, 'K': INK, 'P': PINK}
    for y, row in enumerate(BUST):
        for x, pixel in enumerate(row):
            if pixel != '.':
                image.paste(palette[pixel], (x, y, x + 1, y + 1))
    return image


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
    small = mini()
    full = head() + f'\n<g transform="translate(136 24)">{letters}</g>'
    art = {'mascot': portrait(), 'wordmark': svg(432, 80, letters, title=NAME),
           'logo': svg(568, 128, full, title=NAME), 'mini': small, 'favicon': small}
    for name, drawing in art.items():
        (OUT / f'{name}.svg').write_text(drawing.rstrip() + '\n', encoding='utf-8')
    flat(raster(art['logo'], 568, 128)).save(OUT / 'logo.png')
    apple = flat(raster(square(128, head(detail=True)), 180))
    apple.convert('RGB').save(OUT / 'apple-touch-icon.png')
    icon32 = Image.new('RGBA', (32, 32), INK)
    icon32.alpha_composite(bust())
    icons = [raster(small, 16), icon32, flat(raster(square(128, head()), 48))]
    icons[1].save(OUT / 'favicon-32.png')
    icons[2].save(PUBLIC / 'favicon.ico', format='ICO',
                  sizes=[icon.size for icon in icons], append_images=icons[:2])
    if '--preview' in sys.argv:
        preview(art, icons, apple)


if __name__ == '__main__':
    main()
