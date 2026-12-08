#!/usr/bin/env python3
"""Cross-check an indexed WARC with an independent pywb Wayback replay server."""
import argparse
import datetime as dt
import json
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

from playwright.sync_api import sync_playwright

from replay import inspect_page, label, url_key, summarize, compare_picture, save_json, launch_browser


def original(url):
    for marker in ("/https://", "/http://"):
        if marker in url:
            return marker[1:] + url.split(marker, 1)[1]
    return url


def original_link(url):
    href = original(url)
    parts = urlsplit(href)
    if parts.scheme in ("https", "http") and parts.netloc and not parts.path:
        # A replay prefix turns a bare origin into path text, so Chromium no longer adds "/".
        return urlunsplit(parts._replace(path="/"))
    return href


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--server", required=True, help="Loopback pywb origin")
    p.add_argument("--collection", required=True)
    p.add_argument("--capture", required=True, type=Path)
    p.add_argument("--chrome", help="Chromium executable")
    args = p.parse_args()
    server = args.server.rstrip("/")
    if urlsplit(server).hostname not in ("127.0.0.1", "localhost", "::1"):
        raise SystemExit("Use the local read-only archive replay service")
    report = json.loads((args.capture / "replay.json").read_bytes())
    live = {
        r["url"]: r for r in json.loads((args.capture / "live.json").read_bytes())["pages"] if not r["js"]
    }
    stamps = {
        url_key(raw.split()[0]): raw.split()[1]
        for raw in (args.capture / "public.cdx").read_text().splitlines()[1:]
    }
    out = args.capture / "pywb"
    out.mkdir(exist_ok=True)
    checked, failures, clicks = [], [], []
    width, height = report["viewport"]
    with sync_playwright() as pw:
        browser = launch_browser(pw, args.chrome)
        context = browser.new_context(
            java_script_enabled=False,
            service_workers="block",
            viewport={"width": width, "height": height},
            timezone_id="Asia/Shanghai",
            reduced_motion="reduce",
            color_scheme="light",
            locale="zh-CN",
        )
        external = []

        def loopback_only(route):
            if route.request.url.startswith(server + "/"):
                return route.continue_()
            external.append(urlsplit(route.request.url).hostname)
            return route.abort("internetdisconnected")

        context.route("**/*", loopback_only)
        page = context.new_page()
        page.on(
            "response",
            lambda response: (
                failures.append({"asset": urlsplit(original(response.url)).path, "status": response.status})
                if response.status >= 400
                else None
            ),
        )
        for url, old in live.items():
            stamp = stamps[url_key(url)]
            address = f"{server}/{args.collection}/{stamp}/{url}"
            data, photo = inspect_page(page, address, "pywb", out, False)
            timestamp = page.request.get(address, max_redirects=0).headers.get("memento-datetime")
            data["links"] = [[text, original_link(href)] for text, href in data["links"]]
            data["images"] = [[original(src), w, h] for src, w, h in data["images"]]
            snap = summarize(data)
            equal = {
                key: snap[key] == old[key]
                for key in ("mainTextSHA256", "orderedLinkSHA256", "loadedImageSetSHA256", "brokenImages")
            }
            shot = compare_picture(args.capture / f"{label(url)}-nojs-live.png", photo)
            checked.append(
                {
                    "path": urlsplit(url).path,
                    "timestamp": stamp,
                    "mementoDatetime": timestamp,
                    "sameAsLive": equal,
                    "screenshot": shot,
                }
            )
            if not all(equal.values()) or snap["brokenImages"] or not timestamp:
                failures.append(
                    {"page": urlsplit(url).path, "issue": "body, image load or Memento-Datetime mismatch"}
                )
            for a in page.locator("a[href]").all():
                if not a.is_visible():
                    continue
                candidate = url_key(original(a.evaluate("el=>el.href")))
                if candidate == url or candidate not in live:
                    continue
                with page.expect_navigation(wait_until="load") as dest:
                    a.click()
                status = dest.value.status if dest.value else None
                landing = url_key(original(page.url)) == candidate
                clicks.append(
                    {
                        "from": urlsplit(url).path,
                        "to": urlsplit(candidate).path,
                        "status": status,
                        "landed": landing,
                    }
                )
                if status != 200 or not landing:
                    failures.append({"page": urlsplit(url).path, "issue": "rewritten ordinary link failed"})
                break
        browser.close()
    result = {
        "testedUTC": dt.datetime.now(dt.timezone.utc).isoformat(),
        "archiveSHA256": report["archive"]["sha256"],
        "captureOrigin": report["origin"],
        "network": "browser allows only the loopback pywb collection; pywb started without live or recording handlers",
        "pages": checked,
        "rewrittenLinksClicked": clicks,
        "blockedExternalHosts": sorted(set(h for h in external if h)),
        "failures": failures,
    }
    save_json(out / "memento.json", result)
    print(
        json.dumps(
            {
                "pages": len(checked),
                "rewrittenClicks": len(clicks),
                "errors": len(failures),
                "blockedExternal": len(external),
            }
        )
    )
    return int(bool(failures))


if __name__ == "__main__":
    raise SystemExit(main())
