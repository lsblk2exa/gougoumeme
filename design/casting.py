#!/usr/bin/env python3
"""Le casting de gougou. python3 design/casting.py [--preview DOSSIER]
Une planche par curseur : une ligne par geste, six poses par ligne.
"""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageFilter

from trait import PUBLIC, ellipse, heart, limb, mirror, move, render, save, shape, stamp, star

OUT = PUBLIC / 'cursors'
SKIN, SHADE, BLUSH = '#ffeadb', '#f7c3b4', '#ffa9b0'
# Chevelure (ombre, aplat, reflet), costume (ombre, aplat) et iris.
CAST = {
    'gougou': 'e25099 ff85c6 ffbee0 619bd2 8ffff4 8255b4',
    'suzu':   'd05c98 ff8bbb ffd3df 7760bc b9a0ff 9359bf',
    'menthe': '2f9ba6 4ed5c5 b9fff0 c04b86 ff99c9 198693',
    'prune':  '6b459c 9564cb d8b0ff ca427d ff799a 6d43b7',
    'miel':   'e08a45 ffb74e ffe890 328f9f 63ece2 d8713d',
    'neige':  '8f9ce0 b8caff ffffff 5760ac 8793f1 407dc0',
    'cacao':  '8d4757 ba6567 f0a08d d5555b ff8377 a44953',
    'lune':   '3d3480 5751a1 9d97ec 8b57c6 c98dff 7376d9',
}


def palette(name):
    return dict(zip('dhlxae', ['#' + c for c in CAST[name].split()]))


def eyes(iris, look='open', gaze=0, y=208, gap=42):
    """Deux grands yeux, en miroir : ouverts, joyeux, clos, en croix ou écarquillés."""
    out = ''
    for side in (-1, 1):
        x = 170 + side * gap + gaze
        if look == 'happy':
            out += shape(f'M{x-17} {y+7}Q{x} {y-20} {x+17} {y+7}', w=9)
        elif look == 'shut':
            out += shape(f'M{x-17} {y}Q{x} {y+15} {x+17} {y}', w=9)
        elif look == 'cross':
            out += shape(f'M{x-13} {y-13}L{x+13} {y+13}M{x+13} {y-13}L{x-13} {y+13}', w=9)
        elif look == 'wide':
            out += ellipse(x, y, 19, 23, '#fff', 8) + ellipse(x, y + 1, 6, 8)
        else:
            out += ellipse(x, y, 18, 25) + ellipse(x, y + 7, 13.5, 15.5, iris)
            out += ellipse(x, y + 3, 7, 10) + ellipse(x - 6, y - 8, 7, 8.5, '#fff') + ellipse(x + 6, y + 12, 4, 4, '#fff')
            out += shape(f'M{x-side*17} {y-13}Q{x-side*2} {y-33} {x+side*18} {y-12}L{x+side*27} {y-15}', w=6)
    return out


MOUTHS = {'smile': shape('M156 231Q163 240 170 232Q177 240 184 231', w=6),
          'open': shape('M155 230Q170 226 185 230Q183 250 170 250Q157 250 155 230Z', '#d8476f', 6) + shape('M163 245Q170 238 177 245', w=5, ink='#ffb3c4'),
          'sad': shape('M158 239Q170 228 182 239', w=6)}

# Frange : trois coupes, avec des pointes nettes qui s’arrêtent au-dessus des yeux.
FRINGES = [
    'M57 178C57 108 102 64 170 64C238 64 283 108 283 178C276 192 262 198 252 200Q246 176 234 160Q230 184 216 196Q214 170 196 150Q190 176 168 192Q168 168 152 150Q140 182 112 198Q116 178 108 162Q100 184 88 200C78 198 64 192 57 178Z',
    'M57 178C57 108 102 64 170 64C238 64 283 108 283 178L258 194Q246 176 238 178Q226 190 214 176Q200 188 188 176Q172 190 156 176Q142 188 128 176Q114 190 102 178Q94 176 82 194Z',
    'M57 178C57 108 102 64 170 64C238 64 283 108 283 178C278 194 264 202 252 208Q250 170 206 134Q200 160 176 172Q180 156 174 142Q142 186 90 208C78 202 64 192 57 178Z',
]
SHINE = 'M98 134C108 108 132 94 160 92L152 108L172 94L176 110L188 94C214 98 234 112 242 134L226 124L228 138L206 118L200 130L184 114L170 128L158 114L142 130L138 118L116 140L116 126Z'


