#!/usr/bin/env python3
"""Check/refresh CSRankings query metadata, NOT a mirror. Python 3.10+, stdlib.

    python tools/scholar-csrankings.py                     # preview UTF-8 JSON
    python tools/scholar-csrankings.py --check             # compare with live source
    python tools/scholar-csrankings.py --write ../work/csr # stage outside checkout

The upstream FAQ explicitly limits redistribution. Never fetch people/CSV files,
embed the app or infer ranks. Empty rows in link-only mode mean "visit source",
not "no schools". Recheck the UI, year defaults, FAQ and scope before changing
the reviewed client fingerprint. asOf is the UTC check date, not publication date.
"""
import argparse
from datetime import date, datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from tempfile import NamedTemporaryFile
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "scholar" / "csrankings.json"
SITE = "https://csrankings.org/"
LICENSE = "https://creativecommons.org/licenses/by-nc-nd/4.0/"
# Pin the reviewed UI contract, not the changing publication data.
CLIENT = "444e6523c60b95415916532cc8bf5db179c33b5cd9f4a2e0abf01b549b717f54"
MONTHS = "January February March April May June July August September October November December".split()


def fetch(path):
    url = SITE + path
    with urlopen(url, timeout=12) as response:
        body = response.read(1_000_001)
        if response.status != 200 or response.url != url or not 0 < len(body) <= 1_000_000:
            raise ValueError(f"Unexpected response: {url}")
        return body


def query(today):
    home = fetch("").decode("utf-8")
    faq = " ".join(fetch("faq.html").decode("utf-8").lower().split())
    if LICENSE not in home or "may not distribute anything built from" not in faq:
        raise ValueError("Review the upstream licence and FAQ before refreshing")
    if not all(token in home for token in ('value="world"', "All Areas", 'src="csrankings.js"')):
        raise ValueError("Review the official page selectors")
    if sha256(fetch("csrankings.js")).hexdigest() != CLIENT:
        raise ValueError("Official client changed: verify years, world, All Areas and links")
    months = re.findall(r"DBLP</a>\s*\(([A-Za-z]+) ([0-9]{4})\)", home)
    if len(months) != 1:
        raise ValueError("Expected one DBLP source month")
    month, year = months[0]
    release = date(int(year), MONTHS.index(month) + 1, 1)
    if release > today:
        raise ValueError("Verify local clock and DBLP date")
    # Verified default slider: current browser year minus 10 through current, inclusive.
    first, last = today.year - 10, today.year
    return {
        "source": f"{SITE}#/fromyear/{first}/toyear/{last}/index?all&world",
        "from": first, "to": last, "asOf": today.isoformat(),
        "scope": "全球 · 计算机科研 · 全部领域（官方 All Areas 默认会议，非 QS）",
        "dataMonth": release.strftime("%Y-%m"),
        "license": "CC BY-NC-ND 4.0", "licenseUrl": LICENSE,
        "attribution": "CSRankings — Emery Berger & contributors · DBLP",
        "methodology": SITE + "faq.html",
        "mode": "link-only",
        "notice": "请在原站查看名次。若定位改动了地区，请重新选择 the world，并确认 All Areas 和年份。",
        "rows": [],
    }


def write_local(data, directory):
    stage = directory.resolve(strict=True)
    if stage.is_relative_to(ROOT) or not stage.is_dir():
        raise ValueError("Use an external staging directory on the same drive")
    if TARGET.resolve() != TARGET:
        raise ValueError("Output must be a regular path inside the checkout")
    original = TARGET.read_bytes() if TARGET.exists() else None
    if original is not None:
        prior = json.loads(original)
        if prior.get("mode") != "link-only" or prior.get("rows") != [] or prior.keys() != data.keys():
            raise ValueError("Refusing to overwrite a different dataset or schema")
        if (date.fromisoformat(prior["asOf"]) > date.fromisoformat(data["asOf"])
                or prior["dataMonth"] > data["dataMonth"]):
            raise ValueError("Refusing a stale update")
    body = encode(data)
    if original == body:
        print("Unchanged: link-only metadata")
        return
    if original is not None:
        backup = stage / f"csrankings-{sha256(original).hexdigest()}.bak"
        if not backup.exists():
            with backup.open("xb") as dest:
                dest.write(original)
        if backup.read_bytes() != original:
            raise ValueError("Backup mismatch")
    with NamedTemporaryFile(dir=stage, delete=False) as tmp:
        tmp.write(body)
    saved = Path(tmp.name)
    try:
        if (TARGET.read_bytes() if TARGET.exists() else None) != original:
            raise ValueError("Concurrent edit; kept existing file")
        saved.replace(TARGET)
    finally:
        saved.unlink(missing_ok=True)
    print(f"Updated {TARGET} (link-only; no ranking rows)")


def encode(data):
    return (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--check", action="store_true", help="verify fields apart from the past check date")
    group.add_argument("--write", type=Path, metavar="STAGING_DIR", help="refresh local metadata atomically")
    args = parser.parse_args()
    today = datetime.now(timezone.utc).date()
    data = query(today)
    if args.write:
        write_local(data, args.write)
    elif args.check:
        local = json.loads(TARGET.read_bytes())
        checked = date.fromisoformat(local["asOf"])
        if (checked > today or checked.year != today.year or checked.strftime("%Y-%m") < data["dataMonth"]
                or local != dict(data, asOf=checked.isoformat())):
            raise ValueError("Local link metadata is stale or modified")
        print(f"OK: link-only {data['from']}-{data['to']}, DBLP {data['dataMonth']}; no ranks exported")
    else:
        sys.stdout.buffer.write(encode(data))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
        sys.exit(f"CSRankings: {exc}")
