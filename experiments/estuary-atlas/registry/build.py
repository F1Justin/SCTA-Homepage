"""Rebuild the cultural register from the frozen SCTA exploration commit."""

import csv
import hashlib
import json
import re
import subprocess
from pathlib import Path
from urllib.parse import quote

HERE = Path(__file__).resolve().parent
REF = "7ea88010bba53f717544df281afefda26ac4429d"
JOINT = ["stiei", "succ", "shzq", "lida"]


def read_git(path):
    return subprocess.check_output(
        ["git", "show", f"{REF}:{path}"], cwd=HERE, text=True
    )


def load(path):
    return json.loads((HERE / path).read_text())


def save(path, obj):
    (HERE / path).write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n")


directory = json.loads(read_git("content/schools/directory.json"))
zh = json.loads(read_git("content/schools/zh.json"))
demo = json.loads(
    read_git("design-demos/scta-data.js")
    .removeprefix("window.SCTA_DATA = ")
    .strip()
    .removesuffix(";")
)
schools = {
    s["id"]: zh[s["id"]]["name"] for s in directory if s["id"] != "joint-colleges"
}
schools.update(
    stiei="上海电子信息职业技术学院",
    succ="上海城建职业学院",
    lida="上海立达学院",
    sspu="上海第二工业大学",
)
communities = []
for entry in directory:
    sid = entry["id"]
    for i, key in enumerate(entry["groups"], 1):
        g = zh[sid]["groups"][key]
        communities.append(
            dict(
                id=f"{sid}-g{i}",
                name=g["name"],
                schoolIds=JOINT if sid == "joint-colleges" else [sid],
                kind="活动交流群"
                if re.search("例会群聊|游客", g["name"] + g["description"])
                else "同好社群",
                source=f"content/schools/zh.json#{sid}",
            )
        )
anchors = load("osm-campus-anchors.json")
campuses = []
with (HERE / "selections.tsv").open() as f:
    for row in csv.DictReader(f, delimiter="\t"):
        osm = row["osm"]
        key = ("way/" if osm[0] == "w" else "relation/") + osm[1:]
        a = anchors[key]
        campuses.append(
            dict(
                id=row["schoolId"] + "-" + row["key"],
                schoolId=row["schoolId"],
                name=row["name"],
                lon=a["lon"],
                lat=a["lat"],
                source=a["source"],
                osmVersion=a["version"],
            )
        )
venue_objects = load("osm-venue-anchors.json")
with (HERE / "venue-objects.tsv").open() as f:
    venue_matches = {row["venue"]: row for row in csv.DictReader(f, delimiter="\t")}
events, venues = [], {}
for e in demo["activities"]:
    eid = e["slug"]
    path = "content/activities/" + eid + ".md"
    archive = read_git(path)
    frontmatter_date = re.search(
        r'^date:\s*"?([0-9]{4}-[0-9]{2}-[0-9]{2})', archive, re.M
    )
    assert frontmatter_date and frontmatter_date[1] == e["date"], path
    url = "https://www.scta.cc/activities/" + quote(eid)
    ids = list(e["schoolIds"])
    if "joint-colleges" in ids:
        ids = JOINT
    if eid == "曹路三月精":
        ids = ["sandau", "sspu", "lixin"]
    venue = None if eid == "民俗幻想乡上海海关学院东方例会" else e["venue"]
    venue = {
        "东序佳荟幻录01": "艺空间文化中心，桂平路 471 号",
        "上财东方例会01东方彩幽树-": "上海财经大学大学生活动中心 A301",
        "jiyouying-vi": "同济大学四平路校区（楼室记载有分歧）",
    }.get(eid, venue)
    campus = None
    if venue:
        for text, cid in [
            ("邯郸校区", "fudan-handan"),
            ("本部学生超市", "fudan-handan"),
            ("枫林校区", "fudan-fenglin"),
            ("同济大学四平路", "tongji-siping"),
            ("四平路 1239", "tongji-siping"),
            ("上海交通大学闵行校区", "sjtu-minhang"),
            ("华东理工大学奉贤校区", "ecust-fengxian"),
            ("东华大学松江校区", "dhu-songjiang"),
            ("上海海洋大学临港校区", "shou-lingang"),
            ("上海海事大学临港校区", "shmtu-lingang"),
            ("上海海事大学北广场", "shmtu-lingang"),
        ]:
            if text in venue:
                campus = cid
        vid = "v-" + hashlib.sha256(venue.encode()).hexdigest()[:12]
        v = venues.setdefault(
            vid,
            dict(
                id=vid, name=venue, campusId=campus, lon=None, lat=None, sourceUrls=[]
            ),
        )
        v["sourceUrls"].append(url)
        if match := venue_matches.get(venue):
            record = venue_objects[match["object"]]
            v.update(
                lon=record["lon"],
                lat=record["lat"],
                source=record["source"],
                osmVersion=record["version"],
                precision=match["precision"],
            )
    else:
        vid = None
    # Only explicitly named joint meetings create a collaboration relation.
    joint = eid in {
        "东方雪华祭",
        "上海松江东方高校联合例会东方华星祭",
        "东序佳荟幻录01",
        "曹路三月精",
    } or eid.startswith("東方虹柒錄")
    events.append(
        dict(
            id=eid,
            title=e["title"],
            date=e["date"],
            schoolIds=ids,
            venueId=vid,
            url=url,
            schoolRelation="联合例会" if joint else "档案关联",
            source=path,
        )
    )
