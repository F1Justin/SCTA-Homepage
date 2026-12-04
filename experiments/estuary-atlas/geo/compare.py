"""Overlay Natural Earth public-domain land on the offline WorldCover crop."""
import json
import sys
import numpy as np
import shapefile
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_bounds
from shapely.geometry import box, shape, mapping
from prepare import ROOT, W, H, lonlat

west,south=lonlat(0,H)
east,north=lonlat(W,0)
extent=box(west,south,east,north)
with shapefile.Reader(sys.argv[1]) as f:
    pieces=[shape(s.__geo_interface__).intersection(extent) for s in f.iterShapes(bbox=extent.bounds)]
polys=[p for p in pieces if not p.is_empty]
land=rasterize(polys,out_shape=(H,W),transform=from_bounds(*extent.bounds,W,H)).astype(bool)
a=np.asarray(Image.open(ROOT/'source/cover.png'))[::2,::2]
wc=(a!=0)&(a!=80)
# Green = both land; ochre = land only in WorldCover; red = land only in NE.
compare=np.full((H,W,3),[186,205,208],dtype=np.uint8)
compare[land&wc]=[226,223,196]
compare[~land&wc]=[188,148,56]
compare[land&~wc]=[183,87,71]
Image.fromarray(compare).save(ROOT/'evidence/ne-vs-worldcover.png')
report={'viewbox_lonlat':extent.bounds,'worldcover_land_fraction':wc.mean(),'ne_land_fraction':land.mean(),'disagreement_fraction':(wc!=land).mean(),'nodata_on_ne_land_pixels':int(((a==0)&land).sum())}
(ROOT/'source/comparison.json').write_text(json.dumps(report,indent=2))
print(report)

if len(sys.argv)>2:
    from zipfile import ZipFile
    import io
    geoms=[]
    with ZipFile(sys.argv[2]) as z:
        for layer,flag in [(1,1),(2,0),(3,1)]:
            prefix=f'GSHHS_shp/h/GSHHS_h_L{layer}'
            with shapefile.Reader(shp=io.BytesIO(z.read(prefix+'.shp')),shx=io.BytesIO(z.read(prefix+'.shx'))) as dataset:
                geoms.extend((s.__geo_interface__,flag) for s in dataset.iterShapes(bbox=extent.bounds))
    gshhg=rasterize(geoms,out_shape=(H,W),transform=from_bounds(*extent.bounds,W,H)).astype(bool)
    compare[:]=[186,205,208]
    compare[gshhg&wc]=[226,223,196]
    compare[~gshhg&wc]=[188,148,56]
    compare[gshhg&~wc]=[183,87,71]
    Image.fromarray(compare).save(ROOT/'evidence/gshhg-vs-worldcover.png')
    report.update(gshhg_land_fraction=gshhg.mean(),gshhg_vs_wc_disagreement=(gshhg!=wc).mean(),gshhg_resolution='h, L1/2/3')
    (ROOT/'source/comparison.json').write_text(json.dumps(report,indent=2))
    print(report)