def head(pal, fringe=0, look='open', mouth='smile', gaze=0, parts=False):
    out = shape('M170 64C238 64 286 108 284 184C286 236 262 266 230 266H110C78 266 54 236 56 184C54 108 102 64 170 64Z', pal['h'])
    out += shape('M278 176C280 226 262 258 236 261C254 236 262 206 258 168ZM62 176C60 226 78 258 104 261C86 236 78 206 82 168Z', pal['d'], 0)
    out += shape('M88 178C88 140 252 140 252 178V200C252 238 212 258 170 258C128 258 88 238 88 200Z', SKIN, 8)
    out += shape('M92 180C92 146 248 146 248 180Q210 166 170 166Q130 166 92 180Z', SHADE, 0)
    for side in (-1, 1):
        out += ellipse(170 + side * 60 + gaze / 2, 233, 13, 8, BLUSH)
    bangs = shape(FRINGES[fringe], pal['h'], 8) + shape(SHINE, pal['l'], 0)
    lock = shape('M84 166C64 186 62 236 76 268Q96 250 97 214Q98 186 84 166Z', pal['h'], 8) + shape('M75 206Q72 236 79 254Q86 240 88 222Q78 226 75 206Z', pal['d'], 0)
    if parts:
        return dict(face=out, fringe=bangs, lock=lock)
    return out + eyes(pal['e'], look, gaze) + move(MOUTHS[mouth], gaze) + bangs + lock + mirror(lock, 340)


def bun(pal):
    return ellipse(58, 100, 38, 38, pal['h'], 9) + shape('M36 116Q58 138 84 118Q90 100 82 84Q82 112 36 116Z', pal['d'], 0) + shape('M36 92Q42 76 58 74Q46 84 44 96Z', pal['l'], 0)


def tail(pal, sway=0):
    s = sway * 6
    return (shape(f'M78 128C28 104 {-2-s} 146 {12-s} 206C{18-s} 238 {4-s} 258 {8-s} 292C{30-s} 288 {46-s} 268 {50-s} 246Q{58-s} 262 {54-s} 282C{82-s} 252 72 208 74 182Z', pal['h'])
            + shape(f'M66 176C62 214 {72-s} 244 {58-s} 270Q{60-s} 250 {48-s} 232Q{36-s} 266 {14-s} 284C{42-s} 250 42 206 66 176Z', pal['d'], 0)
            + shape(f'M28 146Q14 170 {20-s} 200Q30 166 48 140Q38 138 28 146Z', pal['l'], 0))


def braid(pal):
    return shape('M80 214C54 244 60 286 74 318Q88 306 92 290Q96 300 94 314C122 290 116 246 112 224Z', pal['h']) + shape('M98 236C104 262 98 284 84 304Q88 284 78 270Q90 256 98 236Z', pal['d'], 0)


def ear(pal):
    return shape('M72 124C62 88 62 56 72 36C96 48 122 66 136 86Z', pal['h']) + shape('M84 104C78 84 78 70 82 60C94 66 106 76 114 86Z', '#ff9ecf', 0)


def rabbit(pal):
    return shape('M112 96C84 58 82 22 100 18C122 14 140 52 142 92Z', '#fffaff') + shape('M116 84C98 58 94 36 103 33C114 32 126 58 129 82Z', '#ff9ecf', 0)


def bow(color, dark, k=1.):
    return move(shape('M0 0C-20-28-46-28-50-20C-54-6-54 10-48 22C-38 28-18 18 0 0C20-28 46-28 50-20C54-6 54 10 48 22C38 28 18 18 0 0Z', color, 8)
                + shape('M-44 14Q-26 12-12 4M44 14Q26 12 12 4', w=6, ink=dark) + ellipse(0, 0, 11, 13, color, 8), k=k)


