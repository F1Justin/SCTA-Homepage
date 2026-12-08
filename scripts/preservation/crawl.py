#!/usr/bin/env python3
"""Audit SCTA's anonymous HTTP/HTML surface. Run with --help for options."""
import argparse
import concurrent.futures
import datetime as dt
import hashlib
import json
import re
import threading
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urljoin, urlsplit
from urllib.robotparser import RobotFileParser

import requests
from bs4 import BeautifulSoup

from assets import audit_assets, resources

LOCALES = ("zh", "en", "ja")
ALTERNATES = (*LOCALES, "x-default")
REDIRECTS = {301, 302, 303, 307, 308}
PAGE = re.compile(r"^/(?!_next/|_vercel/|api/|content/|icons/|images/|fonts/|Logos/)[^.]*$", re.I)
SITEMAP = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
XHTML = "{http://www.w3.org/1999/xhtml}"
STATE = threading.local()


def key(path):
    return requests.utils.requote_uri(path or "/")


def origin(url):
    parts = urlsplit(url)
    return f"{parts.scheme}://{parts.netloc}"


def language(path):
    lead = unquote(path).strip("/").split("/")[0]
    return lead if lead in LOCALES else "zh"


def strings(node, selector, attr=None):
    return [
        (item.get(attr) or "").strip() if attr else item.get_text(" ", strip=True)
        for item in node.select(selector)
    ]


def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()


class Site:
    def __init__(self, base, canonical):
        self.base = base.rstrip("/")
        self.canonical = canonical.rstrip("/")
        self.origins = {self.base, self.canonical}

    def local(self, href, current="/"):
        absolute = urljoin(self.base + current, href)
        if origin(absolute) not in self.origins:
            return None
        u = urlsplit(absolute)
        if u.username or u.password:
            return None
        return key(u.path), u.query, unquote(u.fragment)

    def get(self, path, method="GET"):
        if not hasattr(STATE, "session"):
            STATE.session = requests.Session()
            STATE.session.trust_env = False  # anonymous crawl, including hosts listed in .netrc
            STATE.session.headers.update({"User-Agent": "SCTA-Archive-Audit/1.0"})
        session = STATE.session
        current, chain = path, []
        try:
            for _ in range(7):
                session.cookies.clear()
                response = session.request(
                    method,
                    self.base + current,
                    timeout=(8, 30),
                    allow_redirects=False,
                    stream=method == "HEAD",
                )
                if response.status_code not in REDIRECTS:
                    return response, current, chain, None
                dest = self.local(response.headers.get("Location", ""), current)
                chain.append(
                    {
                        "path": current,
                        "status": response.status_code,
                        "to": dest[0] if dest else "(different origin)",
                    }
                )
                response.close()
                if not dest or dest[1] or any(item["path"] == dest[0] for item in chain):
                    break
                current = dest[0]
            return None, current, chain, "invalid or circular redirect"
        except requests.RequestException as error:
            return None, current, chain, type(error).__name__


def sitemap(site):
    queue, seen, entries, problems = ["/sitemap.xml"], set(), {}, []
    while queue:
        path = queue.pop()
        if path in seen:
            continue
        seen.add(path)
        response, _, chain, error = site.get(path)
        if error or response.status_code != 200:
            problems.append(f"{path} HTTP {error or response.status_code}")
            continue
        try:
            tree = ET.fromstring(response.content)
        except ET.ParseError as error:
            problems.append(f"{path} invalid XML: {error}")
            continue
        if tree.tag not in (SITEMAP + "urlset", SITEMAP + "sitemapindex"):
            problems.append(f"{path} unexpected root {tree.tag}")
        for entry in tree:
            raw = entry.findtext(SITEMAP + "loc", "")
            dest = site.local(raw)
            if not dest or not raw.startswith(site.canonical + "/") and raw != site.canonical:
                problems.append(f"{path} sitemap has noncanonical location")
                continue
            if tree.tag.endswith("sitemapindex"):
                queue.append(dest[0])
                continue
            if dest[0] in entries or dest[1] or dest[2]:
                problems.append(f"{dest[0]} duplicate or parameterized sitemap entry")
            alternates = {el.get("hreflang"): el.get("href") for el in entry.findall(XHTML + "link")}
            entries[dest[0]] = alternates
    return entries, problems


def canonical_key(site, url):
    if not url or origin(url) != site.canonical:
        return None
    dest = site.local(url)
    return dest[0] if dest and not dest[1] and not dest[2] else None


