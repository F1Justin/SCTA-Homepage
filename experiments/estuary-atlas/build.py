"""Build the standalone atlas from audited entities and the local plates."""
import json, math, subprocess
from pathlib import Path
from html import escape
from urllib.parse import quote
import re
ROOT=Path(__file__).resolve().parent
def load(path): return json.loads((ROOT/path).read_text())
DATA=load("registry/atlas.json")
def indexed(key): return {x["id"]:x for x in DATA[key]}
schools, campuses, groups, events, venues=map(indexed,["schools","campuses","communities","events","venues"])
plates={"engraving":"河口铜版","hydrograph":"水系蓝晒","relief":"裁纸河洲","screen":"调幅网版","transects":"横断色谱","nocturne":"聚落夜版","photogravure":"卫星照相版"}
def project(c):return 500+(c["lon"]-121.54)*490*math.cos(math.radians(31.23)),360-(c["lat"]-31.23)*490
def footprints():
    result=[]
    for feature in load("registry/footprints.json")["features"]:
        geom=feature["geometry"]
        polygons=geom["coordinates"] if geom["type"]=="MultiPolygon" else [geom["coordinates"]]
        lines=[]
        for polygon in polygons:
            for ring in polygon:
                projected=[project({"lon":lon,"lat":lat}) for lon,lat in ring]
                lines.append("M"+" ".join(f"{x:.2f},{y:.2f}" for x,y in projected)+"Z")
        result.append(f'<path data-id="{feature["properties"]["campusId"]}" fill-rule="evenodd" d="{"".join(lines)}"/>')
    return "".join(result)
def pin(c):
    if c.get("lon") is None or c.get("lat") is None:return ""
    x,y=project(c)
    return f'<a href="#s-{c["schoolId"]}" class="pin" data-campus="{c["id"]}" data-school="{c["schoolId"]}" data-x="{x:.4f}" data-y="{y:.4f}" transform="translate({x:.2f} {y:.2f})" aria-label="{escape(schools[c["schoolId"]]["name"]+" "+c["name"])}"><title>{escape(c["name"])}</title><circle class="hit" r="14"/><circle class="mark" r="4.8"/></a>'
def dossier(s):
    def items(ids,d,key):return "、".join(escape(d[i][key]) for i in ids if i in d)
    official=[o for o in DATA.get("organizations",[]) if s["id"] in o["schoolIds"]]
    names="、".join(escape(o["name"]) for o in official)
    credits=f'<h4>档案记载的主办社团</h4><p>{names}</p>' if names else ""
    campuslinks="".join(f'<button type="button" class="to-campus" data-id="{i}">{escape(campuses[i]["name"])}</button>' if campuses[i].get("lon") is not None else f'<span>{escape(campuses[i]["name"])}（位置待核）</span>' for i in s["campusIds"])
    activities=[]
    for i in sorted(s["eventIds"],key=lambda i:events[i].get("date") or "",reverse=True):
        ev=events[i];v=venues.get(ev.get("venueId"),{});url=ev["url"]
        if url.startswith("/"):url="https://www.scta.cc"+url
        poster=''
        if not activities:
            # Thumbnails retain the full art and link to the owning event record.
            src=ROOT.parent.parent/'.worktrees/rebirth/public/prints'/f'{i}-display.webp'
            dest=ROOT/'assets'/'posters'/f'{i}.webp'
            if src.exists() or dest.exists():
                dest.parent.mkdir(exist_ok=True)
                if not dest.exists():subprocess.run(['magick',str(src),'-thumbnail','128x150','-quality','82',str(dest)],check=True)
                poster=f'<a href="{escape(url,quote=True)}" class="poster" aria-label="{escape(ev["title"])}"><img src="assets/posters/{quote(i)}.webp" alt="" loading="lazy"></a>'
        venueText=escape(v.get("name",""))
        if v.get("lon") is not None:
            vx,vy=project(v)
            venueText=f'<button class="to-venue" data-x="{vx:.4f}" data-y="{vy:.4f}" aria-label="地图定位：{venueText}">{venueText} ↗</button>'
        activities.append(f'<li>{poster}<time>{escape(str(ev.get("date") or ""))}</time><a href="{escape(url,quote=True)}">{escape(ev["title"])}</a><small>{venueText}</small></li>')
    return f'<article id="s-{s["id"]}"><h3>{escape(s["name"])}</h3><h4>社群</h4><p>{items(s["communityIds"],groups,"name") or "暂无收录"}</p>{credits}<h4>收录校区</h4><div class="campuslist">{campuslinks or "位置待核"}</div><h4>相关活动 <a href="events.html">场地总录 ↗</a></h4>'+('<ul>'+''.join(activities)+'</ul>' if activities else '<p>暂无收录</p>')+'</article>'
