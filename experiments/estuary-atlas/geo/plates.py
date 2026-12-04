"""Render the six cartographic plates from the saved offline extracts."""
import base64
import io
import json

import contourpy
import numpy as np
from PIL import Image, ImageColor
from scipy import ndimage as nd
from shapely.geometry import LineString

from prepare import ROOT, W, H, xy

cover=np.asarray(Image.open(ROOT/'source/cover.png'))
rivers=json.loads((ROOT/'source/waterways.json').read_text())
water=(cover==80)|(cover==0)
# Local averaging removes sub-pixel fields but retains the estuary islands.
wet=nd.gaussian_filter(water.astype('float32'),1.55)[::2,::2]
urban=nd.gaussian_filter((cover==50).astype('float32'),2)[::2,::2]
crop=nd.gaussian_filter((cover==40).astype('float32'),2)[::2,::2]
forest=nd.gaussian_filter((cover==10).astype('float32'),2)[::2,::2]
sea=wet>.51
labels,n=nd.label(~sea)
sizes=np.bincount(labels.ravel())
major_land=(labels!=0)&(sizes[labels]>=18)
sdf=nd.distance_transform_edt(~major_land)-nd.distance_transform_edt(major_land)
Y,X=np.indices((H,W))

def rgb(hexcode):
    return np.array(ImageColor.getrgb(hexcode))
def mix(a,b,t):
    t=np.clip(t,0,1)[:,:,None]
    return a*(1-t)+b*t
def path(coords):
    return 'M'+' '.join(f'{x:.1f},{y:.1f}' for x,y in coords)
def contours(field,iso,minimum=8,tol=.48):
    lines=contourpy.contour_generator(z=field).lines(iso)
    return ''.join(path(LineString(line).simplify(tol).coords) for line in lines if len(line)>2 and (np.ptp(line[:,0])+np.ptp(line[:,1]))>minimum)
def pen(d,color,width,opacity=1):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" opacity="{opacity}" stroke-linejoin="round" stroke-linecap="round"/>'
coast=contours(wet,.51)
largecoast=contours(wet,.51,48)
named=''.join(path([xy(*p) for p in r['points']]) for r in rivers)
def tint(rgb_image):
    # Fixed 128-color palette makes the tones portable and the plates compact.
    im=Image.fromarray(rgb_image.clip(0,255).astype('uint8')).quantize(colors=84,dither=Image.Dither.NONE)
    buf=io.BytesIO(); im.save(buf,format='PNG',optimize=True)
    return '<image width="1000" height="720" href="data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode()+'"/>'
def label(x,y,name,size,color,spacing=2,angle=0,halo='#f4efdf',face='STSong, Songti SC, Noto Serif CJK SC, serif'):
    return f'<text transform="translate({x:.1f},{y:.1f}) rotate({angle})" font-size="{size}" text-anchor="middle" fill="{color}" font-family="{face}" letter-spacing="{spacing}" stroke="{halo}" stroke-width="2.8" paint-order="stroke" stroke-linejoin="round">{name}</text>'

def annotations(dark):
    ink,muted,halo=('#e8dcb3','#a4c5c7','#20323d') if dark else ('#514c40','#596c71','#f3eddc')
    parts=[]
    for lon,lat,name,size,angle in [(121.52,31.65,'崇 明 岛',13,21),(121.69,31.385,'长兴岛',10,15),(121.851,31.337,'横沙岛',10,0),(122.08,31.50,'长 江 口',21,-11),(121.57,30.64,'杭 州 湾',23,-7),(122.44,30.98,'东 海',21,0),(120.96,31.12,'淀山湖',11,-15),(121.47,31.04,'黄浦江',11,-30),(121.19,31.265,'吴淞江 · 苏州河',11,4)]:
        parts.append(label(*xy(lon,lat),name,size,muted if size>15 else ink,1.5,angle,halo))
    return ''.join(parts)
def svg(slug,title,content,dark=False):
    text=f'<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="720" viewBox="0 0 1000 720"><title>{title} · 长江口与上海</title><desc>WGS 84。© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, CC BY 4.0；河线 © OpenStreetMap contributors, ODbL。中心纬线每 44.1 图幅单位约 10 公里。</desc>{content}{annotations(dark)}</svg>'
    (ROOT/(slug+'.svg')).write_text(text)