def moon():
    return shape('M8-26C-20-24-30 6-12 22C4 34 26 24 28 8C10 16-8 0 8-26Z', '#ffe579', 7)


def beret(pal):
    return (shape('M66 128C44 92 86 40 168 38C252 38 296 84 276 122C240 100 112 102 66 128Z', pal['a'])
            + shape('M270 116C272 92 254 72 230 62C250 82 254 98 252 108Z', pal['x'], 0)
            + shape('M92 92Q106 66 144 58Q118 74 110 92Z', '#e2fffb', 0) + shape('M164 40Q162 24 176 18', w=11))


def arm(pal, side, up, sway=0):
    # Levé, le bras passe devant la chevelure ; baissé, la robe le recouvre.
    hand = (170 + side * 136, 222 - sway * 7) if up else (170 + side * 74, 300)
    bend = f'Q{170+side*104} 284 {hand[0]-side*4} {hand[1]+14}' if up else f'Q{170+side*62} 274 {hand[0]-side*4} {hand[1]-8}'
    return limb(f'M{170+side*(58 if up else 42)} 268{bend}', pal['a'], 22, 8) + ellipse(*hand, 14, 14, SKIN, 8)


def body(pal, steps=(0, 0), parts=False):
    out = ''
    for side, lift in zip((-1, 1), steps):
        x = 170 + side * 24
        out += limb(f'M{x} 306V{334-lift}', SKIN, 16, 8)
        out += shape(f'M{x-15} {330-lift}H{x+13}Q{x+18} {350-lift} {x+14} {352-lift}H{x-16}Q{x-20} {344-lift} {x-15} {330-lift}Z', pal['x'], 8)
        if parts:
            break
    leg = out
    out = shape('M136 246H204C208 272 226 296 236 318Q170 332 104 318C114 296 132 272 136 246Z', pal['a'])
    out += shape('M206 258C212 284 226 300 230 314Q210 319 190 321Q208 292 206 258Z', pal['x'], 0)
    out += shape('M107 311Q170 326 233 311L236 319Q170 333 104 319Z', '#fffaff', 0) + shape('M104 318Q170 332 236 318', w=8)
    out += shape('M138 248Q170 286 202 248L204 266Q188 282 170 284Q152 282 136 266Z', '#fffaff', 7)
    out += move(bow('#ffe579', '#d9963f', .42), 170, 276)
    return dict(leg=leg, dress=out) if parts else leg + out


def cat(pal, look, mouth, bob, parts=False):
    out = ''
    for flip in (False, True):
        leg = shape('M96 292H146V316Q146 334 121 334Q96 334 96 316Z', pal['h']) + shape('M108 326Q121 332 134 326', w=5, ink=pal['d'])
        paw = ellipse(66, 262, 20, 20, pal['h'], 9)
        point = shape('M60 152C48 116 52 92 62 88C82 92 108 108 122 126Z', pal['h']) + shape('M74 132Q66 112 70 104Q86 110 98 122Z', '#e2509a', 0)
        art = leg + point + paw
        if not parts:
            out += mirror(art, 340) if flip else art
    out += shape('M170 112C262 112 306 160 304 216C302 280 246 306 170 306C94 306 38 280 36 216C34 160 78 112 170 112Z', pal['h'])
    out += shape('M298 200C304 262 246 300 170 300C140 300 112 296 90 286C180 296 262 270 278 172Z', pal['d'], 0)
    out += shape('M62 196C66 160 96 136 132 128L122 142L146 128Q104 150 92 182L86 172Z', pal['l'], 0)
    for side in (-1, 1):
        out += ellipse(170 + side * 82, 244, 20, 12, pal['d'])
    collar = shape('M128 284Q170 304 212 284L208 302Q170 318 132 302Z', '#8ffff4', 7) + ellipse(170, 304, 13, 13, '#ffe579', 7) + shape('M170 302V310', w=5)
    if parts:
        return dict(leg=leg, hair=point, face=out + collar, paw=paw)
    return out + eyes('#8255b4', look, 0, 214, 52) + move(MOUTHS[mouth], 0, 6) + collar


