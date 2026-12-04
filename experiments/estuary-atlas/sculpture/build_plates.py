"""Bake a synthetic low relief from the four separations in the original AI."""
from pathlib import Path
import subprocess
import tempfile
import numpy as np
from scipy import ndimage as nd
from PIL import Image

OUT = Path(__file__).resolve().parent / "plates"
ORIGINAL = OUT.parents[3] / "public" / "Logos" / "上海.ai"
OUT.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    base = Path(tmp) / "original"
    subprocess.run(["pdftocairo", "-png", "-transp", "-scale-to", "2000",
                    "-singlefile", str(ORIGINAL), str(base)], check=True)
    source = Image.open(base.with_suffix(".png")).convert("RGBA")
    source = source.crop(source.getbbox())
    source.thumbnail((1000, 1150), Image.Resampling.LANCZOS)
    img = Image.new("RGBA", (source.width+52, source.height+52))
    img.paste(source, (22, 18))
raw = np.array(img)
mask = raw[:,:,3] > 128
palette = np.array([[255,255,255],[153,26,55],[252,178,24],[88,160,210]])
idx = np.argmin(((raw[:,:,:3,None].astype(float) - palette.T[None,None,:,:])**2).sum(axis=2),axis=-1)
H,W = mask.shape
y,x = np.mgrid[:H,:W]
depth = nd.distance_transform_edt(mask)
region = np.zeros_like(depth)
for i in range(4):
    sel = mask & (idx==i)
    region[sel] = nd.distance_transform_edt(sel)[sel]
# The outer casting and the individual enamel pools have distinct curvatures.
crown = nd.gaussian_filter(1-np.exp(-region/38), 6)
height = (6*(1-np.exp(-depth/3)) + 4*(1-np.exp(-region/4))
          + 12*crown) * mask
gy,gx = np.gradient(nd.gaussian_filter(height,.85))
norm = np.sqrt(1+gx*gx+gy*gy)
nx,ny,nz = -gx/norm,-gy/norm,1/norm
rim = np.clip((2.5-region)/1.7,0,1)
rng = np.random.default_rng(701)
grain = rng.normal(0,1,(H,W))
body = np.array([[231,218,185],[153,25,54],[251,177,25],[85,155,206]])[idx]
gold = np.array([202,157,88])
body = body*(1-rim[:,:,None])+gold*rim[:,:,None]
def save(name, rgb, alpha):
    image = Image.fromarray(np.uint8(np.clip(np.dstack((rgb,alpha)),0,255)))
    image.save(OUT / (name+".webp"), quality=89, method=6)
def relief(name, direction):
    light = np.array([direction,-.55,.77])
    light /= np.linalg.norm(light)
    diffuse = np.maximum(0,nx*light[0]+ny*light[1]+nz*light[2])
    # A broad softbox and a narrower strip appear curved in the domed surfaces.
    rx = 2*nx*nz
    ry = 2*ny*nz
    strip = np.exp(-((rx+.53*ry+(x/W-.5)*.88+(y/H-.5)*.6-direction*.58)/.105)**2)
    broad = np.exp(-((ry+(x/W-.5)*.68+(y/H-.5)*.68+.31)/.38)**2)
    view_half = light+[0,0,1]
    view_half /= np.linalg.norm(view_half)
    gloss = np.maximum(0,nx*view_half[0]+ny*view_half[1]+nz*view_half[2])**24
    rgb = body*(.58+.39*diffuse+.12*broad)[:,:,None]
    rgb += ((15+42*rim)*strip+39*gloss+grain*1.8)[:,:,None]
    # Offset sections of the casting form the cut sidewall at the lower edge.
    alpha = raw[:,:,3].copy()
    back = np.zeros_like(rgb)
    for offset in range(13,0,-1):
        edge = nd.shift(mask.astype(np.uint8),(offset,round(offset*.38)),order=0)>0
        alpha[edge] = 255
        back[edge] = np.array([90,61,33]) + (3+13*np.sin(offset*.8)) + 28*np.sin(x[edge,None]*.014)
    amt = raw[:,:,3,None]/255
    save(name, rgb*amt+back*(1-amt),alpha)

relief("enamel-west",-.72)
relief("enamel-east",.85)

# Burin lines bend with distance to each plate's outline. A second, finer
# crossing cut only enters in shadow, leaving each color its own line language.
angle = np.array([-.9,-.56,.46,-.26])[idx]
phase = x*np.cos(angle)+y*np.sin(angle)+region*.58+6*np.sin(y/110)
groove = (1+np.cos(phase*2*np.pi/6.3))/2
ink = np.array([[141,121,85],[126,27,47],[163,100,13],[44,103,140]])[idx]
ink_weight = (.38+.57*groove**1.65)*np.clip((region-1)/2,0,1)
ink_weight[idx==0] *= .3
ink_weight = np.maximum(ink_weight, np.exp(-((region-1.8)/1.1)**2)*.68)
paper = np.array([246,230,197])
save("burin", paper+(ink-paper)*ink_weight[:,:,None]+grain[:,:,None]*2.2,raw[:,:,3])

# Porous field: fixed staggered pitch, finite raised beads, sparse cream face.
pitch=8
row = np.floor(y/(pitch*.866)+.5)
dx = (x+pitch*.5*(row%2)+pitch/2)%pitch-pitch/2
dy = y-row*pitch*.866
radius = np.minimum(3.65,1.6+region*.34)
radius[idx==0] *= .84
d = np.hypot(dx,dy)/radius
z = np.sqrt(np.maximum(0,1-d*d))
lighting = np.clip(-.45*dx/radius-.55*dy/radius+.65*z,0,1)
bead_color = np.array([[247,234,202],[204,56,76],[255,199,68],[124,194,235]])[idx]
c = bead_color*(.80+.34*lighting[:,:,None])+44*(lighting**7)[:,:,None]
save("beads",c,np.clip((1-d)*radius+.45,0,1)*raw[:,:,3])

from solid import export
export(OUT/"alice.glb", mask, height, body)
