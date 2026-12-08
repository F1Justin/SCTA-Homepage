#!/usr/bin/env python3
"""Capture public SCTA pages with GNU Wget, then replay only verified WARC records."""
import argparse
import datetime as dt
import hashlib
import json
import re
import shutil
import subprocess
import tempfile
import time
from collections import Counter
from pathlib import Path
from urllib.parse import parse_qsl, quote, unquote, urljoin, urlsplit, urlunsplit

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright
from warcio.archiveiterator import ArchiveIterator


MEDIA = re.compile(
    r"\.(?:avif|gif|jpe?g|png|svg|webp|ico|woff2?|ttf|otf|pdf|css|m?js|mp4|webm|mp3|ogg|vtt|webmanifest)$", re.I
)
SITE_DATA = re.compile(r"^/(?:robots\.txt|sitemap\.xml|manifest\.json|(?:en/|ja/)?events\.(?:json|ics)|estuary-field/(?:field\.(?:json|bin)|doll\.bin))$")
ACCEPT = "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8"


def url_key(url):
    u = urlsplit(url)
    # Preserve percent-encoded reserved characters and the exact query string used for the request.
    path = quote(u.path or "/", safe="%/-._~!$&'()*+,;=:@")
    return urlunsplit((u.scheme.lower(), u.netloc.lower(), path, u.query, ""))


def hashed(s):
    return hashlib.sha256(s.encode()).hexdigest()


