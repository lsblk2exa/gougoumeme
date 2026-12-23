#!/usr/bin/env python3
"""Icônes, pièces et ciels des jeux. python3 design/desktop.py [--preview DOSSIER]
Tout sort en SVG : net sur n’importe quel écran. Les illustrations viennent de scenes.py.
"""
import argparse
from math import cos, pi, sin
from pathlib import Path
from random import Random

from casting import SKIN
from elfe import PINK
from logo import head as profil
from trait import INK, PUBLIC, ellipse, heart, move, render, shape, spark, stamp, star, svg

OUT = PUBLIC / 'sprites'
W = 1600


# ---------- icônes, grille de 200 par icône affichée à 20 px ----------
def line(d, color=INK, w=17):
    return shape(d, w=w, ink=color)


CYAN, GOLD, WHITE, LILAC = '#8ffff4', '#ffe579', '#ffffff', '#b9a0ff'
ICONS = {
    'manette': shape('M52 58H148C182 58 194 104 190 142C186 168 160 166 146 142L136 128H64L54 142C40 166 14 168 10 142C6 104 18 58 52 58Z', CYAN, 15)
        + line('M58 80V108M44 94H72', w=14) + ellipse(134, 84, 9, 9, PINK) + ellipse(152, 102, 9, 9, PINK),
    'dossier': shape('M18 46Q18 36 28 36H78L98 58H172Q182 58 182 68V156Q182 166 172 166H28Q18 166 18 156Z', '#ffc94d', 15)
        + shape('M18 84H182V156Q182 166 172 166H28Q18 166 18 156Z', '#fff0a0', 15),
    'tele': line('M70 22L100 54L130 22', w=14) + shape('M30 54H170Q184 54 184 68V152Q184 166 170 166H30Q16 166 16 152V68Q16 54 30 54Z', PINK, 15)
        + shape('M38 76H132V144H38Z', CYAN, 12) + shape('M72 92L104 110L72 128Z', INK, 0) + ellipse(158, 88, 9, 9, GOLD) + ellipse(158, 116, 9, 9, WHITE),
    'coeur': move(heart(2.15, w=7), 100, 102),
    'sortie': shape('M24 26H116V174H24Z', PINK, 15) + shape('M88 78H136V52L186 100L136 148V122H88Z', CYAN, 15),
    'plus': shape('M76 22H124V76H178V124H124V178H76V124H22V76H76Z', WHITE, 15),
    'etoile': move(star(84, GOLD, 15), 100, 106),
    'alerte': shape('M100 22L188 172H12Z', GOLD, 15) + line('M100 76V118M100 144V145', w=20),
    'image': shape('M22 30H178V170H22Z', WHITE, 15) + shape('M34 158V130L74 88L108 124L130 104L166 138V158Z', CYAN, 0) + ellipse(132, 68, 14, 14, PINK),
    'carnet': shape('M44 20H170V180H44Z', PINK, 15) + shape('M62 38H152V162H62Z', '#fff7e2', 0) + line('M84 70H132M84 100H132M84 130H112', '#5641bd', 12) + line('M28 54H56M28 100H56M28 146H56', w=13),
    'lien': line('M84 116L118 82M92 62L112 42Q134 22 156 44Q178 66 158 88L138 108M62 92L42 112Q22 134 44 156Q66 178 88 158L108 138', '#5641bd', 20),
    'liste': line('M30 50H32M30 100H32M30 150H32', PINK, 26) + line('M72 50H176M72 100H176M72 150H176', w=17),
    'bateau': shape('M12 118H188L164 166H36Z', LILAC, 15) + shape('M62 118V82H124V118M84 82V46H106V82', WHITE, 14) + line('M124 94H164', w=14) + line('M10 184Q34 170 58 184T106 184T154 184T192 180', '#3f9fd8', 12),
    'piece': ellipse(100, 100, 80, 80, GOLD, 15) + ellipse(100, 100, 54, 54, '#ffd04d', 8) + line('M88 78L104 66V134M86 134H120', w=14),
    'robot': line('M100 40V18', w=13) + ellipse(100, 18, 9, 9, PINK) + shape('M36 44H164V152H36Z', CYAN, 15) + ellipse(74, 90, 12, 14) + ellipse(126, 90, 12, 14)
        + line('M74 126H126', w=12) + line('M18 84V114M182 84V114', w=15),
    'fini': shape('M44 20V184', w=17) + shape('M52 28C84 10 112 52 168 30V112C112 134 84 92 52 110Z', PINK, 14),
}

