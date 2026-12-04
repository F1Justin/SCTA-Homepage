"""Capture the local runnable exhibit for independent WARC replay (pip install warcio)."""
import io, sys
from pathlib import Path
from urllib.request import urlopen
from urllib.parse import quote
from warcio.warcwriter import WARCWriter
from warcio.statusandheaders import StatusAndHeaders

root=Path(__file__).resolve().parents[1]
local=sys.argv[1].rstrip('/') if len(sys.argv)>1 else 'http://127.0.0.1:4362'
output=Path(sys.argv[2]) if len(sys.argv)>2 else root/'evidence/estuary-atlas.warc.gz'
base='http://atlas.test/'
prefixes=('assets/','sculpture/plates/','geo/source/','geo/tiles/')
records=['','sculpture/']
for path in sorted(root.rglob('*')):
    if not path.is_file():continue
    rel=path.relative_to(root).as_posix()
    if path.suffix in {'.html','.css','.js','.md'} or rel.startswith(prefixes) or rel.startswith('geo/') and path.suffix=='.svg' or rel in {'evidence/verification.json','evidence/renderers.json','evidence/pointer-path.webm','registry/atlas.json','registry/footprints.json','geo/evidence/terrain-poster.jpg'}:
        records.append(rel)
with output.open('wb') as stream:
    writer=WARCWriter(stream,gzip=True)
    for rel in records:
        url=quote(rel)
        with urlopen(local+'/'+url,timeout=10) as response:
            headers=StatusAndHeaders('200 OK',list(response.getheaders()),protocol='HTTP/1.0')
            record=writer.create_warc_record(base+url,'response',payload=io.BytesIO(response.read()),http_headers=headers)
            writer.write_record(record)
print(len(records),'local URL responses stored in',output.name)
