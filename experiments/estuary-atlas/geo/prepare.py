"""Create the fixed cartographic plate. Pass the WorldCover GeoTIFF."""
import math
import sys
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.windows import from_bounds

ROOT = Path(__file__).resolve().parent
W, H = 1000, 720
X = 490 * math.cos(math.radians(31.23))
Y = 490
def xy(lon, lat):
    return (500+(lon-121.54)*X, 360-(lat-31.23)*Y)
def lonlat(x,y):
    return (121.54+(x-500)/X,31.23-(y-360)/Y)

def sample(src):
    with rasterio.open(src) as ds:
        bounds = (*lonlat(0,H), *lonlat(W,0))
        a = ds.read(1, window=from_bounds(*bounds,transform=ds.transform),
                    out_shape=(2*H,2*W), resampling=Resampling.mode)
        Image.fromarray(a).save(ROOT/'source/cover.png',optimize=True)
        print('Class frequencies:',dict(zip(*np.unique(a,return_counts=True))))
        print('Bounds:',bounds)

if __name__=='__main__':
    sample(sys.argv[1])
