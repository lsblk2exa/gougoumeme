#!/usr/bin/env python3
"""Décors du bureau et icônes de gougou. python3 design/desktop.py [--preview DOSSIER]"""
import argparse
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw, ImageOps

from casting import PAL, PUBLIC, blank, portrait, scale, stamp

OUT = PUBLIC / 'sprites'
ICONS = {
    'manette': '''
...KKKK....KKKK...
..KWWWWKKKKWWWWK..
.KWCCCCCCCCCCCCWK.
.KWCCKCCCCCCCB CUK.
KWCCKKKCCCCBCCCUUK
KWCCCKCCDDCCCCCUUK
KWCCCCCCCCCCCCCUUK
KWCUUUKKKKKKUUCUUK
KCUUKK......KKCUUK
.KKK..........KKK.''',
    'dossier': '''
.KKKKKK.........
KYYYYYYK........
KYgggggKKKKKKKK.
KYgggggggggggggK
KYYYYYYYYYYYYYYK
KOKKKKKKKKKKKKKK
KKWWWWWWWWWWWWWK
KYgggggggggggggK
KYgggggggggggggK
KYgggggggggggggK
KYgggggggggggggK
KYYYYYYYYYYYYYYK
KKKKKKKKKKKKKKKK''',
    'tele': '''
...K........K...
....K......K....
.....K....K.....
.KKKKKKKKKKKKKK.
KWLLLLLLLLLLLLPK
KLKKKKKKKKKKPPPK
KLKCCCCCCCCKPY PK
KLKCKCCCCCCKPPPK
KLKCKKKCCCCKPCPK
KLKCKKKKKCCKPPPK
KLKCKKKCCCCKPBPK
KLKCKCCCCCCKPBPK
KPKKKKKKKKKKPPPK
.KKKKKKKKKKKKKK.
..KK........KK..''',
    'coeur': '''
..KKK...KKK..
.KLLPK.KLLPK.
KLWWPPKPPPPPK
KLWPPPPPPPPPK
KLPPPPPPPPPBK
.KPPPPPPPPBK.
..KPPPPPPBK..
...KPPPPBK...
....KPPBK....
.....KBK.....
......K......''',
    'sortie': '''
KKKKKKKKK.......
KLLLPBBBK.......
KLPPPPPBK..K....
KLPPPPPBK..KK...
KLPPPPPBKKKCWK..
KLPPPKKCCCCCCWK.
KLPPPKWCCCCCCCWK
KLPPPKKCCCCCCWK.
KLPPPPPBKKKCWK..
KLPPPPPBK..KK...
KLPPPPPBK..K....
KPPPPPPBK.......
KKKKKKKKK.......''',
    'plus': '''
....KKKKK....
....KWWWK....
....KWWWK....
....KWWWK....
KKKKKWWWKKKKK
KWWWWWWWWWWWK
KWWWWWWWWWWWK
KLLLLWWWLLLLK
KKKKKWWWKKKKK
....KWWWK....
....KWWWK....
....KLLLK....
....KKKKK....''',
    'etoile': '''
.....K.....
....KYK....
....KgK....
KKKKYgYKKKK
KYgggYYYYYK
.KYYYYYYYK.
..KYYYYYK..
..KYYOYYK..
.KYYKKKYYK.
.KKK...KKK.''',
    'alerte': '''
......KKK......
.....KYgYK.....
.....KYgYK.....
....KYgggYK....
....KYgKgYK....
...KYggKggYK...
...KYggKggYK...
..KYgggKgggYK..
..KYgggKgggYK..
.KYgggggggggYK.
.KYggggKggggYK.
KYgggggKgggggYK
KYYYYYYYYYYYYYK
KKKKKKKKKKKKKKK''',
    'fichier': '''
KKKKKKKKK...
KWWWWWWWCK..
KWCCCCCCCUK.
KWCCCCCKKKKK
KWCCCCCCCCUK
KWWWWCCCCC UK
KWCWCCCCCCUK
KWCCCKCCCCUK
KWCCKKKCCKUK
KWCKKKKKKKUK
KWUUUUUUUUUK
KKKKKKKKKKKK''',
}


def icon(name):
    art = ICONS[name].strip().replace(' ', '')
    im = blank(20)
    stamp(im, (20 - len(art.splitlines()[0])) // 2, (20 - len(art.splitlines())) // 2,
          art, {**PAL, 'g': '#fff5ad'})
    return im


