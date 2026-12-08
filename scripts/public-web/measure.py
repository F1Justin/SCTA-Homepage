#!/usr/bin/env python3
"""Measure logged-out Chromium sessions in fresh contexts on one site origin."""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
from statistics import median
from time import perf_counter

from playwright.sync_api import TimeoutError as BrowserTimeout, sync_playwright

OBSERVE = """() => {
  const metrics = window.sctaMeasurement = { lcp: 0, cls: 0, longTasks: 0, interactionMs: 0, draws: 0 };
  new PerformanceObserver(list => {
    metrics.lcp = list.getEntries().at(-1)?.startTime || 0;
  }).observe({type: 'largest-contentful-paint', buffered: true});
  let start = 0, last = 0, windowValue = 0;
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      if (entry.hadRecentInput) continue;
      if (entry.startTime - last > 1000 || entry.startTime - start > 5000) {
        start = entry.startTime;
        windowValue = 0;
      }
      last = entry.startTime;
      windowValue += entry.value;
      metrics.cls = Math.max(metrics.cls, windowValue);
    }
  }).observe({type: 'layout-shift', buffered: true});
  new PerformanceObserver(list => {
    metrics.longTasks += list.getEntries().length;
  }).observe({type: 'longtask', buffered: true});
  new PerformanceObserver(list => {
    for (const item of list.getEntries()) {
      if (item.interactionId) metrics.interactionMs = Math.max(metrics.interactionMs, item.duration);
    }
  }).observe({type: 'event', durationThreshold: 16, buffered: true});
  const gl = window.WebGL2RenderingContext?.prototype;
  if (gl) {
    const draw = gl.drawArraysInstanced;
    gl.drawArraysInstanced = function (...args) {
      metrics.draws++;
      return draw.apply(this, args);
    };
  }
}"""


def sample(browser, base, route, profile, throttle):
    width, height, dpr = profile
    context = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=dpr,
                                  timezone_id="Asia/Shanghai", has_touch=width < 500, service_workers="block")
    page = context.new_page()
    page.add_init_script(f"({OBSERVE})()")
    page.add_init_script("document.addEventListener('DOMContentLoaded', () => document.documentElement.style.scrollBehavior = 'auto')")
    cdp = context.new_cdp_session(page)
    cdp.send("Network.enable")
    cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    if throttle:
        cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150,
                  "downloadThroughput": 1_600_000 / 8, "uploadThroughput": 750_000 / 8})
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    requests = {}
    cdp.on("Network.responseReceived", lambda e: requests.update({
        e["requestId"]: {"url": e["response"]["url"].split("?", 1)[0], "type": e["type"],
                         "status": e["response"]["status"], "bytes": 0}
    }))
    cdp.on("Network.loadingFinished", lambda e: requests.get(e["requestId"], {}).update(
        {"bytes": int(e["encodedDataLength"])}))
    try:
        reply = page.goto(base + route, wait_until="load", timeout=60_000)
        if not reply or reply.status != 200:
            raise RuntimeError(f"Expected HTTP 200 at {route}")
        page.wait_for_timeout(1400)
        navigation = page.evaluate("""() => {
          const nav = performance.getEntriesByType('navigation')[0];
          return {ttfb: nav.responseStart, load: nav.loadEventEnd, fcp:
            performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0};
        }""")
        initial = page.evaluate("sctaMeasurement")
        waterfall = list(requests.values())
        page.evaluate("scrollTo({top:document.documentElement.scrollHeight, behavior:'instant'})")
        page.wait_for_timeout(500)
        draws_offscreen = page.evaluate("sctaMeasurement.draws")
        page.wait_for_timeout(700)
        offscreen = page.evaluate("sctaMeasurement.draws") - draws_offscreen
        probe = page.locator('.seg-btn').nth(1)
        started = perf_counter()
        interaction = None
        try:
            probe.click(timeout=15_000)
            page.locator(".index-layout").wait_for(state="visible", timeout=3000)
            interaction = round((perf_counter() - started) * 1000, 1)
        except BrowserTimeout:
            pass
        page.wait_for_timeout(400)
        measured = page.evaluate("sctaMeasurement")
        return {
            **navigation, **{k: initial[k] for k in ("lcp", "cls", "longTasks")},
            "interactionObservedMs": interaction,
            "eventTimingMs": measured["interactionMs"] or None,
            "initialDraws": initial["draws"], "offscreenDraws700ms": offscreen,
            "bytes": sum(r["bytes"] for r in waterfall),
            "scriptBytes": sum(r["bytes"] for r in waterfall if r["type"] == "Script"),
            "requests": len(waterfall), "waterfall": waterfall,
            "cache": reply.headers.get("x-vercel-cache"), "edge": reply.headers.get("x-vercel-id", "").split("::")[0],
        }
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("origin")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--runs", type=int, default=3)
    parser.add_argument("--throttle", action="store_true", help="150 ms, 1.6 / 0.75 Mbps and 4x CPU throttling")
    args = parser.parse_args()
    base = args.origin.rstrip("/")
    result = {"origin": base, "utc": datetime.now(timezone.utc).isoformat(), "throttled": args.throttle, "samples": []}
    with sync_playwright() as playwright, playwright.chromium.launch(args=["--enable-unsafe-swiftshader"]) as browser:
        result["chromium"] = browser.version
        for route in ("/", "/activities"):
            for profile in ((390, 844, 2), (1440, 900, 1)):
                runs = [sample(browser, base, route, profile, args.throttle) for _ in range(args.runs)]
                fields = ("ttfb", "fcp", "lcp", "cls", "bytes", "scriptBytes", "requests", "offscreenDraws700ms", "interactionObservedMs")
                summary = {}
                for key in fields:
                    values = [r[key] for r in runs if r[key] is not None]
                    summary[key] = round(median(values), 3) if values else None
                result["samples"].append({"route": route, "viewport": profile, "median": summary, "runs": runs})
                print(route, profile, summary, flush=True)
                args.out.parent.mkdir(parents=True, exist_ok=True)
                args.out.write_text(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    main()
