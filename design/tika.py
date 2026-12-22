#!/usr/bin/env python3
"""Tika, gardienne du temps. python3 design/tika.py [--preview DOSSIER]
Chaque pose inclut son sablier. La carte des grains suit le verre, même en vol.
"""
import argparse
import json
from pathlib import Path

from PIL import Image

from casting import SKIN, head, preview
from trait import PUBLIC, ellipse, limb, move, render, save, shape, spark

OUT = PUBLIC / 'sprites'
# Repère du jeu : 80 × 64 par pose. On dessine à l’échelle 10, on exporte à l’échelle 4.
W, H, N, K = 80, 64, 8, 4
PAL = dict(h='#46c9c4', l='#b9fff0', d='#2d93ad', x='#c23a63', a='#ff646f', e='#2f7fc0')
COAT, DARK, GOLD = '#8066da', '#524488', '#ffe579'


def pony(sway):
    s = sway * 9
    return (shape(f'M150 40C60 -20 -30 40 {-16-s} 140C{-10-s} 200 {-6-s} 230 {-34-s} 262C{26-s} 280 {74-s} 246 {76-s} 196Q{92-s} 214 {86-s} 238C130 200 120 130 150 110Z', PAL['h'], 13)
            + shape(f'M112 110C96 150 {76-s} 170 {76-s} 196C{66-s} 240 {20-s} 262 {-20-s} 260C{20-s} 236 {30-s} 206 {34-s} 180Q66 160 112 110Z', PAL['d'], 0)
            + shape(f'M96 34C40 14 4 50 {6-s} 116Q24 70 66 58L52 78Q74 56 96 34Z', PAL['l'], 0))


CLOCK = (ellipse(0, 0, 58, 58, GOLD, 12) + ellipse(0, 0, 41, 41, '#fffaff', 7) + shape('M0-24V0H18', w=9)
         + ellipse(0, -68, 13, 10, GOLD, 9))


def scarf(i, walking):
    w = (i % 4) * 8 - 12
    tip = -190 if walking else -160
    return (shape(f'M-60 30C-110 {30+w} -130 {60-w} {tip} {34+w}L{tip+22} {74+w}L{tip-6} {104+w}C-120 {104-w} -90 {80+w} -40 76Z', PAL['a'], 12)
            + shape(f'M-64 66C-100 {70+w} -124 {96-w} {tip+6} {92+w}L{tip-6} {104+w}C-120 {104-w} -90 {80+w} -40 76Z', PAL['x'], 0))


def boot(x, y, angle=0):
    return move(shape('M-26-52H26V-10Q56-6 54 24H-28Z', PAL['a'], 12) + shape('M-28 14H54V26H-28Z', DARK, 0)
                + shape('M-28 24H54', w=12) + shape('M-26-52H26V-34H-26Z', '#fffaff', 10), x, y, angle=angle)


def dress():
    return (shape('M-62 66H62C74 100 92 124 100 146Q0 178 -100 146C-92 124 -74 100 -62 66Z', PAL['a'], 12)
            + shape('M-34 84L-48 152M0 88V162M34 84L48 152', w=9, ink=PAL['x'])
            + shape('M-98 138Q0 168 98 138L100 148Q0 178 -100 148Z', '#fffaff', 0) + shape('M-100 146Q0 178 100 146', w=12)
            + shape('M-56-10H56C70 20 74 50 70 76Q0 94 -70 76C-74 50 -70 20 -56-10Z', COAT, 12)
            + shape('M44-6C58 22 62 48 60 72Q40 80 22 82C36 54 44 24 44-6Z', DARK, 0)
            + shape('M0 8V80', w=8) + ellipse(-16, 34, 6, 6, GOLD) + ellipse(-16, 58, 6, 6, GOLD))


GLASS = (shape('M-10 0C-14-24-46-28-46-64H46C46-28 14-24 10 0C14 24 46 28 46 64H-46C-46 28-14 24-10 0Z', '#cdf8ff', 11)
         + shape('M-34-54Q-32-34-20-26M-34 54Q-32 40-22 32', w=8, ink='#ffffff')
         + shape('M-58-60V60M58-60V60', w=22) + shape('M-58-60V60M58-60V60', w=7, ink=GOLD)
         + shape('M-72-84H72V-62H-72ZM-72 62H72V84H-72Z', GOLD, 11) + shape('M-64-70H64M-64 76H64', w=7, ink='#eb9a46'))
DROP = shape('M0-34C12-10 24 2 24 16A24 24 0 0 1 -24 16C-24 2-12-10 0-34Z', '#8ffff4', 10)