# ---------- échecs, 100 × 100 ----------
FOOT = 'M22 90V84Q22 76 31 75H69Q78 76 78 84V90Z'
PIECES = {
    'K': ['M46 7H54V13H60V21H54V30H46V21H40V13H46Z', 'M50 36C40 22 18 28 23 48C26 60 34 66 34 74H66C66 66 74 60 77 48C82 28 60 22 50 36Z', FOOT, ('M50 40V66', 'M33 40Q28 44 32 54')],
    'Q': ['M20 30L31 56L35 23L45 52L50 18L55 52L65 23L69 56L80 30L69 74H31Z', FOOT, ('M33 64H67', 'M35 50L36 40')],
    'R': ['M26 14H38V24H44V14H56V24H62V14H74V36L65 43V63L71 75H29L35 63V43L26 36Z', FOOT, ('M36 43H64', 'M32 20V34')],
    'B': ['M50 18C66 32 72 46 62 58L66 75H34L38 58C28 46 34 32 50 18Z', FOOT, ('M56 30L46 44M37 60H63', 'M40 36Q36 42 39 50')],
    'N': ['M34 75C34 60 50 56 48 44C41 48 36 56 29 55C20 54 17 46 21 40L35 24L34 11L45 18C68 18 80 42 70 75Z', FOOT, ('M58 28C68 38 68 54 62 66', 'M40 27L30 40')],
    'P': ['M41 48H59C59 60 66 66 70 75H30C34 66 41 60 41 48Z', 'M32 43H68V51H32Z', FOOT, ('', 'M42 24Q45 18 51 18')],
}


def piece(kind, white, night=False):
    fill, shade, light = ('#fff9fd', '#ffb5dc', '#ffffff') if white else ('#6a4bc4', '#432c8c', '#b7a0ff')
    *shapes, (inner, glint) = PIECES[kind]
    out = ''
    if kind == 'B':
        out += ellipse(50, 13, 5, 5, fill, 5)
    if kind == 'Q':
        out += ''.join(ellipse(x, y, 4, 4, fill, 4.5) for x, y in ((20, 27), (35, 20), (50, 15), (65, 20), (80, 27)))
    for d in shapes:
        out += shape(d, fill, 5)
    if kind == 'P':
        out += ellipse(50, 29, 15, 15, fill, 5)
    if night and not white:
        # Filet extérieur en une seule planche, sans filtre par case.
        rim = out.replace(INK, '#e1ccff').replace('stroke-width="5"', 'stroke-width="9"').replace('stroke-width="4.5"', 'stroke-width="8.5"')
        out = rim + out.replace(fill, '#8661e2')
    out += shape('M27 84Q28 80 33 80H67Q72 80 73 84V87H27Z', shade, 0)
    if inner:
        out += line(inner, shade if kind != 'B' else INK, 4)
    if kind == 'N':
        out += ellipse(41, 33, 3.2, 3.2) + ellipse(25, 45, 1.8, 1.8)
    return out + line(glint, light if not white else '#ffd7ec', 4)


# ---------- pierre, feuille, ciseaux, 300 × 300 ----------
SLEEVES = [(PINK, '#d6509c'), ('#b9a0ff', '#8166d0')]


