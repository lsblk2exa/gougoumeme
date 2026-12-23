"""Profils de la lunette navale. La vague passe vers y=52, la cassure à x=0."""
from trait import INK, ellipse, limb, move, shape, spark, star

WHITE, BLUE, PINK, GOLD = '#fffaff', '#92f5ff', '#ff84c7', '#ffe579'


def ports(xs, y, radius=8):
    return ''.join(ellipse(x, y, radius, radius, BLUE, 5) for x in xs)


def carrier():
    # Pont continu, ascenseur latéral, avion parqué à l'avant de l'îlot.
    return (shape('M-246-25H248L182 87H-213Z', '#b9a0ff', 9)
            + shape('M-222 38H204L180 80H-209Z', '#7954ba', 0)
            + ports(range(-200, 201, 40), 13)
            + shape('M-158-52L-140-119H-68L-52-52Z', WHITE, 8)
            + shape('M-111-113V-175M-140-150H-81', w=8)
            + ellipse(-111, -172, 12, 12, PINK, 6)
            + shape('M-168-126H-41L-56-95H-157Z', BLUE, 7)
            + shape('M-126-122V-98M-88-122V-98', w=6)
            + shape('M-269-57H274L264-28H-265Z', '#826cd1', 9)
            + shape('M-253-47H256', w=6, ink=WHITE)
            + shape('M-80-21H32V30H-80Z', '#7954ba', 6)
            + shape('M-70 18L-50-10M-35 18L-15-10M0 18L20-10', w=8, ink=GOLD)
            + shape('M40-68L24-114H44L70-90H117Q156-89 173-68Z', WHITE, 7)
            + shape('M92-70L57-98H83L130-70Z', PINK, 5)
            + shape('M58-66V-57M138-66V-57', w=9))


def cruiser():
    turret = (shape('M5-32L79-60L84-49L11-20Z', '#b9a0ff', 6)
              + shape('M11-17L95-29L96-18L11-5Z', WHITE, 6)
              + shape('M-37 0V-22L-22-44H18L38-25V0Z', PINK, 8) + ellipse(0,-18,8,8,GOLD,4))
    return (shape('M-230-11H162L247-36L194 79H-179Z', '#ffa2d0', 9)
            + shape('M-199 28L217 12L194 75H-177Z', '#d85399', 0)
            + shape('M-166 34L171 21', w=6, ink=WHITE)
            + shape('M-119-10V-60H-57V-121H47V-58H115V-10Z', WHITE, 8)
            + shape('M-12-114V-176M-47-153H24', w=7)
            + shape('M-10-172L48-155L-10-138Z', GOLD, 6)
            + shape('M-63-111H54V-83H-63Z', BLUE, 6)
            + shape('M-27-110V-84M15-110V-84', w=6)
            + ports([-42,-4,34], -36)
            + ''.join(move(turret, s*x, y, k, flip=s<0) for s in (-1,1) for x,y,k in [(151,-13,1.),(82,-62,.76)]))


def destroyer():
    funnel = (shape('M-18 0L-40-91H-3L19 0Z', GOLD, 7)
              + shape('M-40-91H-3L2-70H-35Z', INK, 4) + shape('M-27-53H-5', w=7, ink='#ff627d'))
    return (shape('M-251 8H39L244-24Q219 29 159 69H-182Z', GOLD, 8)
            + shape('M-177 46Q23 50 212 6L157 66H-177Z', '#e0a545', 0)
            + shape('M-186 9L-161-38H7L38-87H101L132-6Z', WHITE, 7)
            + ''.join(move(funnel, x, -38, k) for x,k in [(-134,.79),(-72,.92),(-11,1.04)])
            + shape('M50-90V-153M28-133H85M53-94L91-94L54-130', w=6)
            + shape('M27-85H109L113-60H16Z', BLUE, 7)
            + shape('M160-17L145-41L209-53', w=10)
            + ports(range(-133, 129, 39), -14, 7))


def submarine():
    return (shape('M-122 32L-206-15H-226L-211 48L-226 82H-118Z', '#4bb7d5', 8)
            + shape('M-191 42Q-140-11 20-6H121C218-5 232 69 151 94H-63Q-134 93-191 42Z', BLUE, 9)
            + shape('M-88 11L-75-45Q-72-60-55-60H-16Q-2-60 1-44L10 3Z', '#4bb7d5', 7)
            + shape('M-58-61V-101Q-58-127-32-127H-6V-109H-32Q-40-109-40-99V-61Z', GOLD, 7)
            + shape('M-16-135H4V-101H-16Z', PINK, 6)
            + shape('M-66-36H-15', w=9) + shape('M-159 40Q-102 18-68 20', w=7, ink=WHITE)
            + ''.join(ellipse(x,24,12,12,WHITE,6) for x in (43,85,127)))