def graph_nodes(tree):
    if isinstance(tree, list):
        for el in tree:
            yield from graph_nodes(el)
    elif isinstance(tree, dict):
        if "@graph" in tree:
            yield from graph_nodes(tree["@graph"])
        if "@type" in tree:
            yield tree


def inspect_page(site, path, vocabulary, collect_assets):
    response, final, chain, error = site.get(path)
    row = {
        "path": path,
        "status": None,
        "final": final,
        "redirects": chain,
        "errors": [],
        "warnings": [],
        "links": [],
        "ids": [],
        "shareImages": [],
    }
    fail, warn = row["errors"].append, row["warnings"].append
    if error:
        fail(error)
        return row
    row["status"] = response.status_code
    if response.status_code != 200:
        fail(f"HTTP {response.status_code}")
        return row
    if "text/html" not in response.headers.get("Content-Type", ""):
        fail("page does not serve HTML")
        return row
    soup = BeautifulSoup(response.content.decode("utf-8", errors="replace"), "html.parser")
    if collect_assets:
        row["assetRefs"] = list(resources(soup))
    head, main = soup.head, soup.select_one("main")
    if not head or not main:
        fail("missing head or main")
    head = head or soup
    row["htmlLang"] = (soup.html or {}).get("lang", "")
    locale = language(final)
    if row["htmlLang"].lower().split("-")[0] != locale:
        fail("html[lang] disagrees with URL")
    row["title"] = " ".join(strings(head, "title"))
    desc = strings(head, 'meta[name="description"]', "content")
    row["descriptionSHA256"] = digest(desc[0]) if len(desc) == 1 and desc[0] else ""
    if len(strings(head, "title")) != 1 or not row["title"] or not row["descriptionSHA256"]:
        fail("a single nonempty title and description are required")

    def heading_text(el):
        return (
            el.get("aria-label")
            or el.get_text(" ", strip=True)
            or " ".join(strings(el, "img[alt]", "alt")).strip()
        )

    row["h1Count"] = sum(bool(heading_text(el)) for el in soup.select("h1"))
    if row["h1Count"] != 1:
        fail(f"found {row['h1Count']} nonempty h1")
    row["mainTextCharacters"] = len(main.get_text(" ", strip=True)) if main else 0
    if row["mainTextCharacters"] == 0:
        fail("empty initial HTML main")
    robots = " ".join(strings(head, 'meta[name="robots"]', "content"))
    row["robots"] = robots
    row["xRobotsTag"] = response.headers.get("X-Robots-Tag", "")
    row["noindex"] = bool(re.search(r"\b(?:noindex|none)\b", robots + " " + row["xRobotsTag"], re.I))
    canon = strings(head, 'link[rel~="canonical"]', "href")
    row["canonical"] = canonical_key(site, canon[0]) if len(canon) == 1 else None
    if row["canonical"] != final:
        fail("missing, multiple or inconsistent absolute canonical")
    tags = head.select('link[rel~="alternate"][hreflang]')
    row["alternate"] = {tag.get("hreflang", "").lower(): canonical_key(site, tag.get("href")) for tag in tags}
    if len(tags) != len(row["alternate"]) or set(row["alternate"]) != set(ALTERNATES):
        fail("incomplete or repeated hreflang set")
    if row["alternate"].get(locale) != final or row["alternate"].get("x-default") != row["alternate"].get(
        "zh"
    ):
        fail("self/default hreflang mismatch")

    for prop in ("og:title", "og:description", "og:url", "og:locale", "og:image"):
        values = strings(head, f'meta[property="{prop}"]', "content")
        if not any(values):
            fail(f"missing {prop}")
        elif prop == "og:url" and canonical_key(site, values[0]) != final:
            fail("og:url disagrees with canonical")
        elif prop == "og:locale" and values[0].split("_")[0].lower() != locale:
            fail("og:locale disagrees with URL")
        elif prop == "og:image":
            for value in values:
                img = site.local(value)
                if (
                    img
                    and origin(value) == site.canonical
                    and all(
                        k == "v" and re.fullmatch(r"[a-fA-F0-9]{6,64}", v)
                        for k, v in parse_qsl(img[1], keep_blank_values=True)
                    )
                ):
                    row["shareImages"].append(img[0] + ("?" + img[1] if img[1] else ""))
                else:
                    fail("social image lacks a stable absolute site URL")
    if not any(strings(head, 'meta[name="twitter:card"]', "content")):
        fail("missing Twitter card")
    row["ids"] = sorted(
        {el["id"] for el in soup.select("[id]")} | {el["name"] for el in soup.select("a[name]")}
    )
    found = set()
    for anchor in soup.select("a[href]"):
        dest = site.local(anchor["href"], final)
        if dest and PAGE.fullmatch(unquote(dest[0])):
            # Filters are states of the same public document. Never log arbitrary query values.
            found.add((dest[0], dest[2]))
    row["links"] = sorted(found)
    anchor_paths = {path for path, _ in found}
    row["languageURLsLinkedInHTML"] = {lang: row["alternate"].get(lang) in anchor_paths for lang in LOCALES}
    if not all(row["languageURLsLinkedInHTML"].values()):
        fail("a language equivalent lacks an ordinary anchor in the document")
    row["types"] = []
    date_values = [v.strip() for v in strings(soup, "time[datetime]", "datetime") if v.strip()]
    for tag in soup.select('script[type="application/ld+json"]'):
        try:
            tree = json.loads(tag.string or tag.get_text())
        except ValueError:
            fail("invalid JSON-LD JSON")
            continue
        roots = tree if isinstance(tree, list) else [tree]
        if not all(
            isinstance(node, dict) and node.get("@context") in ("https://schema.org", "http://schema.org")
            for node in roots
        ):
            fail("unrecognized JSON-LD context")
        if vocabulary:
            for issue in validate_terms(tree, vocabulary):
                fail(issue)
        for node in graph_nodes(tree):
            types = node["@type"] if isinstance(node["@type"], list) else [node["@type"]]
            row["types"].extend(types)
            if "Event" in types:
                start, name = node.get("startDate", ""), node.get("name", "")
                try:
                    if "T" in start:
                        time = dt.datetime.fromisoformat(start.replace("Z", "+00:00"))
                        if time.tzinfo is None:
                            fail("Event clock time has no zone")
                    else:
                        dt.date.fromisoformat(start)
                except (ValueError, TypeError):
                    fail("invalid Event.startDate")
                if not name:
                    fail("empty Event.name")
                if date_values and not any(value[:10] == start[:10] for value in date_values):
                    fail("Event date disagrees with visible machine-readable dates")
                if not node.get("location"):
                    warn("Event without a location; no location-based Google result eligibility")
            if "BreadcrumbList" in types:
                items = node.get("itemListElement", [])
                if len(items) < 2 or any(
                    el.get("position") != i or not el.get("name") or (i != len(items) and not el.get("item"))
                    for i, el in enumerate(items, 1)
                ):
                    fail("invalid breadcrumb sequence")
    row["types"] = sorted(set(row["types"]))
    if not row["noindex"]:
        suffix = re.sub(r"^/(en|ja)(?=/|$)", "", unquote(final)) or "/"
        if suffix == "/" and "Organization" not in row["types"]:
            fail("missing organization on institution homepage")
        if suffix != "/" and "BreadcrumbList" not in row["types"]:
            fail("missing BreadcrumbList")
        if re.fullmatch(r"/activities/[^/]+", suffix) and "Event" not in row["types"]:
            fail("missing Event on activity detail")
    return row