def venue_records():
    records={}
    for v in venues.values():
        if v.get("lon") is None:continue
        group=records.setdefault(v["source"],{"site":v,"events":[]})
        group["events"].extend(e for e in events.values() if e["venueId"]==v["id"])
    records_html=[]
    for record in records.values():
        v=record["site"]
        x,y=project(v)
        merged=sorted(record["events"],key=lambda e:e["date"],reverse=True)
        name=v["name"].split("，")[0]
        links="".join(f'<li><time>{e["date"]}</time><a href="{escape(e["url"])}">{escape(e["title"])}</a><small>{escape(venues[e["venueId"]]["name"])}</small></li>' for e in merged)
        records_html.append(f'<article data-site="{v["id"]}" data-name="{escape(name)}" data-x="{x:.4f}" data-y="{y:.4f}"><h3>{escape(name)}</h3><p>定位至{escape(v["precision"])} · <a href="{v["source"]}">位置来源 ↗</a></p><h4>在此举办</h4><ul>{links}</ul></article>')
    return "".join(records_html)
default=next((s for s in schools.values() if s["campusIds"] and s["eventIds"]),next(iter(schools.values())))
def static_controls(html):
    def wrap(m):
        return f'<span class="static-only">{m[2]}</span><button {m[1]}>{m[2]}</button>'
    return re.sub(r'<button (type="button" class="to-campus"[^>]*|class="to-venue"[^>]*)>([^<]+)</button>',wrap,html)
cards="".join(static_controls(dossier(s)) for s in schools.values())
for key in plates:
    thumb=ROOT/'assets'/f'{key}.webp'
    source=ROOT/'geo'/'evidence'/f'{key}.png'
    if source.exists() and (not thumb.exists() or source.stat().st_mtime>thumb.stat().st_mtime):
        subprocess.run(['magick',str(source),'-resize','250x180','-quality','82',str(thumb)],check=True)
(ROOT/"assets/screen-points.js").write_text("window.screenPoints="+(ROOT/"geo/dots.json").read_text()+";")
buttons="".join(f'<a class="plate" data-plate="{i}" href="geo/{i}.svg"><img src="assets/{i}.webp" width="1000" height="720" alt=""><span>{name}</span></a>' for i,name in plates.items())
options="".join(f'<option value="{s["id"]}">{escape(s["name"])}</option>' for s in schools.values())
main=f'''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="从长江口与杭州湾之间的校区出发，浏览上海高校东方社群与活动档案，比较七种地理图版。"><title>海上学社图志 · 上海高校东方联合会</title><link rel="stylesheet" href="atlas.css"></head><body><a class="skip" href="#directory">跳到高校名录</a><main class="wrap"><header><a class="identity" href="./"><img src="assets/alice.png" alt="">上海高校东方联合会</a><nav aria-label="实验室"><a href="./" aria-current="page">地理图志</a><a href="field.html">点场</a><a href="sculpture/index.html">徽章</a></nav></header>
<div class="mast"><h1>海上学社图志</h1><i>The Estuary Atlas</i></div>
<section class="spread" aria-label="地图与高校"><div class="mapcolumn"><div class="mapframe"><svg id="map" viewBox="0 0 1000 720" aria-label="上海校区及河口水陆图"><g id="world"><image id="basemap" href="geo/engraving.svg" width="1000" height="720"/><g id="nearby" pointer-events="none"></g><g id="field-overlay"></g><g id="footprints" pointer-events="none" display="none">{footprints()}</g><g id="pins">{''.join(pin(c) for c in campuses.values())}</g><g id="aggregates"></g><g id="names" pointer-events="none"></g><g id="venue-layer"></g><g id="tip" pointer-events="none"></g></g></svg><div class="layers js" aria-label="地图内容"><button id="campus-mode" aria-pressed="true">校区</button><button id="venue-mode" aria-pressed="false">活动场地</button></div><div class="maptools js"><button aria-label="缩小" id="out">−</button><button aria-label="放大" id="in">＋</button><button id="reset">全图</button></div></div><div class="caption"><span id="legend"><b class="key"></b>校区 · 数字为邻近校区数</span><span id="scale">河口全域</span><span id="bar"></span><a href="research.html">制图说明 ↗</a></div><div class="credits">地表 © <a href="https://esa-worldcover.org/en">ESA WorldCover project 2021</a>（<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>） · 水系及校区 © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></div><section class="plates"><div class="sectionhead"><h2>图版比较</h2><a class="js" href="compare.html">并排看图 ↗</a></div><div class="plategrid">{buttons}</div></section></div>
<aside aria-label="高校档案"><div class="asidebar"><h2>高校档案</h2><a href="#directory">名录 ↓</a></div><label class="schoolpicker js"><select id="school" aria-label="选择高校">{options}</select></label><div id="detail" aria-live="polite">{static_controls(dossier(default)).replace('id="s-','data-initial="')}</div></aside></section>

<section id="directory"><div class="sectionhead"><h2>高校名录</h2><label class="js"><input type="search" id="filter" placeholder="查高校、社群或活动" aria-label="查高校、社群或活动"></label></div><div class="roster">{cards}</div><p id="nomatch" hidden>没有匹配的高校或活动。</p></section><footer><a href="research.html">数据来源与实验记录 ↗</a><span>SCTA · Shanghai</span></footer></main><script type="application/json" id="tile-index">{json.dumps(load("geo/tiles.json"),separators=(",",":")) if (ROOT/"geo/tiles.json").exists() else "[]"}</script><template id="venue-records">{venue_records()}</template><script src="field.js"></script><script src="atlas.js"></script></body></html>'''
(ROOT/"index.html").write_text(main)
def comparison(side, initial):
    menu=''.join(f'<option value="{i}" {"selected" if i==initial else ""}>{n}</option>' for i,n in plates.items())
    return f'<section class="comparepane"><label>{side}图 <select aria-label="选择{side}图">{menu}</select></label><svg class="comparemap" viewBox="0 0 1000 720" aria-label="{side}图"><image href="geo/{initial}.svg" width="1000" height="720"/><g class="cross" visibility="hidden" stroke="#a12c49" stroke-width="1.5"><path d="M-14 0h10m8 0h10M0 -14v10m0 8v10"/></g></svg></section>'