def hand(kind, sleeve=PINK, dark='#d6509c'):
    cuff = shape('M96 236H204V300H96Z', sleeve, 11) + shape('M174 242H198V300H174Z', dark, 0) + shape('M88 220H212V246H88Z', '#fffaff', 11)
    thumb = 'M92 168C70 150 72 128 92 124C112 122 128 136 150 142C166 148 160 170 142 170Z'
    if kind == 'feuille':
        art = shape('M96 226C84 196 80 172 62 148C46 128 58 110 76 120L100 146L88 62C86 40 112 36 118 58L128 116L134 40C136 18 164 18 166 40L168 118L182 54C188 34 212 40 208 62L198 134L210 104C220 88 240 96 234 116C224 152 220 196 204 226Z', SKIN, 11)
        return cuff + art + line('M112 168Q140 186 178 164', '#f0a99c', 8) + line('M128 116V136M168 118V136M197 134L194 148', w=8)
    if kind == 'ciseaux':
        art = shape('M100 226C84 200 80 178 84 156L62 62C56 38 84 30 94 52L128 128L156 40C164 18 192 28 186 52L170 132C204 134 218 152 212 180C208 200 206 212 200 226Z', SKIN, 11)
        return cuff + art + line('M170 132V166M194 142V170', w=8) + shape(thumb, SKIN, 11) + line('M104 200Q140 212 184 198', '#f0a99c', 8)
    art = shape('M98 226C78 204 72 176 80 142C82 118 104 112 114 122C120 106 146 104 152 118C162 106 186 110 188 126C204 118 222 130 220 150C222 184 218 206 202 226Z', SKIN, 11)
    return cuff + art + line('M114 122V148M152 118V146M188 126V150', w=8) + shape(thumb, SKIN, 11) + line('M108 200Q146 214 190 196', '#f0a99c', 8)


# ---------- pièce, 300 × 300 ----------
def coin(side):
    out = ellipse(150, 150, 138, 138, '#ffe579', 11) + ellipse(150, 150, 112, 112, '#ffd04d' if side == 'pile' else '#000', 8)
    if side == 'pile':
        out += ''.join(ellipse(150 + 125 * cos(a * pi / 12), 150 + 125 * sin(a * pi / 12), 4, 4, '#d9963f') for a in range(24))
        out += shape('M118 104L160 74V206M118 206H200', w=40) + shape('M118 104L160 74V206M118 206H200', w=20, ink='#fffbe0')
        return out + move(star(18, PINK, 7), 82, 150) + move(star(18, PINK, 7), 218, 150)
    clip = '<clipPath id="c"><circle cx="150" cy="150" r="108"/></clipPath>'
    return out + clip + f'<g clip-path="url(#c)">{move(profil(), 47, 60, .26)}</g>' + ellipse(150, 150, 112, 112, 'none', 8)


# ---------- flotte vue de dessus, une rangée par bateau, 100 par case ----------
FLEET = [('porteavions', 5), ('croiseur', 4), ('contretorpilleur', 3), ('sousmarin', 3), ('torpilleur', 2)]


def ship(name, n):
    L = n * 100
    if name == 'porteavions':
        return (shape(f'M22 20H{L-70}L{L-14} 50L{L-70} 80H22Z', '#b9a0ff', 7) + shape(f'M30 60H{L-76}L{L-40} 60L{L-72} 74H30Z', '#8f78dc', 0)
                + f'<path d="M50 44H{L-70}" stroke="#fff" stroke-width="6" stroke-dasharray="26 18"/>' + shape('M210 58H290V74H210Z', '#fffaff', 6)
                + ''.join(shape(f'M{x} 30L{x+26} 40L{x} 50L{x+7} 40Z', PINK, 5) for x in (70, 130, 340)))
    if name == 'sousmarin':
        return (shape(f'M34 34H{L-60}Q{L-14} 38 {L-14} 50Q{L-14} 62 {L-60} 66H34Q16 62 16 50Q16 38 34 34Z', '#8ffff4', 7) + shape(f'M30 54H{L-26}Q{L-34} 62 {L-60} 63H34Z', '#4fc4d2', 0)
                + ellipse(150, 50, 28, 11, '#fffaff', 6) + shape('M20 32L36 50L20 68', w=7))
    hull, dark = {'croiseur': ('#ff9fd0', '#e0609f'), 'contretorpilleur': ('#ffe579', '#e0a545'), 'torpilleur': ('#fff7fc', '#d9bfe8')}[name]
    out = shape(f'M20 28H{L-90}Q{L-40} 32 {L-12} 50Q{L-40} 68 {L-90} 72H20Q12 50 20 28Z', hull, 7) + shape(f'M20 60H{L-34}Q{L-60} 69 {L-90} 69H22Z', dark, 0)
    turrets = {4: (70, 300), 3: (62, 206), 2: (58,)}[n]
    for x in turrets:
        out += line(f'M{x} 50H{x+44}', w=9) + ellipse(x, 50, 14, 14, '#fffaff', 6)
    mid = {4: 150, 3: 112, 2: 104}[n]
    w = {4: 90, 3: 52, 2: 28}[n]
    return out + shape(f'M{mid} 37H{mid+w}V63H{mid}Z', '#fffaff', 6) + (ellipse(mid + 26, 50, 7, 7) + ellipse(mid + 60, 50, 7, 7) if n == 4 else '')