def draw_girl(action, i):
    walking = action in ('walk', 'panic')
    panic = action == 'panic'
    cheer = action == 'cheer'
    trip = action == 'trip'
    pickup = action == 'pickup'
    bounce = [0, -1, -2, -1, 0, -1, -2, -1][i] if walking else [0, 0, -1, -1, -1, 0, 0, 0][i]
    jump = [0, 1, -1, -2, -2, -2, -1, 0][i] if cheer else 0
    crouch = [0, 0, 2, 4, 6, 8, 8, 7][i] if trip else [7, 6, 4, 3, 5, 6, 3, 0][i] if pickup else 0
    look = [0, -1, -2, -2, 0, 2, 2, 1][i] if action == 'look' else 0
    x = 28 + ([0, 1, 2, 3, 4, 5, 5, 5][i] if trip else [5, 6, 8, 11, 14, 16, 16, 16][i] if pickup else 0)
    y = 35 + (0 if crouch else bounce) + crouch + jump
    X, Y = 10 * x, 10 * y
    out = ''
    tilt = (2 if walking else look // 2) + crouch // 2
    top = -28 + (1 if panic else 0)
    hx, hy = X + 10 * tilt, Y + 10 * top
    out += move(pony((i // 2) % 2 + (1 if walking else 0)), hx - 232, hy + 20)
    out += move(scarf(i, walking), X, Y - 6)
    # Deux appuis alternés : talon, passage, pointe, envol.
    for side in (-1, 1):
        s = (i + (4 if side > 0 else 0)) % N
        stride = [-5, -3, 0, 3, 5, 3, 0, -3][s] if walking or (pickup and i < 4) else 0
        lift = [0, 2, 4, 2, 0, 0, 0, 0][s] if walking else 0
        dx = side * (4 + bool(crouch)) + stride + (stride / 2 if panic else 0) + (side * crouch / 2 if crouch else 0)
        fx, fy = X + 10 * dx, 572 - 10 * lift + 10 * jump
        out += limb(f'M{X+side*34} {Y+120}L{fx:g} {fy-40}', '#fffaff' if side > 0 else '#d9ccff', 30, 11)
        out += boot(fx, fy, 12 if lift > 1 else 0)
    reach = (trip and i >= 2) or (pickup and i < 5)
    if not cheer:
        out += limb(f'M{X-52} {Y+16}Q{X-104} {Y+34} {X-96-(20 if walking else 0)} {Y+84}', COAT, 34, 11)
        out += ellipse(X - 96 - (20 if walking else 0), Y + 92, 20, 20, SKIN, 11)
    out += move(dress(), X, Y)
    if reach:
        out += limb(f'M{X+50} {Y+16}Q{X+104} {Y+22} {X+140} {Y+52}', COAT, 34, 11) + ellipse(X + 148, Y + 58, 20, 20, SKIN, 11)
    # Regard, paupières, bouche et effets liés au geste.
    face = 'open'
    if panic or (trip and i in (1, 2, 3)):
        face = 'wide'
    elif (trip and i >= 4) or (pickup and i < 2):
        face = 'cross'
    elif cheer or (action == 'flip' and i in (4, 5)):
        face = 'happy'
    elif (action == 'idle' and i == 6) or (action == 'look' and i == 4):
        face = 'shut'
    mouth = 'open' if panic or cheer or crouch else 'smile'
    gaze = 6 * (1 if walking else look // 2)
    out += move(head(PAL, 0, face, mouth, gaze), hx - 238, hy - 84, 1.4)
    out += move(CLOCK, hx - 128, hy + 74, angle=-12)
    if cheer:
        out += limb(f'M{X-50} {Y+20}Q{X-120} {Y+10} {X-140} {Y-50+10*(i%2)}', COAT, 34, 11)
        out += ellipse(X - 142, Y - 62 + 10 * (i % 2), 21, 21, SKIN, 11)
    if panic:
        out += move(DROP, X - 176 - 10 * (i % 3), Y - 130, .8, 20) + move(DROP, X - 230, Y - 190 - 10 * (i % 3), .65, 30)
    if cheer or (trip and i >= 4):
        for gx, gy, r in ((-210, -270 - 10 * (i % 4), 34), (200, -250 + 10 * (i % 4), 28), (250, -150 - 10 * (i % 5), 38)):
            out += move(spark(r, GOLD, 8), X + gx, Y + gy)
    return out, x, y


def pose(action, i):
    art, x, y = draw_girl(action, i)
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
    art += move(GLASS, gx * 10, gy * 10, angle=angle)
    if (action not in ('trip', 'pickup', 'flip') or (action == 'pickup' and i >= 4)
            or (action == 'flip' and i in (0, 1, 6, 7)) or (action == 'trip' and not i)):
        art += limb(f'M{x*10+48} {y*10+22}Q{x*10+60} {y*10+66} {gx*10-70} {gy*10+18}', COAT, 34, 11)
        art += ellipse(gx * 10 - 54, gy * 10 + 16, 20, 20, SKIN, 11)
    return art, [gx, gy, angle % 180]


def build(dest):
    actions = {'idle': 185, 'walk': 100, 'look': 265, 'trip': 120, 'pickup': 125,
               'panic': 64, 'flip': 85, 'cheer': 120}
    sheet = Image.new('RGBA', (N * W * K, len(actions) * H * K))
    rows = {}
    for row, (action, delay) in enumerate(actions.items()):
        glass = []
        for i in range(N):
            art, center = pose(action, i)
            sheet.alpha_composite(render(art, W * K, H * K, '0 0 800 640'), (i * W * K, row * H * K))
            glass.append(center)
        rows[action] = dict(row=row, ms=delay, glass=glass)
    save(sheet, OUT / 'tika.webp')
    meta = dict(w=W, h=H, k=K, foot=60, anchor=28, rows=rows)
    (OUT / 'tika.json').write_text(json.dumps(meta, separators=(',', ':')) + '\n')
    if dest:
        dest.mkdir(parents=True, exist_ok=True)
        preview(sheet, dest / 'tika.png', .5)
        preview(sheet.crop((0, 0, 3 * W * K, H * K)), dest / 'tika-detail.png')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', type=Path)
    build(parser.parse_args().preview)