land_rgb=mix(rgb('#f5f0df'),rgb('#e4deca'),crop*.75+forest*.88+urban*.36)
# Copperplate: etched urban fabric and shallow *graphic* echoes of bank outlines.
ripples=''.join(pen(contours(sdf,k,38,.62),'#748e8e',.5,opacity) for k,opacity in [(3,.72),(6,.66),(10,.57),(15,.46),(21,.36),(29,.27),(39,.20),(51,.15)])
burin=((X+2*Y)%6==0)*(.55*urban+.29*forest+.12*crop)
plate=mix(land_rgb,rgb('#9e9782'),burin)
plate=mix(plate,rgb('#d1ded8'),wet)
svg('engraving','河口铜版',tint(plate)+ripples+pen(coast,'#78867f',.58)+pen(largecoast,'#586f6c',.82)+pen(named,'#769493',1.08))
# Survey blueprint: water as the primary positive figure; geography held in reserve.
blue=mix(rgb('#243f50'),rgb('#365765'),.6*urban+.17*crop+.3*forest)
blue=mix(blue,rgb('#cadfdb'),wet)
grid=''.join(pen(f'M{x:.1f},0v720','#b4d0ce',.5,.22) for x in [xy(i/4,31)[0] for i in range(481,491)])+''.join(pen(f'M0,{y:.1f}h1000','#b4d0ce',.5,.22) for y in [xy(121,i/4)[1] for i in range(122,129)])
svg('hydrograph','水系蓝晒',tint(blue)+grid+pen(coast,'#e2e7d4',.65)+pen(named,'#e4f3eb',1.55),True)
# Cut paper: stacked bevel representing distance to the bank, not terrain height.
height=nd.gaussian_filter(np.clip(-sdf,0,5),1.3)
gy,gx=np.gradient(height)
shade=np.clip(.52+gx*.38+gy*.65,0,1)
sheet=mix(rgb('#d2aa6f'),rgb('#fff4d6'),shade)
sheet=mix(sheet,rgb('#d8c59b'),.18*crop+.31*forest+.1*urban)
sheet=mix(sheet,rgb('#87a8a3'),wet)
shadow=nd.gaussian_filter(nd.shift((~sea).astype(float),(6,4),order=0,mode='nearest'),2.8)*wet
svg('relief','裁纸河洲',tint(mix(sheet,rgb('#3c6364'),.79*shadow))+pen(named,'#648680',1))
# Relief-screen printing: regular pitch with diameter modulated by cover.
points=[]
for j,y in enumerate(range(2,H,6)):
    for x in range(2+(j%2)*3,W,6):
        if wet[y,x]<.45:
            r=round(.83+.78*urban[y,x]+.5*forest[y,x]+.26*crop[y,x],2)
            points.append([x,y,float(f"{r:.2f}")])
(ROOT/'dots.json').write_text(json.dumps(points,separators=(',',':')))
dots='<g id="dots" fill="#555c57">'+''.join(f'<circle cx="{x}" cy="{y}" r="{r}"/>' for x,y,r in points)+'</g>'
svg('screen','调幅网版','<rect width="1000" height="720" fill="#f6f1e4"/>'+dots+pen(coast,'#8e9990',.52)+pen(named,'#729b9e',1))
# Traverse section: scanlines sample land cover in transects; water stays uninked.
land=mix(rgb('#beb58a'),rgb('#bd6d55'),urban)
land=mix(land,rgb('#617a6c'),forest)
land=mix(land,rgb('#978b54'),crop*.65)
bars=((Y%5)<2).astype(float)*(1-wet)
svg('transects','横断色谱',tint(mix(rgb('#f5edda'),land,bars*.85))+pen(largecoast,'#927e69',.7)+pen(named,'#617d87',1))
# Nocturne of settlements: built-up probability from local class coverage, not lights.
town=mix(rgb('#202e36'),rgb('#dbbe76'),urban**.88*.9)
town=mix(town,rgb('#677360'),forest*.42)
town=mix(town,rgb('#101f2d'),wet)
svg('nocturne','聚落夜版',tint(town)+pen(largecoast,'#8fa8a3',.6,.8)+pen(named,'#92b5be',1.2),True)
# Expose the original double-resolution crop when the atlas moves in closer.
fine_water=nd.gaussian_filter(water.astype('float32'),.8)
fine_land=mix(rgb('#f2eedf'),rgb('#e6d3b3'),nd.gaussian_filter((cover==50).astype('float32'),1.1)*.85)
fine_land=mix(fine_land,rgb('#c1cbb2'),nd.gaussian_filter((cover==10).astype('float32'),.9)*.66)
fine_land=mix(fine_land,rgb('#aec6c4'),fine_water)
(ROOT/'detail.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="720" viewBox="0 0 1000 720"><title>上海地表分类与河网详图</title><desc>© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. CC BY 4.0. 水系 © OpenStreetMap contributors, ODbL.</desc>'+tint(fine_land)+pen(named,'#71989b',.55)+'</svg>')
# Reserve open water as blue paper. On land, print the actual Sentinel-2 median
# composite as a lightly toned photographic plate. Black WMS cells are no-data.
photo=np.asarray(Image.open(ROOT/'source/sentinel-2021.jpg').convert('RGB')).astype(float)
photo=mix(photo,rgb('#ebd5ad'),np.full((H,W),.18))
photo=mix(photo,rgb('#a2bab5'),wet)
buf=io.BytesIO()
Image.fromarray(photo.astype('uint8')).save(buf,format='JPEG',quality=90)
(ROOT/'source/terrain-texture.jpg').write_bytes(buf.getvalue())
svg('photogravure','卫星照相版','<image width="1000" height="720" href="data:image/jpeg;base64,'+base64.b64encode(buf.getvalue()).decode()+'"/>'+pen(named,'#a1c3c4',1.1))
