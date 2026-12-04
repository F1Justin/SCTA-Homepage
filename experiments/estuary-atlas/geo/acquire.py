"""Fetch the inspected releases to an explicit cache; never overwrite mismatched data."""
import hashlib
import json
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlencode

ROOT=Path(__file__).resolve().parent
cache=Path(sys.argv[1]).resolve()
cache.mkdir(parents=True,exist_ok=True)
def download(name,url,digest):
    target=cache/name
    target.parent.mkdir(exist_ok=True)
    if not target.exists():
        temporary=target.with_suffix(target.suffix+'.part')
        subprocess.run(['curl','--fail','--location','--retry','2','--output',str(temporary),url],check=True)
        computed=hashlib.file_digest(temporary.open('rb'),'sha256').hexdigest()
        if computed!=digest:
            raise ValueError(f'{name}: upstream hash {computed}, expected {digest}')
        temporary.replace(target)
    with target.open('rb') as f:
        assert hashlib.file_digest(f,'sha256').hexdigest()==digest, target
    print(name,target.stat().st_size)
download('worldcover.tif','https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N30E120_Map.tif','f3859c80b7bd8d61a82f0adafee02378d418a2f1bafe32d8229b84301329c814')
download('shanghai.osm.pbf','https://download.geofabrik.de/asia/china/shanghai-261203.osm.pbf','96593ade2be36b65285e6175d62dff5f5991c798e3ba2896d0f2b3f9c87aed81')
download('ne-land.zip','https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_land.zip','e547d749445eaa0964aba76738090ec88f5e63c4585122170f98c67a7ea922dc')
download('gshhg.zip','https://www.soest.hawaii.edu/pwessel/gshhg/gshhg-shp-2.3.7.zip','8dbbe7e071e77e9e75f2d639239099ebca8d5c16d6a07df8169729d49f15cf41')
for name,digest in json.loads((ROOT/'source/dsm.json').read_text())['tiles'].items():
    download('dsm/'+name,'https://copernicus-dem-90m.s3.amazonaws.com/'+name[:-4]+'/'+name,digest)
download('official-2020-shanghai.jpg','https://ghzyj.sh.gov.cn/cmsres/d6/d65fb49970044c86b8d0684eb9ea2783/c81e728d9d4c2f636f067f89cc14862c.jpg','5e73c327af24d0943febca60d481a193dfe2e16038a40fba1f6cb3b2e44b80fc')
# The static frame is already archived locally. Reject changed upstream renderings.
params=dict(TIME='2021-01-01',SERVICE='WMS',REQUEST='GetMap',VERSION='1.3.0',LAYERS='esa-worldcover-s2rgbnir-10m-2021-v2_tcc',STYLES='',CRS='EPSG:4326',BBOX='30.4953061224,120.3466698276,31.9646938776,122.7333301724',WIDTH=1000,HEIGHT=720,FORMAT='image/jpeg')
download('sentinel-2021.jpg','https://titiler.terrascope.be/wms?'+urlencode(params),hashlib.sha256((ROOT/'source/sentinel-2021.jpg').read_bytes()).hexdigest())
