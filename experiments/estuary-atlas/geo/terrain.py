"""Resample six Copernicus GLO-90 COGs into a uniform metric local surface."""
from pathlib import Path
from contextlib import ExitStack
import json,sys,hashlib
import numpy as np, rasterio
from rasterio.merge import merge
from scipy.ndimage import gaussian_filter
from PIL import Image
from prepare import W,H,ROOT,lonlat

with ExitStack() as stack:
    files=sorted(Path(sys.argv[1]).glob('Copernicus_DSM_COG_30_N*_DEM.tif'))
    assert len(files)==6
    datasets=[stack.enter_context(rasterio.open(f)) for f in files]
    w,s=lonlat(0,H)
    e,n=lonlat(W,0)
    d,t=merge(datasets,bounds=(w,s,e,n),res=((e-w)/1000,(n-s)/720),resampling=rasterio.enums.Resampling.bilinear,nodata=-999)
    d=d[0]
    missing=d==-999
    land=np.asarray(Image.open(ROOT/'source/cover.png'))[::2,::2]
    print('DEM nodata samples:',int(missing.sum()),'on classed land:',int((missing & (land!=0) & (land!=80)).sum()))
    # Preserve the gaps in source metadata, and use nearest available DSM on
    # adjacent land. Water without height samples takes the sea-plane reference.
    from scipy.ndimage import distance_transform_edt
    if missing.any():
        near=distance_transform_edt(missing,return_distances=False,return_indices=True)
        d[missing]=d[tuple(near)][missing]
        d[missing & ((land==0)|(land==80))]=0
    # One height sample each 4 display units (ca. 908 m); low pass before decimation.
    height=gaussian_filter(d,1.1)[::4,::4]
    rows,cols=height.shape
    data=np.rint(height*2).astype('<i2')
    (ROOT/'source/dsm.bin').write_bytes(data.tobytes())
    meta={'rows':rows,'columns':cols,'units':'half-metres above EGM2008; int16 little-endian; row-major north to south','min_m':float(height.min()),'max_m':float(height.max()),'tiles':{f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in files}}
    (ROOT/'source/dsm.json').write_text(json.dumps(meta,indent=2))
    print(meta)
