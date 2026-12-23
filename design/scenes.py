#!/usr/bin/env python3
"""Illustrations des jeux et de Watch2gether. python3 design/scenes.py DOSSIER
DOSSIER contient les originaux en 4/3 : NOM.png pour le thème clair, NOM-nuit.png pour le sombre.
"""
import sys
from pathlib import Path

from PIL import Image

from trait import PUBLIC, stamp

for f in sorted(Path(sys.argv[1]).glob('*.png')):
    im = Image.open(f).convert('RGB').resize((1200, 900), Image.Resampling.LANCZOS)
    im.save(PUBLIC / f'sprites/{f.stem}.webp', quality=82, method=6)
stamp()
