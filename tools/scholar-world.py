"""Refresh a public, non-personal index from CC0 Wikidata statements (not QS pages).
Run python tools/scholar-world.py --write <backup-directory-outside-git>.
A year always denotes the edition observed on the statement, not a retrieval year.
"""
import argparse
from collections import defaultdict
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "scholar" / "world.json"
ENDPOINT = "https://query.wikidata.org/sparql?"
UA = "CareScholar/1.0 (https://github.com/dreamdavidmit-glitch/lynn-words)"
QUERY = """
SELECT DISTINCT ?q ?ror ?value ?when WHERE {
 ?statement pq:P459 wd:Q1790510 ; ps:P1352 ?value ; pq:P585 ?when ;
            wikibase:rank ?importance .
 FILTER(?importance != wikibase:DeprecatedRank)
 ?q p:P1352 ?statement ; wdt:P6782 ?ror .
 FILTER(YEAR(?when) >= MINYEAR && YEAR(?when) <= MAXYEAR)
 FILTER NOT EXISTS { ?statement pq:P518 ?part }
 FILTER NOT EXISTS { ?statement pq:P641 ?field }
 FILTER NOT EXISTS { ?statement pq:P101 ?area }
} LIMIT 15000
"""


def check(packet):
    rows = packet["rows"]
    dt.date.fromisoformat(packet["asOf"])
    if not 50 <= len(rows) < 15000:
        raise ValueError("Unexpected coverage; old file kept.")
    for ror, (qid, edition, rank) in rows.items():
        if not (re.fullmatch("0[0-9a-z]{6}[0-9]{2}", ror) and re.fullmatch("Q[1-9][0-9]+", qid)
                and isinstance(edition, int) and 2004 <= edition <= dt.date.today().year + 1
                and isinstance(rank, int) and 1 <= rank < 10000):
            raise ValueError("Invalid statement; old file kept.")
    print("ROR matches:", len(rows), "by edition:",
          {y: sum(s[1] == y for s in rows.values()) for y in sorted({s[1] for s in rows.values()})})


def fetch():
    today = dt.datetime.now(dt.timezone.utc).date()
    query = QUERY.replace("MINYEAR", str(today.year - 2)).replace("MAXYEAR", str(today.year + 1))
    url = ENDPOINT + urllib.parse.urlencode({"format": "json", "query": query})
    request = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
    with urllib.request.urlopen(request, timeout=45) as response:
        claims = json.load(response)["results"]["bindings"]
    if len(claims) >= 15000:
        raise ValueError("Truncated results")
    candidates = defaultdict(lambda: defaultdict(set))
    for entry in claims:
        ror = entry["ror"]["value"]
        if not re.fullmatch("0[0-9a-z]{6}[0-9]{2}", ror):
            continue
        year = int(entry["when"]["value"][:4])
        qid = entry["q"]["value"].split("/")[-1]
        raw = entry["value"]["value"]
        if re.fullmatch("[1-9][0-9]{0,3}", raw):
            candidates[ror][year].add((qid, int(raw)))
    rows = {}
    for key, years in sorted(candidates.items()):
        year = max(years)
        if len(years[year]) == 1:  # do not infer which campus won the tie
            qid, rank = next(iter(years[year]))
            rows[key] = [qid, year, rank]
    return {"asOf": today.isoformat(), "source": "https://www.wikidata.org/wiki/Q1790510",
            "license": "CC0", "rows": rows}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", type=Path, help="Backup folder outside the repository")
    parser.add_argument("--check", action="store_true", help="Validate local file only")
    args = parser.parse_args()
    packet = json.loads(INDEX.read_bytes()) if args.check else fetch()
    check(packet)
    if args.check or not args.write:
        return
    dest = args.write.resolve()
    if dest == ROOT or ROOT in dest.parents:
        raise ValueError("Backup directory must be outside the repository")
    data = (json.dumps(packet, separators=(",", ":")) + "\n").encode()
    if INDEX.exists():
        old = INDEX.read_bytes()
        previous = json.loads(old)
        if len(packet["rows"]) < .8 * len(previous["rows"]) or packet["asOf"] < previous["asOf"]:
            raise ValueError("Unexpected drop or older result; old file kept.")
        if old == data:
            print("Already current")
            return
        dest.mkdir(parents=True, exist_ok=True)
        backup = dest / ("world-" + hashlib.sha256(old).hexdigest()[:16] + ".json")
        if not backup.exists():
            with backup.open("xb") as f:
                f.write(old)
        if backup.read_bytes() != old:
            raise ValueError("Backup not verified")
    with tempfile.NamedTemporaryFile("wb", dir=INDEX.parent, delete=False) as handle:
        handle.write(data)
    os.replace(handle.name, INDEX)
    if INDEX.read_bytes() != data:
        raise ValueError("Readback failed")
    print(INDEX, len(data), "bytes", hashlib.sha256(data).hexdigest())


if __name__ == "__main__":
    main()
