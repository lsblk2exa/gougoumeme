"""La grande scène de memes.exe : l’elfe joue sans ciller, Suzu propose un meme, Menthe jubile.
Dessins d’Astra, dans une scène de 1600 × 1200. Les tracés servent le jour et la nuit : seules
les couleurs, le ciel et ses lumières changent. À 312 px de large, un détail de moins de 6 unités disparaît.
"""
from random import Random

import casting as cast
from trait import INK, ellipse, limb, mirror, move, shape

WHITE, CREAM, PINK, GOLD, CYAN, DARK = '#ffffff', '#fff7e2', '#ff85bf', '#ffe579', '#8ffff4', '#211a39'
DAY = dict(hair='#fcfaff', lock='#d1c4ef', skin='#ffeadb', flush='#f6b8b2', knit='#453862', fold='#75639c', shell='#4eb8d3')
NIGHT = dict(hair='#f3f3ff', lock='#a19fdf', skin='#ffe4d9', flush='#edabb9', knit='#39315c', fold='#60538a', shell='#58bfdc')


def line(d, w=8, ink=INK):
    return shape(d, w=w, ink=ink)


def rect(x, y, w, h, r, fill, ink=0):
    edge = f' stroke="{INK}" stroke-width="{ink}"' if ink else ''
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"{edge}/>'


def group(art, transform='', name=''):
    attrs = (f' id="{name}"' if name else '') + (f' transform="{transform}"' if transform else '')
    return f'<g{attrs}>{art}</g>'


# ---------- décor ----------
def sky(night):
    c = ['#1b1848', '#282461', '#343382', '#5045a2', '#7757b9', '#ad69ce', '#ef93ce'] if night else ['#7494ee', '#87b1ff', '#98cfff', '#b1e2ff', '#dddfff', '#ffd2e6', '#ffb9cf']
    a = rect(0, 0, 1600, 1200, 0, c[0])
    for i, y in enumerate([138, 291, 432, 574, 683, 778], 1):
        h = 26 * (-1) ** i
        a += shape(f'M0 {y}Q220 {y + h} 576 {y}T1160 {y}Q1360 {y + h} 1600 {y}V965H0Z', c[i], 0)
    return a


def cloud(x, y, k, night=False):
    a = shape('M-150 0C-175 0-177-31-148-34Q-145-81-100-64C-83-108-29-102-11-89C20-149 100-119 96-67C139-83 154-46 145-32Q194-18 159 0Z', '#564998' if night else '#ffbfdf', 0)
    a += shape('M-148-11Q-161-24-138-24Q-134-76-96-49Q-67-98-9-75C20-132 88-109 85-51Q135-72 137-27Q156-25 151-19Q58-9-148-11Z', '#7566b8' if night else '#fff8e6', 0)
    return move(a, x, y, k)


def star(x, y, k):
    return move(shape('M0-32Q4-6 28 0Q4 6 0 32Q-5 5-28 0Q-5-5 0-32Z', '#fffaf3', 0), x, y, k)


def lights(night):
    """Guirlande et lune la nuit, nuages le jour. La page fait scintiller deux étoiles : leur place reste vide."""
    if night:
        a = line('M0 10Q400 124 800 10Q1200 130 1600 10', 9, '#a993dc')
        for i, (x, y) in enumerate([(74, 29), (270, 61), (469, 65), (666, 42), (934, 43), (1111, 67), (1268, 68), (1516, 33)]):
            a += move(line('M0 0V24', 9) + ellipse(0, 35, 17, 22, [GOLD, PINK, CYAN][i % 3], 7) + ellipse(-5, 29, 4, 7, WHITE), x, y)
        a += move(shape('M182 171A79 79 0 1 0 232 290A90 90 0 0 1 182 171Z', '#ffeda3', 8), -9, -6)
        a += star(213, 218, 0.78) + star(1091, 214, 0.7) + cloud(1553, 370, 0.8, True) + cloud(5, 564, 0.6, True)
    else:
        a = cloud(92, 280, 1.05) + cloud(1525, 378, 1.18) + cloud(1131, 198, 0.63) + cloud(14, 576, 0.72)
        a += star(282, 105, 0.8)
    return a


