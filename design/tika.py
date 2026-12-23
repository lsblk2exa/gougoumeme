#!/usr/bin/env python3
"""python3 design/tika.py : éléments articulés de la gardienne du temps."""
import json
from bisect import bisect_left

from casting import MOUTHS, SKIN, eyes, head
from theatre import paths
from trait import PUBLIC, ellipse, mirror, move, shape, spark

PAL = dict(h='#46c9c4', l='#b9fff0', d='#2d93ad', x='#c23a63', a='#ff646f', e='#2f7fc0')
COAT, DARK, GOLD = '#8066da', '#524488', '#ffe579'


def layers():
    face = head(PAL, parts=True)
    assert isinstance(face, dict)
    # Origine de la tête au cou, celle de la queue au nœud de la montre.
    art = {k: move(v, -238, -370, 1.4) for k, v in face.items() if k != 'lock'}
    art['locks'] = move(face['lock'] + mirror(face['lock'], 340), -238, -370, 1.4)
    for key in ('open', 'wide', 'happy', 'shut', 'cross'):
        art[key] = move(eyes(PAL['e'], key), -238, -370, 1.4)
    for key, path in MOUTHS.items():
        art['mouth_' + key] = move(path, -238, -370, 1.4)
    art['pony'] = (shape('M36-45C-54-105-144-45-130 55C-124 115-120 145-148 177C-88 195-40 161-38 111Q-22 129-28 153C16 115 6 45 36 25Z', PAL['h'], 13)
                   + shape('M-2 25C-18 65-38 85-38 111C-48 155-94 177-134 175C-94 151-84 121-80 95Q-48 75-2 25Z', PAL['d'], 0)
                   + shape('M-18-51C-74-71-110-35-108 31Q-90-15-48-27L-62-7Q-40-29-18-51Z', PAL['l'], 0))
    art['clock'] = (ellipse(0, 0, 58, 58, GOLD, 12) + ellipse(0, 0, 41, 41, '#fffaff', 7)
                    + shape('M0-24V0H18', w=9) + ellipse(0, -68, 13, 10, GOLD, 9))
    art['scarf'] = (shape('M0-19C-52-28-76 17-149-2L-129 30L-155 63C-78 65-66 37 0 29Z', PAL['a'], 12)
                    + shape('M0 16C-60 12-84 58-141 48L-155 63C-78 65-66 37 0 29Z', PAL['x'], 0))
    art['boot'] = (shape('M-26-52H26V-10Q56-6 54 24H-28Z', PAL['a'], 12) + shape('M-28 14H54V26H-28Z', DARK, 0)
                   + shape('M-28 24H54', w=12) + shape('M-26-52H26V-34H-26Z', '#fffaff', 10))
    art['dress'] = (shape('M-62 66H62C74 100 92 124 100 146Q0 178-100 146C-92 124-74 100-62 66Z', PAL['a'], 12)
                    + shape('M-34 84L-48 152M0 88V162M34 84L48 152', w=9, ink=PAL['x'])
                    + shape('M-98 138Q0 168 98 138L100 148Q0 178-100 148Z', '#fffaff', 0) + shape('M-100 146Q0 178 100 146', w=12)
                    + shape('M-56-10H56C70 20 74 50 70 76Q0 94-70 76C-74 50-70 20-56-10Z', COAT, 12)
                    + shape('M44-6C58 22 62 48 60 72Q40 80 22 82C36 54 44 24 44-6Z', DARK, 0)
                    + shape('M0 8V80', w=8) + ellipse(-16, 34, 6, 6, GOLD) + ellipse(-16, 58, 6, 6, GOLD))
    art['hand'] = ellipse(0, 0, 20, 20, SKIN, 11)
    art['glass'] = shape('M-10 0C-14-24-46-28-46-64H46C46-28 14-24 10 0C14 24 46 28 46 64H-46C-46 28-14 24-10 0Z', '#cdf8ff', 11)
    art['frame'] = (shape('M-34-54Q-32-34-20-26M-34 54Q-32 40-22 32', w=8, ink='#fff')
                    + shape('M-58-60V60M58-60V60', w=22) + shape('M-58-60V60M58-60V60', w=7, ink=GOLD)
                    + shape('M-72-84H72V-62H-72ZM-72 62H72V84H-72Z', GOLD, 11) + shape('M-64-70H64M-64 76H64', w=7, ink='#eb9a46'))
    art['drop'] = shape('M0-34C12-10 24 2 24 16A24 24 0 0 1-24 16C-24 2-12-10 0-34Z', '#92f5ff', 10)
    art['glint'] = spark(32, GOLD, 7)
    return {k: paths(v) for k, v in art.items()}


def levels():
    # Aire cumulée du demi-verre : même courbe que la découpe de glass().
    # Un pour cent du temps doit déplacer un pour cent du sable, pas de la hauteur.
    y = [0.0]
    area = [0.0]
    prev = 5.0
    for i in range(1, 1001):
        t = i / 1000
        u = 1 - t
        x = 5*u**3 + 27*u*u*t + 120*u*t*t + 40*t**3
        y.append(72*u*u*t + 84*u*t*t + 58*t**3)
        area.append(area[-1] + (x + prev) * (y[-1] - y[-2]))
        prev = x
    return [round(y[bisect_left(area, area[-1] * (i / 100))], 2) for i in range(101)]


if __name__ == '__main__':
    data = json.dumps(dict(layers(), levels=levels()), separators=(',', ':'))
    (PUBLIC / 'sprites/horloge.js').write_text('// Généré par design/tika.py\nconst Horloge = ' + data + ';\n')
