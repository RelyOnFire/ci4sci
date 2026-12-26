#!/usr/bin/env python3
"""CI4Sci Upstream Citation Firewall (v0.3.0).
Scans .tex / .bib / .md files against:
  1. Local CI4Sci Epistemic Firewall (explorer/firewall_public.json; offline by default)
  2. Opt-in (--live-crossref): Crossref parent record (updated-by / relation),
     reverse updates filter (?filter=updates:<doi>), update notice metadata,
     and OpenAlex retraction status (is_retracted, backed by Retraction Watch).

Distinguishes complete scans from missing inputs, missing/unreadable indexes,
zero-identifier inputs (including DOI-less bibliographies), and partial registry failures.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path
from typing import Any, Callable

SCHEMA_VERSION = "0.3.0"
ARXIV_RE = re.compile(r"\b(\d{4}\.\d{4,5}(?:v\d+)?|[a-z-]+(?:\.[A-Z]{2})?/\d{7})\b")
DOI_RE = re.compile(r"\b(10\.\d{4,9}/[-._;()/:A-Za-z0-9]+)\b")
BIB_ENTRY_RE = re.compile(
    r"@(?:article|book|booklet|conference|inbook|incollection|inproceedings|manual|"
    r"mastersthesis|misc|phdthesis|preprint|proceedings|techreport|unpublished)\s*\{|\\bibitem\b",
    re.I,
)
CITE_CMD_RE = re.compile(r"\\(?:no)?cite[a-zA-Z*]*\s*(?:\[[^\]]*\])*\s*\{[^}]+\}")
HTML_TAG_RE = re.compile(r"<[^>]+>")
COMMENT_LINE_RE = re.compile(r"(?m)^\s*%.*$")

RETRACT_TYPE_RE = re.compile(
    r"\b(?:retract(?:ed|ion|s)?|is-retracted-by|withdraw(?:n|al)?)\b", re.I
)
RETRACT_TITLE_RE = re.compile(
    r"^\s*(?:retraction|notice\s+of\s+retraction|retracted|withdrawal|notice\s+of\s+withdrawal)\b",
    re.I,
)
NEGATED_RETRACTION_RE = re.compile(r"\b(?:not\s+a|non[- ]|no)\s+retraction\b", re.I)
CONCERN_RE = re.compile(
    r"\b(?:expressions?\s+of\s+concern|has-expression-of-concern|editorial\s+concern)\b", re.I
)
NEGATED_CONCERN_RE = re.compile(r"\bno\s+expressions?\s+of\s+concern\b", re.I)
NEGATED_IMPACT_RE = re.compile(
    r"\b(?:does|do|did)\s+not\s+(?:affect|change|alter)\s+[^.;]{0,100}", re.I
)
GENERIC_LABEL_RE = re.compile(
    r"^\s*(?:correction|erratum|corrigendum|publisher\s+correction|author\s+correction|"
    r"published\s+update|update|addendum|has-correction|is-corrected-by)\s*$",
    re.I,
)
AMBIGUOUS_PREFIX_ONLY_RE = re.compile(
    r"^\s*(?:(?:author|publisher)\s+)?(?:correction|erratum|corrigendum|addendum)"
    r"(?:\s+(?:to|for|on))?\s*[:\-–—]?\s*",
    re.I,
)
SCIENTIFIC_SCOPE_RE = re.compile(
    r"\b(?:"
    r"equations?|eqs?\.\s*\(?\d+|formulas?|derivations?|calculations?|"
    r"numerical\s+error|quantitative|table\s+\d+|figures?\s+\d+|figs?\.\s*\d+|"
    r"duplicated?\s+(?:fig(?:ure)?|panel|image|plot)|"
    r"mislabell?ed\s+(?:panel|fig(?:ure)?|axis|curve)|"
    r"sign\s+error|missing\s+factor|factor\s+of\s+(?:2|two|pi|\d+)|"
    r"units?\s+(?:error|conversion|correction)|"
    r"data\s+(?:error|correction|updated)|"
    r"results?\s+(?:changed|affected|updated)|"
    r"values?\s+(?:changed|corrected|updated)|"
    r"wrong\s+(?:value|sign|unit|formula|equation|figure|plot|panel)|"
    r"omitted\s+term|misreported|"
    r"(?:incorrect|changed|corrected|revised)\s+(?:equation|formula|value|data|figure|"
    r"panel|table|result|plot|number|coefficient|exponent|parameter|scale\s+bar)"
    r")\b",
    re.I,
)
ADMIN_SCOPE_RE = re.compile(
    r"\b(?:"
    r"affiliations?(?:\s+(?:sequence|order|correction|update))?|"
    r"author\s+(?:list|order|name|sequence|details)|"
    r"corresponding\s+author|orcid|acknowledgements?|acknowledgments?|"
    r"funding|grant\s+(?:number|id)|email\s+address|spelling|"
    r"typographical|author\s+contribution|conflict\s+of\s+interest|"
    r"competing\s+interest|copyright|licen[cs]e|open\s+access|"
    r"minor\s+formatting|doi\s+typo|broken\s+(?:url|link)|"
    r"typo\s+in\s+(?:author|affiliation|title|name|acknowledg\w*)"
    r")\b",
    re.I,
)

UA = {"User-Agent": "CI4Sci-Skill/0.3 (https://ci4sci.org)"}
FetchFn = Callable[[str, float], tuple[dict[str, Any], dict[str, Any]]]


def extract_ids(text: str) -> tuple[list[str], list[str]]:
    arxivs = sorted({re.sub(r"v\d+$", "", m) for m in ARXIV_RE.findall(text)})
    dois = sorted({m.rstrip(".,;)}]'\"") for m in DOI_RE.findall(text)})
    return arxivs, dois


def _strip_tags(text: str) -> str:
    return re.sub(r"\s+", " ", HTML_TAG_RE.sub(" ", text or "")).strip()


def _is_empty_content(text: str) -> bool:
    stripped = COMMENT_LINE_RE.sub("", text).strip()
    return stripped == ""


def _get_json(url: str, timeout: float = 8.0) -> tuple[dict[str, Any], dict[str, Any]]:
    req = urllib.request.Request(url, headers=UA)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            code = getattr(resp, "status", 200)
            raw = resp.read().decode("utf-8", errors="replace")
            data = json.loads(raw)
            if not isinstance(data, dict):
                return {}, {"status": "failed", "http_status": code, "error": "Non-object JSON response"}
            return data, {"status": "ok", "http_status": code, "error": ""}
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            return {}, {"status": "not_found", "http_status": 404, "error": "HTTP 404"}
        return {}, {"status": "failed", "http_status": exc.code, "error": f"HTTP {exc.code}: {exc.reason}"}
    except TimeoutError as exc:
        return {}, {"status": "timeout", "http_status": None, "error": str(exc) or "timeout"}
    except urllib.error.URLError as exc:
        if isinstance(exc.reason, TimeoutError):
            return {}, {"status": "timeout", "http_status": None, "error": str(exc.reason) or "timeout"}
        return {}, {"status": "failed", "http_status": None, "error": str(exc.reason)}
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        return {}, {"status": "failed", "http_status": None, "error": f"Invalid JSON: {exc}"}


def classify_notice(
    source: str,
    raw_type: str,
    label: str,
    update_doi: str = "",
    scope_text: str = "",
    reviewed_at: str | None = None,
) -> dict[str, Any]:
    """Conservatively classify a publisher/registry notice strictly from available evidence."""
    type_l = (raw_type or "").lower().strip()
    label_s = _strip_tags(label or "")
    scope_s = _strip_tags(scope_text or "")
    combined_meta = f"{type_l} {label_s}"

    if (
        (source == "openalex" and "retract" in type_l)
        or (RETRACT_TYPE_RE.search(type_l) and not NEGATED_RETRACTION_RE.search(scope_s))
        or (RETRACT_TITLE_RE.search(label_s) and not NEGATED_RETRACTION_RE.search(scope_s))
        or (RETRACT_TITLE_RE.search(scope_s) and not NEGATED_RETRACTION_RE.search(scope_s))
    ):
        return {
            "notice_kind": "retraction",
            "priority": "critical",
            "evidence": f"Registry {source} type/title indicates retraction or withdrawal (raw type: '{raw_type or 'n/a'}').",
            "reviewed_at": reviewed_at,
        }

    if CONCERN_RE.search(f"{combined_meta} {scope_s}") and not NEGATED_CONCERN_RE.search(scope_s):
        return {
            "notice_kind": "expression_of_concern",
            "priority": "critical",
            "evidence": f"Registry {source} type/text indicates expression of concern (raw type: '{raw_type or 'n/a'}').",
            "reviewed_at": reviewed_at,
        }

    # Check scope evidence strictly (ignore generic labels like bare "Correction" or "Publisher Correction")
    evidence_parts: list[str] = []
    if label_s and not GENERIC_LABEL_RE.match(label_s):
        evidence_parts.append(label_s)
    if scope_s:
        evidence_parts.append(scope_s)
    scope_blob = " | ".join(evidence_parts)
    # Remove explicit "does not affect results/conclusions" phrases before scientific check
    sci_check_blob = NEGATED_IMPACT_RE.sub(" ", scope_blob)

    # Guard against titles that only say "Correction to: <article title>" matching words like "Figure"
    sci_hits = [m.group(0) for m in SCIENTIFIC_SCOPE_RE.finditer(sci_check_blob)] if scope_s or not AMBIGUOUS_PREFIX_ONLY_RE.match(label_s) else []
    # Also allow explicit scope words directly in a descriptive label (e.g. "Correction: equation (3) sign error")
    if not sci_hits and label_s and not GENERIC_LABEL_RE.match(label_s):
        remainder = AMBIGUOUS_PREFIX_ONLY_RE.sub("", label_s)
        if re.search(r"\b(?:equation|formula|sign\s+error|duplicated?\s+fig|mislabell?ed|table\s+\d|figure\s+\d|units?\s+error|numerical\s+error)\b", remainder, re.I):
            sci_hits = [m.group(0) for m in SCIENTIFIC_SCOPE_RE.finditer(NEGATED_IMPACT_RE.sub(" ", remainder))]

    admin_hits = [m.group(0) for m in ADMIN_SCOPE_RE.finditer(scope_blob)]

    if sci_hits:
        unique_sci = ", ".join(sorted({h.lower() for h in sci_hits})[:4])
        note = f"Scope evidence mentions scientific content ({unique_sci})"
        if admin_hits:
            note += "; administrative terms also present, retained at review priority"
        return {
            "notice_kind": "scientific_correction",
            "priority": "review",
            "evidence": note + f" (source: {source}, raw type: '{raw_type or 'n/a'}').",
            "reviewed_at": reviewed_at,
        }

    if admin_hits:
        unique_admin = ", ".join(sorted({h.lower() for h in admin_hits})[:4])
        return {
            "notice_kind": "administrative_correction",
            "priority": "informational",
            "evidence": f"Scope evidence indicates administrative/metadata update only ({unique_admin}; source: {source}).",
            "reviewed_at": reviewed_at,
        }

    reason = "no scope text available" if not scope_blob else "update title/text is ambiguous without scope evidence"
    return {
        "notice_kind": "unknown",
        "priority": "unclassified",
        "evidence": f"Manual check required: {reason} (source: {source}, raw type: '{raw_type or 'n/a'}').",
        "reviewed_at": reviewed_at,
    }


def _new_registry_tracker() -> dict[str, dict[str, Any]]:
    return {
        name: {"ok": 0, "not_found": 0, "timeout": 0, "failed": 0, "truncated": 0, "errors": []}
        for name in ("crossref_parent", "crossref_updates_filter", "crossref_notice_metadata", "openalex")
    }


def _record_meta(tracker: dict[str, dict[str, Any]], key: str, doi: str, meta: dict[str, Any]) -> None:
    st = meta.get("status", "failed")
    bucket = tracker[key]
    if st in ("ok", "not_found", "timeout", "failed"):
        bucket[st] += 1
    else:
        bucket["failed"] += 1
    if st in ("timeout", "failed") and len(bucket["errors"]) < 20:
        bucket["errors"].append(f"{doi}: {meta.get('error') or st}")


def _extract_display(msg: dict[str, Any], doi: str) -> str:
    title = ((msg.get("title") or [""])[0] or "").strip()
    authors = msg.get("author") or []
    lead = (authors[0].get("family") + " et al.") if authors and authors[0].get("family") else ""
    yr_parts = ((msg.get("published") or msg.get("issued") or {}).get("date-parts") or [[""]])[0]
    yr = str(yr_parts[0]) if yr_parts else ""
    return f"{lead} ({yr}) — {title}" if (lead and title) else (title or f"DOI:{doi}")


def _dedupe_notices(raw_notices: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], bool]:
    """Deduplicate identical (update_doi, notice_kind) pairs while preserving distinct notices
    and conflicting classifications across registries."""
    deduped: list[dict[str, Any]] = []
    by_pair: dict[tuple[str, str], dict[str, Any]] = {}
    kinds_by_doi: dict[str, set[str]] = {}
    disagreement = False

    for n in raw_notices:
        udoi = (n.get("update_doi") or "").strip().lower()
        nkind = str(n.get("notice_kind") or "unknown")
        pair = (udoi, nkind)
        if udoi and pair in by_pair:
            existing = by_pair[pair]
            also = existing.setdefault("also_reported_by", [])
            src = n["source"]
            if src != existing["source"] and src not in also:
                also.append(src)
            continue
        rec = dict(n)
        deduped.append(rec)
        if udoi:
            by_pair[pair] = rec
            kinds_by_doi.setdefault(udoi, set()).add(nkind)
            if len(kinds_by_doi[udoi]) > 1:
                disagreement = True

    return deduped, disagreement


def check_live_updates(
    doi: str,
    tracker: dict[str, dict[str, Any]] | None = None,
    fetcher: FetchFn = _get_json,
    max_notice_lookups: int = 5,
    timeout: float = 8.0,
) -> tuple[list[dict[str, Any]], str, bool]:
    if tracker is None:
        tracker = _new_registry_tracker()
    candidates: list[dict[str, Any]] = []
    qdoi = urllib.parse.quote(doi, safe="")

    # 1. Crossref parent work (updated-by & relation)
    parent_data, parent_meta = fetcher(f"https://api.crossref.org/works/{qdoi}", timeout)
    _record_meta(tracker, "crossref_parent", doi, parent_meta)
    msg = parent_data.get("message", {}) if isinstance(parent_data.get("message"), dict) else {}
    display = _extract_display(msg, doi)

    for upd in msg.get("updated-by") or []:
        u_type = str(upd.get("type") or "").lower()
        u_doi = str(upd.get("DOI") or "").strip()
        if any(k in u_type for k in ("retract", "errat", "corrig", "correct", "concern", "withdraw")):
            candidates.append({
                "source": "crossref_updated_by",
                "type": u_type,
                "update_doi": u_doi,
                "label": str(upd.get("label") or u_type),
                "scope_text": "",
            })

    rel = msg.get("relation") or {}
    if isinstance(rel, dict):
        for k in ("is-retracted-by", "has-correction", "is-corrected-by", "has-expression-of-concern"):
            for item in rel.get(k) or []:
                u_doi = str(item.get("id") or "").strip()
                candidates.append({
                    "source": "crossref_relation",
                    "type": k,
                    "update_doi": u_doi,
                    "label": k,
                    "scope_text": "",
                })

    # 2. Crossref reverse updates filter (?filter=updates:<doi>)
    rev_data, rev_meta = fetcher(f"https://api.crossref.org/works?filter=updates:{qdoi}&rows=5", timeout)
    _record_meta(tracker, "crossref_updates_filter", doi, rev_meta)
    rev_msg = rev_data.get("message", {}) if isinstance(rev_data.get("message"), dict) else {}
    rev_items = rev_msg.get("items") or []
    total_results = int(rev_msg.get("total-results") or 0)
    if total_results > len(rev_items):
        tracker["crossref_updates_filter"]["truncated"] += 1
    for item in rev_items:
        u_doi = str(item.get("DOI") or "").strip()
        title = str((item.get("title") or [""])[0] or "").strip()
        abstract = str(item.get("abstract") or "").strip()
        if u_doi:
            candidates.append({
                "source": "crossref_updates_filter",
                "type": "update",
                "update_doi": u_doi,
                "label": title[:160] or "Published update",
                "scope_text": _strip_tags(abstract),
            })

    # 3. Enrich distinct update DOIs lacking scope_text with Crossref update notice metadata (capped)
    notice_cache: dict[str, tuple[str, str]] = {}
    unique_lookup_dois = sorted({
        c["update_doi"] for c in candidates
        if c["update_doi"] and c["update_doi"].lower() != doi.lower() and not c["scope_text"]
    })
    if len(unique_lookup_dois) > max_notice_lookups:
        tracker["crossref_notice_metadata"]["truncated"] += 1
    for u_doi in unique_lookup_dois[:max_notice_lookups]:
        qu = urllib.parse.quote(u_doi, safe="")
        ndata, nmeta = fetcher(f"https://api.crossref.org/works/{qu}", timeout)
        _record_meta(tracker, "crossref_notice_metadata", u_doi, nmeta)
        nmsg = ndata.get("message", {}) if isinstance(ndata.get("message"), dict) else {}
        ntitle = _strip_tags(str((nmsg.get("title") or [""])[0] or ""))
        nabstract = _strip_tags(str(nmsg.get("abstract") or ""))
        notice_cache[u_doi.lower()] = (ntitle, nabstract)

    # 4. OpenAlex retraction status (includes Retraction Watch)
    oa_data, oa_meta = fetcher(
        f"https://api.openalex.org/works/https://doi.org/{qdoi}?select=doi,is_retracted",
        timeout,
    )
    _record_meta(tracker, "openalex", doi, oa_meta)
    oa_retracted = oa_data.get("is_retracted")
    if oa_retracted is True:
        candidates.append({
            "source": "openalex",
            "type": "retraction",
            "update_doi": doi,
            "label": "Marked is_retracted=true in OpenAlex / Retraction Watch",
            "scope_text": "",
        })

    # Classify every candidate notice conservatively
    classified: list[dict[str, Any]] = []
    for c in candidates:
        u_doi = c["update_doi"]
        scope_text = c["scope_text"]
        label = c["label"]
        if u_doi.lower() in notice_cache:
            ntitle, nabstract = notice_cache[u_doi.lower()]
            if ntitle and GENERIC_LABEL_RE.match(label):
                label = ntitle[:160]
            if nabstract:
                scope_text = f"{ntitle}. {nabstract}".strip() if ntitle else nabstract
            elif ntitle and not scope_text:
                scope_text = ntitle
        cls = classify_notice(
            source=c["source"],
            raw_type=c["type"],
            label=label,
            update_doi=u_doi,
            scope_text=scope_text,
            reviewed_at=None,
        )
        classified.append({
            "source": c["source"],
            "type": c["type"],
            "update_doi": u_doi,
            "label": label,
            "notice_kind": cls["notice_kind"],
            "priority": cls["priority"],
            "evidence": cls["evidence"],
            "reviewed_at": cls["reviewed_at"],
        })

    deduped, disagreement = _dedupe_notices(classified)

    # Detect cross-registry retraction disagreement explicitly
    cr_has_retraction = any(
        n["source"].startswith("crossref") and n["notice_kind"] == "retraction" for n in deduped
    )
    if oa_retracted is True and parent_meta.get("status") == "ok" and not cr_has_retraction:
        disagreement = True
    elif oa_retracted is False and cr_has_retraction:
        disagreement = True

    return deduped, display, disagreement


def load_firewall(firewall_path: Path) -> tuple[dict[str, dict[str, Any]], dict[str, dict[str, Any]], dict[str, int]]:
    if not firewall_path.exists():
        raise FileNotFoundError(f"Firewall index not found: {firewall_path}")
    if not firewall_path.is_file():
        raise ValueError(f"Firewall index path is not a file: {firewall_path}")
    try:
        fw = json.loads(firewall_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise ValueError(f"Unreadable firewall index {firewall_path}: {exc}") from exc
    if not isinstance(fw, dict) or not isinstance(fw.get("papers"), list):
        raise ValueError(f"Invalid firewall index schema in {firewall_path}: expected object with 'papers' list")

    fw_by_arxiv: dict[str, dict[str, Any]] = {}
    fw_by_doi: dict[str, dict[str, Any]] = {}
    anonymized = 0
    admitted = 0
    flaggable = 0
    for p in fw["papers"]:
        if not isinstance(p, dict):
            continue
        if p.get("anonymized"):
            anonymized += 1
            continue
        if p.get("lane") == "clean_audited":
            admitted += 1
        else:
            flaggable += 1
        key = str(p.get("key") or "")
        if key:
            fw_by_arxiv[key] = p
        if p.get("doi"):
            fw_by_doi[str(p["doi"]).lower()] = p

    stats = {
        "total_records": len(fw["papers"]),
        "anonymized_records": anonymized,
        "named_admitted_records": admitted,
        "flaggable_records": flaggable,
    }
    return fw_by_arxiv, fw_by_doi, stats


def scan_references(
    files: list[Path],
    firewall_path: Path | None,
    live_crossref: bool = False,
    fetcher: FetchFn = _get_json,
    sleep_sec: float = 0.25,
    max_notice_lookups: int = 5,
    timeout: float = 8.0,
) -> dict[str, Any]:
    missing: list[str] = []
    scanned: list[str] = []
    chunks: list[str] = []
    for p in files:
        if not p.exists():
            missing.append(f"{p} (missing)")
            continue
        if not p.is_file():
            missing.append(f"{p} (not a regular file)")
            continue
        try:
            chunks.append(p.read_text(encoding="utf-8", errors="replace"))
            scanned.append(str(p))
        except OSError as exc:
            missing.append(f"{p} ({exc})")

    if missing:
        raise FileNotFoundError("Missing or unreadable input file(s): " + "; ".join(missing))

    if firewall_path is not None:
        fw_by_arxiv, fw_by_doi, fw_stats = load_firewall(firewall_path)
    else:
        fw_by_arxiv, fw_by_doi = {}, {}
        fw_stats = {
            "total_records": 0,
            "anonymized_records": 0,
            "named_admitted_records": 0,
            "flaggable_records": 0,
        }

    blob = "\n".join(chunks)
    arxivs, dois = extract_ids(blob)
    bib_entries = len(BIB_ENTRY_RE.findall(blob))
    cite_cmds = len(CITE_CMD_RE.findall(blob))
    warnings: list[str] = []

    merged: dict[str, dict[str, Any]] = {}

    def _add_fw_hit(p: dict[str, Any], matched_id: str) -> None:
        pk = str(p.get("key") or matched_id)
        if pk not in merged:
            merged[pk] = {
                "paper_key": pk,
                "matched_ids": [],
                "sources": ["ci4sci_firewall"],
                "lane": p["lane"],
                "display_id": p["display_id"],
                "erratum_doi": p.get("erratum_doi") or "",
                "errors": [e["statement"] for e in p.get("errors", [])],
                "registry_disagreement": False,
                "live_updates": [],
            }
        if matched_id not in merged[pk]["matched_ids"]:
            merged[pk]["matched_ids"].append(matched_id)

    for ax in arxivs:
        if ax in fw_by_arxiv and fw_by_arxiv[ax]["lane"] != "clean_audited":
            _add_fw_hit(fw_by_arxiv[ax], f"arXiv:{ax}")

    tracker = _new_registry_tracker()
    for d in dois:
        dl = d.lower()
        p = fw_by_doi.get(dl)
        if p and p["lane"] != "clean_audited":
            _add_fw_hit(p, f"DOI:{d}")
        if live_crossref:
            if sleep_sec > 0:
                time.sleep(sleep_sec)
            upds, live_display, disagreement = check_live_updates(
                d,
                tracker=tracker,
                fetcher=fetcher,
                max_notice_lookups=max_notice_lookups,
                timeout=timeout,
            )
            if upds:
                pk = str(p["key"]) if (p and str(p["key"]) in merged) else f"doi:{dl}"
                if pk not in merged:
                    merged[pk] = {
                        "paper_key": pk,
                        "matched_ids": [f"DOI:{d}"],
                        "sources": [],
                        "lane": "LIVE_REGISTRY_UPDATE",
                        "display_id": live_display,
                        "erratum_doi": upds[0].get("update_doi", ""),
                        "errors": [],
                        "registry_disagreement": False,
                        "live_updates": [],
                    }
                if "live_registry" not in merged[pk]["sources"]:
                    merged[pk]["sources"].append("live_registry")
                merged[pk]["live_updates"].extend(upds)
                if disagreement:
                    merged[pk]["registry_disagreement"] = True
                    warnings.append(f"Registry disagreement detected for DOI:{d}; review all attached notices.")

    # Coverage and completeness determination
    is_empty = _is_empty_content(blob)
    if is_empty:
        coverage = "empty_input"
        scan_status = "unchecked"
        warnings.append("Input file(s) contained no non-comment content; zero references were checked.")
    elif not arxivs and not dois:
        scan_status = "unchecked"
        if bib_entries > 0 or cite_cmds > 0:
            coverage = "unchecked_no_identifiers_in_bibliography"
            warnings.append(
                f"Detected {bib_entries} bibliography entries and {cite_cmds} cite commands, "
                "but 0 DOIs and 0 arXiv IDs were extracted; references are UNCHECKED, not clean."
            )
        else:
            coverage = "unchecked_no_identifiers"
            warnings.append("0 DOIs and 0 arXiv IDs extracted from input; references are UNCHECKED, not clean.")
    else:
        coverage = "identifiers_checked"
        scan_status = "complete"

    if live_crossref:
        reg_status: dict[str, Any] = tracker
        has_reg_issue = any(
            b["timeout"] > 0 or b["failed"] > 0 or b["truncated"] > 0
            for b in tracker.values()
        )
        if has_reg_issue and coverage == "identifiers_checked":
            scan_status = "partial"
            warnings.append("One or more live registry lookups timed out, failed, or were truncated; coverage is partial.")
    else:
        reg_status = {k: {"status": "skipped_offline"} for k in tracker}

    by_kind: Counter[str] = Counter()
    by_priority: Counter[str] = Counter()
    for ref in merged.values():
        for n in ref["live_updates"]:
            by_kind[n["notice_kind"]] += 1
            by_priority[n["priority"]] += 1

    notes: list[str] = []
    if not live_crossref and firewall_path is not None:
        notes.append(
            f"Offline mode checked bundled snapshot only ({fw_stats['flaggable_records']} flaggable, "
            f"{fw_stats['named_admitted_records']} admitted, {fw_stats['anonymized_records']} anonymized records)."
        )

    return {
        "schema_version": SCHEMA_VERSION,
        "mode": "live" if live_crossref else "offline",
        "scan_status": scan_status,
        "coverage": coverage,
        "scanned_files": scanned,
        "missing_files": [],
        "arxiv_ids_found": len(arxivs),
        "dois_found": len(dois),
        "bib_entries_detected": bib_entries,
        "cite_commands_detected": cite_cmds,
        "firewall_stats": fw_stats,
        "registry_status": reg_status,
        "notice_summary": {"by_kind": dict(by_kind), "by_priority": dict(by_priority)},
        "warnings": warnings,
        "notes": notes,
        "flagged_references": list(merged.values()),
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="CI4Sci Upstream Citation Firewall")
    ap.add_argument("files", nargs="+", type=Path, help=".tex, .bib, or .md files to scan")
    ap.add_argument(
        "--firewall",
        type=Path,
        default=Path(__file__).resolve().parent.parent / "explorer/firewall_public.json",
    )
    ap.add_argument("--skip-local-firewall", action="store_true", help="Skip bundled local firewall index")
    ap.add_argument("--live-crossref", action="store_true", help="Query Crossref + OpenAlex APIs for notices")
    ap.add_argument("--strict", action="store_true", help="Exit 1 if scan_status is 'partial' or 'unchecked'")
    ap.add_argument("--json-out", type=Path, default=None)
    args = ap.parse_args(argv)

    fw_path = None if args.skip_local_firewall else args.firewall
    try:
        report = scan_references(
            files=args.files,
            firewall_path=fw_path,
            live_crossref=args.live_crossref,
        )
    except (FileNotFoundError, ValueError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2

    if report["warnings"]:
        for w in report["warnings"]:
            print(f"WARNING: {w}", file=sys.stderr)

    rendered = json.dumps(report, indent=2)
    if args.json_out:
        args.json_out.write_text(rendered, encoding="utf-8")
    print(rendered)

    if args.strict and report["scan_status"] != "complete":
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
