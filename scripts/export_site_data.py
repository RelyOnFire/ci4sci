#!/usr/bin/env python3
"""Read only local aggregate counts. No private paper fields enter the web build."""
import argparse
from contextlib import closing
from datetime import date
import json
import os
from pathlib import Path
import re
import sqlite3
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
FIELDS = ("energy_materials", "fusion_plasma", "superconductors")
PRIVATE = {"private_notified_embargoed", "pending_print_check"}
# Public copy is separately reviewed in the ledger. A status change alone must
# never release an arbitrary identifier, an unreviewed finding or a private row.
# Cases are keyed by neutral labels. No author, title, arXiv ID or DOI belongs here
# until an author agrees to be named or a correction is published.
APPROVED = {
    "dose-label": "confirmed_anonymous",
    "version-check": "resolved_anonymous",
}
# Only counts cross the SQLite boundary. EXISTS avoids multiplying findings
# when the same paper has multiple model runs. Never select a paper identifier.
COUNTS = """
WITH stages AS (
    SELECT p.node,
           EXISTS(SELECT 1 FROM audit a WHERE a.node=p.node AND a.level='recompute') AS recomputed,
           EXISTS(SELECT 1 FROM audit a WHERE a.node=p.node AND a.level='verify') AS rechecked
    FROM paper p
), hits AS (
    SELECT node FROM error
    WHERE tier='A' AND verdict IN ('CONFIRMED', 'PARTLY')
      AND severity IN ('major', 'moderate', 'minor')
)
SELECT
 (SELECT count(*) FROM stages WHERE recomputed),
 (SELECT count(*) FROM stages WHERE rechecked),
 (SELECT count(*) FROM hits),
 (SELECT count(DISTINCT node) FROM hits),
 (SELECT count(*) FROM paper_ext x JOIN paper p ON x.node=p.node
  WHERE x.source_kind IN ('latex','pdf_only')),
 (SELECT count(*) FROM stages WHERE rechecked AND NOT recomputed),
 (SELECT count(*) FROM hits h WHERE NOT EXISTS
    (SELECT 1 FROM stages s WHERE s.node=h.node AND s.recomputed)),
 (SELECT count(*) FROM audit a WHERE a.level IN ('recompute','verify')
    AND NOT EXISTS (SELECT 1 FROM paper p WHERE p.node=a.node))
"""


class DatabaseError(Exception):
    """Only a static field name may be shown in diagnostics."""


def require(ok):
    if not ok:
        raise ValueError("Invalid input")


def read_json(path):
    def unique(items):
        result = dict(items)
        require(len(items) == len(result))
        return result
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique)


def reviewed(registry):
    """Unlisted papers have no release. Only reviewed constants can be emitted."""
    require(isinstance(registry, dict))
    public = []
    for case, entry in sorted(registry.items()):
        require(re.fullmatch(r"[0-9]{4}\.[0-9]{4,5}|[a-z]+(-[a-z]+)*", case))
        require(isinstance(entry, dict) and set(entry) == {"disclosure_status"})
        status = entry["disclosure_status"]
        if status in PRIVATE:
            continue
        require(case in APPROVED and status == APPROVED[case])
        public.append(dict(case=case, disclosure_status=status))
    return public


def counts(path):
    with closing(sqlite3.connect(path.resolve(strict=True).as_uri() + "?mode=ro",
                                 uri=True, timeout=5)) as db:
        db.execute("PRAGMA query_only=ON")
        db.execute("PRAGMA trusted_schema=OFF")
        audited, verified, hits, papers, fetched, skipped, orphan, missing = db.execute(COUNTS).fetchone()
    require(not (skipped or orphan or missing))
    return dict(audited=audited, rechecked=verified, tier_a_findings=hits,
                papers_with_tier_a=papers, fetched=fetched)


def validate(rows):
    require(set(rows) == set(FIELDS))
    for item in rows.values():
        require(set(item) == {"audited", "rechecked", "tier_a_findings", "papers_with_tier_a", "fetched"})
        a, v, t, p, f = (item[k] for k in ("audited", "rechecked", "tier_a_findings", "papers_with_tier_a", "fetched"))
        require(all(type(x) is int and 0 <= x < 2**53 for x in (a, v, t, p)))
        require(v <= a and p <= min(a, t) and bool(t) == bool(p))
        require(f is None or (type(f) is int and 0 <= f < 2**53))


def generate(args):
    default_registry = ROOT / "data/disclosure_registry.json"
    registry = args.registry or default_registry
    dossiers = reviewed(read_json(registry) if args.registry or registry.exists() else {})
    if args.snapshot:
        doc = read_json(ROOT / "data/december-2026.json")
        require(set(doc) == {"as_of", "verticals"})
        rows, stamp = doc["verticals"], doc["as_of"]
    else:
        stamp = args.as_of
        rows = {}
        for name in FIELDS:
            try:
                rows[name] = counts(args.data_dir / name / "audit.sqlite")
            except (OSError, sqlite3.Error, ValueError, TypeError) as exc:
                raise DatabaseError(name) from exc
    require(date.fromisoformat(stamp).isoformat() == stamp)
    validate(rows)
    return dict(schema="ci4sci_programs_v1", as_of=stamp,
                source="reported_snapshot" if args.snapshot else "sqlite",
                verticals=rows, dossiers=dossiers)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--as-of", help="SQLite reporting date, YYYY-MM-DD")
    source.add_argument("--snapshot", action="store_true", help="Reproduce the supplied December totals only")
    parser.add_argument("--data-dir", type=Path, default=Path.home() / "Documents/Git/CI4Sci/science/data")
    parser.add_argument("--registry", type=Path, help="Override the optional public disclosure registry")
    parser.add_argument("--output", type=Path, default=ROOT / "explorer/site_data.json")
    parser.add_argument("--check", action="store_true", help="Compare without writing")
    args = parser.parse_args()
    try:
        payload = (json.dumps(generate(args), ensure_ascii=False, sort_keys=True,
                              allow_nan=False, indent=2) + "\n").encode()
        out = args.output
        if args.check:
            if out.read_bytes() != payload:
                sys.exit("Public export is stale.")
            return
        require(out.suffix == ".json" and not out.is_symlink())
        out.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
            new = Path(tmp) / "site_data.json"
            new.write_bytes(payload)
            os.replace(new, out)
    except DatabaseError as exc:
        sys.exit(f"Cannot aggregate {exc}. Check database availability, schema and paper links.")
    except (OSError, ValueError, TypeError, KeyError, OverflowError, RuntimeError):
        sys.exit("Export refused. Check schema, registry, date, totals and file access.")


if __name__ == "__main__":
    main()
