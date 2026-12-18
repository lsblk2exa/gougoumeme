#!/usr/bin/env python3
"""Le casting de gougou. python3 design/casting.py [--preview DOSSIER]
Une planche par curseur : une ligne par geste, six poses par ligne.
"""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

PUBLIC = Path(__file__).resolve().parents[1] / 'app/public'
OUT = PUBLIC / 'cursors'
PAL = dict(K='#302051', P='#ff85c6', B='#e25099', L='#ffbee0', W='#fffaff',
           F='#ffebd8', S='#f5b5a6', R='#ff8e9c', Y='#ffe579', O='#eb8e46',
           C='#8ffff4', U='#5597db', V='#8066da', D='#524488', T='#ff526f')
# Chevelure (ombre, aplat, reflet), costume (ombre, aplat) et iris.
CAST = {
    'gougou': 'e25099 ff85c6 ffbee0 619bd2 8ffff4 8255b4',
    'suzu':   'b7508e ff8bbb ffc4cf 7760bc b9a0ff 9359bf',
    'menthe': '3678a1 4ed5c5 a0ffeb c04b86 ff99c9 198693',
    'prune':  '503572 9564cb d8b0ff ca427d ff799a 6d43b7',
    'miel':   'cb6c44 ffb74e ffe890 328f9f 63ece2 d8713d',
    'neige':  '8482c7 b8caff ffffff 5760ac 8793f1 407dc0',
    'cacao':  '763d64 ba6567 f99d7e d5555b ff8377 a44953',
    'lune':   '382d69 5751a1 8984da 8b57c6 c98dff 7376d9',
}


def palette(name):
    return {**PAL, **dict(zip('dhlxae', ['#' + c for c in CAST[name].split()]))}


def blank(w, h=None):
    return Image.new('RGBA', (w, h or w))


def stamp(im, x, y, art, pal=PAL, mirror=False):
    draw = ImageDraw.Draw(im)
    for j, line in enumerate(art.strip().splitlines()):
        for i, key in enumerate(line[::-1] if mirror else line):
            if key != '.':
                draw.point((x + i, y + j), pal[key])


def scale(im, n):
    return im.resize((im.width * n, im.height * n), Image.Resampling.NEAREST)


def sticker(im, color='#ffffff'):
    out = Image.new('RGBA', im.size, color)
    out.putalpha(im.getchannel('A').filter(ImageFilter.MaxFilter(3)))
    out.alpha_composite(im)
    return out