# ---------- décors ----------
def cloud(x, y, k, night):
    top, low = ('#f2b6ea', '#c58be4') if night else ('#fff8e6', '#ffc9e6')
    d = 'M0 0C-40 0-44-44-6-46C-8-88 48-104 70-72C96-128 178-116 180-62C214-84 256-58 244-28C274-28 276 0 250 0Z'
    return move(shape(d, low, 0) + move(shape('M10-14C-20-14-26-40 4-42C2-82 52-94 72-62C100-114 168-104 170-52C204-70 238-52 230-28C196-14 60-14 10-14Z', top, 0)), x, y, k)


def sky(w, h, horizon, moon=None):
    """De jour, ou de nuit si l’on place le croissant avec `moon=(x, y, échelle)`."""
    rng = Random(21)
    colors = (['#191746', '#22205a', '#2c2a76', '#3d398f', '#5644ab', '#8655bc', '#db76b4'] if moon else
              ['#7495f1', '#86b0ff', '#98ccff', '#b5e0ff', '#e3dcff', '#ffd3ec', '#ffb6c4'])
    out = f'<rect width="{w}" height="{h}" fill="{colors[0]}"/>'
    for i, c in enumerate(colors[1:], 1):
        y = horizon * i / len(colors)
        a = 14 + 5 * (i % 3)
        out += shape(f'M0 {y:g}C{w*.2:g} {y-a:g} {w*.3:g} {y+a:g} {w*.5:g} {y:g}S{w*.8:g} {y-a:g} {w} {y+4:g}V{horizon+20}H0Z', c, 0)
    if moon:
        out += move(shape('M26-110A111 111 0 1 0 108 31A100 100 0 0 1 26-110Z', '#fff1aa', 9)
                    + move(star(34, GOLD, 5), 56, -42, angle=15), *moon)
    for i in range(w // 60):
        out += move(spark(rng.randint(9, 20) if i % 3 else 30), rng.randrange(w), rng.randrange(int(horizon * .6)))
    for x, y, k in [(-90, .3, 1.3), (w - 330, .5, 1.25), (w * .36, .66, .9), (w - 700, .24, .8)]:
        bank = cloud(x, horizon * y, k, moon)
        if moon:
            bank = bank.replace('#f2b6ea', '#7861b9').replace('#c58be4', '#524397')
        out += bank
    for level, c in enumerate(['#40347c', '#241e50'] if moon else ['#a886db', '#6951b5']):
        x = -20
        while x < w:
            bw = rng.randint(70, 130)
            y = horizon - rng.randint(70, int(horizon * .24)) + level * 50
            out += shape(f'M{x} {y}H{x+bw}V{horizon+10}H{x}Z', c, 0)
            if rng.randrange(3):
                out += shape(f'M{x+bw*.3:g} {y-26}H{x+bw*.7:g}V{y}H{x+bw*.3:g}ZM{x+bw*.5-4:g} {y-80}H{x+bw*.5+4:g}V{y}H{x+bw*.5-4:g}Z', c, 0)
            for yy in range(y + 20, horizon - 10, 38):
                for xx in range(x + 16, x + bw - 20, 30):
                    if rng.randrange(3):
                        out += f'<rect x="{xx}" y="{yy}" width="14" height="18" rx="3" fill="{rng.choice(["#fff3b8", "#ffb4ec", "#b8b4ff"])}"/>'
            x += bw
    return out


def espace(night=False):
    """Le trajet de la pièce, du trottoir jusqu’à l’espace : 1600 × 4400, on démarre en bas."""
    rng = Random(4)
    out = f'<rect width="{W}" height="4400" fill="#17134a"/>'
    for y, c in ((900, '#221c66'), (1350, '#2e2885'), (1800, '#3c38a6'), (2250, '#4a4dc4'), (2700, '#5a68dc'), (3150, '#6a84ea')):
        out += shape(f'M0 {y}C320 {y-60} 480 {y+60} 800 {y}S1280 {y-60} 1600 {y+10}V4400H0Z', c, 0)
    for _ in range(90):
        y = rng.randrange(2500)
        out += move(spark(rng.randint(7, 22) if y > 900 else rng.randint(10, 34), rng.choice(['#ffffff', '#ffffff', '#ffe579', '#ffb4ec'])), rng.randrange(W), y)
    out += move(ellipse(0, 0, 190, 190, '#fff2a4', 13) + shape('M150-116A190 190 0 0 1-60 180A210 210 0 0 0 150-116Z', '#ecc668', 0)
                + ellipse(-70, -50, 40, 34, '#ecc668') + ellipse(30, 40, 24, 20, '#ecc668') + ellipse(-30, 90, 17, 14, '#ecc668'), 1330, 330)
    out += move(shape('M-210 60C-250 100-160 110 0 40S250-90 210-70', w=44) + shape('M-210 60C-250 100-160 110 0 40S250-90 210-70', w=24, ink='#ffe579')
                + ellipse(0, 0, 120, 120, PINK, 13) + shape('M108-40A115 115 0 0 1-50 104A140 140 0 0 0 108-40Z', '#d6509c', 0)
                + shape('M-112 22C-40 22 60-18 116-44', w=44) + shape('M-112 22C-40 22 60-18 116-44', w=24, ink='#ffe579'), 280, 1230)
    # La bulle et son passager sont mobiles (theatre.py, coin.js).
    out += move(shape('M-150-34H-60V34H-150ZM60-34H150V34H60Z', '#5bbfd8', 11) + line('M-120-34V34M-90-34V34M90-34V34M120-34V34', w=7) + shape('M-46-46H46V46H-46Z', '#fffaff', 11)
                + line('M0-46V-92', w=11) + ellipse(0, -100, 13, 13, PINK, 9) + ellipse(0, 0, 18, 18, GOLD, 9), 1290, 1720, angle=16)
    out += line('M980 760L1210 650', '#fff3b8', 13) + move(star(34), 960, 772, angle=-20)
    for x, y, k in ((-120, 2560, 1.6), (1150, 2380, 1.3), (1050, 2900, 1.8), (-60, 3080, 1.5), (620, 3260, 1.2)):
        out += cloud(x, y, k, night)
    if night:
        out = out.replace('#4a4dc4', '#343583').replace('#5a68dc', '#2c2a76').replace('#6a84ea', '#22205a')
        out += move(sky(W, 900, 760, moon=(1170, 196, .9)), 0, 3500)
        return out + shape('M0 4262H1600V4400H0Z', '#67509e', 0) + shape('M0 4300H1600V4400H0Z', '#433578', 0) + line('M-20 4262H1620', w=13)
    out += move(sky(W, 900, 760), 0, 3500)
    return out + f'<rect y="4262" width="{W}" height="138" fill="#bea1f0"/><rect y="4300" width="{W}" height="100" fill="#8c69cc"/>' + line('M-20 4262H1620', w=13)


def ball(r):
    k = r / 100
    return move(ellipse(0, 0, 100, 100, '#fffaff', 0) + shape('M-100 0A100 100 0 0 1 100 0Z', '#ff526f', 0) + shape('M72-58A92 92 0 0 1 92 0H60Q74-26 72-58Z', '#d8325a', 0)
                + shape('M92 12A93 93 0 0 1-40 84Q48 74 66 12Z', '#d9ccff', 0) + shape('M-66-40Q-50-68-22-78', w=11, ink='#ffd0da')
                + line('M-96 0H96', w=17) + ellipse(0, 0, 100, 100, 'none', 13) + ellipse(0, 0, 30, 30, '#fffaff', 13) + ellipse(0, 0, 12, 12, '#d9ccff'), k=k)


def build(dest):
    OUT.mkdir(exist_ok=True)
    ICONS.update(cavalier=move(piece('N', True), k=2), main=move(hand('ciseaux'), -4, 2, .68), ball=move(ball(82), 100, 100))
    # En fin de planche : les positions des icônes existantes sont fixes.
    ICONS['lune'] = (shape('M104 21A80 80 0 1 0 179 122Q77 148 104 21Z', GOLD, 15)
                     + move(spark(36, CYAN, 9), 152, 59) + ellipse(51, 112, 9, 8, PINK))
    ICONS['soleil'] = (''.join(move(line('M0-70V-89', GOLD, 17), 100, 100, angle=a) for a in range(0, 360, 45))
                       + ellipse(100, 100, 52, 52, GOLD, 12) + ellipse(81, 97, 6, 9) + ellipse(119, 97, 6, 9)
                       + line('M90 115Q100 126 110 115', w=7))
    files = {'icones': (''.join(move(art, 200 * i, 0) for i, art in enumerate(ICONS.values())), 200 * len(ICONS), 200),
             'echecs': (''.join(move(piece(p, w), 100 * i, 100 * j) for j, w in enumerate((True, False)) for i, p in enumerate('KQRBNP')), 600, 200),
             'mains': (''.join(move(hand(k, *colors), 300*i, 300*j) for j, colors in enumerate(SLEEVES)
                               for i, k in enumerate(('pierre', 'feuille', 'ciseaux'))), 900, 600),
             'espace': (espace(), W, 4400), 'face': (coin('face'), 300, 300), 'pile': (coin('pile'), 300, 300), 'ciel': (sky(2240, 820, 820), 2240, 820)}
    files['echecs-nuit'] = (''.join(move(piece(p, w, True), 100 * i, 100 * j)
                                   for j, w in enumerate((True, False)) for i, p in enumerate('KQRBNP')), 600, 200)
    for name, n in FLEET:
        files[name] = (ship(name, n), n * 100, 100)
    files['ciel-nuit'] = (sky(2240, 820, 820, moon=(1410, 170, .92)), 2240, 820)
    files['espace-nuit'] = (espace(True), W, 4400)
    for name, (art, w, h) in files.items():
        (OUT / f'{name}.svg').write_text(svg(art, w, h) + '\n')
    stamp()
    if dest:
        from PIL import Image
        dest.mkdir(parents=True, exist_ok=True)
        page = Image.new('RGBA', (1640, 1040), '#d8bdec')
        for name, x, y, w in (('icones', 0, 0, 1600), ('echecs', 0, 110, 900), ('mains', 920, 110, 700), ('face', 0, 420, 240), ('pile', 250, 420, 240), ('ciel', 520, 420, 800)):
            art, aw, ah = files[name]
            page.alpha_composite(render(art, w, w * ah // aw, f'0 0 {aw} {ah}'), (x, y))
        for i, (name, n) in enumerate(FLEET):
            page.alpha_composite(render(files[name][0], n * 70, 70, f'0 0 {n*100} 100'), (i % 3 * 400, 740 + i // 3 * 90))
        page.save(dest / 'decors.png')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', type=Path)
    build(parser.parse_args().preview)