def clouds(im, x, y, night):
    old = im.copy()
    d = ImageDraw.Draw(im)
    for dy, color in [(3, '#9979d1'), (2, '#c897e7'), (0, '#f2b6ea' if night else '#fff8df')]:
        for dx, r in [(0, 4), (6, 7), (15, 11), (23, 8), (31, 5), (37, 2)]:
            d.ellipse((x + dx - r, y + dy - r, x + dx + r, y + dy + r), color)
        d.rectangle((x, y + dy, x + 36, y + dy + 3), color)
    d.rectangle((x-6, y+5, x+44, y+6), '#ab87df')
    d.rectangle((x-9, y+3, x+40, y+4), '#f8a7e5' if night else '#ffd4ec')
    im.paste(old.crop((0, y+7, im.width, im.height)), (0, y+7))


def sky(w, h, night=False):
    rng = Random(21)
    im = blank(w, h)
    d = ImageDraw.Draw(im)
    colors = (['#463592', '#5848ad', '#6555c4', '#8265dc', '#9d78ef', '#e597ec', '#ffbee9'] if night else
              ['#7495f1', '#82afff', '#91caff', '#a8ddff', '#e3dcff', '#ffceeb', '#ffabba'])
    for i, c in enumerate(colors):
        y = h * i // len(colors)
        d.rectangle((0, y, w, h), c)
        if i:
            for k in range(w // 5):
                x = rng.randrange(w)
                d.line((x, y-1, x+rng.randrange(1, 5), y-1), c)
    if night:
        moon = blank(26)
        pen = ImageDraw.Draw(moon)
        pen.ellipse((0, 0, 24, 24), '#fff2a4')
        pen.ellipse((7, -3, 26, 17), (0, 0, 0, 0))
        im.alpha_composite(moon, (w-46, 7))
    for i in range(w // 4):
        x, y = rng.randrange(w), rng.randrange(h*2//3)
        stamp(im, x, y, '.W.\nWWW\n.W.' if i % 4 == 0 else 'W')
    for x, y in [(-14, 17), (w-30, 43), (w//2-25, h*5//8), (-6, h*2//3), (w-42, h*3//4)]:
        if y + 11 < h:
            clouds(im, x, y, night)
    # Deux plans de la ville, antennes et fenêtres allumées.
    for level, color in enumerate(['#a886db', '#6951b5']):
        for x in range(-1, w, 9):
            y = h - rng.randint(8, h // 3) + level * 4
            d.rectangle((x, y, x + 9, h), color)
            if rng.randrange(3):
                d.rectangle((x + 2, y-3, x + 6, y), color)
                d.line((x + 4, y-8, x + 4, y), color)
            for a in range(y+2, h, 4):
                for b in (x+2, x+5):
                    if rng.randrange(3):
                        d.rectangle((b, a, b+1, a+1), rng.choice(['#fff9c6', '#ffabea', '#adadff']))
    return im


# Un portrait en couleurs sur la même grille et avec la même encre que
# Suzu et Menthe. La télévision le reprend à l’échelle 1, sans la manette.
ELF = '''
............KKKKKKKK............
.........KKKhhhhhhhhKKK.........
.......KKhhWWWWWWWWWWhhK........
......KhWWWWWWWWWWWWWWWhK.......
.....KhWhhhWWhWWWWWWWWWWhK......
....KhWhWWWWWWhhWWhhWWWWWhK.....
....KWhWWWWWWWWWhWWWhhhhWhK.....
...KhhWWWhWWWWWWhhWWWWWWWhK..KKK
...KWWWWWWhhhWWWWhhhWWWWhKKKKFFK
...KWWdWWWWWWWWWWWWhhKKKKFFFFSK.
...KhWdhdWWWWWWhWWWddFFFFSSFSK..
...KhKdSSdddhWWhWWWdFFSSSRFSK...
...KhKdFddFFShhWWWdFFSRRFFSK....
....KhKFFFFFFdWWhWdFSRFFSSKhK...
.....KKFFFKKKKWWhhdFFFSKKdWhK...
......KFKgKggdWWhdFPPKdWhdWhK...
......KFWgggdWWhdFFBPKdWhdWhK...
.....KFFFKKdhWhdFSFKShdWhdWhK...
....KFFFFFRRhhdFFFFKShdWhhWhdK..
.....KKFFFFhdFFFFFFKShdWWhWhdK..
......KFKKFdFFFFFFKBKhdWWhdWhK..
.......KFFFFFFFFSSKPKhdWWhdWhK..
.......KKFFFFFFSKKKKKdhWWhdWhK..
.......KhhKSSKKKDDDKKdhWWhdWhdK.
......KhhddhKKDDDKKKKKdhWhdWhdK.
.....KhhWWdKKKKDDDKKKKKdWhhdhdK.
....KdhhWdKDDKPPKKDDDDKKdWhdhdK.
....KdhhdKDDKPYYPKKKDDDKKdhhddK.
...KdhhdKDKKKKPPKKKKKKKKDKdhhdK.
...KdhddKKKKKKKKKKKKKKKKKKdhhdK.
...KhddKKKKKKKKKKKKKKKKKKKKdhhK.
....KKKKKKKKKKKKKKKKKKKKKKKKKKK.'''


def scene(night):
    im = sky(160, 120, night)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 91, 159, 119), '#513685')
    d.line((0, 92, 159, 92), '#fff0ff')
    d.line((0, 93, 159, 93), '#94ffff')
    for y in range(94, 120):
        for x in range(160):
            parity = ((x-80) * 4 // (y-61) + (y-94)//7) % 2
            d.point((x, y), ['#8c69cc', '#bea1f0'][parity])
    for x, y, r in [(80, 100, 34), (32, 106, 19), (128, 106, 19)]:
        d.ellipse((x-r, y-4, x+r, y+4), '#55418b')
    floor = im
    im = blank(144, 120)
    d = ImageDraw.Draw(im)
    mascot = blank(32)
    stamp(mascot, 0, 0, ELF, {**PAL, 'h': '#cfdcff', 'd': '#8684c2', 'g': '#adcede'})
    if night:
        for side in (-1, 1):
            a = 72 + 22*side
            d.line((72, 40, a, 17), PAL['K'], width=3)
            d.ellipse((a-3, 14, a+3, 20), PAL['K'])
            d.rectangle((a-1, 16, a+1, 18), PAL['Y'])
            d.rectangle((a-5, 90, a+6, 99), PAL['K'])
        for n, c in enumerate(['K', 'K', 'W', 'L', 'P', 'P', 'P']):
            d.rounded_rectangle((34+n, 34+n, 110-n, 95-n), 5, PAL[c])
        d.rounded_rectangle((39, 39, 97, 90), 5, PAL['K'])
        d.rounded_rectangle((41, 41, 95, 88), 4, PAL['D'])
        for y in range(43, 88, 3):
            d.line((42, y, 94, y), '#635196')
        for y in (46, 56):
            d.ellipse((99, y, 106, y+7), PAL['K'])
            d.rectangle((101, y+2, 104, y+5), PAL['Y'])
        for y in range(72, 87, 3):
            d.line((100, y, 105, y), PAL['B'])
        im.alpha_composite(mascot, (52, 44))
        stamp(im, 48, 80, 'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW')
        d.rectangle((70, 78, 73, 82), PAL['C'])
    else:
        # Garder le nez détaché du nœud de Suzu, devant le plan de la ville.
        im.alpha_composite(scale(mascot, 2), (48, 19))
        im.alpha_composite(scale(icon('manette'), 3), (42, 60))
        # Les manches de la mascotte et ses pouces sur la manette.
        hand = """
KKKKKKKKK.....
KKKKKKDKKK....
KKKKDVDKKK....
KKKKKKDKKK....
KPPPPPPPPK....
KKKKKKKKKKKK..
KKKKWWFFFFFSK.
KKKFFFFFFFFFSK
KKKFFFFFFFFFSK
KKKFFFFFFSSSK.
KKKKSSSSSKKK..
...KKKKKK....."""
        stamp(im, 46, 71, hand)
        stamp(im, 83, 71, hand, mirror=True)
    floor.alpha_composite(im, (8, 0))
    im = floor
    for side, name in enumerate(('neige', 'lune') if night else ('suzu', 'menthe')):
        girl = scale(portrait(name, side * 2, 'link'), 2)
        im.alpha_composite(ImageOps.mirror(girl) if side else girl, (94 if side else -3, 36))
    for x, y in [(17, 30), (143, 23), (82, 11)]:
        im.alpha_composite(icon('etoile' if night else 'coeur'), (x-10, y-10))
    for x, y in [(28, 38), (104 if night else 110, 24), (55, 15), (33, 12), (56, 106), (94, 111), (8, 92)]:
        stamp(im, x, y, '...W...\n...W...\n..WYW..\nWWYCYWW\n..WYW..\n...W...\n...W...')
    return im


def build(dest):
    OUT.mkdir(exist_ok=True)
    bar = blank(20 * len(ICONS), 20)
    for j, name in enumerate(ICONS):
        bar.alpha_composite(icon(name), (20*j, 0))
    bar.save(OUT / 'icones.png')
    day, night = scene(False), scene(True)
    day.save(OUT / 'arcade.png')
    night.save(OUT / 'cinema.png')
    banner = sky(224, 82)
    banner.save(OUT / 'ciel.png')
    if dest:
        dest.mkdir(parents=True, exist_ok=True)
        out = Image.new('RGBA', (324, 230), '#d8bdec')
        for tile, pos in [(day, (0, 0)), (night, (164, 0)), (banner, (0, 124)), (bar, (0, 210))]:
            out.alpha_composite(tile, pos)
        scale(out, 4).save(dest / 'decors.png')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', type=Path)
    build(parser.parse_args().preview)