# Petits portraits en pied. La tête et les mèches sont articulées séparément.
HEAD = '''
.......KKKKKKKK.......
.....KKhhhhhhhhKK.....
...KKhhllllllhhhhKK...
..KhhlllhhhlhhhhhhhK..
.KhhlWhhhhlhhhhhhhhK..
.KhlhhhhhhhhhhhhhhhdK.
KhlhhhhhhhhhhhhhhhhdK.
KhhlhhhhhhhhhhhhhhhdK.
KhhhhhhhhhhhhhhhhhhhdK
KhhhdSSSSSSSSSSSSdhhdK
KhhKFFFFFFFFFFFFFFKhdK
KhhKFFFFFFFFFFFFFFKhdK
KhhKFFFFFFFFFFFFFFKhdK
KhhdFFFFFFFFFFFFFFdhdK
KdhKFRRRFFFFFFRRRFKhdK
.KhdKFFFFFFFFFFFFKhdK.
.KdhhKKFFFFFFFFKKhddK.
..KddhdKKKKKKKKdhddK..
...KKKK........KKKK...
'''
FRINGES = [
'''hhhhhhhhhhhhhh
hhhdhhhhlhhhhh
hhdShhhdhhhdhh
hdSSdhhKdhKShh
d....dhK.K...d
......K.......''',
'''hhhhhhhhhhhhhh
hhhhhhhhhhhhhh
hhlhhhhhhhhlhh
hddhhdhhdhhddh
dSSddSddSddSSd''',
'''hhhhhhhhhhhhhh
hhhhhhdhhhhhhh
hhhlhdShdhhhhh
hhhddSSSdhdhhh
hdd......Kddhh
d...........dd''']
BUN = '''..KKKK..
.KhllhK.
KhlWhhdK
KlhhhddK
KhhhdhdK
.KddhdK.
..KKKK..'''
TAIL = '''..KKK..
.KhlhK.
KhlhhdK
KlhhhdK
KhhhdhK
KhhdhhK
KhdhhdK
KhdhhdK
KddhhdK
.KdhhdK
.KdhhdK
KhhhdK.
KddhK..
.KKK...'''
BOW = '''KKK...KKK
KWaKKKaWK
KaaaxaaxK
KaxKKKaxK
KKK...KKK'''
STAR = '''...K...
..KYK..
KKYWYKK
KYYYYYK
.KYYOK.
.KYKYK.
.KK.KK.'''
EAR = '''.KK...
KhlK..
KhPhK.
KhRlhK
KhhdhK
KdhhdK'''
RABBIT = '''.KKK.
KWLLK
KWPPK
KWPPK
KWPPK
KWLPK
.KWLK
.KLLK
..KK.'''
BODY = '''....KKKKKK....
...KWWaaWWK...
..KaWWxxWWaK..
..KaxKYYKxaK..
...KaaKKaxK...
..KaxaaaaxK...
.KaaxhaaxxxK..
KWWWWWWWWWWWK.
.KKKKKKKKKKK..'''
PAW = '''.KKK.
KWaaK
KaxaK
.KFFK
..KK.'''
SHOE = '''KFWK.
KWWK.
KaxxK
KKKK.'''
CAT = '''
...KKKK............KKKK...
..KhlhhK..........KhhhlK..
..KhWllhKKKKKKKKKKhlWWhK..
..KhLLhhhhhhhhhhhhhhLLhK..
.KhhhhhlllllhhhhhhhhhhhhK.
.KhhlllhhhhhhhhhhhhhhhhhK.
KhlWlhhhhhhhhhhhhhhhhhhhdK
KhlhhhhhhhhhhhhhhhhhhhhhdK
KhhhhhhhhhhhhhhhhhhhhhhhdK
KhhhhhhhhhhhhhhhhhhhhhhhdK
KhhhhhhhhhhhhhhhhhhhhhhhdK
KhhhhhhhhhhhhhhhhhhhhhhhdK
KhhhBBhhhhhhhhhhhhhhBBhhdK
KhhBBBBhhhhhhhhhhhhBBBBhdK
.KhhhhhhhhhhhhhhhhhhhhhdK.
.KhhhhhhhhhhhhhhhhhhhhddK.
..KhhhhhhhllllllhhhhhddK..
...KddhhllllllllllhhddK...
....KKddddhhhhhhddddKK....
......KKKKKKKKKKKKKK......'''


def portrait(name, frame=0, mood='normal'):
    pal = palette(name)
    im = blank(34, 36)
    bob = (0, 0, -1, -1, -1, 0)[frame]
    jump = (0, -1, -3, -2, 0, 0)[frame] if mood == 'link' else 0
    shake = (0, -1, 0, 1, 0, 0)[frame] if mood == 'not-allowed' else 0

    def put(x, y, art, flip=False):
        stamp(im, x + shake, y + jump, art, pal, flip)

    def eyes(x, y, distance):
        for i in range(2):
            eye = 'KKK\nKWK\nKeK\nKeK\n.K.'
            if mood == 'not-allowed':
                eye = 'K..\n.K.\n..K\n.K.\nK..'
            elif mood in ('link', 'grab') and frame in (1, 2, 3):
                eye = '...\n.K.\nK.K'
            elif frame == 4 or (mood == 'wait' and frame in (2, 3)):
                eye = '...\n...\nKKK'
            put(x + i * distance, y, eye, i == 1)
        put(15, y + 3, '.KK.\n.KK.' if mood in ('grabbing', 'not-allowed') else 'K..K\n.KK.')

    if name == 'gougou':
        put(4, 10 + bob, CAT)
        eyes(10, 18 + bob, 11)
        for i in (False, True):
            put(8 + i * 12, 28 + bob, '.KKK.\nKhlhK\nKhhdK\n.KKK.', i)
            put(5 + i * 18, 24 + bob, '.KK.\nKlhK\nKhdK\n.KK.', i)
        put(13, 26 + bob, 'KCCKKCCK\nKCUYYUCK\n.KKKKKK.')
        return im

    top = 7 + bob
    for i in (False, True):
        if name in ('suzu', 'menthe', 'lune', 'neige'):
            put(6 + i * 15, top + 11, TAIL, i)
        if name in ('suzu', 'cacao'):
            put(2 + i * 22, top - 1, BUN, i)
        if name == 'menthe':
            put(1 + i * 25, top + 6 + (frame % 2), TAIL, i)
        if name in ('prune', 'lune'):
            put(6 + i * 16, top - 3, EAR, i)
        if name == 'neige':
            put(10 + i * 9, max(top - 6, -jump), RABBIT, i)
        step = mood in ('move', 'progress') and frame // 3 == i
        put(12 + i * 6, 31 - step, SHOE, not i)
    put(10, 23 + bob, BODY)
    put(6, top, HEAD)
    put(10, top + 6, FRINGES[list(CAST).index(name) % 3])
    eyes(11, top + 10, 9)
    for i in (False, True):
        wave = mood in ('link', 'grab', 'grabbing') and (i == 0 or mood == 'grab')
        if wave:
            put(5 + 18 * i, top + 15 + frame % 2, '.KK..\nKFFK.\nKWaaK\n.KaaxK\n..KxxK\n...KK.', i)
        else:
            put(8 + i * 13, top + 18, PAW, i)
    if name in ('suzu', 'neige'):
        put(19, top + 1, BOW)
    elif name == 'menthe':
        for i in (False, True):
            put(4 + i * 21, top + 4, '.KKK.\nKWaaK\n.KxxK\n..KK.', i)
    elif name == 'lune':
        put(20, top + 3, '.KKK.\nKYK..\nKYK.K\nKOYYK\n.KKK.')
    elif name == 'miel':
        put(6, top - 2, '.....KKKKKKKKKK....\n...KKCCCCCCCCCxKK..\n..KaCaaaaaaaaxxxxK.\n.KaCaaaaaaaaxxxxxK.\n.KaaaaaaaxxxxxxxxK.\n.KKKKKKKKKKKKKKKKK.')
        put(20, top + 1, STAR)
    elif name == 'cacao':
        put(6, top + 3, '.KK.KK.\nKPPKPPK\nKPWPPBK\n.KPPBK.\n..KBK..\n...K...')
    else:
        put(6, top + 2, STAR)
    return im


