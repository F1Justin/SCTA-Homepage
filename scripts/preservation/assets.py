#!/usr/bin/env python3
"""Fetch resources referenced in anonymous initial HTML, CSS, responsive sources and manifests."""
import datetime as dt
import re
import threading
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import parse_qsl, urljoin, urlsplit

import requests


FILES = re.compile(
    r"\.(?:avif|webp|png|gif|jpe?g|svg|ico|woff2?|otf|ttf|pdf|css|m?js|mp3|mp4|ogg|webm|vtt|json|ics|webmanifest)$",
    re.I,
)
CSS_URL = re.compile(r"""url\(\s*["']?([^)"'\s]+)|@import\s+["']([^"']+)["']""", re.I)
LOCAL = threading.local()


def resources(soup):
    for el in soup.select("img[src],script[src],source[src],audio[src],video[src],track[src]"):
        yield el["src"], el.name
    for el in soup.select("video[poster]"):
        yield el["poster"], "poster"
    for el in soup.find_all("use"):
        if href := el.get("href") or el.get("xlink:href"):
            yield href, "svg graphic"
    for el in soup.select("[srcset],link[imagesrcset]"):
        raw = el.get("srcset") or el.get("imagesrcset", "")
        if "data:" not in raw:
            for part in raw.split(","):
                if part.strip():
                    yield part.strip().split()[0], "srcset"
    for el in soup.select("link[href]"):
        role = set(el.get("rel", [])) & {
            "stylesheet",
            "preload",
            "modulepreload",
            "manifest",
            "icon",
            "apple-touch-icon",
        }
        if role:
            yield el["href"], sorted(role)[0]
        elif "alternate" in el.get("rel", []) and el.get("type") in ("application/ld+json", "text/calendar"):
            yield el["href"], "alternate data"
    for el in soup.select('meta[property="og:image"][content],meta[name="twitter:image"][content]'):
        yield el["content"], "social image"
    for el in soup.select("a[href]"):
        if FILES.search(urlsplit(el["href"]).path):
            yield el["href"], "linked original"
    for el in soup.select("style,[style]"):
        value = el.get("style") or el.get_text()
        for first, second in CSS_URL.findall(value):
            yield first or second, "inline CSS"


def resolve(site, raw, ref):
    if not raw or raw.startswith(("data:", "blob:", "#")):
        return None, None
    abs_url = urljoin(site.base + ref, raw)
    u = urlsplit(abs_url)
    if u.scheme not in ("http", "https") or u.username or u.password:
        return None, None
    target = site.local(abs_url)
    if not target:
        return None, u.hostname
    path, query, _ = target
    if query and any(k not in ("w", "q", "url", "v", "dpl") for k, v in parse_qsl(query)):
        return None, "(unrecognized asset query)"
    return path + ("?" + query if query else ""), None


def fetch_asset(site, target):
    if not hasattr(LOCAL, "session"):
        LOCAL.session = requests.Session()
        LOCAL.session.trust_env = False
        LOCAL.session.headers.update({"User-Agent": "SCTA-Public-Asset-Audit/1.0"})
    session = LOCAL.session
    session.cookies.clear()
    path = urlsplit(target).path.lower()
    sheet = path.endswith(".css")
    manifest = path.endswith((".webmanifest", "manifest.json"))
    info = {"path": target, "status": None, "type": None}
    children = []
    try:
        with session.get(
            site.base + target,
            timeout=(8, 30),
            stream=True,
            allow_redirects=False,
            headers={} if sheet or manifest else {"Range": "bytes=0-511"},
        ) as r:
            info["status"] = r.status_code
            mime = r.headers.get("Content-Type", "").split(";")[0].lower()
            info["type"] = mime
            if r.status_code not in (200, 206) or mime in ("text/html", "application/xhtml+xml"):
                info["error"] = "resource returns a non-asset response"
            elif sheet:
                if mime != "text/css":
                    info["error"] = "CSS MIME type incorrect"
                children = [(a or b, "stylesheet reference") for a, b in CSS_URL.findall(r.text)]
            elif manifest:
                children = [(el.get("src"), "manifest icon") for el in r.json().get("icons", [])]
            else:
                sample = next(r.iter_content(512), b"")
                if not sample or sample.lstrip().lower().startswith((b"<!doctype html", b"<html")):
                    info["error"] = "empty or HTML bytes in an asset"
                if (
                    path == "/_next/image" or re.search(r"\.(avif|webp|png|gif|jpe?g|svg|ico)$", path)
                ) and not mime.startswith("image/"):
                    info["error"] = "unexpected image MIME type"
    except (requests.RequestException, ValueError) as exc:
        info["error"] = type(exc).__name__
    return info, children


def audit_assets(site, references, workers, indexable):
    """Read each declared public resource once, including nested CSS links and manifest icons."""
    owners, kinds, external = defaultdict(set), defaultdict(set), Counter()

    def add(raw, ref, kind):
        target, host = resolve(site, raw, ref)
        if target:
            owners[target].add(ref)
            kinds[target].add(kind)
        elif host:
            external[(host, kind)] += 1

    for path, refs in references.items():
        for raw, kind in refs:
            add(raw, path, kind)
    found = {}
    with ThreadPoolExecutor(max_workers=workers) as pool:
        queue = set(owners)
        while queue:
            batch = sorted(queue)
            for target, (row, children) in zip(batch, pool.map(lambda path: fetch_asset(site, path), batch)):
                found[target] = row
                for raw, kind in children:
                    add(raw, target, kind)
            queue = set(owners) - found.keys()
    archive_assets = set(indexable)
    while pending := {path for path, refs in owners.items() if path not in archive_assets and refs & archive_assets}:
        archive_assets.update(pending)
    for path, row in found.items():
        row["roles"] = sorted(kinds[path])
        row["referrers"] = len(owners[path])
        row["archiveEligible"] = path in archive_assets and not row.get("error")
        if row.get("error"):
            row["exampleReferrers"] = sorted(owners[path])[:3]
    failures = [r for r in found.values() if r.get("error")]
    report = {
        "testedUTC": dt.datetime.now(dt.timezone.utc).isoformat(),
        "origin": site.base,
        "htmlDocumentsRead": len(references),
        "assetURLsChecked": len(found),
        "assetFailures": len(failures),
        "method": "direct same-origin GET, range for media; complete CSS and manifest for nested references",
        "statusCounts": dict(Counter(r["status"] for r in found.values())),
        "externalResourceReferences": [
            {"host": host, "role": kind, "references": count}
            for (host, kind), count in sorted(external.items())
        ],
        "resources": list(dict(sorted(found.items())).values()),
    }
    return report