def portrait(name, frame=0, mood='normal', *, gaze=0, lean=0):
    """Personnage dans un cadre de 340 × 360."""
    pal = palette(name)
    bob = (0, 0, -8, -10, -6, 0)[frame]
    jump = (0, -10, -26, -18, 0, 0)[frame] if mood == 'link' else 0
    look = 'open'
    if mood == 'not-allowed' and frame in (1, 2, 3):
        look = 'cross' if frame == 2 else 'wide'
    elif mood in ('link', 'grab') and frame in (1, 2, 3):
        look = 'happy'
    elif frame == 4 or (mood == 'wait' and frame in (2, 3)):
        look = 'shut'
    elif mood == 'grabbing' and frame in (1, 2):
        look = 'wide'
    mouth = 'sad' if mood == 'not-allowed' else 'open' if mood in ('grabbing', 'link') else 'smile'
    def turn(art):
        return move(move(art, -170, -256), 170, 256, angle=lean) if lean else art
    if name == 'gougou':
        return move(turn(cat(pal, look, mouth, bob)), 0, jump + bob)

    def both(art):
        return art + mirror(art, 340)

    back = front = ''
    if name in ('suzu', 'lune', 'neige'):
        front += both(braid(pal))
    if name in ('suzu', 'cacao'):
        back += both(bun(pal))
    if name == 'menthe':
        back += both(tail(pal, frame % 2))
    if name in ('prune', 'lune'):
        back += both(ear(pal))
    if name == 'neige':
        back += both(rabbit(pal))
    extra = {'suzu': move(bow(pal['a'], pal['x']), 232, 92, angle=14), 'neige': move(bow(pal['a'], pal['x']), 236, 96, angle=14),
             'miel': beret(pal) + move(star(26), 238, 104, angle=12), 'prune': move(star(26), 98, 110, angle=-14),
             'cacao': move(heart(.72), 100, 116, angle=-14), 'lune': move(moon(), 236, 108),
             'menthe': both(move(bow(pal['a'], pal['x'], .62), 66, 134, angle=70))}[name]
    wave = (mood in ('link', 'grab', 'grabbing') or (mood == 'text' and frame in (2, 3)), mood == 'grab')
    steps = [16 if mood in ('move', 'progress') and frame in (1 + 3*i, 2 + 3*i) else 0 for i in (0, 1)]
    top = back + front if name == 'menthe' else back
    under = '' if name == 'menthe' else front
    arms = [[arm(pal, side, up, frame % 2) for side, up in zip((-1, 1), wave) if up == raised] for raised in (False, True)]
    dress = body(pal, steps)
    face = head(pal, list(CAST).index(name) % 3, look, mouth, gaze)
    assert isinstance(dress, str) and isinstance(face, str)
    art = move(turn(top + under), 0, bob) + ''.join(arms[0]) + dress
    art += move(turn(face + extra), 0, bob) + ''.join(arms[1])
    return move(art, 0, jump)


# Pointeurs, dans un carré de 480 : le point actif suit HOT.
ARROW = shape('M14 14V190L58 152L86 214L114 202L88 142H144Z', '#8ffff4', 11) + shape('M28 48V112L52 88Z', '#ffffff', 0)
HAND = (shape('M46 24Q46 8 62 8Q78 8 78 24V84Q80 72 94 74Q106 76 106 90Q112 80 124 84Q134 88 134 100Q142 94 150 102Q154 108 154 120V136Q154 178 112 178H88Q66 178 54 158L18 112Q8 96 20 88Q32 82 46 98Z', '#ffe3f2', 11)
        + shape('M78 84V108M106 92V110M134 102V114', w=8) + shape('M140 128Q140 162 108 166H92Q132 156 140 128Z', '#ff9fd0', 0))
