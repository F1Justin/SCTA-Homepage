"""Run with pyosmium; extract named waterways from the original Geofabrik extract."""
from pathlib import Path
import json, sys
import osmium
from shapely.geometry import LineString

class Rivers(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.lines = []
    def way(self, w):
        name=w.tags.get('name:zh') or w.tags.get('name','')
        if w.tags.get('waterway') not in ('river','canal') or name not in ('黄浦江','黃浦江','苏州河','吳淞江','吴淞江','蘇州河'):
            return
        nodes=[(n.lon,n.lat) for n in w.nodes if n.location.valid()]
        if len(nodes)>1:
            self.lines.append({'name':name,'osm_way':w.id,'version':w.version,'points':[[round(x,5),round(y,5)] for x,y in LineString(nodes).simplify(.00013).coords]})
if __name__=='__main__':
    r=Rivers()
    r.apply_file(sys.argv[1],locations=True)
    Path(__file__).with_name('source').joinpath('waterways.json').write_text(json.dumps(r.lines,ensure_ascii=False,separators=(',',':')))
    print(len(r.lines),'ways',sorted(set(i['name'] for i in r.lines)))
