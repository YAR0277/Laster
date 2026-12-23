# Draws the Laster and Laster Driver logos as SVG (1024 x 1024) into
# Common/assets/branding and renders each to PNG with Inkscape:
#   laster[-driver]-logo        rounded tile, for the app header and sign-in
#   laster[-driver]-icon-square full square, the app icon (the phone rounds it)
#   laster[-driver]-icon-fg     the mark alone, Android adaptive icon foreground
#   laster-icon-bg              the charcoal tile alone, adaptive icon background
# The circle and (Driver) the truck's wheels sit exactly on the line.
# Run: python3 scripts/make-logos.py
import os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'Common', 'assets', 'branding') + os.sep
CREAM = '#f6f2eb'
# Colours: tile gradient top/bottom, ring + L, line, truck.
PALETTE = dict(top='#474c57', bottom='#22262e', mark=CREAM, line=CREAM, truck=CREAM)
R_OUT, STROKE = 320, 36          # circle outer radius, ring width
LINE_H = 44

# Android adaptive icons show only a centre circle of 66/108 of the image.
FG_SCALE = 0.66

def head(tile='rounded'):
    rect = {'rounded': '  <rect width="1024" height="1024" rx="230" fill="url(#bg)"/>\n',
            'square': '  <rect width="1024" height="1024" fill="url(#bg)"/>\n',
            'none': ''}[tile]
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1024" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="{PALETTE['top']}"/>
      <stop offset="1" stop-color="{PALETTE['bottom']}"/>
    </linearGradient>
    <filter id="lift" x="-10%" y="-10%" width="120%" height="130%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="8"/>
      <feOffset dy="8" result="b"/>
      <feFlood flood-color="#000" flood-opacity="0.35"/>
      <feComposite in2="b" operator="in"/>
      <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
''' + rect

def line(cx, cy, line_x0, line_x1):
    return f'''    <rect x="{line_x0}" y="{cy + R_OUT}" width="{line_x1-line_x0}" height="{LINE_H}" rx="{LINE_H/2}" fill="{PALETTE['line']}"/>
'''

def mark(cx, cy, line_x0, line_x1):
    r = R_OUT - STROKE / 2
    bx0, bx1 = cx - 121, cx - 39           # L upright
    by0, by1 = cy - 190, cy + 182
    fx1, fy0 = cx + 157, cy + 104          # L foot
    ly = cy + R_OUT                         # line top touches circle bottom
    return f'''    <circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{PALETTE['mark']}" stroke-width="{STROKE}"/>
    <path d="M{bx0+12},{by0} H{bx1-12} Q{bx1},{by0} {bx1},{by0+12} V{fy0} H{fx1-12} Q{fx1},{fy0} {fx1},{fy0+12} V{by1-12} Q{fx1},{by1} {fx1-12},{by1} H{bx0+12} Q{bx0},{by1} {bx0},{by1-12} V{by0+12} Q{bx0},{by0} {bx0+12},{by0} Z" fill="{PALETTE['mark']}"/>
'''

def truck(cx, ground):
    # Traced from the original Driver icon (circle centre 510, wheel bottom 808), scaled to this circle.
    k = R_OUT / 315
    X = lambda x: round(cx + (x - 510) * k, 1)
    Y = lambda y: round(ground + (y - 808) * k, 1)
    def pts(seq): return ' '.join(f'{X(x)},{Y(y)}' for x, y in seq)
    S = round(14 * k, 1)                  # cream edge, rounds the corners
    ar = round((41 + 7) * k, 1)            # wheel arch (inner edge after the cream edge)
    h = (48 ** 2 - 5 ** 2) ** 0.5           # half chord of the arch at the body bottom
    body = (f'M{X(588)},{Y(778)} L{X(659.5-h)},{Y(778)} A{ar},{ar} 0 1 1 {X(659.5+h)},{Y(778)} '
            f'L{X(839-h)},{Y(778)} A{ar},{ar} 0 1 1 {X(839+h)},{Y(778)} '
            f'L{pts([(898,778),(908,770),(908,742),(894,733),(900,725),(900,708),(890,698),(845,692),(794,637),(712,637),(706,644),(706,690),(590,690),(587,694)])} Z')
    window = f'M{pts([(740,658),(776,658),(805,698),(740,698)])} Z'
    out = f'''    <path d="{body}" fill="{PALETTE['truck']}" stroke="url(#bg)" stroke-width="{round(S + 12*k,1)}" stroke-linejoin="round" paint-order="stroke"/>
    <path d="{body}" fill="{PALETTE['truck']}" stroke="{PALETTE['truck']}" stroke-width="{S}" stroke-linejoin="round"/>
    <path d="{window}" fill="url(#bg)" stroke="url(#bg)" stroke-width="{round(8*k,1)}" stroke-linejoin="round"/>
    <rect x="{X(742)}" y="{Y(716)}" width="{round(24*k,1)}" height="{round(6*k,1)}" rx="{round(3*k,1)}" fill="url(#bg)"/>
'''
    for wx in (659.5, 839):
        out += f'''    <circle cx="{X(wx)}" cy="{Y(773)}" r="{round(35*k,1)}" fill="{PALETTE['truck']}" stroke="url(#bg)" stroke-width="{round(12*k,1)}" paint-order="stroke"/>
    <circle cx="{X(wx)}" cy="{Y(773)}" r="{round(11*k,1)}" fill="url(#bg)"/>
'''
    return out

import shutil
import subprocess

cy = 490
cx = 470
k = R_OUT / 315
CONTENT = {
    'laster': mark(512, cy, 0, 0) + line(512, cy, 512 - 277, 512 + 278),
    'laster-driver': mark(cx, cy, 0, 0) + truck(cx, cy + R_OUT) + line(cx, cy, cx - 277, round(cx + (874 - 510) * k + 12)),
}
FILES = {}
for name, body in CONTENT.items():
    FILES[f'{name}-logo'] = head('rounded') + f'  <g filter="url(#lift)">\n{body}  </g>\n</svg>\n'
    FILES[f'{name}-icon-square'] = head('square') + f'  <g filter="url(#lift)">\n{body}  </g>\n</svg>\n'
    FILES[f'{name}-icon-fg'] = (head('none') + f'  <g transform="translate(512 512) scale({FG_SCALE}) translate(-512 -512)">\n'
                                + f'  <g filter="url(#lift)">\n{body}  </g>\n  </g>\n</svg>\n')
FILES['laster-icon-bg'] = head('square') + '</svg>\n'

inkscape = shutil.which('inkscape')
for name, svg in FILES.items():
    with open(OUT + name + '.svg', 'w') as f:
        f.write(svg)
    if inkscape:
        subprocess.run([inkscape, OUT + name + '.svg', '--export-type=png', f'--export-filename={OUT}{name}.png',
                        '-w', '1024', '-h', '1024'], check=True, capture_output=True)
print('wrote', ', '.join(FILES), '' if inkscape else '(SVG only: install Inkscape for the PNGs)')
