#!/usr/bin/env python3
"""Bind a WARC, its HTTP inventory and the matching source commit in a local release record."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import subprocess


def read_json(path):
    return json.loads(path.read_bytes())


def file_digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--capture", type=Path, required=True)
    parser.add_argument("--http-inventory", type=Path, required=True)
    parser.add_argument("--commit", required=True, help="Git commit recorded by the tested deployment")
    args = parser.parse_args()
    capture, inventory = args.capture, args.http_inventory
    report = read_json(capture / "replay.json")
    http = read_json(inventory / "crawl.json")
    if report["origin"] != http["origin"]:
        raise SystemExit("Capture and inventory origins differ")
    if report["archive"]["sha256"] != file_digest(capture / "public.warc.gz"):
        raise SystemExit("WARC changed after replay")
    expected = {report["origin"] + path for path in (inventory / "sitemap-urls.txt").read_text().splitlines()}
    observed = set((capture / "requests.txt").read_text().splitlines()) - set(report["missingExplicit"])
    if not expected or expected - observed:
        raise SystemExit("The full sitemap document set was not captured")
    commit = subprocess.check_output(
        ["git", "rev-parse", "--verify", "--end-of-options", args.commit + "^{commit}"], text=True
    ).strip()
    source = capture / "source.tar.gz"
    if (capture / "edition.json").exists() or source.exists():
        raise SystemExit("Edition files already exist; use a new capture directory")
    with source.open("xb") as stream:
        subprocess.run(["git", "archive", "--format=tar.gz", "--prefix=scta-homepage/", commit], stdout=stream, check=True)
    files = [capture / name for name in ("public.warc.gz", "public.cdx", "requests.txt", "replay.json", "live.json")] + [source]
    files += [inventory / name for name in ("crawl.json", "assets.json", "sitemap-urls.txt")]
    if (capture / "pywb/memento.json").is_file():
        files.append(capture / "pywb/memento.json")
    record = {
        "origin": http["origin"],
        "gitCommit": commit,
        "recordedUTC": datetime.now(timezone.utc).isoformat(),
        "captureUTC": report["testedUTC"],
        "sitemapDocuments": len(expected),
        "responsePayloadDigests": report["archive"]["responsePayloadDigests"],
        "replayFindings": report["errors"],
        "files": [{"name": path.name, "bytes": path.stat().st_size, "sha256": file_digest(path)} for path in files],
    }
    (capture / "edition.json").write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n")
    print(f"Edition {commit[:12]}: {len(expected)} sitemap documents, {record['responsePayloadDigests']} response digests")


if __name__ == "__main__":
    main()