def torpedo_boat():
    tube = (shape('M-30-13H38Q68 0 38 13H-30Z', WHITE, 7)
            + shape('M-33-19H-15V18H-33Z', PINK, 6) + shape('M21-11V10', w=6))
    return (shape('M-156-8L-81 9L169-36Q124 32 41 70H-109Z', WHITE, 9)
            + shape('M-137 14L-47 32L145-13L111 18L-45 55L-124 37Z', '#9375de', 0)
            + shape('M-80 5L-61-65H-11L46-18Z', '#b9a0ff', 7)
            + shape('M-51-59H-13L17-33L-56-23Z', BLUE, 6)
            + shape('M-52-68L-83-124', w=7) + shape('M-81-120L-144-112L-63-87Z', PINK, 6)
            + move(tube,-110,-25,angle=-12) + move(tube,80,-44,angle=-19)
            + shape('M-138 37L-221 10L-185 39L-233 32L-188 67H-104Z', WHITE, 6))


def profiles():
    return {f'hull{i}': draw() for i, draw in enumerate((carrier, cruiser, destroyer, submarine, torpedo_boat))}


def air_bubble():
    return (ellipse(20, 20, 17, 17, '#abfaff', 4)
            + shape('M9 17Q11 10 18 9M28 27L30 24', w=5, ink='#fff'))


def seabed():
    """Fond transparent : l'eau de la fenêtre change de couleur selon le propriétaire de l'épave."""
    water = (shape('M0 0H900V16Q820 40 732 20T545 21T350 24T165 19T0 26Z', '#ffffff55', 0)
             + shape('M116 0H215L89 270H0ZM247 0H270L163 270H123ZM450 0H570L485 270H337Z'
                     'M600 0H635L557 270H502ZM821 0H876L853 270H763Z', '#ffffff39', 0)
             + shape('M0 140Q90 194 173 177T441 191T711 144T900 90V320H0Z', '#32439936', 0)
             + shape('M0 199Q47 165 130 210T410 233T694 214T900 169V320H0Z', '#35257944', 0))
    fish = shape('M-28 0Q-7-21 17-4L32-13V13L17 4Q-7 21-28 0Z', '#35257988', 0)
    water += ''.join(move(fish, x, y, k) for x, y, k in [(777, 60, .82), (833, 45, .55), (826, 78, .68)])
    water += ''.join(move(spark(r), x, y) for x, y, r in [(52, 48, 15), (251, 95, 21), (278, 68, 9), (718, 116, 14)])
    sand = (shape('M-6 244Q105 213 236 248T515 253T905 220V325H-6Z', '#ffecb6', 5)
            + shape('M0 293Q123 255 281 303T650 296T900 260V320H0Z', '#ffbd91', 0)
            + ellipse(516, 278, 229, 17, '#ab6b91')
            + shape('M119 301h24m83-25h26m50 21h7m87 12h26m224-10h18m63-31h22m95 23h21', w=7, ink='#d78279'))
    weed = (shape('M0 0C-61-32-14-86-27-140C40-83-19-61 7-35Q7-80 62-93C22-57 69-26 0 0Z', '#58e1aa', 6)
            + shape('M0-12Q-10-31-7-54M13-17L29-51', w=6, ink='#229694'))
    coral = limb('M0 0V-66M0-24Q-36-24-36-56M0-43Q29-43 29-78M-36-43Q-53-43-53-65', '#ff739f', 17, 5)
    face = star(37, '#ff926b', 5) + ellipse(-7, 0, 3, 5) + ellipse(7, 0, 3, 5) + shape('M-3 6Q0 10 3 6', w=3)
    return (water + sand + move(weed, 26, 269, .93) + move(coral, 57, 310, .88, -12)
            + move(weed, 883, 257, 1.12, flip=True) + move(coral, 814, 286, 1.17, 16, True)
            + move(face, 190, 279, 1, -13) + move(star(23, GOLD, 5), 775, 301, angle=15))
