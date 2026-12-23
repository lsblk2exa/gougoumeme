"""python3 design/theatre.py : calques des pantins et accessoires de scène.
Les tracés partent avec la page : pas d'image attendue au milieu d'un coup.
"""
import json
from xml.etree import ElementTree as ET

import casting as cast
from flotte import air_bubble, profiles, seabed
from trait import PUBLIC, INK, ellipse, heart, move, shape, spark, star


def paths(art):
    def layer(node):
        a = node.attrib
        if node.tag == 'g':
            return [a['transform'], [layer(c) for c in node]]
        d = a.get('d') or [float(a[k]) for k in ('cx', 'cy', 'rx', 'ry')]
        return [d, a['fill'], float(a.get('stroke-width', 0)), a.get('stroke', INK)]
    return [layer(c) for c in ET.fromstring('<g>' + art + '</g>')]


def doll(name):
    p = cast.palette(name)
    cat = name == 'gougou'
    if cat:
        layers = cast.cat(p, 'open', 'smile', 0, parts=True)
    else:
        badge = {'suzu': move(cast.bow(p['a'], p['x']), 232, 92, angle=14),
                 'neige': move(cast.bow(p['a'], p['x']), 236, 96, angle=14),
                 'miel': cast.beret(p) + move(star(26), 238, 104, angle=12),
                 'prune': move(star(26), 98, 110, angle=-14), 'cacao': move(heart(.72), 100, 116, angle=-14),
                 'lune': move(cast.moon(), 236, 108), 'menthe': ''}[name]
        hair = {'suzu': cast.bun, 'menthe': cast.tail, 'prune': cast.ear, 'miel': lambda p: '',
                'neige': cast.rabbit, 'cacao': cast.bun, 'lune': cast.ear}[name](p)
        if name == 'menthe':
            hair += move(cast.bow(p['a'], p['x'], .62), 66, 134, angle=70)
        layers = cast.head(p, list(cast.CAST).index(name) % 3, parts=True)
        dress = cast.body(p, parts=True)
        assert isinstance(layers, dict) and isinstance(dress, dict)
        layers.update(dress, badge=badge, hair=hair,
                      braid=cast.braid(p) if name in ('suzu', 'neige', 'lune') else '',
                      sleeve=shape('M-7-13Q27-13 47 0L42 25Q17 18-6 13Z', p['a'], 8)
                      + shape('M6 9L40 11L39 19Z', p['x'], 0) + ellipse(51, 14, 14, 14, cast.SKIN, 8))
    assert isinstance(layers, dict)
    layers.update({k: cast.eyes(p['e'], k, 0, 214 if cat else 208, 52 if cat else 42)
                   for k in ('open', 'happy', 'shut', 'cross', 'wide')})
    return {k: paths(v) for k, v in layers.items() if v}


def props():
    gold = '#ffe579'
    return dict(heart=heart(), shine=spark(), laugh=cast.MOUTHS['open'], **cast.MOUTHS,
                o=ellipse(170, 236, 9, 10, '#cf416b', 5),
                crown=shape('M-63-31L-30-10L0-54L30-10L63-31L51 13H-51Z', gold, 7)
                + shape('M-51 8H51V24H-51Z', '#ffb448', 7) + shape('M0-31L13-12L0 3L-13-12Z', '#ff84c7', 5)
                + ''.join(ellipse(x, y, 8, 8, gold, 5) for x, y in [(-63,-34),(0,-55),(63,-34)]),
                cloud=shape('M-68 23C-110 20-99-32-66-25Q-54-66-16-48C6-81 54-57 51-32C96-41 111 19 67 23Z', '#7466af', 7)
                + shape('M-86-3Q-83-24-61-18Q-54-49-16-40L-39-29L-34-22Z', '#b9a0ff', 0)
                + shape('M-24-16L-10-10M24-16L10-10M-7 6Q0-3 7 6', w=6),
                drop=shape('M0-15Q20 9 0 12Q-20 9 0-15Z', '#92f5ff', 4),
                umbrella=shape('M0-80V4Q0 21 18 14', w=8)
                + shape('M-128-12Q-108-79 0-73Q108-79 128-12Q98-42 63-14Q31-39 0-15Q-33-39-66-14Q-104-42-128-12Z', '#ff84c7', 7)
                + shape('M-59-23Q-42-61 0-69Q-19-53-5-23Q-33-40-59-23ZM59-23Q42-61 0-69Q19-53 5-23Q33-40 59-23Z', '#fffaff', 0))