def validate_terms(value, known):
    if isinstance(value, list):
        for child in value:
            yield from validate_terms(child, known)
    elif isinstance(value, dict):
        for name, v in value.items():
            if name == "@type":
                for term in v if isinstance(v, list) else [v]:
                    if term not in known:
                        yield f"unknown Schema.org type {term}"
            elif not name.startswith("@") and name not in known:
                yield f"unknown Schema.org property {name}"
            if name != "@context":
                yield from validate_terms(v, known)


def legacy_surfaces(site, rows):
    """Published poster aliases and section bookmarks survive changes of navigation and format."""
    redirects = {f"/{locale}/sitemap.xml": ("/sitemap.xml", "xml") for locale in LOCALES}
    for art in ("stage-2-poster", "schedule"):
        path = "/content/activities/lingang-th03/" + art
        redirects[path + ".jpg"] = (path + "-full.webp", "image/webp")
    results = []
    for old, (expected, media_type) in redirects.items():
        reply, final, chain, error = site.get(old, "HEAD")
        mime = reply.headers.get("Content-Type", "") if reply is not None else ""
        ok = (
            not error
            and reply.status_code == 200
            and final == expected
            and len(chain) == 1
            and chain[0]["status"] in (301, 308)
            and media_type in mime
        )
        results.append({"path": old, "final": final, "chain": chain, "type": mime, "ok": bool(ok)})
        if reply is not None:
            reply.close()
    anchors = []
    for base in ("", "/en", "/ja"):
        for page, ids in (
            (base or "/", ("hero", "about", "activities", "schools", "contact")),
            (
                base + "/activities/jiyouying-vi",
                ("story", "program", "tickets", "artwork", "activity-announcements"),
            ),
        ):
            anchors.extend(
                {"path": page, "fragment": ident, "ok": ident in rows.get(page, {}).get("ids", [])}
                for ident in ids
            )
    return {"redirects": results, "sectionLinks": anchors}


