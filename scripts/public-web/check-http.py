#!/usr/bin/env python3
"""Check the deployed document, alternate formats and public content boundary."""
import argparse
from datetime import datetime, timezone
import gzip
from io import BytesIO
import re
from urllib.parse import unquote, urlsplit
import xml.etree.ElementTree as ET

from bs4 import BeautifulSoup
from PIL import Image
import requests

ORIGIN = "https://www.scta.cc"
MAP_NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
EDITIONS = {"zh": "", "en": "/en", "ja": "/ja"}


def require(condition, detail):
    if not condition:
        raise SystemExit(detail)


def utc_value(iso):
    return datetime.fromisoformat(iso).astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base")
    args = parser.parse_args()
    base = args.base.rstrip("/")
    client = requests.Session()
    client.trust_env = False

    def read(path, status=200):
        reply = client.get(base + path, timeout=15, allow_redirects=False)
        require(reply.status_code == status, f"{path}: expected HTTP {status}, got {reply.status_code}")
        return reply

    index = ET.fromstring(read("/sitemap.xml").content)
    listed = {row.findtext(MAP_NS + "loc") for row in index}
    require(listed and all(url.startswith(ORIGIN + "/") for url in listed), "Sitemap contains a foreign URL")
    require(all("/badges" not in url and "?" not in url for url in listed), "Unexpected indexed URL")
    if urlsplit(base).hostname in ("localhost", "127.0.0.1", "::1"):
        alias = client.get(base + "/ja/activities?year=2026", headers={"Host": "scta-homepage.vercel.app"},
                           timeout=15, allow_redirects=False)
        require(alias.status_code == 308 and alias.headers.get("Location") == ORIGIN + "/ja/activities?year=2026",
                "Public Vercel alias should redirect to the canonical host")

    for lang, prefix in EDITIONS.items():
        for path, query in (
            ("/activities", "?q=lingang&year=2026"),
            ("/schools", "?q=fudan"),
            ("/activities-library", "?type=game"),
        ):
            reply = read(prefix + path + query)
            html = BeautifulSoup(reply.content, "html.parser", from_encoding="utf-8")
            require("noindex" in html.select_one("meta[name=robots]")["content"], path + ": filter index policy")
            require(html.select_one('link[rel=canonical]')["href"] == ORIGIN + prefix + path, path + ": filter canonical")
        alias = read(prefix + "/schools/?q=fudan", 308).headers["location"]
        require(alias == prefix + "/schools?q=fudan" or alias == base + prefix + "/schools?q=fudan",
                "Trailing slash redirect lost its query")
        require("noindex" in read(prefix + "/activities%2Flingang-th03", 404).headers.get("X-Robots-Tag", ""),
                "Encoded slash should be rejected by the document router")
        require("noindex" in read(prefix + "/badges/fudan").text, "Badge lost its noindex policy")
        archive = read(prefix + "/activities")
        html = BeautifulSoup(archive.content, "html.parser", from_encoding="utf-8")
        for path, mime in (("/events.json", "application/ld+json"), ("/events.ics", "text/calendar")):
            alternate = html.select_one(f'link[rel=alternate][type="{mime}"]')
            require(alternate and alternate["href"] == ORIGIN + prefix + path, "Feed must be discoverable from its archive")

    identities = None
    for lang, prefix in EDITIONS.items():
        graph = read(prefix + "/events.json")
        cal = read(prefix + "/events.ics")
        for response, mime in ((graph, "application/ld+json"), (cal, "text/calendar")):
            require(response.headers.get("Content-Type", "").startswith(mime), f"{response.url}: wrong media type")
            require(response.headers.get("Content-Language") == lang, f"{response.url}: wrong content language")
            require(response.headers.get("X-Robots-Tag") == "noindex", f"{response.url}: wrong index policy")
        nodes = graph.json()["@graph"]
        events = {node["@id"]: node for node in nodes if node["@type"] == "Event"}
        documents = {
            url for url in listed
            if urlsplit(url).path.startswith(prefix + "/activities/") and url != ORIGIN + prefix + "/activities"
        }
        require({e["url"] for e in events.values()} == documents, f"{lang}: event set diverges from published documents")
        require(identities is None or identities == set(events), "Event IDs differ by language")
        identities = set(events)

        stored = {}
        for chunk in re.sub(r"\r\n[ \t]", "", cal.content.decode("utf-8")).split("BEGIN:VEVENT\r\n")[1:]:
            item = dict(line.split(":", 1) for line in chunk.split("\r\n") if ":" in line)
            stored[item["UID"]] = item
        require(all(len(line) <= 75 for line in cal.content.split(b"\r\n")), "Calendar line folding cuts the byte budget")
        require(set(stored) == identities, "Calendar diverges from archive")
        for key, event in events.items():
            fields = stored[key]
            start = event["startDate"]
            if len(start) == 10:
                require(fields.get("DTSTART;VALUE=DATE") == start.replace("-", ""), "Unknown clock time must remain a date")
            else:
                require(fields.get("DTSTART") == utc_value(start), "Calendar time disagrees with archive")
            require(fields["URL"] == event["url"], "Calendar uses the wrong language URL")
        require(not any(k in graph.text.lower() for k in ('"groups"', '"number"', '"participation"', '"contenthtml"')),
                "Contact, actions or original body escaped the event data projection")

    field = read("/estuary-field/field.json").json()
    require(all(set(s) == {"name"} for s in field["schools"].values()), "Unofficial school fields in map output")
    event_ids = {unquote(urlsplit(e).path).rsplit("/", 1)[1] for e in identities}
    require({e["id"] for e in field["events"]} <= event_ids, "Map points to an unpublished event")
    geometries = [read("/estuary-field/" + build) for build in ("field.bin", "doll.bin")]
    require(all(len(item.content) == field["meta"]["count"] * field["meta"]["stride"] for item in geometries),
            "Geometry binary is inconsistent with the published manifest")

    for document, size in (("/activities/lingang-th03", (1200, 630)), ("/ja/schools/tongji", (512, 512))):
        html = BeautifulSoup(read(document).content, "html.parser", from_encoding="utf-8")
        preview = html.select_one('meta[property="og:image"]')["content"]
        require(preview.startswith(ORIGIN + "/share/"), f"{document}: relative or nonofficial sharing URL")
        image_response = read(urlsplit(preview).path)
        picture = Image.open(BytesIO(image_response.content))
        require(image_response.headers.get("Content-Type", "").startswith("image/jpeg")
                and picture.size == size and picture.format == "JPEG", f"{document}: invalid sharing image")

    for path, html_budget, script_budget in (("/", 75_000, 210_000), ("/activities", 80_000, 180_000)):
        response = read(path)
        html = BeautifulSoup(response.content, "html.parser", from_encoding="utf-8")
        scripts = {s["src"] for s in html.select("script[src]") if s["src"].startswith("/_next/static/")}
        js = sum(len(gzip.compress(read(source).content)) for source in scripts)
        html_bytes = len(gzip.compress(response.content))
        require(html_bytes <= html_budget and 0 < js <= script_budget,
                f"{path}: gzip budget exceeded, HTML={html_bytes}, JS={js}")
        require("frame-ancestors 'none'" in response.headers.get("Content-Security-Policy", ""),
                "Document security headers are incomplete")
        print(f"{path}: {html_bytes} B HTML + {js} B JS (gzip)")
    print(f"Verified {len(identities)} calendar events per language, document policy and map resources")


if __name__ == "__main__":
    main()