def save_json(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")


def sha_file(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def parse_base(value):
    u = urlsplit(value)
    if (
        u.scheme not in ("http", "https")
        or not u.hostname
        or u.username
        or u.password
        or u.query
        or u.fragment
        or u.path not in ("", "/")
    ):
        raise ValueError("--base must be a bare HTTP(S) origin")
    return urlunsplit((u.scheme, u.netloc.lower(), "", "", ""))


def allowed_asset(url, base):
    u = urlsplit(url)
    if f"{u.scheme}://{u.netloc}" != base or u.username or u.password:
        return False
    if u.path == "/_next/image":
        pairs = dict(parse_qsl(u.query, keep_blank_values=True))
        if (
            set(pairs) - {"url", "w", "q"}
            or not pairs.get("w", "").isdigit()
            or not pairs.get("q", "").isdigit()
        ):
            return False
        source = urlsplit(pairs.get("url", ""))
        if source.scheme or source.netloc or not source.path.startswith("/") or not MEDIA.search(source.path):
            return False
        return all(
            k == "v" and re.fullmatch("[a-fA-F0-9]{6,64}", v)
            for k, v in parse_qsl(source.query, keep_blank_values=True)
        )
    if not MEDIA.search(u.path) and not SITE_DATA.fullmatch(u.path):
        return False
    return all(
        (k == "v" and re.fullmatch("[a-fA-F0-9]{6,64}", v))
        or (k == "dpl" and re.fullmatch("dpl_[a-zA-Z0-9]{4,80}", v))
        for k, v in parse_qsl(u.query, keep_blank_values=True)
    )


def label(url):
    name = unquote(urlsplit(url).path).strip("/").replace("/", "-") or "home"
    return re.sub(r"[^\w.-]+", "-", name)[:90]


def launch_browser(playwright, executable=None):
    if executable:
        return playwright.chromium.launch(executable_path=executable)
    installed = Path(playwright.chromium.executable_path)
    if installed.is_file():
        return playwright.chromium.launch(executable_path=str(installed))
    return playwright.chromium.launch(channel="chrome")


def load_records(warc):
    records, types, status, checks = {}, Counter(), Counter(), []
    with warc.open("rb") as stream:
        for rec in ArchiveIterator(stream, check_digests="raise"):
            types[rec.rec_type] += 1
            if rec.rec_type != "response":
                # Consume the original block so the independent reader verifies its digest.
                while rec.raw_stream.read(65536):
                    pass
                continue
            target = url_key(rec.rec_headers.get_header("WARC-Target-URI").strip("<>"))
            if rec.http_headers is None:
                raise ValueError("WARC response without HTTP headers")
            code = int(rec.http_headers.get_statuscode())
            headers = {k.lower(): v for k, v in rec.http_headers.headers}
            if "set-cookie" in headers or "authorization" in headers:
                raise ValueError("captured cookie/auth header needs a separate privacy review")
            payload = rec.content_stream().read()
            if rec.rec_headers.get_header("WARC-Payload-Digest"):
                checks.append(target)
            status[code] += 1
            records[target] = (code, headers, payload)
    return records, {
        "recordTypes": dict(types),
        "httpStatuses": dict(status),
        "responsePayloadDigests": len(checks),
        "sha256": sha_file(warc),
        "compressedBytes": warc.stat().st_size,
    }


def capture_warc(out, urls):
    if not shutil.which("wget"):
        raise SystemExit("GNU Wget with --warc-file support is required")
    (out / "requests.txt").write_text("".join(url + "\n" for url in sorted(urls)))
    with tempfile.TemporaryDirectory(dir=out) as work:
        command = [
            "wget",
            "--no-config",
            "--no-netrc",
            "--no-cookies",
            "--no-hsts",
            "--quiet",
            "--tries=2",
            "--waitretry=1",
            "--timeout=20",
            "--max-redirect=0",
            "--compression=none",
            "--header=Accept: " + ACCEPT,
            "--user-agent=SCTA-Preservation/1.0",
            "--no-warc-keep-log",
            "--warc-file=public",
            "--warc-cdx",
            "--delete-after",
            "--warc-tempdir=" + Path(work).name,
            "--directory-prefix=" + Path(work).name,
            "--input-file=requests.txt",
        ]
        result = subprocess.run(command, cwd=out, check=False)
    return result.returncode


def inventory_urls(directory, base):
    crawl = json.loads((directory / "crawl.json").read_bytes())
    assets = json.loads((directory / "assets.json").read_bytes())
    if crawl["origin"] != base or assets["origin"] != base:
        raise ValueError("inventory was captured from a different origin")
    pages = (directory / "sitemap-urls.txt").read_text().splitlines()
    rows = {row["path"]: row for row in crawl["pages"]}
    if any(not path.startswith("/") or path.startswith("//") or urlsplit(path).query
           or rows.get(path, {}).get("status") != 200 or rows[path].get("noindex")
           or rows[path]["final"] != path for path in pages):
        raise ValueError("inventory contains an unreviewable document")
    urls = {url_key(base + path) for path in pages}
    for resource in assets["resources"]:
        if resource.get("archiveEligible"):
            url = url_key(base + resource["path"])
            if not allowed_asset(url, base):
                raise ValueError(f"unexpected archive reference: {resource['path']}")
            urls.add(url)
    return urls


def inspect_page(page, url, phase, out, js):
    response = page.goto(url, wait_until="load", timeout=60000)
    if response is None or response.status != 200 or url_key(page.url) != url:
        raise RuntimeError(f"{phase} expected direct 200 at {url}")
    # A real scroll exercises native lazy loading, including images deep inside a long article.
    step = max(320, int(page.evaluate("innerHeight") * 0.72))
    y = 0
    while y < page.evaluate("document.documentElement.scrollHeight"):
        page.evaluate("y => window.scrollTo({top:y, behavior:'instant'})", y)
        page.wait_for_timeout(35)
        y += step
    page.evaluate("window.scrollTo({top:0, behavior:'instant'})")
    # Driver-side timing is essential in a genuine no-script document: DOM timers and their
    # callbacks are disabled there as well. The probe only reads native resource loading state.
    until = time.monotonic() + 8
    while time.monotonic() < until:
        ready = page.evaluate(
            """() => document.fonts.status === 'loaded' &&
          [...document.images].every(i => !i.currentSrc || !i.getClientRects().length || i.complete)"""
        )
        if ready:
            break
        page.wait_for_timeout(100)
    if js:
        page.evaluate("""async () => {
          const decoded = [...document.images].filter(i => i.currentSrc && i.complete && i.naturalWidth && i.getClientRects().length);
          await Promise.allSettled(decoded.map(i => i.decode()));
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        }""")
    page.wait_for_timeout(120)
    info = page.evaluate(
        """() => {
      const main = document.querySelector('main') || document.body;
      const anchors = [...document.querySelectorAll('a[href]')];
      return {
        text: main.innerText.replace(/\\s+/g,' ').trim(),
        title: document.title,
        lang: document.documentElement.lang,
        links: anchors.map(a => [a.innerText.trim() || a.getAttribute('aria-label') || '',a.href]),
        originals: anchors.filter(a => a.href && /\\.(avif|gif|jpe?g|png|svg|webp|pdf|mp4|webm|mp3|ogg)(?:[?#]|$)/i.test(a.href)).map(a=>a.href),
        images: [...document.images].filter(i=>i.currentSrc && i.getClientRects().length)
          .map(i => [i.currentSrc, i.naturalWidth, i.naturalHeight]),
        height: document.documentElement.scrollHeight
      };
    }"""
    )
    mode = "enhanced" if js else "nojs"
    pic = out / f"{label(url)}-{mode}-{phase}.png"
    page.screenshot(path=str(pic), animations="disabled", timeout=30000)
    return info, pic


def compare_picture(live, replay):
    first, second = (Image.open(path).convert("RGB") for path in (live, replay))
    if first.size != second.size:
        return {"sameSize": False, "samePixels": False}
    delta = ImageChops.difference(first, second)
    red, green, blue = delta.split()
    histogram = ImageChops.lighter(ImageChops.lighter(red, green), blue).histogram()
    total = first.width * first.height
    return {
        "sameSize": True,
        "samePixels": delta.getbbox() is None,
        "meanAbsoluteChannelError": round(sum(ImageStat.Stat(delta).mean) / 3, 4),
        "fractionPixelsChangedOver8": round(sum(histogram[9:]) / total, 6),
    }


class Visit:
    def __init__(self, browser, base, seeds, records=None, js=False, viewport=(1366, 864)):
        self.base, self.seeds, self.records = base, set(seeds), records
        self.requests, self.originals, self.misses, self.live_errors = set(), set(), set(), set()
        self.exclusions = Counter()
        self.context = browser.new_context(
            viewport={"width": viewport[0], "height": viewport[1]},
            locale="zh-CN",
            device_scale_factor=1,
            timezone_id="Asia/Shanghai",
            color_scheme="light",
            reduced_motion="reduce",
            java_script_enabled=js,
            service_workers="block",
            offline=records is not None,
        )
        self.context.route("**/*", self.route)
        self.page = self.context.new_page()
        if records is None:
            self.page.on(
                "response",
                lambda r: (
                    self.live_errors.add(url_key(r.url))
                    if r.status >= 400 and url_key(r.url) in self.requests
                    else None
                ),
            )

    def route(self, route):
        req = route.request
        url = url_key(req.url)
        is_doc = req.resource_type == "document"
        ok = url in self.seeds if is_doc else allowed_asset(url, self.base)
        if req.method != "GET" or not ok:
            # Count exclusions without persisting addresses of off-site ticketing, embeds or telemetry.
            self.exclusions[req.resource_type] += 1
            return route.abort("blockedbyclient")
        self.requests.add(url)
        if self.records is None:
            # Keep content negotiation stable between browser discovery and Wget.
            headers = {k: v for k, v in req.headers.items() if k.lower() not in ("cookie", "authorization")}
            headers["accept"] = ACCEPT
            return route.continue_(headers=headers)
        if url not in self.records:
            self.misses.add(url)
            return route.abort("internetdisconnected")
        status, original, body = self.records[url]
        headers = {
            k: v
            for k, v in original.items()
            if k
            not in {
                "content-encoding",
                "content-length",
                "transfer-encoding",
                "connection",
                "set-cookie",
                "content-security-policy-report-only",
                "report-to",
                "nel",
            }
        }
        return route.fulfill(status=status, headers=headers, body=body)

    def close(self):
        self.context.close()


def source_url(image, base):
    u = urlsplit(image)
    if u.path == "/_next/image":
        source = dict(parse_qsl(u.query)).get("url")
        if source:
            return url_key(urljoin(base, source))
    return image


def click_between(visit, snapshots, seeds):
    # Use a fresh no-JS page and a normal anchor, letting the browser resolve the link.
    results = []
    for source in seeds:
        for _, dest in snapshots[source]["links"]:
            target = url_key(dest)
            if target == source or target not in seeds:
                continue
            visit.page.goto(source, wait_until="load")
            candidates = visit.page.locator("a[href]").all()
            for a in candidates:
                if not a.is_visible() or url_key(a.evaluate("a => a.href")) != target:
                    continue
                if a.get_attribute("target") == "_blank":
                    continue
                with visit.page.expect_navigation(wait_until="load", timeout=15000) as nav:
                    a.click(timeout=5000)
                response = nav.value
                results.append(
                    {
                        "from": urlsplit(source).path,
                        "to": urlsplit(target).path,
                        "status": response.status if response else None,
                        "landed": url_key(visit.page.url) == target,
                    }
                )
                break
            if results and results[-1]["from"] == urlsplit(source).path:
                break
    return results


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--base", help="Public or local origin; inferred for replay-only")
    p.add_argument(
        "--page", action="append", default=[], help="Reviewed public HTML path; repeat for a navigation path"
    )
    p.add_argument("--pages-file", type=Path, help="One reviewed page path per line")
    p.add_argument(
        "--require-link",
        action="store_true",
        help="Treat a sample without an ordinary navigable link between its pages as a failed journey",
    )
    p.add_argument("--out", required=True, type=Path)
    p.add_argument("--chrome", help="Installed Chromium/Chrome executable (default: Playwright browser)")
    p.add_argument("--width", type=int)
    p.add_argument("--height", type=int)
    p.add_argument("--http-inventory", type=Path,
                   help="Include listed documents and their same-origin resources, with browser verification on --page")
    p.add_argument(
        "--replay-only",
        action="store_true",
        help="Reopen an existing capture and compare with stored live digests; performs no online navigation",
    )
    args = p.parse_args()
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    saved = None
    pages = list(args.page)
    if args.pages_file:
        pages += [
            s.strip()
            for s in args.pages_file.read_text().splitlines()
            if s.strip() and not s.lstrip().startswith("#")
        ]
    if args.replay_only:
        saved = json.loads((out / "live.json").read_bytes())
        if not pages:
            pages = [r["url"] for r in saved["pages"] if not r["js"]]
        if not args.base:
            first = urlsplit(saved["pages"][0]["url"])
            args.base = f"{first.scheme}://{first.netloc}"
    if not args.base or not pages:
        p.error("capturing requires --base and at least one --page or --pages-file entry")
    base = parse_base(args.base)
    seeds = list(dict.fromkeys(url_key(urljoin(base + "/", page)) for page in pages))
    if any(urlsplit(url).query or not url.startswith(base + "/") for url in seeds):
        raise SystemExit("Seeds must be anonymous same-origin page paths without a query")
    warc = out / "public.warc.gz"
    if not args.replay_only and warc.exists():
        raise SystemExit("Use a new output directory for a new capture, or --replay-only")
    snapshots, pictures, requested = {}, {}, set(seeds)
    if args.http_inventory and not args.replay_only:
        requested |= inventory_urls(args.http_inventory, base)
    errors, exclusions, comparisons, live_failures = [], {}, [], set()
    mode = lambda js: "enhanced" if js else "nojs"
    with sync_playwright() as pw:
        browser = launch_browser(pw, args.chrome)
        recorded_viewport = (saved or {}).get("viewport", (1366, 864))
        viewport = (args.width or recorded_viewport[0], args.height or recorded_viewport[1])
        if not args.replay_only:
            for js in (False, True):
                live = Visit(browser, base, seeds, js=js, viewport=viewport)
                for url in seeds:
                    data, pic = inspect_page(live.page, url, "live", out, js)
                    requested |= {url_key(h) for h in data["originals"] if allowed_asset(url_key(h), base)}
                    for image, w, h in data["images"]:
                        source = source_url(image, base)
                        if allowed_asset(source, base):
                            requested.add(source)
                    snapshots[(js, url)] = summarize(data)
                    pictures[(js, url)] = pic
                requested |= live.requests
                live_failures |= live.live_errors
                exclusions["live-" + mode(js)] = dict(live.exclusions)
                live.close()
            save_json(
                out / "live.json",
                {
                    "viewport": list(viewport),
                    "pages": [
                        {"js": js, "url": url, **snapshots[(js, url)]}
                        for js in (False, True)
                        for url in seeds
                    ],
                    "excluded": exclusions,
                    "httpFailures": sorted(live_failures),
                },
            )
            code = capture_warc(out, requested)
            if code:
                errors.append(f"GNU Wget exit code {code}")
        else:
            snapshots = {(r["js"], r["url"]): r for r in saved["pages"]}
            exclusions.update(saved["excluded"])
            live_failures.update(saved["httpFailures"])
            requested = set((out / "requests.txt").read_text().splitlines())
        if any(
            v
            for group, counts in exclusions.items()
            for kind, v in counts.items()
            if group.startswith("live-") and kind in ("image", "font", "stylesheet", "media")
        ):
            errors.append("an image, font, stylesheet or media request was outside the capture scope")
        records, archive = load_records(warc)
        absent = requested - records.keys()
        if absent:
            errors.append(f"{len(absent)} explicitly requested public resources absent from WARC")
        if any(code < 200 or code >= 300 for code, _, _ in records.values()):
            errors.append("WARC contains non-successful HTTP responses")
        if live_failures:
            errors.append(f"{len(live_failures)} first-party HTTP failures during live visit")
        real_clicks = []
        for js in (False, True):
            replay = Visit(browser, base, seeds, records=records, js=js, viewport=viewport)
            click_state = {}
            for url in seeds:
                data, after = inspect_page(replay.page, url, "replay", out, js)
                before = pictures.get((js, url), out / f"{label(url)}-{mode(js)}-live.png")
                old, current = snapshots[(js, url)], summarize(data)
                matches = {k: old[k] == current[k] for k in current}
                picture = compare_picture(before, after)
                semantic_match = all(ok for k, ok in matches.items() if k != "documentHeight")
                layout_delta = current["documentHeight"] - old["documentHeight"]
                if not semantic_match or current["brokenImages"] or not current["mainTextCharacters"]:
                    errors.append(f"document content/image mismatch at {label(url)} ({mode(js)})")
                if abs(layout_delta) > max(4, old["documentHeight"] * 0.0025):
                    errors.append(f"document height materially differs at {label(url)} ({mode(js)})")
                if not picture["sameSize"] or picture.get("fractionPixelsChangedOver8", 1) > 0.005:
                    errors.append(f"viewport screenshot materially differs at {label(url)} ({mode(js)})")
                comparisons.append(
                    {
                        "path": urlsplit(url).path,
                        "mode": mode(js),
                        **current,
                        "sameAsLive": matches,
                        "documentHeightDeltaPx": layout_delta,
                        "screenshot": picture,
                    }
                )
                click_state[url] = {"links": data["links"]}
            if not js:
                real_clicks = click_between(replay, click_state, seeds)
                if args.require_link and not real_clicks:
                    errors.append("no ordinary link between the selected replay pages; include a linked pair")
                if any(not c["landed"] or c["status"] != 200 for c in real_clicks):
                    errors.append("a selected ordinary link failed offline")
                # navigator.onLine proves the browser is in its emulated offline state. A real
                # public page and every CSS/image request were fulfilled by local WARC bytes.
                if replay.page.evaluate("navigator.onLine"):
                    errors.append("offline browser reported a network connection")
            if replay.misses:
                errors.append(f"{len(replay.misses)} same-origin requests missing in {mode(js)} replay")
            exclusions["replay-" + mode(js)] = dict(replay.exclusions)
            replay.close()
        version = browser.version
        browser.close()
    report = {
        "testedUTC": dt.datetime.now(dt.timezone.utc).isoformat(),
        "origin": base,
        "browser": version,
        "viewport": list(viewport),
        "archive": archive,
        "capture": "GNU Wget WARC; Webrecorder warcio independently verifies declared digests",
        "replay": "Chromium offline contexts, service workers blocked, WARC-only interception",
        "requestedResources": len(requested),
        "missingExplicit": sorted(absent),
        "httpFailures": sorted(live_failures),
        "excludedRequestsByType": exclusions,
        "clickedOffline": real_clicks,
        "pages": comparisons,
        "errors": errors,
    }
    save_json(out / "replay.json", report)
    print(
        json.dumps(
            {
                "archive": archive,
                "pagesCompared": len(comparisons),
                "ordinaryClicks": len(real_clicks),
                "errors": errors,
            },
            indent=2,
        )
    )
    return 1 if errors else 0


def summarize(data):
    # Public evidence retains content equality and length, without copying contact text or external links.
    return {
        "title": data["title"],
        "lang": data["lang"],
        "mainTextCharacters": len(data["text"]),
        "mainTextSHA256": hashed(data["text"]),
        "links": len(data["links"]),
        "orderedLinkSHA256": hashed(json.dumps(data["links"], ensure_ascii=False, sort_keys=True)),
        "images": len(data["images"]),
        "loadedImageSetSHA256": hashed(json.dumps(data["images"], ensure_ascii=False)),
        "brokenImages": sum(not w or not h for image, w, h in data["images"]),
        "documentHeight": data["height"],
    }


if __name__ == "__main__":
    raise SystemExit(main())