# Named organiser credits and guest circles from the archived copy.
organisations = [
    (
        "tongji-gravity",
        "同济大学万有引力社 · 东方同好会",
        ["tongji"],
        "第五届同济大学东方例会-东方济悠樱05",
    ),
    ("fudan-boiling", "沸点漫画社", ["fudan"], "live-东方光华语-01"),
    ("fudan-boiling-fenglin", "沸点漫画社枫林分社", ["fudan"], "live-东方光华语-01"),
    ("ecust-touhou", "华理东方", ["ecust"], "华理-touhouparty02-虹彩月梨时"),
    ("otherworld", "异度漫协", [], "华理-touhouparty02-虹彩月梨时"),
]
groups = [
    dict(
        id=oid,
        name=name,
        schoolIds=sids,
        eventIds=[eid],
        role="主办",
        source="content/activities/" + eid + ".md",
    )
    for oid, name, sids, eid in organisations
]
groups[0]["eventIds"].append("jiyouying-vi")
groups[0]["sources"] = [
    groups[0]["source"],
    "public/content/activities/jiyouying-vi/infographic.webp",
]
for event in events:
    if event["id"] == "jiyouying-vi":
        event["venueClaims"] = [
            dict(
                name="文远楼 106",
                source="public/content/activities/jiyouying-vi/poster.webp",
            ),
            dict(
                name="南楼 101 大教室",
                source="public/content/activities/jiyouying-vi/infographic.webp",
            ),
        ]
    if event["id"] in {"海域东方祭", "第二届临港例会-湖光幻想祭"}:
        event["schoolRelation"] = "海报联署"
        event["relationSource"] = "public/content/activities/" + event["id"] + ".webp"
    event["organizerIds"] = [g["id"] for g in groups if event["id"] in g["eventIds"]]
    event["partnerEvents"] = (
        [
            dict(
                title="东方天虹园",
                schoolName="北京交通大学",
                role="异地联动",
                source=event["source"],
            )
        ]
        if event["id"] == "第二届同济大学东方例会东方济悠樱"
        else []
    )
assert len({c["id"] for c in campuses}) == len(campuses)
assert set(venue_matches) <= {v["name"] for v in venues.values()}
assert all(e["venueId"] is None or e["venueId"] in venues for e in events)
assert all(x["schoolId"] in schools for x in campuses)
assert all(s in schools for x in events + communities for s in x["schoolIds"])
rows = [
    dict(
        id=sid,
        name=name,
        communityIds=[g["id"] for g in communities if sid in g["schoolIds"]],
        campusIds=[c["id"] for c in campuses if c["schoolId"] == sid],
        eventIds=[e["id"] for e in events if sid in e["schoolIds"]],
        inclusion="活动档案" if sid == "sspu" else "高校社群名录",
    )
    for sid, name in schools.items()
]
save(
    "atlas.json",
    dict(
        revision=REF,
        coordinateSystem="WGS84",
        campusAnchor="校园面内标注点",
        attribution="© OpenStreetMap contributors",
        schools=rows,
        campuses=campuses,
        communities=communities,
        events=events,
        venues=list(venues.values()),
        organizations=groups,
    ),
)
print(
    {key: len(val) for key, val in load("atlas.json").items() if isinstance(val, list)}
)
