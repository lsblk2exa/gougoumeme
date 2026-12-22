"""python3 design/theatre.py : calques des pantins et accessoires de scène.
Les tracés partent avec la page : pas d'image attendue au milieu d'un coup.
"""
import json
from xml.etree import ElementTree as ET

import casting as cast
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


def build():
    data = {n: doll(n) for n in cast.CAST}
    from desktop import piece, side_ship, cloud
    art = props()
    for i, colors in enumerate([('#b9a0ff','#8065d0'), ('#ff9fd0','#e0609f'), ('#ffe579','#e0a545'), ('#92f5ff','#49bbda'), ('#fffaff','#b9a0ff')]):
        art['hull'+str(i)] = side_ship(*colors)
    art['hullUnknown'] = side_ship('#c6d9fc','#8a81cf')
    art['bank'] = cloud(-120, 0, 1, False)
    art['shell'] = shape('M-28-15H6Q25-13 36 0Q25 13 6 15H-28Z','#ff84c7',6) + shape('M-14-14L-38-25V25L-14 14Z','#ffe579',5) + shape('M-6-7H11', w=6, ink='#fff')
    art['flame'] = shape('M0 0C-62 0-51-66-34-91Q-25-61-18-64Q-29-116 13-145Q5-94 32-75Q35-97 42-96C57-62 69 0 0 0Z','#ff526f',6) + shape('M0-5Q-36-5-26-56L-12-43Q-16-71 6-89Q9-66 26-40Q36-9 0-5Z','#ffe579',0)
    art['foam'] = shape('M-114 0Q-63-4-95-82Q-54-78-43-48C-63-109-3-129-7-191Q35-157 16-97Q37-121 71-121Q43-84 47-46Q62-66 95-59Q76-19 116 0Z','#fffaff',6) + shape('M-74 0L-63-41L-32-14Q-31-80-9-112Q-11-46 6-41L27-68Q23-32 40-17L60-31L75 0Z','#92f5ff',0)
    for key in 'pnbrqkPNBRQK':
        art[key] = move(piece(key.upper(), key.isupper()), -50, -50)
    art['gate'] = ''.join(shape(f'M{x-4}-134H{x+4}V32L{x} 47L{x-4} 32Z', '#8273ca', 3) for x in range(-36, 37, 18))
    art['gate'] += shape('M-47-39H47V-28H-47Z', '#ff84c7', 4) + ''.join(ellipse(x, -34, 3, 3, '#ffe579', 2) for x in range(-36, 37, 18))
    data['props'] = {k: paths(v) for k, v in art.items()}
    text = ',\n'.join(f'  {k}: ' + json.dumps(v, separators=(',', ':')) for k, v in data.items())
    (PUBLIC / 'sprites/traits.js').write_text('// Généré par design/theatre.py\nconst Traits = {\n' + text + '\n};\n')


if __name__ == '__main__':
    build()
