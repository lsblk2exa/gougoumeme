#!/usr/bin/env python3
"""Tika, gardienne du temps. python3 design/tika.py [--preview DOSSIER]
Chaque pose inclut son sablier. La carte des grains suit le verre, même en vol.
"""
import argparse
import json

from PIL import ImageDraw
from pathlib import Path

from casting import PAL, PUBLIC, blank, preview, stamp

OUT = PUBLIC / 'sprites'
W, H, N = 80, 64, 8
COLORS = {**PAL, 'h': '#46c9c4', 'l': '#aaffef', 'd': '#367ab0', 'b': '#414378',
          'a': '#ff646f', 'r': '#b74169', 'g': '#fff5a9', 'v': '#b1a3ff', 's': '#c77a95'}

HAIR = '''
...........KKKKKKKKKKKK...........
........KKKddhhhhhhhhhdKKK........
......KKdhhhhhllllllllhhhdKK......
.....KdhhhllllllllllllllhhhdK.....
....KdhhlllhhhhhhhhhhhllllhhdK....
...KdhhllhhhhhhhhhhhhhhhlllhhdK...
..KdhhlWhhhhhhhhhhhhhhhhhhllhhdK..
..KhhlWWhhhhlhhhhhhhhhhhhhhhlhdK..
.KdhlWllhhhlhhhhlhhhhhllhhhhhldhK.
.KhhllhhhhlhhhhlhhhhhhhlhhhhhhhdK.
.KhhlhhhhlhhhhhlhhhhhhhhlhhhhhhdK.
KdhhlhhhhhhhhhhhhdhhhhhhhhhhhhhhdK
KhhhlhhhhhhhhhhhdShhhhhhhhhhhhhhdK
KhhhhhhhhhhdhhhdSSdhhhhhdhhhhhhhdK
KhhhhhhhhhdShhhdSSdhhhhhdhhhhhhhdK
KdhhhhhdhdSShhdSSSSdhhhhdhdhhhhhdK
KdhhhhdhdFFShdSFFFFSdhhhdSdhhhhhdK
KdhhhhdhKFFFdFFFFFFFSdhhKFKdhhhhdK
KdhhhdhhKFFFFFFFFFFFFSdhKFKdhhhhdK
KdhhhdhdFFFFFFFFFFFFFFSdFFFdhhhhdK
KdhhhdhdFFFFFFFFFFFFFFFFFFFdhhhhdK
KdhhhdhdFFFFFFFFFFFFFFFFFFFdhhhhdK
.KdhhdhdFFRRRRFFFFFFFFFRRRRdhhhdK.
.KdhhdhdFFRRRRFFFFFFFFFRRRRdhhhdK.
.KdhhdhdSFFFFFFFFFFFFFFFFFSdhhhdK.
.KdhhhddKSFFFFFFFFFFFFFFFSKdhhhdK.
..KdhhddKKSSFFFFFFFFFFFSSKKdhhdK..
..KdhdhdKbKKSSSSSSSSSSSKKbKhdhdK..
..KddhdKbdbbKKKKKKKKKKKbbdKhhddK..
...KddKbdddbbbbbbbbbbbdddbKdddK...
....KK.KKKKKKKKKKKKKKKKKKK.KKK....'''
PONY = '''
......KKKKKK.....
....KKhlhhhdKK...
...KhlllhlhhhdK..
..KhlWllhhhlhhdK.
.KhlWlhhhhhhhhdK.
.KhlhhhhhhhhhhddK
KdhhhhhddhddhhddK
KhhhhhddKdbddhhdK
KhhlhhdK.KbbddhdK
KhlhhddK..KbbddK.
KhlhhdK....KKKK..
KhlhhdK..........
KhlhhddK.........
KdhhhhdK.........
KdhhhhhdK........
.KdhhhhhdK.......
.KdhhhhdhdKK.....
..KdhhhhdhhdKKK..
...KddhhhdddhhdK.
....KKddddhhhdK..
......KKdddddK...
........KKKKK....'''
CLOCK = '''
....KKKKK....
...KOYYYOK...
....KKKKK....
..KKYgggYKK..
.KYgWWKWWgYK.
.KYWgWKWWWOK.
KYgWWWKWWWgOK
KYgWWWKKKWgOK
KYgWWWWWWWgOK
.KOWWWWWWgOK.
.KOYggKggYOK.
..KKOYYYOKK..
....KKKKK....'''
SCARF = '''
.KKKKK.......
KRRRRaKK....K
KaaRRaaaKKKKa
.KrrraaRRaaaa
..KrrrraaaarK
.KaaKKKrrrK..
KrrK...KKK...
KKK..........'''
DRESS = '''
....KKKKKKKKKK....
...KvvvWWWWvvvK...
..KVvvvYggYvvvVK..
.KVVvVbaYYabVvVVK.
.KVbbVVbaabVVbbVK.
..KbbVVVYOVVVbbK..
...KbVVVWWVVVbK...
...KbbbbYObbbbK...
..KagaaaYYaaaaaK..
..KaaaraaaaraaaK..
.KaRaarRaaRraaRaK.
.KaaarraaaarraaaK.
KraaarraaaarraaarK
KgrrrggrrrrggrrrgK
.KWWWWWWWWWWWWWWK.
..KKKKKKKKKKKKKK..'''
ARM = '''..KKKK..
.KvvvVK.
KvvVVVbK
KVVVVbbK
KbbbbbK.
KggggYK.
.KYYOK..
.KFFSK..
.KFFSK..
..KKK...'''
BOOT = '''.KKKKK..
.KWWvK..
.KWWvK..
.KWWvK..
.KaaaK..
.KaYaKK.
.KaaRRaK
.KraaaaK
.KbbbbbK
..KKKKK.'''
EYE = '''KKKKK
.KWWK
.KWbK
.KbdK
.KdhK
.KhlK
..KK.'''
PANIC = '''.KKK.
KWWWK
KWKWK
KWKWK
KWWWK
.KKK.'''
HAPPY = '''.....
..KK.
.K..K
K....'''
DAZED = '''K...K
.K.K.
..K..
.K.K.
K...K'''
GLASS = '''
.KKKKKKKKKKKKK.
KYgggYYYYYYYYOK
KOOOOOOOOOOOOrK
.KKbCCCCCCCbKK.
.KYKWClllCWKYK.
.KYKWCCCCCbKYK.
.KYbKWCCCbKbYK.
.KYb.KWCbK.bYK.
.KYb..KWK..bYK.
.KYb.KWCbK.bYK.
.KYbKWCCCbKbYK.
.KYKWCCCCCbKYK.
.KYKWClllCWKYK.
.KKbCCCCCCCbKK.
KYgggYYYYYYYYOK
KOOOOOOOOOOOOrK
.KKKKKKKKKKKKK.'''
GLINT = '''..Y..
..g..
YgWgY
..g..
..Y..'''
DROP = '''..K..
.KCK.
.KCK.
KWCCK
KWCUK
.KUK.
..K..'''