def city(night):
    far, near = ['#4b3987', '#29245a'] if night else ['#ac8add', '#7055b4']
    glow = ['#ffedb4', '#ffadd7', '#a595eb'] if night else ['#fefad7', '#ffcfed', '#bdadfe']
    a = rect(0, 833, 1600, 120, 0, far)
    for x, y, w, m in [(-8, 705, 100, 1), (92, 757, 73, 0), (165, 734, 98, 0), (242, 791, 137, 0), (1218, 685, 158, 1), (1376, 746, 90, 0), (1466, 680, 78, 1), (1544, 718, 83, 0)]:
        a += rect(x, y, w, 946 - y, 3, far)
        if m:
            a += rect(x + w // 2 - 20, y - 25, 40, 28, 2, far) + rect(x + w // 2 - 5, y - 72, 10, 66, 2, far)
    rng = Random(67)
    a += rect(0, 897, 1600, 50, 0, near)
    for x, y, b, mast in [(-51, 814, 132, False), (81, 855, 86, False), (167, 826, 122, False), (289, 863, 91, False), (1221, 827, 103, False), (1324, 777, 92, True), (1416, 840, 106, False), (1522, 765, 105, False)]:
        a += rect(x, y, b, 947 - y, 2, near)
        if mast:
            a += rect(x + 22, y - 22, 48, 25, 3, near) + rect(x + 40, y - 54, 12, 52, 1, near)
        for xx in range(x + 15, x + b - 19, 32):
            for yy in range(y + 16, 920, 37):
                if rng.random() < 0.57:
                    a += rect(xx, yy, 15, 20, 3, rng.choice(glow))
    return a


def floor(night):
    f, c = ['#453776', '#63519c'] if night else ['#9373ce', '#bda2f2']
    a = rect(0, 944, 1600, 256, 0, f)
    for j, (u, v) in enumerate([(945, 993), (993, 1067), (1067, 1170), (1170, 1325)]):
        for i in range(-7, 7):
            if (i + j) % 2:
                pts = 'L'.join((f'{800 + round((t - 600) * 0.388 * m)} {t}' for m, t in [(i, u), (i + 1, u), (i + 1, v), (i, v)]))
                a += shape('M' + pts + 'Z', c, 0)
    a += rect(0, 939, 1600, 13, 0, '#ffecff') + rect(0, 952, 1600, 9, 0, '#97fffa')
    return a


# ---------- l’elfe ----------
def eyes(c):
    """Paupières mi-closes, pupilles baissées vers la carte de Suzu."""
    a = shape('M205 345Q242 277 303 330Q278 288 242 301Q266 269 308 310L323 319Q316 288 275 282Q223 284 205 345M397 306Q411 260 466 292Q426 281 417 304Q476 284 516 344L497 341Q444 289 397 320Z', c['flush'], 0)
    a += shape('M258 256Q282 222 312 250Q285 246 258 256ZM395 246Q404 215 446 248Q410 241 395 246Z', c['lock'], 6)
    a += shape('M247 298Q286 259 323 315Q283 276 247 298ZM398 300Q407 261 471 297Q423 279 398 300Z', INK, 0)
    v = shape('M214 344Q256 306 305 332Q266 356 214 347ZM407 334C435 308 480 313 504 350Q464 359 407 341Z', WHITE, 0)
    v += shape('M230 339Q239 321 269 322Q273 334 264 349Q230 358 230 339ZM417 331Q434 314 460 323Q465 339 455 353Q419 352 417 331Z', '#8a81bb', 6)
    v += shape('M236 343Q250 349 267 334Q265 347 252 348Q240 350 236 343ZM425 343Q444 350 458 336L454 349Q437 351 425 343Z', '#c6d6ff', 0)
    v += ellipse(247, 342, 7, 8) + ellipse(438, 345, 8, 9) + ellipse(258, 334, 5, 5, WHITE) + ellipse(450, 335, 5, 5, WHITE)
    v += shape('M187 333Q201 346 217 330C241 308 283 305 308 334C276 323 250 323 228 345Q205 357 187 333ZM404 335C426 307 477 309 504 335Q512 342 520 340Q510 358 489 346C466 327 436 322 404 335Z', INK, 0)
    v += shape('M210 344Q249 352 289 340Q270 352 237 353L224 362L227 352L213 356L217 349ZM411 340Q458 354 499 346L507 358L494 354L497 363L483 355L476 354L477 361L467 355Q432 352 411 340Z', INK, 0)
    v += shape('M226 338Q206 332 199 317Q213 327 235 328ZM243 329Q225 318 224 303Q231 313 249 323ZM265 323Q251 311 249 298Q258 311 273 320ZM423 331Q408 318 405 303Q414 315 433 325ZM443 325Q427 309 430 296Q434 309 448 323ZM457 323Q471 310 474 296Q476 312 465 326ZM474 331Q493 318 499 305Q497 323 483 332ZM494 336Q509 335 518 324Q515 339 495 342Z', INK, 0)
    return a + group(v, 'translate(11 -42) scale(.97 1.14)')


def mouth(c):
    """Le nez, et la bouche à peine entrouverte."""
    a = shape('M320 358Q333 322 354 352Q334 346 325 374Q327 382 320 390Q299 386 320 358Z', c['flush'], 0)
    a += shape('M320 357Q309 376 323 386Q315 391 309 380Q306 372 320 357ZM338 377Q350 374 351 386Z', INK, 0)
    a += shape('M301 455L312 444Q316 433 325 435L333 436Q341 432 355 445L369 457L349 452Q328 465 310 454Z', '#ed919f', 0)
    a += shape('M297 454Q308 448 313 440C321 435 339 436 350 445Q359 453 369 457Q362 459 350 454C335 450 327 455 316 455Q307 456 297 454Z', INK, 0)
    a += shape('M316 450L321 443Q332 440 343 448Q329 446 316 450Z', WHITE, 0) + line('M320 465L329 465', 6, CREAM)
    return a


def face(c):
    d = 'M172 322C188 377 165 411 205 487C223 523 264 559 289 577Q311 595 341 589C387 581 448 566 478 539Q530 487 570 377L543 205L375 110L201 183Z'
    a = shape(d, c['skin'], 11)
    a += shape('M179 310L368 122L531 213L544 367L525 414L475 491Q514 389 505 345L510 325Q454 293 373 158C312 191 235 318 194 347L183 367Z', c['flush'], 0)
    a += shape('M203 468Q222 505 257 532Q238 528 203 468ZM372 576C457 544 491 494 511 441L485 522Q455 558 372 576Z', c['flush'], 0)
    a += ellipse(228, 403, 23, 10, cast.BLUSH) + ellipse(459, 403, 29, 11, cast.BLUSH)
    a += move(eyes(c) + mouth(c), 0, 17)
    return a


def ear(c):
    """Pavillon tourné vers l’arrière."""
    d = 'M535 372Q563 339 615 331C680 323 745 302 792 283C766 346 654 434 587 459Q555 471 529 446L512 443Z'
    a = shape(d, c['skin'], 11) + shape('M528 419L561 370C610 350 661 353 742 319Q677 393 602 411C572 419 570 428 557 442Z', c['flush'], 0)
    a += shape('M552 396C580 341 609 358 655 352Q683 348 749 321Q711 344 671 357Q658 363 654 383Q651 366 639 365Q604 363 585 376Q602 383 606 401Q586 395 568 411Z', INK, 0)
    a += shape('M579 416Q592 405 606 401Q627 393 641 382Q623 409 579 416Z', INK, 0)
    a += line('M654 332Q705 321 758 301', 7, CREAM)
    return a


def earring(c):
    """Le clou et la goutte, qui pend droit malgré la tête penchée."""
    a = line('M562 449V526', 8) + shape('M562 488Q541 534 542 552C544 579 576 579 581 553Q585 534 562 488Z', c['knit'], 8)
    a += shape('M558 499Q542 538 548 557Q555 570 568 564Q558 555 558 499Z', c['fold'], 0) + line('M554 540Q550 552 559 556', 6, WHITE) + ellipse(562, 467, 9, 13, CREAM, 6) + ellipse(562, 445, 16, 16, PINK, 8) + ellipse(557, 440, 5, 5, WHITE)
    return group(a, 'rotate(6.5 562 445)')


def crown(c):
    """La raie au milieu et les grandes mèches du dessus."""
    d = 'M375 133C283 181 246 300 132 336Q108 339 87 330C145 316 159 210 214 154Q282 80 372 91C441 65 579 112 613 218Q635 278 619 329L563 353L531 330C470 294 425 199 375 133Z'
    a = shape(d, c['hair'], 11)
    a += shape('M99 331Q169 309 200 229Q187 277 163 299C263 235 257 157 356 133C271 178 249 280 150 324Q120 337 99 331ZM403 147Q464 241 519 265Q520 219 476 161Q541 224 541 305L553 331L536 327Q470 288 403 147Z', c['lock'], 0)
    a += shape('M161 258C192 193 241 131 337 113L312 137L313 124Q276 143 252 174L251 158L214 207L212 192ZM410 111C539 87 609 212 607 266L571 202L569 222L547 179L543 196L508 151L510 167Q466 120 410 111Z', WHITE, 0)
    a += shape('M373 137Q370 123 387 106Q382 124 389 146L381 135ZM345 108Q260 117 206 205Q248 118 345 108ZM426 109Q469 117 493 160Q460 120 426 109Z', INK, 0)
    return a


def temple(c):
    """La mèche devant l’oreille."""
    d = 'M483 167C529 227 561 329 508 412C453 492 413 516 421 624C435 552 484 528 509 484Q499 525 474 559C535 516 562 417 581 330Q598 237 542 170'
    a = shape(d, c['hair'], 0)
    a += shape('M429 577Q429 536 489 456C558 368 555 249 517 203C591 273 555 436 493 533Q510 501 517 450Q441 540 429 577Z', c['lock'], 0)
    a += line('M483 167C529 227 561 329 508 412C453 492 413 516 421 624C435 552 484 528 509 484Q499 525 474 559C535 516 562 417 581 330', 9)
    a += shape('M495 190Q466 147 451 134Q477 145 501 186Z', INK, 0)
    return a


def tilt(a):
    """Penche la tête et la pose sur le cou."""
    return group(a, 'translate(763 438) rotate(-6.5) scale(1.06) translate(-350 -340)')


def hair(c):
    """Les longueurs, derrière les épaules, d’un seul mouvement vers la gauche."""
    d = 'M675 207C474 280 497 524 104 365Q170 443 244 464Q167 468 125 441Q197 556 405 536C333 683 174 806 67 648C49 749 133 824 280 781Q230 829 169 822C212 860 323 854 442 765L1045 709Q1167 742 1211 662C1030 616 1119 209 856 190Z'
    a = shape(d, c['hair'], 12)
    a += shape('M142 390C306 477 464 439 547 312Q469 453 323 453Q384 465 487 426C417 504 199 524 153 461Q222 482 286 463Q212 450 142 390ZM74 683C189 867 407 628 489 448L512 587L343 807Q268 852 200 829Q279 818 328 745C199 815 94 782 74 683Z', c['lock'], 0)
    a += shape('M240 464C349 497 475 429 506 383Q416 499 240 464ZM88 715Q237 860 430 492Q260 874 88 715Z', INK, 0)
    a += shape('M579 358L995 331C1093 404 1019 665 1231 802Q1149 811 1056 741Q1066 780 1122 840L363 895Q490 772 549 617Q511 650 444 647C541 571 501 463 579 358Z', c['lock'], 10)
    a += shape('M591 439C560 613 457 757 353 778Q432 798 518 727Q512 754 471 783Q608 733 625 530Z', c['hair'], 10)
    a += shape('M534 690Q587 626 594 535Q647 596 664 623L632 735Q617 666 595 646Q578 682 534 690ZM931 415L1023 427C989 590 1051 679 1154 752Q1050 723 986 651Q1005 696 1042 728L865 730Z', INK, 0)
    a += shape('M1025 397C1042 526 1040 674 1221 714Q1177 726 1115 697Q1141 741 1210 779C1012 748 986 521 1025 397Z', c['hair'], 10)
    a += shape('M1020 472C1016 604 1083 725 1170 762Q1091 726 1067 655Q1096 685 1132 696C1067 647 1038 587 1020 472Z', c['lock'], 0)
    return a


def sweater(c):
    """Nuque, épaules, manches et col roulé."""
    a = shape('M685 570L671 733L929 730L925 536Z', c['flush'], 11) + shape('M754 704Q869 659 915 580L922 710Z', c['skin'], 0)
    d = 'M675 668C589 729 493 692 370 730C260 765 266 948 292 1069L423 1115L543 1091L517 1230H1106L1084 1103L1199 1106L1308 1028C1344 854 1336 718 1208 693C1054 663 996 711 923 636Z'
    a += shape(d, c['knit'], 13)
    a += shape('M328 958C367 808 434 728 601 717Q465 763 414 879L407 842Q356 893 328 958ZM1102 713Q1238 742 1280 958Q1251 889 1200 852L1212 893Q1144 769 1069 747Z', c['fold'], 0)
    a += shape('M310 1068Q381 918 499 854L496 941Q535 830 596 778L1019 760L1110 912L1108 851Q1257 892 1290 1072L1185 1112L1076 1104L1094 1232H525L556 1109L426 1112Z', DARK, 0)
    a += shape('M296 938C294 872 308 812 328 789Q351 780 382 783Q327 822 296 938ZM294 988Q300 931 348 895Q304 948 294 988ZM1250 741Q1314 784 1301 906Q1286 821 1250 792L1267 790Z', c['fold'], 0)
    a += shape('M301 804Q331 748 430 753L459 778Q380 791 358 839L360 814L301 824ZM1112 717Q1160 680 1283 730L1298 782L1233 809L1239 789L1161 757Z', DARK, 0)
    a += shape('M554 1078Q622 1129 806 1085Q941 1053 1052 1129L1048 1215H539Z', c['knit'], 0)
    a += shape('M574 1164Q611 1113 735 1112Q621 1138 592 1193ZM854 1144Q990 1122 1056 1163L1058 1184Q976 1141 854 1144Z', c['fold'], 0)
    a += shape('M448 820Q439 861 394 906Q416 863 448 820ZM1167 789Q1178 833 1223 880Q1204 837 1167 789Z', INK, 0)
    a += shape('M656 644C699 688 774 718 877 659Q919 630 946 624Q959 639 954 681Q973 699 963 719L1000 739Q954 780 851 804L667 788Q619 771 606 741L635 713Q624 687 643 676Z', DARK, 12)
    a += shape('M656 654C717 705 803 716 881 666L941 632Q940 681 905 700L941 698Q872 777 647 718Q707 747 767 744C681 754 637 715 644 688Z', c['knit'], 0)
    a += shape('M929 649Q846 727 730 710Q840 757 929 649ZM646 721Q658 745 708 757L673 757Q644 742 646 721Z', c['fold'], 0)
    return a


def head(c):
    """Visage, mèches libres, oreille et boucle."""
    a = tilt(face(c))
    a += shape('M557 432C542 534 607 621 544 713Q590 688 601 643C621 699 575 755 518 761C638 797 703 671 628 584Q595 540 584 411Z', c['hair'], 10)
    a += shape('M566 486Q574 575 601 604Q606 649 564 690Q592 630 566 486ZM644 630Q689 737 552 761Q638 731 621 642Q637 666 629 697Q648 670 644 630Z', c['lock'], 0)
    a += shape('M966 425C940 555 956 643 1050 699Q1034 675 1032 649Q1055 673 1082 681C1040 615 1044 456 1019 436Z', c['lock'], 9) + shape('M1023 561Q1024 621 1063 665Q1032 651 1015 613Z', c['hair'], 0)
    a += tilt(ear(c) + crown(c) + temple(c) + earring(c))
    return a


def elf(c):
    return group(hair(c) + sweater(c) + head(c), name='elfe')


# ---------- manette et mains ----------
def badge():
    return shape('M0 26C-72-14-19-47 0-19C19-47 72-14 0 26Z', PINK, 8) + line('M-21-9Q-19-15-14-14', 6, WHITE)


def pad(c):
    """Coque, tranche et boutons."""
    d = 'M-163-90H163C240-90 275 21 265 90C259 145 206 148 169 111L133 73H-133L-169 111C-206 148-259 145-265 90C-275 21-240-90-163-90Z'
    a = rect(-209, -103, 93, 42, 19, c['fold'], 10) + rect(116, -103, 93, 42, 19, c['fold'], 10) + shape(d, CYAN, 13)
    a += shape('M-245 3Q-239 155-151 51L-11 51Q166 51 215-51C246-24 264 75 254 106Q231 151 183 114L138 67H-136L-175 108Q-254 169-259 74Z', c['shell'], 0)
    a += shape('M-194 76L-155 43Q-137 25-122 37Q-172 35-200 107ZM151 45L186 89Q196 103 224 98Q188 117 151 61Z', CYAN, 0)
    a += line('M-178-64Q-169-68-143-68H-48M-19-68H-8', 11, WHITE)
    a += shape('M-236-10L-166-29Q-134-18-159 17Q-181 26-208 17Q-197 73-239 96ZM203-27L219 52L167 54Q131 35 161 11Z', c['shell'], 0)
    a += shape('M-151-56H-120V-26H-89V5H-120V36H-151V5H-182V-26H-151Z', INK, 6)
    a += ellipse(125, -28, 24, 24, INK, 8) + ellipse(125, -34, 23, 23, PINK, 8) + ellipse(118, -41, 6, 6, WHITE)
    a += ellipse(161, 20, 25, 25, INK, 8) + ellipse(161, 15, 24, 24, GOLD, 8) + ellipse(154, 8, 6, 6, WHITE)
    a += move(badge(), 0, -8, 0.9) + line('M-65-5H-53M53-5H65', 12)
    return a


def palm(c):
    """Paume et poignet, index replié sur la gâchette."""
    d = 'M-396 122L-355 62Q-363 41-354 24Q-354 2-341-10Q-337-32-305-49Q-289-78-263-94C-223-118-179-114-179-88Q-178-68-220-53L-213 87L-258 110L-290 181Z'
    a = shape(d, c['skin'], 11)
    a += shape('M-358 79Q-315 60-307 8L-251 11L-228 89L-263 105L-293 158L-370 103Z', c['flush'], 0)
    a += shape('M-355 23Q-350 12-321 14Q-344 19-355 32ZM-348 61Q-337 44-319 47Q-334 54-348 67Z', INK, 0)
    a += shape('M-283-68Q-238-93-199-87Q-184-88-191-100Q-164-78-222-57L-263-30Z', c['flush'], 0)
    a += line('M-262-87Q-247-97-227-98', 7, CREAM)
    return a


def grip(c, right=False):
    """Trois doigts au bord de la poignée, pouce au premier plan."""
    a = shape('M-289 73C-265 126-219 129-211 103Q-204 80-257 50', c['skin'], 0) + line('M-281 84C-255 126-219 129-211 103Q-204 80-239 67', 9)
    a += shape('M-303 38C-296 70-246 103-227 88C-214 78-217 59-234 53L-271 27Z', c['skin'], 0) + line('M-298 49C-287 78-240 101-227 88C-214 78-217 59-234 53', 9)
    a += shape('M-311 3Q-294 42-249 55C-214 65-209 29-234 14L-278-6Z', c['skin'], 0) + line('M-304 16Q-290 42-249 55C-214 65-209 29-234 14', 9)
    a += shape('M-264 98Q-239 114-215 98Q-219 114-237 112ZM-272 71Q-251 83-226 72Q-226 98-272 71ZM-266 43Q-248 47-227 39Q-230 57-266 43Z', c['flush'], 0)
    if right:
        d = 'M-310-20Q-303-71-261-72Q-235-73-207-48L-170-21C-137 2-161 41-199 26L-246 5Q-272 27-300 13'
        shadow = 'M-290 6Q-261 8-247-12L-190 13Q-167 21-161 1Q-160 30-197 21L-246-1Q-272 18-290 6Z'
        nail = 'M-179-18C-156-8-167 14-181 11L-200 2Q-206-14-192-23Z'
    else:
        d = 'M-310-20Q-302-66-251-67Q-216-67-174-43C-137-23-154 12-182 11L-239 4Q-273 25-300 13'
        shadow = 'M-294 7Q-259 4-239-10L-185-2Q-164-1-159-17Q-156 10-186 5L-240-2Q-270 16-294 7Z'
        nail = 'M-176-36C-154-28-164-7-177-6L-198-10Q-207-23-193-40Z'
    a += shape(d, c['skin'], 11) + shape(shadow, c['flush'], 0) + shape(nail, '#ffb1b8', 0)
    a += line('M-270-48Q-255-53-243-49', 8, CREAM)
    return a


def sleeve(c, right=False):
    """Le coude et le pli du poignet."""
    if right:
        d = 'M-520 180Q-496 108-412 66L-371 64L-252 153C-240 211-273 260-337 275C-438 304-539 247-520 180Z'
        shadow = 'M-510 196C-468 270-328 279-255 172Q-268 267-397 274Q-494 265-510 196Z'
    else:
        d = 'M-521 153Q-506 86-415 56L-380 67L-261 159C-235 204-330 233-387 236C-472 243-534 214-521 153Z'
        shadow = 'M-513 152C-484 228-336 208-267 174Q-269 215-389 228Q-510 227-513 152Z'
    a = shape(d, c['knit'], 13) + shape(shadow, DARK, 0)
    a += shape('M-485 151Q-470 89-383 71L-351 99Q-394 97-421 116L-419 101Q-453 116-485 151Z', c['fold'], 0)
    a += shape('M-296 182Q-334 235-400 228L-379 216Q-414 213-428 205Q-351 214-311 154Z', DARK, 0)
    a += move(shape('M-403 51Q-387 31-366 41Q-289 65-251 133Q-239 149-252 165L-280 187Q-294 200-306 182Q-341 128-413 107C-440 100-421 77-403 51Z', c['knit'], 11) + shape('M-382 85L-365 60Q-316 70-267 138L-290 169Q-322 113-382 85Z', DARK, 0) + line('M-396 63Q-320 81-276 161', 13, c['hair']) + line('M-405 84Q-337 99-299 166', 7, c['lock']), -14, 18)
    return a


def playing(c):
    """La manette, entre les paumes et les doigts."""
    t = 'translate(795 888) rotate(-4)'
    back = group(palm(c) + mirror(palm(c), 0), t, 'poignets')
    middle = group(pad(c), t, 'manette')
    front = group(grip(c) + mirror(grip(c, True), 0) + sleeve(c) + mirror(sleeve(c, True), 0), t, 'mains')
    return back + middle + front


# ---------- Suzu et Menthe ----------
def arm(d, x, y, c):
    return limb(d, c, 22, 8) + ellipse(x, y, 15, 15, cast.SKIN, 8)


def pair(a):
    return a + mirror(a, 340)


def lean(a, r):
    return group(a, f'rotate({r} 170 256)')


def card():
    """Un meme de chat."""
    a = rect(-73, -60, 146, 120, 13, '#fffaff', 9) + rect(-56, -44, 112, 76, 6, '#91d8fc')
    a += shape('M-37 31Q-45 15-33-2L-32-30L-10-15Q3-19 15-15L37-32L37 1Q49 12 41 31Z', '#ff85c6', 7)
    a += shape('M-32 19Q-20 27-9 22Q20 11 36 8Q46 20 38 28H-27Z', '#e25099', 0)
    a += ellipse(-13, 4, 6, 6) + ellipse(18, 4, 6, 6) + ellipse(2, 17, 7, 9)
    return a


def suzu():
    """Elle tend sa carte à l’elfe."""
    c = cast.palette('suzu')
    a = pair(cast.bun(c) + cast.braid(c))
    h = cast.head(c, 1, 'open', 'open', 7) + move(cast.bow(c['a'], c['x']), 232, 92, angle=14)
    b = cast.body(c, parts=True)
    j = group(b['leg'], 'rotate(26 146 316)') + group(mirror(b['leg'], 340), 'rotate(16 194 316)')
    a = lean(a, -5) + j + b['dress'] + lean(h, -5)
    a += arm('M115 263Q80 288 41 244', 38, 239, c['a'])
    a += limb('M222 265Q244 298 299 260', c['a'], 22, 8) + move(card(), 327, 229, 0.93, 6) + ellipse(290, 257, 15, 15, cast.SKIN, 8)
    return group(move(move(a, -170, -310), 353, 770, 1.15, 6), name='suzu')


def menthe():
    """Elle lève les bras."""
    c = cast.palette('menthe')
    b = cast.body(c, parts=True)
    a = pair(cast.tail(c, 0))
    h = mirror(cast.head(c, 2, 'happy', 'open') + pair(move(cast.bow(c['a'], c['x'], 0.62), 66, 134, angle=70)), 340)
    j = group(b['leg'], 'rotate(4 146 316)') + group(mirror(b['leg'], 340), 'rotate(-54 194 316)')
    a = lean(a, -21) + j + b['dress'] + lean(h, -21)
    a += arm('M112 270Q86 303 38 269', 37, 267, c['a']) + arm('M225 266Q309 252 309 179', 308, 177, c['a'])
    cheer = shape('M1397 469L1418 414Q1437 401 1446 424L1413 476ZM1441 492L1485 458Q1509 458 1503 478L1451 506Z', GOLD, 7)
    return group(move(move(a, -170, -310), 1216, 716, 1.12, 12) + cheer, name='menthe')


def scene(night=False):
    c = NIGHT if night else DAY
    backdrop = group(sky(night) + lights(night) + city(night) + floor(night), name='fond')
    return backdrop + elf(c) + playing(c) + suzu() + menthe()