ARROW = '''K.............
KK............
KWK...........
KWWK..........
KWCWK.........
KWCCWK........
KWCCCWK.......
KWCCCCWK......
KWCCCCCWK.....
KWCCCCCCWK....
KWCCCCCCCWK...
KWCCCCCCCCWK..
KWCCCCCKKKKKK.
KWCCKWCK......
KWCK.KWCK.....
KWK..KWCK.....
KK....KWCK....
......KWCK....
.......KK.....'''
HAND = '''....KKK........
...KWWWK.......
...KWLLK.......
...KWLLK.......
...KWLLKKK.....
...KWLLKWWKKK..
...KWLLKLLKWWK.
.KKKWLLKLLKLLKK
KWWWKLLLLLLLLLK
KWLLKLLLLLLLLLK
.KWLLLLLLLLLLLK
.KWLLLLLLLLLLPK
..KWLLLLLLLLLPK
...KWLLLLLLLPK.
...KWLLLLLLLPK.
....KKKKKKKKK..'''
OPEN = '''.....KKK.......
..KKKKWWKKK....
.KWKKKWWKWWKKK.
.KWWKKWWKWWKWK.
.KWWKWWWKWWKWK.
..KWWWWWWWWWLK.
KKKWWWWWWWWWLK.
KWWKWWWWWWWWLK.
.KWWWWWWWWWLLK.
..KWWWWWWWWLK..
...KWLLLLLLLK..
....KKKKKKKK...'''
FIST = '''..KKKKKKKKKK..
.KWWKWWKWWKWK.
.KWLKWLKWLKLK.
KKLLLLLLLLLLK.
KWWWWWLLLLLLK.
KWLLLKKLLLLLK.
.KWLLLLLLLLPK.
..KWLLLLLLPK..
...KKKKKKKK...'''
MOVE = '''.......K.......
......KWK......
.....KWWWK.....
....KKKWKKK....
...K..KWK..K...
..KK..KWK..KK..
.KWKKKKWKKKKWK.
KWWWWWWWWWWWWWK
.KWKKKKWKKKKWK.
..KK..KWK..KK..
...K..KWK..K...
....KKKWKKK....
.....KWWWK.....
......KWK......
.......K.......'''
RESIZE = '''....K.........K....
...KWK.......KWK...
..KWWKKKKKKKKKWWK..
.KWWWWWWWWWWWWWWWK.
..KWWKKKKKKKKKWWK..
...KWK.......KWK...
....K.........K....'''
BUSY = '''KKKKKKKKKKK
KYYYYYYYYYK
.KWWWWWWWK.
.KWCCCCCCK.
..KWWWWWK..
...KWWWK...
....KWK....
...KWWWK...
..KWWWWWK..
.KWCCCCCCK.
.KWWWWWWWK.
KYYYYYYYYYK
KKKKKKKKKKK'''
STOP = '''....KKKKKK....
..KKTTTTTTKK..
.KTTTTTTTTTTK.
.KTTTWWWWTTTK.
KTTTTTWWWWWTTK
KTTWTTTWWWWTTK
KTTWWTTTWWWTTK
KTTWWWTTTWWTTK
KTTWWWWTTTWTTK
KTTWWWWWTTTTTK
.KTTTWWWWTTTK.
.KTTTTTTTTTTK.
..KKTTTTTTKK..
....KKKKKK....'''
HOT = {'normal': (1, 1), 'link': (6, 1), 'text': (6, 10), 'wait': (7, 8), 'progress': (1, 1),
       'grab': (8, 8), 'grabbing': (8, 8), 'not-allowed': (8, 8), 'move': (8, 8),
       'ew-resize': (10, 10), 'ns-resize': (10, 10), 'nwse-resize': (10, 10), 'nesw-resize': (10, 10)}
