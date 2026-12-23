"""Trait commun des dessins de gougou : aplats, encre et reflets découpés, sans dégradé."""
import re
from hashlib import md5
from io import BytesIO
from math import cos, pi, sin
from pathlib import Path

import cairosvg
from PIL import Image

PUBLIC = Path(__file__).resolve().parents[1] / 'app/public'
INK = '#2a1b47'


def shape(d, fill='none', w=9, ink=INK):
    line = f' stroke="{ink}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"' if w else ''
    return f'<path d="{d}" fill="{fill}"{line}/>'


def ellipse(x, y, rx, ry=None, fill=INK, w=0):
    line = f' stroke="{INK}" stroke-width="{w}"' if w else ''
    return f'<ellipse cx="{x:g}" cy="{y:g}" rx="{rx:g}" ry="{ry or rx:g}" fill="{fill}"{line}/>'


def limb(d, fill, w=24, ink=9):
    """Un bras ou une jambe : le même tracé, à l’encre puis en couleur."""
    return shape(d, w=w + 2 * ink) + shape(d, w=w, ink=fill)


def move(art, x=0, y=0, k=1., angle=0, flip=False):
    """Place un dessin. L’angle tourne autour de son origine."""
    t = f'translate({x:g} {y:g})'
    if angle:
        t += f' rotate({angle:g})'
    if k != 1 or flip:
        t += f' scale({-k if flip else k:g} {k:g})'
    return f'<g transform="{t}">{art}</g>'


def mirror(art, width):
    return f'<g transform="translate({width:g} 0) scale(-1 1)">{art}</g>'


def points(n, outer, inner, turn=-pi / 2):
    out = []
    for i in range(2 * n):
        r = inner if i % 2 else outer
        out.append(f'{r * cos(turn + i * pi / n):.1f} {r * sin(turn + i * pi / n):.1f}')
    return 'M' + 'L'.join(out) + 'Z'


def star(r=30, fill='#ffe579', w=8):
    return shape(points(5, r, r * .5), fill, w) + shape(f'M{-r*.12:g} {-r*.5:g}L{-r*.3:g} {-r*.16:g}L{-r*.55:g} {-r*.14:g}', w=w * .6, ink='#fffbe0')


def spark(r=30, fill='#ffffff', w=0):
    q = r * .16
    return shape(f'M0 {-r}Q{q} {-q} {r} 0Q{q} {q} 0 {r}Q{-q} {q} {-r} 0Q{-q} {-q} 0 {-r}Z', fill, w)


def heart(k=1., fill='#ff84c7', w=9):
    return move(shape('M0 34C-50 0-42-36-18-36C-6-36 0-26 0-20C0-26 6-36 18-36C42-36 50 0 0 34Z', fill, w)
                + shape('M-27-14Q-26-25-16-25', w=7, ink='#ffe3f3'), k=k)


def svg(art, w, h, box=None):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
            f'viewBox="{box or f"0 0 {w} {h}"}">{art}</svg>')


def render(art, w, h, box, supersample=2):
    png = cairosvg.svg2png(bytestring=svg(art, w, h, box).encode(), output_width=w * supersample, output_height=h * supersample)
    return Image.open(BytesIO(png)).convert('RGBA').resize((w, h), Image.Resampling.LANCZOS)


def save(im, path):
    """Peu de couleurs, donc une palette : trois fois plus léger, sans bavure."""
    im.quantize(128, method=Image.Quantize.FASTOCTREE).convert('RGBA').save(path, lossless=True, quality=100, method=6)


def stamp():
    """Les navigateurs gardent les images 4 h : dans le CSS, l’adresse change avec le dessin."""
    tag = lambda m: f'/{m[1]}?{md5((PUBLIC / m[1]).read_bytes()).hexdigest()[:6]}'
    for css in PUBLIC.glob('*.css'):
        css.write_text(re.sub(r'/((?:sprites|cursors)/[\w-]+\.(?:svg|webp))(?:\?\w+)?', tag, css.read_text()))
