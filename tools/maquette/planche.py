import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import iso
from iso import Iso, chair, desk, plant, sign
from genA import bubble
from genG import flowers, room, tree, wframe
from genF import aquarium, arcade, beanbag, cups, frame, fridge, lamp, rug, server, shelf, string_lights


def build_planche_decor(dark=False):
    s = Iso(ox=548, oy=104, tw=48, th=24, zh=26)
    if not dark:
        T = dict(corr='#F1E8D8', rech='#D8CCFF', wood='#F5D0A9')
    else:
        T = dict(corr='#1C2431', rech='#2A2348', wood='#6B5040')

    s.base.append('<defs><radialGradient id="glow"><stop offset="0" stop-color="#FDE68A" stop-opacity="0.55"/><stop offset="1" stop-color="#FDE68A" stop-opacity="0"/></radialGradient></defs>')
    s.floor(0, 0, 24, 16, T['corr'], '#00000018')

    room(s, 0.5, 0.5, 6, 4.5, T['rech'], '#A78BFA', front_doors=[(2.5, 4.0)])
    wframe(s, 1.2, 0.59, 2.4, 0.59, 0.5, 0.6, '#FDE68A', '#F472B6')
    frame(s, 3.2, 0.5, 1.4, 0.6, '#FFFFFF', 'x', inner='#34D399')
    string_lights(s, 0.8, 6.2, 5.0, 1.1)

    chair(s, 2.25, 2.2, dark, c='#6D28D9')
    desk(s, 1.6, 2.2, dark=dark, screen='#2563EB', wide=1.3, wood=T['wood'])
    bubble(s, 2.25, 2.2, '?', '#D97706')
    plant(s, 5.6, 1.2, 1.1, dark)

    rug(s, 8.0, 1.2, 4.2, 2.6, '#C4B5FD' if not dark else '#3B2F6B', '#7C3AED')
    shelf(s, 8.2, 0.6, dark)
    lamp(s, 10.6, 1.8, dark)
    beanbag(s, 11.6, 3.0, '#F472B6')
    server(s, 13.5, 1.2, dark)
    aquarium(s, 15.2, 1.2)
    arcade(s, 17.5, 1.2)
    fridge(s, 19.2, 1.2)
    cups(s, 20.6, 1.5, 0.55)

    tree(s, 2.0, 8.0, 1.2, dark)
    flowers(s, 0.6, 10.6, 14, dark)
    sign(s, 12.0, 12.0, 'PLANCHE DÉCOR', '#7C3AED', 'sombre' if dark else 'clair')

    return s


if __name__ == '__main__':
    out_dir = os.path.join(os.path.dirname(__file__), 'ref')
    os.makedirs(out_dir, exist_ok=True)
    for dark, name in [(False, 'planche_decor_light.svg'), (True, 'planche_decor_dark.svg')]:
        s = build_planche_decor(dark)
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 700" width="1280" height="700" font-family="Inter, system-ui, sans-serif">{s.render()}</svg>'
        path = os.path.join(out_dir, name)
        with open(path, 'w', encoding='utf-8') as f:
            f.write(svg)
        print(name, len(svg))