def read_paths(file, site):
    if not file:
        return set()
    paths = set()
    for line in Path(file).read_text().splitlines():
        if line.strip() and not line.startswith("#"):
            dest = site.local(line.strip())
            if dest and not dest[1]:
                paths.add(dest[0])
    return paths


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--base", required=True, help="Origin of the deployment under test")
    p.add_argument("--canonical", default="https://www.scta.cc", help="Public canonical origin")
    p.add_argument("--out", required=True, type=Path)
    p.add_argument("--previous", help="Old URL inventory, one path or public URL per line")
    p.add_argument("--route", default=[], action="append", help="Additional known non-sitemap route")
    p.add_argument("--vocabulary", type=Path, help="Official schemaorg-current-https JSON-LD file")
    p.add_argument("--workers", default=3, type=int)
    p.add_argument(
        "--assets",
        action="store_true",
        help="Read all declared images, fonts, stylesheets, scripts and linked originals",
    )
    args = p.parse_args()
    site = Site(args.base, args.canonical)
    args.out.mkdir(parents=True, exist_ok=True)
    vocab = None
    if args.vocabulary:
        terms = json.loads(args.vocabulary.read_bytes())
        vocab = {
            n.get("@id", "").removeprefix("schema:").removeprefix("https://schema.org/")
            for n in terms["@graph"]
        }
    listed, problems = sitemap(site)
    previous = read_paths(args.previous, site)
    rows = {}
    queue = set(listed) | previous | {"/"} | {key(p) for p in args.route}
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        while queue:
            batch = sorted(queue)
            results = list(pool.map(lambda url: inspect_page(site, url, vocab, args.assets), batch))
            rows.update({r["path"]: r for r in results})
            queue = {path for row in results for path, _ in row["links"]}
            queue |= {r["final"] for r in results if r["status"] == 200}
            queue -= rows.keys()
            if len(rows) + len(queue) > 4000:
                raise SystemExit("Unexpected crawl expansion; inspect site links.")
        images = sorted({img for row in rows.values() for img in row["shareImages"]})
        head_checks = [] if args.assets else images
        for img, (reply, _, _, error) in zip(
            head_checks, pool.map(lambda url: site.get(url, "HEAD"), head_checks)
        ):
            if (
                error
                or reply.status_code != 200
                or not reply.headers.get("Content-Type", "").startswith("image/")
            ):
                problems.append(f"{img} social image not accessible as an image")
            if reply is not None:
                reply.close()

    get_robots, _, _, error = site.get("/robots.txt")
    robots = RobotFileParser()
    if error or get_robots.status_code != 200:
        problems.append("robots.txt not available")
    else:
        robots.parse(get_robots.text.splitlines())
        if not robots.site_maps() or not any(
            canonical_key(site, loc) == "/sitemap.xml" for loc in robots.site_maps()
        ):
            problems.append("robots.txt missing canonical sitemap")
    # Reachability is evaluated from ordinary links. Sitemap and metadata do not seed this check.
    reachable, stack = set(), ["/"]
    while stack:
        path = stack.pop()
        if path in reachable or path not in rows:
            continue
        reachable.add(path)
        row = rows[path]
        stack.extend(p for p, _ in row["links"] if p not in reachable)
        if row["final"] != path:
            stack.append(row["final"])
    field_owners = defaultdict(list)
    for path, row in rows.items():
        if path in listed:
            if row.get("noindex") or row["redirects"] or not robots.can_fetch("*", site.canonical + path):
                row["errors"].append("sitemap URL redirects, is noindex, or is blocked by robots")
            if path not in reachable:
                row["errors"].append("no plain-HTML link path from homepage")
        if path in previous and any(s["status"] not in (301, 308) for s in row["redirects"]):
            row["errors"].append("legacy URL has a temporary redirect")
        if row["status"] != 200 or path != row["final"]:
            continue
        for other_locale, other in row.get("alternate", {}).items():
            peer = rows.get(other, {})
            if peer.get("alternate", {}).get(language(path)) != path:
                row["errors"].append(f"{other_locale} hreflang has no verified backlink")
        if path in listed and listed[path]:
            xml_alt = {k: canonical_key(site, v) for k, v in listed[path].items()}
            if xml_alt != row.get("alternate"):
                row["errors"].append("sitemap alternate set disagrees with HTML")
        for dest, ident in row["links"]:
            if dest not in rows or rows[dest]["status"] != 200:
                row["errors"].append(f"broken internal link {dest}")
            elif ident and ident not in rows[dest]["ids"]:
                row["errors"].append(f"missing anchor on {dest}#{ident}")
        if not row.get("noindex"):
            if path not in listed:
                row["errors"].append("indexable canonical HTML is absent from sitemap")
            for fld in ("title", "descriptionSHA256"):
                field_owners[(language(path), fld, row.get(fld, ""))].append(path)
    for (_, field, value), paths in field_owners.items():
        if value and len(paths) > 1:
            for path in paths:
                rows[path]["errors"].append(f"duplicate {field} within language")
    misses = []
    for prefix in ("", "/en", "/ja"):
        for suffix in (
            "/archive-item-unlisted-6a74",
            "/activities/archive-item-unlisted-6a74",
            "/activities-library/archive-item-unlisted-6a74",
            "/schools/archive-item-unlisted-6a74",
        ):
            path = prefix + suffix
            reply, _, chain, error = site.get(path)
            status = None if error else reply.status_code
            misses.append({"path": path, "status": status})
            if status != 404 or chain:
                problems.append(f"{path} expected direct HTTP 404; got {status}")
    legacy = legacy_surfaces(site, rows)
    for sample in legacy["redirects"] + legacy["sectionLinks"]:
        if not sample["ok"]:
            problems.append(
                "legacy URL contract failed: "
                + sample["path"]
                + ("#" + sample["fragment"] if "fragment" in sample else "")
            )
    asset_count = None
    if args.assets:
        references = {
            r["path"]: r.pop("assetRefs", [])
            for r in rows.values()
            if r["path"] == r["final"] and r["status"] == 200
        }
        references.setdefault("/", []).extend((pathname, "release resource") for pathname in (
            "/robots.txt", "/sitemap.xml", "/estuary-field/field.json",
            "/estuary-field/field.bin", "/estuary-field/doll.bin", "/estuary-field/poster.svg",
        ))
        asset_report = audit_assets(site, references, args.workers, listed.keys())
        (args.out / "assets.json").write_text(json.dumps(asset_report, indent=2, ensure_ascii=False) + "\n")
        asset_count = asset_report["assetURLsChecked"]
        problems.extend(f"{r['path']} {r['error']}" for r in asset_report["resources"] if r.get("error"))
    for row in rows.values():
        row.pop("assetRefs", None)
        row["reachableFromHome"] = row["path"] in reachable
        row["linksChecked"] = len(row.pop("links"))
        row.pop("ids")
        row["errors"] = sorted(set(row["errors"]))
    public_rows = list(sorted(rows.values(), key=lambda r: r["path"]))
    report = {
        "testedUTC": dt.datetime.now(dt.timezone.utc).isoformat(),
        "origin": site.base,
        "canonicalOrigin": site.canonical,
        "scope": "anonymous HTML GETs and same-site links; field indexing unmeasured",
        "sitemapCount": len(listed),
        "crawlCount": len(rows),
        "legacyCount": len(previous),
        "legacy200": sum(rows[p]["status"] == 200 for p in previous),
        "reachableFromHome": len(reachable),
        "socialImagesChecked": len(images),
        "assetURLsChecked": asset_count,
        "vocabularySHA256": hashlib.sha256(args.vocabulary.read_bytes()).hexdigest() if vocab else None,
        "vocabularyTerms": len(vocab) if vocab else None,
        "unknownRouteChecks": misses,
        "legacySurfaces": legacy,
        "globalErrors": problems,
        "pagesWithErrors": sum(bool(r["errors"]) for r in public_rows),
        "pagesWithWarnings": sum(bool(r["warnings"]) for r in public_rows),
        "pages": public_rows,
    }
    (args.out / "crawl.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    (args.out / "sitemap-urls.txt").write_text("".join(path + "\n" for path in sorted(listed)))
    (args.out / "urls.txt").write_text("".join((r["path"] + "\n") for r in public_rows if r["status"] == 200))
    print(
        json.dumps(
            {
                k: v
                for k, v in report.items()
                if k not in ("pages", "globalErrors", "unknownRouteChecks", "legacySurfaces")
            },
            ensure_ascii=False,
        )
    )
    for message in problems[:10]:
        print(message)
    return 1 if report["pagesWithErrors"] or problems else 0


if __name__ == "__main__":
    raise SystemExit(main())