def chifoumi():
    from desktop import hand, SLEEVES
    out = {}
    for i, sign in enumerate(('pierre', 'feuille', 'ciseaux')):
        for side, colors in enumerate(SLEEVES):
            out[f'hand{side}{i}'] = move(hand(sign, *colors), -150, -150)
    out['rock'] = (shape('M-87 16L-69-41L-23-73L38-61L81-17L89 30L45 65L-44 66L-83 43Z', '#9284c6', 8)
                   + shape('M-80 17L-65-37L-21-68L32-57L-13-41L-31 2Z', '#d2caff', 0)
                   + shape('M-73 43L-14 40L42 18L76-16L84 29L44 60L-43 62Z','#5d5096',0)
                   + shape('M-27 4L-10-37L36-50M-65 25L-41 27L-34 40',w=6,ink='#7061a0'))
    out['paper'] = (shape('M-80-84H43L80-48V84H-80Z','#fffaff',7) + shape('M43-84V-48H80Z','#92f5ff',6)
                    + shape('M-54-43H3M-54-18H54M-54 7H54M-54 32H41M-54 57H20',w=7,ink='#aca2e9'))
    out['blade'] = (shape('M-40-8L105-8Q95 9 44 11L-42 9Z','#afeaff',7)
                    + shape('M4-4H93L62 3H4Z','#fff',0) + ellipse(-59,0,29,23,'#ff84c7',7) + ellipse(-60,0,14,10,'#fffaff',6))
    out['bolt'] = ellipse(0,0,13,13,'#ffe579',6) + shape('M-5 5L5-5',w=4)
    out['fold'] = (shape('M-101-75L-5-23L29 69H-101Z','#fffaff',6) + shape('M-99-68L-16-16L-96 43Z','#c6bdff',0))
    out['knot'] = cast.bow('#ff84c7','#d6509c')
    return out


def fortress():
    # La caméra franchit parfois deux bords de l'échiquier à la fois.
    tower = (shape('M-34 180V4H34V180Z', '#6557aa', 5)
             + shape('M10 7V180H30V7Z', '#524488', 0)
             + shape('M-44 12V-17H-26V-4H-10V-17H10V-4H26V-17H44V12Z', '#b9a0ff', 5)
             + shape('M-7 54V35Q0 21 7 35V54ZM-7 102V83Q0 69 7 83V102Z', '#ffe579', 4)
             + shape('M0-17V-74', w=5) + shape('M1-71L45-58L1-44Z', '#ff84c7', 5))
    gate = ''
    for x in (-48, -22, 22, 48):
        gate += move(shape('M-4-95H4V32L0 48L-4 32Z', '#b9a0ff', 3)
                     + shape('M-2-88V29', w=2, ink='#fff')
                     + shape('M-7 28H7L0 49Z', '#ffe579', 3), x, 0)
    gate += (shape('M-59-54H59V-39H-59Z', '#ff84c7', 4)
             + ''.join(ellipse(x, -46, 3, 3, '#ffe579', 2) for x in (-48,-22,22,48))
             + shape('M0-60L13-46L0-33L-13-46Z', '#ffe579', 3))
    return dict(tower=tower, gate=gate, moon=cast.moon())


