#!/usr/bin/env python3
"""Décors, icônes et pièces des jeux. python3 design/desktop.py [--preview DOSSIER]
Tout sort en SVG : net sur n’importe quel écran.
"""
import argparse
from math import cos, pi, sin
from pathlib import Path
from random import Random

from casting import SKIN, portrait
from elfe import PINK
from elfe import portrait as elfe
from logo import head as profil
from trait import INK, PUBLIC, ellipse, heart, limb, move, points, render, shape, spark, stamp, star, svg

OUT = PUBLIC / 'sprites'
W, H = 1600, 1200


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


def side_ship(color, dark):
    """Le même navire, de profil, pour le décor."""
    return (shape('M-230 0H250L190 96H-180Z', color, 11) + shape('M-204 44H222L190 96H-180Z', dark, 0) + shape('M-120 0V-70H90V0ZM-70 -70V-130H30V-70Z', '#fffaff', 11)
            + line('M90 -40H176', w=16) + line('M-20 -130V-210', w=11) + shape('M-20 -206L54 -182L-20 -158Z', PINK, 9)
            + ''.join(ellipse(x, -36, 13, 13, CYAN, 7) for x in (-84, -30, 24)))


# ---------- décors ----------
def cloud(x, y, k, night):
    top, low = ('#f2b6ea', '#c58be4') if night else ('#fff8e6', '#ffc9e6')
    d = 'M0 0C-40 0-44-44-6-46C-8-88 48-104 70-72C96-128 178-116 180-62C214-84 256-58 244-28C274-28 276 0 250 0Z'
    return move(shape(d, low, 0) + move(shape('M10-14C-20-14-26-40 4-42C2-82 52-94 72-62C100-114 168-104 170-52C204-70 238-52 230-28C196-14 60-14 10-14Z', top, 0)), x, y, k)