OPEN = (shape('M34 88Q26 40 40 38Q52 36 58 72Q54 18 70 18Q84 18 84 68Q88 22 102 24Q116 28 110 76Q120 42 132 48Q144 54 134 96L124 132Q114 158 84 158Q56 158 42 136L10 100Q8 84 22 84Q32 88 36 98Z', '#ffffff', 11)
        + shape('M126 104L116 130Q108 148 84 148Q66 148 54 136Q110 138 126 104Z', '#ffc4e2', 0))
FIST = (shape('M34 74Q32 48 50 48Q62 48 64 56Q68 44 82 46Q92 48 94 58Q102 50 112 54Q122 58 122 68Q134 66 136 80L132 116Q124 144 88 144Q56 144 42 122L22 100Q14 84 28 80Z', '#ffe3f2', 11)
        + shape('M64 56V78M94 58V78M122 68V84', w=8) + shape('M126 100Q118 134 88 134Q70 134 58 124Q112 126 126 100Z', '#ff9fd0', 0))
BUSY = (shape('M26 38Q26 72 62 86Q26 100 26 134H112Q112 100 76 86Q112 72 112 38Z', '#d9fbff', 10)
        + shape('M18 24H120V42H18ZM18 130H120V148H18Z', '#ffe579', 10))
STOP = ellipse(84, 84, 66, 66, '#ff526f', 11) + shape('M47 47L121 121', w=26, ink='#ffffff') + shape('M42 72Q48 50 66 40', w=8, ink='#ffb0bd')
MOVE = shape('M84 10L116 44H96V72H124V52L158 84L124 116V96H96V124H116L84 158L52 124H72V96H44V116L10 84L44 52V72H72V44H52Z', '#ffffff', 11)
RESIZE = shape('M-88 0L-46-38V-14H46V-38L88 0L46 38V14H-46V38Z', '#ffffff', 11)
TEXT = shape('M36 14Q64 14 64 30Q64 14 92 14M64 30V178M36 194Q64 194 64 178Q64 194 92 194', w=26) + shape('M36 14Q64 14 64 30Q64 14 92 14M64 30V178M36 194Q64 194 64 178Q64 194 92 194', w=9, ink='#ffffff')
HOT = {'normal': (1, 1), 'link': (6, 1), 'text': (6, 10), 'wait': (7, 8), 'progress': (1, 1),
       'grab': (8, 8), 'grabbing': (8, 8), 'not-allowed': (8, 8), 'move': (8, 8),
       'ew-resize': (10, 10), 'ns-resize': (10, 10), 'nwse-resize': (10, 10), 'nesw-resize': (10, 10)}
SIZE, DENSITY = 48, 2


def sand(f):
    up, down = 24 - f * 4, 4 + f * 5
    return (shape(f'M{69-up*1.3:g} {70-up}Q69 {66-up} {69+up*1.3:g} {70-up}Q88 74 69 86Q50 74 {69-up*1.3:g} {70-up}Z', '#f7a03c', 0)
            + shape(f'M36 126Q69 {126-down*2} 102 126Z', '#f7a03c', 0) + (shape('M69 86V120', w=5, ink='#f7a03c') if f < 5 else ''))


def gesture(name, role, f):
    # Le personnage tire ou pousse dans l'axe du geste ; jamais l'outil lui-même.
    x = y = 0
    tilt = (0, -4, -6, 0, 3, 0)[f]
    gaze = (0, -5, -8, -3, 0, 0)[f]
    if role.endswith('-resize'):
        # Pas entiers à l'export 2× : WebP partage les mêmes silhouettes entre axes.
        a = (0, -10, -20, 0, 15, 5)[f]
        x = 0 if role == 'ns-resize' else a
        y = 0 if role == 'ew-resize' else -a if role == 'nesw-resize' else a
    elif role in ('move', 'progress'):
        x, y = (0, -12, -9, 0, 12, 9)[f], (0, -8, -20, 0, -8, -20)[f]
        tilt = x // 2
    elif role in ('grab', 'grabbing'):
        a = (0, 10, 23, 18, 5, 0)[f] * (-1 if role == 'grab' else 1)
        x, y, tilt = a, min(0, -a), a // 2
    elif role == 'not-allowed':
        x = (0, -12, 19, -10, 5, 0)[f]
        tilt = -x // 2
    elif role == 'link':
        y, tilt = (0, 10, -14, -4, 9, 0)[f], (0, 4, -10, 4, -3, 0)[f]
    elif role == 'wait':
        tilt = (0, -4, -9, -13, 5, 0)[f]
    elif role == 'text':
        gaze, tilt = (-8, -4, 1, 8, 4, -8)[f], (0, 0, 4, 6, 4, 0)[f]
    return move(move(portrait(name, f, role, gaze=gaze, lean=tilt), -170, -350), x + 170, y + 350, .9)


