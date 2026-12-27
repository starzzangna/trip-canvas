"""서울 도심 지도 생성. .tmp/python에 mapbox-vector-tile 설치 후 실행."""
import sys
sys.path.insert(0,'.tmp/python')
from pathlib import Path
import gzip, math, subprocess
import mapbox_vector_tile as mvt
from collections import defaultdict
layers=defaultdict(list)
def line(points,x,y):
 return 'M'+' '.join(f'{round((x-13969+a/4096)*800,1):g},{round((y-6342+1-b/4096)*800,1):g}' for a,b in points)
for x in range(13969,13974):
 for y in range(6342,6346):
  src=Path(f'.tmp/{x}-{y}.pbf')
  if not src.exists():subprocess.run(['curl','-fsSL',f'https://tiles.openfreemap.org/planet/20261220_080001_pt/14/{x}/{y}.pbf','-o',str(src)],check=True)
  b=src.read_bytes()
  d=mvt.decode(gzip.decompress(b) if b[:1]==b'\x1f' else b)
  for k in ('landcover','water','waterway','transportation','landuse'):
   for feat in d.get(k,{}).get('features',[]):
    c=feat['properties'].get('class')
    g=feat['geometry']
    t=g['type']
    coords=g['coordinates']
    if k=='transportation':
     if 'LineString' not in t or c in ['rail','busway','transit','ferry']:continue
     cat='main' if c in ['primary','secondary','trunk','motorway'] else 'road' if c in ['tertiary','minor'] else 'lane'
    elif k=='landuse':
     if c not in ['school','hospital','university','pitch','library','playground']:continue
     cat='grass' if c in ['pitch','playground'] else 'block'
    elif k=='landcover':cat='wood' if c=='wood' else 'grass'
    else:cat=k
    if t=='LineString':coords=[coords]
    if t=='MultiPolygon':coords=[r for p in coords for r in p]
    if t in ['Polygon','MultiPolygon','LineString','MultiLineString']:
     for pts in coords:
      if len(pts)>1:layers[cat].append(line(pts,x,y))
svg=['<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="3200"><rect width="100%" height="100%" fill="#eaece9"/>']
for k,col,w in [('block','#e0e3e5',0),('grass','#cce6ce',0),('wood','#b6dfc0',0),('lane','#fafbf9',1.75),('water','#90d2f4',0),('waterway','#8fcff6',5),('road','#dfe1dd',6),('main','#d8dad5',12),('road','white',4.5),('main','#fffefa',10)]:
 style=f'stroke="{col}" stroke-width="{w}" fill="none" stroke-linejoin="round"' if w else f'fill="{col}"'
 svg.append('<path '+style+' d="' + ''.join(layers[k]) + '"/>')
svg.append('</svg>')
Path('.tmp/seoul.svg').write_text(''.join(svg))
subprocess.run(['node','-e',"const fs=require('fs');fs.writeFileSync('.tmp/seoul.png',new(require('@resvg/resvg-js').Resvg)(fs.readFileSync('.tmp/seoul.svg')).render().asPng())"],check=True)
def loc(x,y):return [(x/16384*360-180), math.degrees(math.atan(math.sinh(math.pi*(1-y*2/16384))))]
print(loc(13969,6342),loc(13974,6346))

subprocess.run(['node','-e',"require('sharp')('.tmp/seoul.png').webp({quality:86}).toFile('public/seoul.webp')"],check=True)
