"""School-scale classified land cover, clipped to occupied cells of a shared grid."""
import json
import sys
from collections import defaultdict
from pathlib import Path
import numpy as np
from PIL import Image
import rasterio
from rasterio.enums import Resampling
from rasterio.windows import from_bounds
from scipy.ndimage import gaussian_filter
from prepare import ROOT, xy, lonlat

CELL=32
DENSITY=24 # pixels per viewBox unit, ca. 9.45 m/pixel
PAD=4
N=CELL*DENSITY
directory=ROOT/'tiles'
directory.mkdir(exist_ok=True)
catalog=json.loads((ROOT.parent/'registry/atlas.json').read_text())
occupied=defaultdict(list)
for campus in catalog['campuses']:
    if campus.get('lon') is None: continue
    x,y=xy(campus['lon'],campus['lat'])
    occupied[int(x//CELL),int(y//CELL)].append(campus['id'])

def apply_colour(base,colour,mask,strength=1):
    w=gaussian_filter(mask.astype('float32'),.75)[:,:,None]*strength
    return base*(1-w)+np.asarray(colour,dtype='float32')*w

entries=[]
with rasterio.open(sys.argv[1]) as ds:
    for (i,j),ids in sorted(occupied.items()):
        x,y=CELL*i,CELL*j
        o=PAD/DENSITY
        bounds=(*lonlat(x-o,y+CELL+o),*lonlat(x+CELL+o,y-o))
        a=ds.read(1,window=from_bounds(*bounds,ds.transform),out_shape=(N+2*PAD,N+2*PAD),resampling=Resampling.nearest)
        c=np.array([242,238,223],dtype='float32')
        c=apply_colour(c,[230,211,179],a==50,.85)
        c=apply_colour(c,[193,203,178],a==10,.66)
        c=apply_colour(c,[174,198,196],(a==80)|(a==0))
        im=Image.fromarray(c[PAD:-PAD,PAD:-PAD].round().astype('uint8'))
        # Blend the transition to the regional crop only on outside edges of
        # the selected tile mosaic. Shared edges stay fully opaque.
        edge=np.arange(N,dtype='float32')+.5
        alpha=np.ones((N,N),dtype='float32')
        for neighbour,distance in [((i-1,j),edge[None,:]),((i+1,j),edge[::-1][None,:]),((i,j-1),edge[:,None]),((i,j+1),edge[::-1,None])]:
            if neighbour not in occupied:
                t=np.minimum(distance/(2.2*DENSITY),1)
                alpha=np.minimum(alpha,t*t*(3-2*t))
        if alpha.min()<1:
            im.putalpha(Image.fromarray(np.rint(255*alpha).astype('uint8')))
        name=f'{i}-{j}.webp'
        temp=directory/(name+'.part')
        im.save(temp,'WEBP',method=6,quality=88)
        temp.replace(directory/name)
        entries.append(dict(x=x,y=y,width=CELL,height=CELL,url='geo/tiles/'+name,campusIds=ids))
(ROOT/'tiles.json').write_text(json.dumps(entries,ensure_ascii=False,separators=(',',':')))
print(len(entries),'tiles',sum(len(e['campusIds']) for e in entries),'campuses',sum((ROOT.parent/e['url']).stat().st_size for e in entries),'bytes')
