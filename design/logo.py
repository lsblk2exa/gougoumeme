#!/usr/bin/env python3
"""Logo de gougou : python3 design/logo.py [--preview] [--export DOSSIER]."""
import argparse
import shutil
import tempfile
from io import BytesIO
from pathlib import Path

from PIL import Image

from elfe import INK, IRIS, PAPER, PINK, portrait

PUBLIC = Path(__file__).resolve().parents[1] / 'app' / 'public'
OUT = PUBLIC / 'logo'
NAME = 'lsblk2exa'


def svg(w, h, art, title=''):
    caption = f'<title>{title}</title>' if title else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
            f'viewBox="0 0 {w} {h}">\n{caption}\n{art}\n</svg>')


def square(drawing, size):
    return svg(size, size, f'<rect width="{size}" height="{size}" fill="{INK}"/>\n'
                           f'<g transform="scale({size / 800})">{drawing}</g>')


def head(tiny=False):
    """Profil du portrait recadré : dégager la frange et allonger l’oreille."""
    art = []

    def fill(d, color=INK):
        art.append(f'<path fill="{color}" d="{d}"/>')

    if tiny:
        # À 16 px, une seule mèche au premier plan, un trait de cils et
        # un pendant plein. Les blancs sont séparés par des contreformes larges.
        fill('M94 361C-8 177 120 26 321 26Q505 26 578 176L416 245L333 153'
             'Q403 345 258 505Q299 389 272 268Q157 238 107 141Q60 244 94 361Z'
             'M120 250Q164 289 223 299Q241 419 182 538Q324 506 375 437'
             'L352 558Q231 605 161 620C109 631 128 571 96 547Q73 530 84 494'
             'Q11 461 31 439C96 388 107 373 120 250Z', PAPER)
        fill('M121 382Q137 321 242 322Q185 374 121 382Z')
        fill('M408 383Q425 298 552 263L783 192Q616 411 470 401Z'
             'M557 458L644 387Q666 590 778 783Q648 707 599 578L620 684'
             'Q540 646 466 664Q559 609 557 458Z', PAPER)
        fill('M466 423C445 467 402 495 402 542C402 611 508 604 508 533Q508 501 466 423Z', PINK)
        return '\n'.join(art)

    # Le contour noir détache le buste du fond mauve de la barre.
    fill('M73 391C-35 163 134 0 331 0Q548 0 621 201L795 152Q750 258 636 358'
         'Q667 560 800 800H76Q86 711 172 631Q109 649 94 575Q60 554 59 495'
         'Q-7 459 23 425Z')
    # Rideau de cheveux, nuque et épaule du col roulé.
    fill('M499 356L597 293C628 461 673 610 773 790Q674 734 595 569L624 659'
         'Q554 586 429 629Q523 574 499 356ZM209 557Q222 609 168 660Q252 636 275 552Z', PAPER)
    fill('M553 359Q548 488 584 579Q525 519 553 359M584 345Q631 587 718 705Q619 611 584 345')
    # Front, nez, lèvres et menton sur un bord continu, comme dans le portrait.
    fill('M114 185C78 296 101 333 117 369C126 389 88 416 46 443Q40 454 85 476'
         'Q94 482 88 497Q84 510 108 519Q104 536 119 546C141 555 125 611 167 601'
         'L277 573Q296 569 328 620Q391 576 477 554L472 385L332 184Z', PAPER)
    fill('M88 514Q114 499 152 506Q121 509 107 524ZM239 587Q273 563 312 566L274 581Z')
    # Frange en trois mèches. L’arc supérieur reste d’un seul tenant.
    fill('M96 394C-12 173 119 33 314 24Q517 11 601 220L435 296L348 189'
         'Q429 374 338 486L347 424Q304 512 217 550Q252 489 257 422Q241 463 191 500'
         'Q248 422 221 305Q146 279 102 204Q69 289 96 394Z')
    fill('M78 371C-20 142 154 21 319 21Q518 16 583 214L457 254Q378 208 332 139'
         'Q410 302 355 425L350 376Q326 456 262 499Q305 390 260 271L263 357'
         'L232 283Q143 253 98 151Q49 232 78 371Z', PAPER)
    fill('M130 131Q202 44 311 61L362 132L300 96L320 157L253 93L203 109L215 154L171 109Z'
         'M142 143Q170 221 233 254Q157 234 142 143M276 160Q350 288 301 418Q325 306 276 160'
         'M387 61Q483 90 531 194L475 146L479 185Z')
    # Le même regard mi-clos, sans les cils fins du grand format.
    fill('M116 324Q145 277 216 300Q145 299 116 324M140 397Q157 383 169 377'
         'Q156 345 180 335L212 326Q221 333 216 352Q196 370 140 397Z')
    fill('M176 375Q163 361 174 338L205 332L207 352Z', IRIS)
    fill('M118 373Q135 373 144 353L123 345Q152 346 164 331Q207 328 250 309'
         'Q230 339 195 345Q154 351 139 386L140 374Z')
    art.append(f'<circle cx="188" cy="355" r="4.5" fill="{INK}"/>')
    # Le pavillon dépasse les cheveux ; une réserve isole le bijou du col.
    fill('M384 307C428 233 571 239 795 152Q701 327 480 441L409 402L379 371Z')
    fill('M387 386Q393 305 477 280L744 201Q626 349 464 413L403 402Z', PAPER)
    fill('M431 354Q458 288 654 242L528 303L495 349Q497 312 431 354Z'
         'M437 429C429 464 390 546 435 546C481 546 446 472 437 429Z')
    art.append(f'<circle cx="437" cy="409" r="48" fill="{INK}"/>')
    art.append(f'<circle cx="437" cy="409" r="29" fill="{PINK}"/>')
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
    """Suréchantillonner les tracés, puis conserver la couverture des bords."""
    from cairosvg import svg2png

    height = height or width
    # Limiter la surface de travail à 4096 px pour les grands exports.
    scale = 4 if max(width, height) <= 1024 else 2
    data = svg2png(bytestring=drawing.encode(), output_width=width * scale, output_height=height * scale)
    return Image.open(BytesIO(data)).convert('RGBA').resize((width, height), Image.Resampling.LANCZOS)