def sky(w, h, night, horizon, seed=21, moon=None):
    """Le crépuscule des échecs et du cinéma reste intact. À minuit on place
    le croissant à la main, dans une trouée entre les personnages."""
    rng = Random(seed)
    colors = (['#463592', '#5848ad', '#6b59c8', '#8a6be0', '#b483ee', '#e597ec', '#ffbee9'] if night else
              ['#7495f1', '#86b0ff', '#98ccff', '#b5e0ff', '#e3dcff', '#ffd3ec', '#ffb6c4'])
    if moon:
        colors = ['#191746', '#22205a', '#2c2a76', '#3d398f', '#5644ab', '#8655bc', '#db76b4']
    out = f'<rect width="{w}" height="{h}" fill="{colors[0]}"/>'
    for i, c in enumerate(colors[1:], 1):
        y = horizon * i / len(colors)
        a = 14 + 5 * (i % 3)
        out += shape(f'M0 {y:g}C{w*.2:g} {y-a:g} {w*.3:g} {y+a:g} {w*.5:g} {y:g}S{w*.8:g} {y-a:g} {w} {y+4:g}V{horizon+20}H0Z', c, 0)
    if moon:
        out += move(shape('M26-110A111 111 0 1 0 108 31A100 100 0 0 1 26-110Z', '#fff1aa', 9)
                    + move(star(34, GOLD, 5), 56, -42, angle=15), *moon)
    elif night:
        out += move(shape('M30-100C-70-80-104 30-40 92C20 146 108 116 120 40C50 78-40 0 30-100Z', '#fff2a4', 0), w - 330, 210 if h > 900 else 90)
    for i in range(w // 60):
        out += move(spark(rng.randint(9, 20) if i % 3 else 30), rng.randrange(w), rng.randrange(int(horizon * .6)))
    for x, y, k in [(-90, .3, 1.3), (w - 330, .5, 1.25), (w * .36, .66, .9), (w - 700, .24, .8)]:
        bank = cloud(x, horizon * y, k, night)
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


def floor(y0=910):
    out = f'<rect y="{y0}" width="{W}" height="{H-y0}" fill="#8c69cc"/>'
    rows = [y0, y0 + 34, y0 + 84, y0 + 156, y0 + 256, y0 + 400]
    vy = y0 - 300
    for j, (a, b) in enumerate(zip(rows, rows[1:])):
        for i in range(-12, 12):
            if (i + j) % 2:
                q = [(W / 2 + (i + e) * 200 * (y - vy) / 420, y) for e, y in ((0, a), (1, a), (1, b), (0, b))]
                out += shape('M' + 'L'.join(f'{x:.0f} {y}' for x, y in q) + 'Z', '#bea1f0', 0)
    return out + f'<rect y="{y0-6}" width="{W}" height="12" fill="#fff0ff"/><rect y="{y0+6}" width="{W}" height="9" fill="#94ffff"/>'


def shade(x, y, k):
    return ellipse(x, y, 118 * k, 20 * k, '#55418b')


def girl(name, x, y, k=1.9, frame=0, mood='link', flip=False, shadow=True):
    """Pose un personnage, pieds en (x, y)."""
    art = move(portrait(name, frame, mood), -170, -352)
    return (shade(x, y, k) if shadow else '') + move(art, x, y, k, flip=flip)


def backdrop(night, moon=None):
    if moon:
        tiles = floor().replace('#8c69cc', '#433578').replace('#bea1f0', '#67509e')
        return sky(W, H, True, 910, moon=moon) + tiles
    return sky(W, H, night, 910) + floor()


def sparks(*spots):
    return ''.join(move(spark(r), x, y) for x, y, r in spots)


def garland():
    cord = line('M-10 10Q400 260 800 0Q1200 260 1610 10', '#b590e5', 8)
    for i, x in enumerate(range(70, 800, 132)):
        u = x / 800
        y = round(10 * (1-u)**2 + 520 * u * (1-u))
        bulb = line('M0 0V30', w=10) + ellipse(0, 40, 18, 24, (GOLD, PINK, CYAN)[i % 3], 6)
        cord += move(bulb, x, y) + move(bulb, W-x, y)
    return cord


def arcade(night=False):
    pad = (shape('M-190-92H190C290-92 330 60 312 150C300 206 232 200 196 146L168 108H-168L-196 146C-232 200-300 206-312 150C-330 60-290-92-190-92Z', '#8ffff4', 15)
           + shape('M300 40C318 100 316 150 304 164C280 196 232 184 204 142L176 98H-60C120 92 250 60 268-60C286-40 296 0 300 40Z', '#5bbfd8', 0)
           + shape('M-206-40H-170V-4H-134V32H-170V68H-206V32H-242V-4H-206Z', INK, 6) + line('M-50 10H-10M20 10H60', w=17)
           + ellipse(170, -20, 24, 24, PINK, 11) + ellipse(222, 28, 24, 24, '#ffe579', 11) + line('M-190-66H-60', '#ffffff', 13))
    thumb = shape('M-70 60C-96 20-80-40-30-52C10-60 44-40 40-10C70-6 74 30 44 40C20 70-40 90-70 60Z', SKIN, 14)
    cuff = shape('M-150 130C-150 60-110 20-62 24L-24 110C-50 160-110 180-150 130Z', '#1b1428', 14) + shape('M-74 14L-14 104', w=34) + shape('M-74 14L-14 104', w=14, ink='#ffffff')
    fist = cuff + move(thumb, 24, 24)
    out = backdrop(night, (1230, 320, .96) if night else None)
    if night:  # l’ombre de Menthe passe sous les cheveux de l’elfe
        out += garland() + shade(1404, 1130, 1.55)
    out += move(elfe(transparent=True, skin=SKIN).split('</title>')[1].rsplit('</svg>', 1)[0], 310, 168, 1.3)
    out += girl('suzu', 196, 1130, 1.55) + girl('menthe', 1404, 1130, 1.55, 2, flip=True, shadow=not night)
    out += move(pad, 800, 1030, .92) + move(fist, 540, 1030, .94) + move(fist, 1060, 1030, .94, flip=True)
    # La nuit, le cœur et l’étoile se glissent entre les ampoules.
    top, glint = ((466, 182), (1165, 60)) if night else ((420, 150), (1180, 170))
    return out + move(heart(1.6), 200, 330) + move(heart(1.9), *top) + move(heart(1.6), 1400, 300) + sparks((420, 330, 44), (*glint, 50), (120, 560, 36), (1500, 620, 40))


def cinema():
    tv = (line('M0-300L-190-500M0-300L190-500', w=26) + ellipse(-190, -500, 26, 26, '#ffe579', 13) + ellipse(190, -500, 26, 26, '#ffe579', 13)
          + shape('M-300 290H-190V350H-300ZM190 290H300V350H190Z', INK, 13)
          + shape('M-380-300H380Q420-300 420-260V260Q420 300 380 300H-380Q-420 300-420 260V-260Q-420-300-380-300Z', PINK, 16)
          + shape('M404-250V256Q404 284 376 284H-376Q300 270 340-284H376Q404-284 404-250Z', '#d6509c', 0)
          + ellipse(344, -170, 40, 40, '#ffe579', 13) + ellipse(344, -50, 40, 40, '#fffaff', 13) + line('M344-170L366-192M344-50V-80', w=11)
          + line('M308 80H380M308 126H380M308 172H380M308 218H380', w=13) + line('M-360-262H120', '#ffd0ea', 15))
    screen = ('<clipPath id="e"><rect x="-350" y="-230" width="610" height="460" rx="34"/></clipPath><g clip-path="url(#e)">'
              '<rect x="-350" y="-230" width="610" height="460" fill="#000"/>' + move(elfe(transparent=True).split('</title>')[1].rsplit('</svg>', 1)[0], -330, -246, .74)
              + '</g><rect x="-350" y="-230" width="610" height="460" rx="34" fill="none" stroke="#2a1b47" stroke-width="16"/>')
    bar = line('M-300 176H210', '#fffaff', 13) + line('M-300 176H-60', PINK, 13) + ellipse(-60, 176, 17, 17, '#8ffff4', 9)
    out = backdrop(True) + ellipse(800, 1010, 460, 44, '#55418b') + move(tv + screen + bar, 800, 660)
    out += girl('neige', 250, 1130, 2) + girl('lune', 1350, 1130, 2, 2, flip=True)
    return out + move(star(52), 170, 330, angle=-10) + move(star(60), 800, 108) + move(star(46), 1420, 440, angle=12) + sparks((420, 260, 44), (1180, 190, 44), (90, 640, 36))


def echecs():
    out = backdrop(True)
    for kind, white, x, y, k in (('R', False, 560, 700, 3.6), ('N', True, 800, 640, 4.4)):
        out += ellipse(x + 50 * k, y + 88 * k, 40 * k, 7 * k, '#55418b') + move(piece(kind, white), x, y, k)
    out += girl('prune', 290, 1130, 2, 0) + girl('cacao', 1340, 1130, 2, 4, 'normal', flip=True)
    out += ellipse(655, 1130, 96, 16, '#55418b') + move(piece('P', False), 555, 950, 2.05) + ellipse(1040, 1136, 96, 16, '#55418b') + move(piece('P', True), 940, 956, 2.05)
    return out + move(star(46), 640, 220, angle=-10) + sparks((330, 420, 44), (1130, 300, 50), (820, 420, 34))


def naval(night=False):
    out = sky(W, H, night, 760, 8, (480, 200, 1.3) if night else None)
    sea = ['#2464a2', '#4284bc', '#295690', '#23437b', '#1d305f'] if night else ['#5aa9f0', '#7cc4ff', '#4d97e6', '#3b7fd4', '#2f68bd']
    out += f'<rect y="760" width="{W}" height="440" fill="{sea[0]}"/>'
    waves = lambda y, c, a, s: shape(f'M-60 {y}' + ''.join(f'q{s/2:g} {-a} {s} 0t{s} 0' for _ in range(int(W / s / 2) + 2)) + f'V{H}H-60Z', c, 0)
    out += waves(800, sea[1], 26, 90) + move(side_ship('#b9a0ff', '#7f66d3'), 1130, 790, 1.15)
    out += waves(900, sea[2], 34, 110) + move(side_ship('#ff9fd0', '#d6609f'), 560, 940, 1.5) + move(move(portrait('neige', 2, 'link'), -170, -352), 270, 960, 1.15)
    out += waves(1000, sea[3], 40, 130)
    splash = shape('M-70 60C-90 0-60-20-50-70C-30-30-20-40 0-120C20-40 30-30 50-70C60-20 90 0 70 60Z', '#e6fbff', 11)
    out += move(splash, 960, 1010, 1.3) + move(portrait('gougou', 1, 'link'), 1130, 780, 1.1)
    out += waves(1098, sea[4], 44, 150)
    if night:
        out += line('M395 1024h95m40 0h18m-94 36h106m-212 72h58m45 0h145m-188 40h106', '#ffdda3', 12)
        out += line('M82 1064h90m586 84h113m338 8h90m206-116h45', CYAN, 9)
    target = ellipse(0, 0, 80, 80, 'none', 30) + shape('M0-120V-40M0 120V40M-120 0H-40M120 0H40', w=30)
    cross = target.replace('stroke-width="30"', 'stroke-width="13"').replace(INK, '#ff526f')
    return out + move(target + cross, 1150, 560, .95) + sparks((140, 480, 40), (820, 300, 46), (1480, 200, 40))


def chifoumi(night=False):
    out = backdrop(night, (530, 180, 1) if night else None)
    if night:
        for x, y in ((130, 270), (288, 120), (1312, 120), (1470, 270)):
            lamp = (line('M0-300V120', GOLD, 8) + ellipse(0, 0, 64, 82, PINK, 10)
                    + ellipse(0, 0, 38, 77, '#ffb178') + line('M-38-76H38M-38 76H38', w=19) + spark(36, '#fff6a6'))
            out += move(lamp, x, y)
    burst = shape(points(14, 430, 330), '#af538f' if night else '#fff3b8', 0)
    out += move(burst, 800, 560)
    out += girl('suzu', 210, 1130, 1.75) + girl('miel', 1390, 1130, 1.75, 2, flip=True)
    out += move(hand('pierre'), 400, 520, 1.35, -14) + move(hand('ciseaux', '#8793f1', '#5760ac'), 1200, 440, 1.35, 14, flip=True) + move(hand('feuille', '#4ed5c5', '#2f9ba6'), 590, 270, 1.4)
    return out + sparks((300, 300, 50), (1320, 260, 50), (800, 140, 40))


def pileface(night=False):
    out = backdrop(night, (260, 204, 1) if night else None)
    if night:
        out += line('M1160 170l220-105m-110 156l260-115', '#ffb3da', 10)
        out += move(star(48), 1150, 175, angle=12) + move(star(32), 1260, 223, angle=-17)
    out += move(shape(points(16, 440, 350), '#8f519f' if night else '#fff3b8', 0), 800, 500)
    out += girl('menthe', 290, 1130, 1.9) + girl('gougou', 1330, 1130, 1.9, 2, flip=True)
    out += ellipse(800, 1050, 210, 30, '#55418b') + move(coin('face'), 545, 245, 1.7)
    for x, y in ((440, 260), (800, 833), (1160, 260)) if night else ((470, 250), (1130, 760), (1150, 260)):
        out += move(coin('pile'), x - 45, y - 45, .3)
    return out + sparks((360, 420, 44), (1300, 420, 50), (800, 120, 40))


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
        out += move(sky(W, 900, True, 760, moon=(1170, 196, .9)), 0, 3500)
        return out + shape('M0 4262H1600V4400H0Z', '#67509e', 0) + shape('M0 4300H1600V4400H0Z', '#433578', 0) + line('M-20 4262H1620', w=13)
    out += move(sky(W, 900, False, 760), 0, 3500)
    return out + f'<rect y="4262" width="{W}" height="138" fill="#bea1f0"/><rect y="4300" width="{W}" height="100" fill="#8c69cc"/>' + line('M-20 4262H1620', w=13)


def ball(r):
    k = r / 100
    return move(ellipse(0, 0, 100, 100, '#fffaff', 0) + shape('M-100 0A100 100 0 0 1 100 0Z', '#ff526f', 0) + shape('M72-58A92 92 0 0 1 92 0H60Q74-26 72-58Z', '#d8325a', 0)
                + shape('M92 12A93 93 0 0 1-40 84Q48 74 66 12Z', '#d9ccff', 0) + shape('M-66-40Q-50-68-22-78', w=11, ink='#ffd0da')
                + line('M-96 0H96', w=17) + ellipse(0, 0, 100, 100, 'none', 13) + ellipse(0, 0, 30, 30, '#fffaff', 13) + ellipse(0, 0, 12, 12, '#d9ccff'), k=k)


def poke(night=False):
    rng = Random(11)
    out = sky(W, H, night, 820, 5, (900, 182, 1.2) if night else None)
    out += shape('M0 800Q400 720 800 790T1600 760V1200H0Z', '#7ed99a', 0) + shape('M0 930Q500 850 900 930T1600 900V1200H0Z', '#5cc284', 0)
    tuft = lambda x, y, k: move(shape('M-60 0Q-66-50-86-84Q-46-60-32-24Q-26-80-6-118Q14-70 18-24Q36-66 78-90Q58-46 56 0Z', '#3fae7e', 9), x, y, k)
    out += ''.join(tuft(x, y, k) for x, y, k in sorted(((rng.randrange(W), rng.randrange(860, 1010), rng.uniform(.6, 1)) for _ in range(16)), key=lambda t: t[1]))
    out += ellipse(800, 1050, 300, 44, '#2f8d68') + move(ball(290), 800, 780, angle=-9)
    out += girl('neige', 270, 1120, 1.85) + girl('gougou', 1330, 1120, 1.85, 2, flip=True)
    out += ''.join(tuft(x, 1215, 1.3) for x in range(-20, 1700, 150))
    if night:
        out = out.replace('#7ed99a', '#36778c').replace('#5cc284', '#235173').replace('#3fae7e', '#388e88').replace('#2f8d68', '#192a55')
        for i in range(24):
            out += move(spark(12 + i % 4 * 3, '#c6ff8c'), rng.randrange(W), rng.randrange(1030, H) if i % 2 else rng.randrange(350, 560))
    return out + move(star(48), 520, 330, angle=-12) + move(heart(1.5), 1120, 330) + sparks((330, 420, 44), (1330, 440, 50), (820, 300, 40))


SCENES = {'arcade': arcade, 'cinema': cinema, 'echecs-decor': echecs, 'naval-decor': naval, 'chifoumi-decor': chifoumi, 'piece-decor': pileface, 'poke-decor': poke}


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
             'espace': (espace(), W, 4400), 'face': (coin('face'), 300, 300), 'pile': (coin('pile'), 300, 300), 'ciel': (sky(2240, 820, False, 820), 2240, 820)}
    files['echecs-nuit'] = (''.join(move(piece(p, w, True), 100 * i, 100 * j)
                                   for j, w in enumerate((True, False)) for i, p in enumerate('KQRBNP')), 600, 200)
    for name, n in FLEET:
        files[name] = (ship(name, n), n * 100, 100)
    files.update({k: (f(), W, H) for k, f in SCENES.items()})
    files.update({k + '-nuit': (f(True), W, H) for k, f in SCENES.items() if f not in (echecs, cinema)})
    files['ciel-nuit'] = (sky(2240, 820, True, 820, moon=(1410, 170, .92)), 2240, 820)
    files['espace-nuit'] = (espace(True), W, 4400)
    for name, (art, w, h) in files.items():
        (OUT / f'{name}.svg').write_text(svg(art, w, h) + '\n')
    stamp()
    if dest:
        from PIL import Image
        dest.mkdir(parents=True, exist_ok=True)
        page = Image.new('RGBA', (1640, 1880), '#d8bdec')
        for i, k in enumerate(SCENES):
            page.alpha_composite(render(files[k][0], 540, 405, '0 0 1600 1200'), (i % 3 * 548, i // 3 * 413))
        for name, x, y, w in (('icones', 0, 840, 1600), ('echecs', 0, 950, 900), ('mains', 920, 950, 700), ('face', 0, 1260, 240), ('pile', 250, 1260, 240), ('ciel', 520, 1260, 800)):
            art, aw, ah = files[name]
            page.alpha_composite(render(art, w, w * ah // aw, f'0 0 {aw} {ah}'), (x, y))
        for i, (name, n) in enumerate(FLEET):
            page.alpha_composite(render(files[name][0], n * 70, 70, f'0 0 {n*100} 100'), (i % 3 * 400, 1580 + i // 3 * 90))
        page.save(dest / 'decors.png')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', type=Path)
    build(parser.parse_args().preview)
