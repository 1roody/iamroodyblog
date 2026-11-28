"""Build static/img/plague-eyes.svg, the ember-eye overlay for the home character.

It copies the eye glyphs (rows 34-37) from static/img/plague-outlined.svg, so run it
after build-font-assets.py. The overlay shares the character's viewBox and is stacked
on top of it with the same object-fit, so the two line up at any size.
Usage: python scripts/build-eye-glow.py
"""

import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
source = (root / "static/img/plague-outlined.svg").read_text()
glyphs = {g: re.search(rf'<path id="g{g}" d="([^"]+)"/>', source).group(1) for g in ("35", "37")}

uses = []
for y, body in re.findall(r'<g transform="translate\(0 (\d+)\)" fill="#777">(.*?)\n</g>\n(?=<g transform|</svg>)', source, re.S):
    if 34 <= int(y) <= 37:
        for glyph, x in re.findall(r'href="#g(35|37)" x="([\d.]+)"', body):
            if float(x) < 40 or float(x) > 50:
                uses.append(f'<use href="#g{glyph}" x="{x}" y="{y}"/>')

svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 100">
<defs>
<path id="g35" d="{glyphs['35']}"/>
<path id="g37" d="{glyphs['37']}"/>
<radialGradient id="halo"><stop offset="0" stop-color="#ff2a1a" stop-opacity=".55"/><stop offset=".45" stop-color="#a01008" stop-opacity=".22"/><stop offset="1" stop-color="#5a0000" stop-opacity="0"/></radialGradient>
<filter id="bloom" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".35"/></filter>
<g id="eyes">{''.join(uses)}</g>
</defs>
<g opacity=".45"><use href="#eyes" fill="#c0281a" filter="url(#bloom)"/><use href="#eyes" fill="#d8604a"/></g>
<ellipse cx="36.4" cy="33.1" rx="4.2" ry="2.4" fill="url(#halo)"/>
<ellipse cx="53.9" cy="33.1" rx="4.2" ry="2.4" fill="url(#halo)"/>
<g filter="url(#bloom)" fill="#ff3a22"><ellipse cx="36.4" cy="33.1" rx="1.1" ry=".55"/><ellipse cx="53.9" cy="33.1" rx="1.1" ry=".55"/></g>
<g fill="#ffb09a"><ellipse cx="36.4" cy="33.1" rx=".55" ry=".22"/><ellipse cx="53.9" cy="33.1" rx=".55" ry=".22"/></g>
</svg>
"""
(root / "static/img/plague-eyes.svg").write_text(svg)
print(f"{len(uses)} eye glyphs")