def preview(art, icons, apple):
    sheet = Image.new('RGBA', (1120, 780), '#ffe4f5')
    sheet.paste('#17132b', (0, 0, sheet.width, 508))
    sheet.alpha_composite(raster(art['mascot'], 464), (22, 22))
    for scale, y in [(4, 30), (2, 188), (1, 287)]:
        sheet.alpha_composite(raster(art['logo'], 142 * scale, 32 * scale), (520, y))
    sheet.alpha_composite(apple, (880, 258))
    for x, icon in zip((536, 612, 706), icons):
        sheet.alpha_composite(icon, (x, 400 - icon.height // 2))
    for x, drawing in zip((24, 308, 592), (art['mini'], square(head(), 48), art['elfe-profil-transparent'])):
        sheet.alpha_composite(raster(drawing, 224), (x, 532))
    sheet.alpha_composite(raster(art['logo'], 284, 64), (832, 617))
    path = Path(tempfile.gettempdir()) / 'gougou-logo-preview.png'
    sheet.save(path)
    print('aperçu :', path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', action='store_true')
    parser.add_argument('--export', type=Path, help='copier les portraits détouré et sur fond noir')
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    letters = wordmark()
    small = square(head(tiny=True), 16)
    profile = head()
    full = f'<g transform="scale(.16)">{profile}</g>\n<g transform="translate(136 24)">{letters}</g>'
    cutout = 'elfe-profil-transparent'
    art = {'mascot': portrait(), cutout: portrait(transparent=True),
           'wordmark': svg(432, 80, letters, title=NAME),
           'logo': svg(568, 128, full, title=NAME), 'mini': small, 'favicon': small}
    for name, drawing in art.items():
        (OUT / f'{name}.svg').write_text(drawing.rstrip() + '\n', encoding='utf-8')
    raster(art['logo'], 568, 128).save(OUT / 'logo.png')
    apple = raster(art['mascot'], 180)
    apple.convert('RGB').save(OUT / 'apple-touch-icon.png')
    icons = [raster(small, 16), raster(square(profile, 32), 32), raster(square(profile, 48), 48)]
    icons[1].save(OUT / 'favicon-32.png')
    icons[2].save(PUBLIC / 'favicon.ico', format='ICO',
                  sizes=[icon.size for icon in icons], append_images=icons[:2])
    portraits = [OUT / f'{cutout}.svg']
    for size in (512, 1024, 2048):
        path = OUT / f'{cutout}-{size}.png'
        raster(art[cutout], size).save(path)
        portraits.append(path)
    if args.export:
        args.export.mkdir(parents=True, exist_ok=True)
        for path in portraits:
            shutil.copyfile(path, args.export / path.name)
        shutil.copyfile(OUT / 'mascot.svg', args.export / 'elfe-profil-noir.svg')
        raster(art['mascot'], 2048).convert('RGB').save(args.export / 'elfe-profil-noir-2048.png')
    if args.preview:
        preview(art, icons, apple)


if __name__ == '__main__':
    main()