def cursor(name, role, f):
    art = move(gesture(name, role, f), 123, 108)
    if role in ('normal', 'progress'):
        art += ARROW
        if role == 'progress':
            art += move(BUSY + sand(f), 150, 6, .74)
    elif role == 'link':
        art += HAND
        if f in (2, 3, 4):
            art += move(heart(.72, '#ff84c7', 7), 102 + 15 * f, 119 - 22 * f)
    elif role in ('ew-resize', 'ns-resize', 'nwse-resize', 'nesw-resize'):
        art += move(RESIZE, 104, 104, angle={'ew': 0, 'ns': 90, 'nwse': 45, 'nesw': -45}[role.split('-')[0]])
    else:
        art += {'text': TEXT, 'wait': BUSY + sand(f), 'not-allowed': STOP, 'move': MOVE, 'grab': OPEN, 'grabbing': FIST}[role]
    return art


def sticker(im, px=2):
    """Liseré blanc lissé, pour rester lisible sur toutes les fenêtres."""
    halo = im.getchannel('A').resize((im.width * 2, im.height * 2), Image.Resampling.LANCZOS)
    halo = halo.filter(ImageFilter.MaxFilter(4 * px + 1)).resize(im.size, Image.Resampling.LANCZOS)
    out = Image.new('RGBA', im.size, '#ffffff')
    out.putalpha(halo)
    out.alpha_composite(im)
    return out


def preview(im, path, zoom=1):
    bg = Image.new('RGBA', im.size, '#bdb1e2')
    bg.alpha_composite(im)
    bg.resize((int(im.width * zoom), int(im.height * zoom)), Image.Resampling.LANCZOS).save(path)


def build(dest):
    OUT.mkdir(exist_ok=True)
    roles = {}
    for row, (role, (x, y)) in enumerate(HOT.items()):
        delays = {'normal': [1100, 190, 245, 220, 92, 580], 'text': [420, 160, 165, 240, 105, 290],
                  'link': [520, 98, 155, 128, 90, 300], 'wait': [185, 185, 185, 185, 185, 230],
                  'not-allowed': [570, 92, 152, 100, 88, 245]}.get(role, [230, 120, 155, 120, 100, 165])
        roles[role] = dict(row=row, hx=x, hy=y, d=delays)
    manifest = dict(size=SIZE, density=DENSITY, names=list(CAST), roles=roles)
    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    side = SIZE * DENSITY
    catalog = Image.new('RGBA', (68 * len(CAST), 72 * 6))
    for j, name in enumerate(CAST):
        atlas = Image.new('RGBA', (side * 6, side * len(HOT)))
        for f in range(6):
            catalog.alpha_composite(render(gesture(name, 'link', f), 68, 72, '-19 -30 378 400'), (j * 68, f * 72))
            for i, role in enumerate(HOT):
                tile = render(cursor(name, role, f), side, side, '0 0 480 480')
                atlas.alpha_composite(sticker(tile), (f * side, i * side))
        save(atlas, OUT / (name + '.webp'))
        if dest and j < 2:
            dest.mkdir(parents=True, exist_ok=True)
            preview(atlas, dest / f'curseurs-{name}.png')
    save(catalog, OUT / 'portraits.webp')
    stamp()
    if dest:
        preview(catalog, dest / 'casting.png')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', type=Path)
    build(parser.parse_args().preview)