SIZE = 48


def cursor(name, role, f):
    im = blank(SIZE)
    im.alpha_composite(portrait(name, f, role), (13, 12))
    if role in ('normal', 'progress'):
        stamp(im, 1, 1, ARROW)
        if role == 'progress':
            stamp(im, 12, 2, BUSY)
    elif role == 'link':
        stamp(im, 1, 1, HAND)
        if f in (1, 2, 3):
            stamp(im, 12, 4 - f, '..O..\n..Y..\nOYWYO\n..Y..\n..O..')
    elif role == 'text':
        stamp(im, 1, 1, 'KKKK...KKKK\nKWWWKKKWWWK\nKKKKKWKKKKK\n' + '....KWK....\n' * 13 + 'KKKKKWKKKKK\nKWWWKKKWWWK\nKKKK...KKKK')
    elif role == 'wait':
        stamp(im, 2, 2, BUSY)
        for i in range(6):
            stamp(im, 5 + i % 3 * 2, 11 - i // 3 if i < f else 5 + i // 3, 'O')
    elif role == 'not-allowed':
        stamp(im, 1, 1, STOP)
    elif role == 'move':
        stamp(im, 1, 1, MOVE)
    elif role == 'grab':
        stamp(im, 1, 2, OPEN)
    elif role == 'grabbing':
        stamp(im, 1, 4, FIST)
    else:
        arrow = blank(21)
        stamp(arrow, 1, 7, RESIZE)
        angle = {'ew-resize': 0, 'ns-resize': 90, 'nwse-resize': -45, 'nesw-resize': 45}[role]
        if abs(angle) == 45:
            arrow = blank(21)
            diag = 'KKKKKKK\nKWWWWK.\nKWWWK..\nKWWWWK.\nKWKKWWK\nKK..KWW\nK....KW'
            ImageDraw.Draw(arrow).line((5, 5, 15, 15), PAL['K'], width=4)
            ImageDraw.Draw(arrow).line((5, 5, 15, 15), PAL['W'], width=2)
            stamp(arrow, 3, 3, diag)
            stamp(arrow, 11, 11, diag[::-1])
            angle = 0 if angle < 0 else 90
        im.alpha_composite(arrow.rotate(angle))
    return sticker(im)


def preview(im, path, zoom):
    bg = Image.new('RGBA', im.size, '#bdb1e2')
    bg.alpha_composite(im)
    scale(bg, zoom).save(path)


def build(dest):
    OUT.mkdir(exist_ok=True)
    roles = {}
    for row, (role, (x, y)) in enumerate(HOT.items()):
        delays = [650, 200, 300, 240, 110, 340] if role in ('normal', 'text') else [160, 130, 170, 140, 110, 160]
        roles[role] = dict(row=row, hx=x, hy=y, d=delays)
    manifest = dict(size=SIZE, names=list(CAST), roles=roles)
    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    catalog = blank(34 * len(CAST), 36 * 6)
    poses = blank(SIZE * len(HOT), SIZE * len(CAST))
    for j, name in enumerate(CAST):
        atlas = blank(SIZE * 6, SIZE * len(HOT))
        for f in range(6):
            catalog.alpha_composite(portrait(name, f, 'link'), (j * 34, f * 36))
            for i, role in enumerate(HOT):
                tile = cursor(name, role, f)
                atlas.alpha_composite(tile, (f * SIZE, i * SIZE))
                if f == j % 6:
                    poses.alpha_composite(tile, (i * SIZE, j * SIZE))
        atlas.save(OUT / (name + '.png'))
    catalog.save(OUT / 'portraits.png')
    if dest:
        dest.mkdir(parents=True, exist_ok=True)
        preview(catalog, dest / 'casting.png', 5)
        preview(poses, dest / 'curseurs.png', 2)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', type=Path)
    build(parser.parse_args().preview)