header=main[main.index('<header>'):main.index('</header>')+9].replace('aria-current="page"','')
(ROOT/'compare.html').write_text(f'''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>图版对读 · 海上学社图志</title><link rel="stylesheet" href="atlas.css"><main class="wrap">{header}<div class="mast"><h1>图版对读</h1><i>Parallel Plates</i></div><div class="comparison">{comparison("左","engraving")}{comparison("右","nocturne")}</div><div class="comparetools"><label>共同视域 <select id="extent"><option value="0 0 1000 720">长江口与杭州湾</option><option value="320 95 410 295.2">长江口三岛</option><option value="375 295 270 194.4">市区水系</option><option value="free" disabled>自由视域</option></select></label><div class="paired-zoom"><button id="pair-out" aria-label="两图同时缩小">−</button><button id="pair-in" aria-label="两图同时放大">＋</button></div><a href="index.html#directory">返回高校名录 ↗</a></div><footer><a href="research.html">图源与制图说明 ↗</a><span>SCTA · Shanghai</span></footer></main><script src="compare.js"></script></html>''')
rows=[]
for ev in sorted(events.values(),key=lambda e:e["date"] or "",reverse=True):
    v=venues.get(ev["venueId"],{})
    claims=" / ".join(escape(c["name"]) for c in ev.get("venueClaims",[]))
    location=escape(v.get("name","场地待考"))
    if v.get("source"):location+=f' · <a href="{escape(v["source"])}">{escape(v.get("precision","查看位置"))}</a>'
    if claims:location+=f'<br><small>活动物料分别记为 {claims}，教室待核。</small>'
    affiliations='、'.join(f'<a href="index.html?school={sid}#s-{sid}">{escape(schools[sid]["name"])}</a>' for sid in ev["schoolIds"])
    rows.append(f'<article><time>{escape(ev["date"] or "")}</time><h3><a href="{escape(ev["url"])}">{escape(ev["title"])}</a></h3><p>{location}</p><small>{escape(ev["schoolRelation"])}　{affiliations or "暂未关联高校"}</small></article>')
(ROOT/'events.html').write_text(f'''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>活动场地总录 · 海上学社图志</title><link rel="stylesheet" href="atlas.css"><main class="wrap">{header}<div class="mast"><h1>活动场地总录</h1><i>Field Register</i></div><div class="eventlist">{"".join(rows)}</div><footer><a href="index.html">返回地理图志 ↗</a></footer></main></html>''')