def draw_girl(action, i):
    im = blank(W, H)
    walking = action in ('walk', 'panic')
    panic = action == 'panic'
    cheer = action == 'cheer'
    trip = action == 'trip'
    pickup = action == 'pickup'
    bounce = [0, -1, -2, -1, 0, -1, -2, -1][i] if walking else [0, 0, -1, -1, -1, 0, 0, 0][i]
    jump = [0, 1, -1, -2, -2, -2, -1, 0][i] if cheer else 0
    crouch = [0, 0, 2, 4, 6, 8, 8, 7][i] if trip else [7, 6, 4, 3, 5, 6, 3, 0][i] if pickup else 0
    look = [0, -1, -2, -2, 0, 2, 2, 1][i] if action == 'look' else 0
    x = 28
    if trip:
        x += [0, 1, 2, 3, 4, 5, 5, 5][i]
    if pickup:
        x += [5, 6, 8, 11, 14, 16, 16, 16][i]
    y = 35 + (0 if crouch else bounce) + crouch + jump

    def put(dx, dy, art, flip=False):
        stamp(im, x + dx, y + dy, art, COLORS, flip)

    # Deux appuis alternés : talon, passage, pointe, envol.
    pen = ImageDraw.Draw(im)
    for side in (-1, 1):
        s = (i + (4 if side > 0 else 0)) % N
        stride = [-5, -3, 0, 3, 5, 3, 0, -3][s] if walking or (pickup and i < 4) else 0
        lift = [0, 2, 4, 2, 0, 0, 0, 0][s] if walking else 0
        dx = side * (4 + bool(crouch)) + stride - 4
        if panic:
            dx += stride // 2
        if crouch:
            dx += side * crouch // 2
        leg = (x + side * 4, y + 12, x + dx + 3, 52 - lift + jump)
        pen.line(leg, COLORS['K'], width=6)
        pen.line(leg, COLORS['v' if side < 0 else 'W'], width=3)
        stamp(im, x + dx, 50 - lift + jump, BOOT, COLORS, side < 0 and not walking)
    put(-9, 0, DRESS)
    put(-20 - (i % 2), 0 if walking else 2, SCARF)
    if not cheer:
        put(-12 - (2 if walking else 0), 1, ARM)
    reach = trip and i >= 2 or pickup and i < 5
    put(9 if reach else 5, 1, ARM, True)
    head = (2 if walking else look // 2) + (crouch // 2)
    dy = -28 + (1 if panic else 0)
    put(head - 26, dy + 3 + (i // 2) % 2, PONY)
    put(head - 19, dy + 1, '...KKK..KKK\n..KgaaKKaaK\n.KRaaarrraK\n.KaaaKKaraK\n..KrK..KrK.\n...K....K..')
    put(head - 17, dy, HAIR)
    put(head - 18, dy + 3, CLOCK)
    put(head - 6, dy - 3, '...KKKKK..\n..KhlhhhdK\n.KhKKKKhdK\n.KK...KhdK\n......Khhd')
    # Regard, paupières, bouche et effets liés au geste.
    wink = (action == 'idle' and i == 6) or (action == 'look' and i == 4)
    for side in (-1, 1):
        eye = EYE
        if panic or (trip and i in (1, 2, 3)):
            eye = PANIC
        elif (trip and i >= 4) or (pickup and i < 2):
            eye = DAZED
        elif cheer or (action == 'flip' and i in (4, 5)):
            eye = HAPPY
        elif wink:
            eye = '.....\n.....\nKKKKK'
        gaze = (1 if walking else look // 2)
        put(head + side * 6 - 1 + gaze, dy + 16, eye, side > 0)
    mouth = '.KKK.\nKaaaK\nKRRRK\n.KKK.' if panic or cheer or crouch else 'K...K\n.KKK.'
    put(head - 1, dy + 22, mouth)
    if panic:
        put(-18 - i % 3, dy + 13, DROP)
        put(-26, dy + 7 - i % 3, DROP)
    if cheer or (trip and i >= 4):
        put(-23, -29 - i % 4, GLINT)
        put(16, -27 + i % 4, GLINT)
        put(23, -18 - i % 5, GLINT)
    if cheer:
        put(-18, -6 + i % 2, '..KKKK..\n.KFFFSK.\n.KFFFSK.\n.KYYYOK.\n.KvvVbK.\n..KVVVKK\n..KbbVVK\n...KbbVK\n....KKKK')
    return im, x, y


def pose(action, i):
    im, x, y = draw_girl(action, i)
    # Points d'ancrage dans le repère du corps ou trajectoire libre du sablier.
    gx, gy, angle = x + 13, y + 6, 0
    if action == 'flip':
        gy -= [0, 3, 10, 15, 17, 12, 4, 0][i]
        gx += [0, 2, 6, 8, 8, 6, 2, 0][i]
        angle = [0, 0, 35, 75, 110, 150, 180, 180][i]
    if action == 'trip':
        gx = [41, 46, 52, 57, 61, 63, 64, 64][i]
        gy = [41, 32, 24, 21, 24, 35, 47, 51][i]
        angle = [0, 25, 50, 80, 120, 150, 180, 180][i]
    if action == 'pickup':
        gx = [64, 64, 64, 64, 64, 62, 59, 57][i]
        gy = [51, 51, 51, 51, 51, 49, 45, 41][i]
    glass = blank(25)
    stamp(glass, 5, 4, GLASS, COLORS)
    im.alpha_composite(glass.rotate(-angle), (gx - 12, gy - 12))
    if (action not in ('trip', 'pickup', 'flip') or (action == 'pickup' and i >= 4)
            or (action == 'flip' and i in (0, 1, 6, 7)) or (action == 'trip' and not i)):
        stamp(im, gx - 11, gy, '.KKKKK.\nKvvVgFK\nKVbbYFK\n.KKKKK.', COLORS)
    return im, [gx, gy, angle % 180]


def build(dest):
    actions = {'idle': 185, 'walk': 100, 'look': 265, 'trip': 120, 'pickup': 125,
               'panic': 64, 'flip': 85, 'cheer': 120}
    sheet = blank(N * W, len(actions) * H)
    rows = {}
    for row, (action, delay) in enumerate(actions.items()):
        glass = []
        for i in range(N):
            tile, center = pose(action, i)
            sheet.alpha_composite(tile, (i * W, row * H))
            glass.append(center)
        rows[action] = dict(row=row, ms=delay, glass=glass)
    OUT.mkdir(exist_ok=True)
    sheet.save(OUT / 'tika.png')
    meta = dict(w=W, h=H, foot=60, anchor=28, rows=rows)
    (OUT / 'tika.json').write_text(json.dumps(meta, separators=(',', ':')) + '\n')
    if dest:
        dest.mkdir(parents=True, exist_ok=True)
        preview(sheet, dest / 'tika.png', 2)
        preview(sheet.crop((0, 0, 3 * W, H)), dest / 'tika-detail.png', 6)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', type=Path)
    build(parser.parse_args().preview)