def curtains():
    def panel(color, shade, light):
        cloth = shape('M-3-4H303V305H-3Z', color, 5)
        for x in range(0,300,60):
            cloth += move(shape('M3 0L23 293H0ZM41 0L54 295H36Z', shade, 0)
                          + shape('M25 0L33 218L39 0Z', light, 0)
                          + shape('M0 279Q30 303 60 279V295Q30 318 0 295Z', '#ffe579', 3), x, 0)
        return cloth + shape('M0 0H300V28Q225 95 150 35Q75 95 0 28Z', shade, 5)
    return dict(velvet=panel('#a887f7','#7954ca','#d6c6ff'), satin=panel('#ff84c7','#c53978','#ffbee4'),
                cup=shape('M-42-34H-68Q-68 15-24 13M42-34H68Q68 15 24 13', 'none', 10)
                + shape('M-47-46H47Q45 13 9 23V39H31V53H-31V39H-9V23Q-45 13-47-46Z', '#ffe579', 7)
                + shape('M-32-37L-17-37L-20-4Z', '#fff', 0) + move(heart(.38),0,-14))


def build():
    data = {n: doll(n) for n in cast.CAST}
    from desktop import piece, side_ship, cloud
    art = {**props(), **chifoumi(), **fortress(), **profiles(), **curtains()}
    art['mail'] = (shape('M-52-33H52V33H-52Z','#fffaff',7) + shape('M-51 32L0-10L51 32Z','#ffc7ea',5)
                   + shape('M-52-33L0 8L52-33Z','#92f5ff',6) + move(heart(.45),0,3))
    art['flag'] = shape('M-38 39V-42M-36-38Q-17-52 2-36Q21-24 41-40V4Q21 20 2 6Q-17-9-36 4Z','#ffe579',7)
    art['bubble'] = ellipse(0,0,96,96,'#92f5ff33',6) + shape('M-78-30Q-66-65-32-76M58 54L68 38', w=9, ink='#fff')
    art['impact'] = shape('M-15 0L-96 14L-81 19L-187 31L-112 17L-128 12ZM-119 22L-152 45L-110 23Z',INK,0)
    art['chips'] = shape('M-15-9L5-15L19-2L13 14L-8 12Z','#b9a0ff',4) + shape('M-10-7L5-11L13-5L0-4Z','#fffaff',0)
    art['hullUnknown'] = side_ship('#c6d9fc','#8a81cf')
    art['bank'] = cloud(-120, 0, 1, False)
    art['shell'] = shape('M-28-15H6Q25-13 36 0Q25 13 6 15H-28Z','#ff84c7',6) + shape('M-14-14L-38-25V25L-14 14Z','#ffe579',5) + shape('M-6-7H11', w=6, ink='#fff')
    art['flame'] = shape('M0 0C-62 0-51-66-34-91Q-25-61-18-64Q-29-116 13-145Q5-94 32-75Q35-97 42-96C57-62 69 0 0 0Z','#ff526f',6) + shape('M0-5Q-36-5-26-56L-12-43Q-16-71 6-89Q9-66 26-40Q36-9 0-5Z','#ffe579',0)
    art['foam'] = shape('M-114 0Q-63-4-95-82Q-54-78-43-48C-63-109-3-129-7-191Q35-157 16-97Q37-121 71-121Q43-84 47-46Q62-66 95-59Q76-19 116 0Z','#fffaff',6) + shape('M-74 0L-63-41L-32-14Q-31-80-9-112Q-11-46 6-41L27-68Q23-32 40-17L60-31L75 0Z','#92f5ff',0)
    for key in 'pnbrqkPNBRQK':
        art[key] = move(piece(key.upper(), key.isupper()), -50, -50)
    art.update(seabed=seabed(), airBubble=air_bubble())
    data['props'] = {k: paths(v) for k, v in art.items()}
    text = ',\n'.join(f'  {k}: ' + json.dumps(v, separators=(',', ':')) for k, v in data.items())
    (PUBLIC / 'sprites/traits.js').write_text('// Généré par design/theatre.py\nconst Traits = {\n' + text + '\n};\n')


if __name__ == '__main__':
    build()
