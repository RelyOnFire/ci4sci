#!/usr/bin/env python3
"""Render a local, self-contained CI4Sci (Where / Why / How) diagnostic HTML report from a JSON audit file.
Runs locally on the author's machine — validates input schema so incomplete or malformed JSON
is never rendered as a clean audit."""
from __future__ import annotations

import argparse
import html
import json
import sys
from pathlib import Path
from typing import Any

TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>CI4Sci Local Diagnostic Report</title>
<style>
  :root {
    --bg: #f8fafc; --card: #ffffff; --border: #e2e8f0; --text: #0f172a; --muted: #475569;
    --tier-a: #dc2626; --tier-a-bg: #fef2f2; --tier-b: #b45309; --tier-b-bg: #fffbeb;
    --where-bg: #eff6ff; --why-bg: #fefce8; --how-bg: #ecfdf5;
    --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    --sans: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font-family: var(--sans); font-size: 15px; line-height: 1.55; }
  .wrap { max-width: 960px; margin: 0 auto; padding: 28px 20px 64px; }
  header { border-bottom: 1px solid var(--border); padding-bottom: 16px; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
  h1 { margin: 0 0 6px; font-size: 24px; letter-spacing: -0.02em; }
  .muted { color: var(--muted); }
  .small { font-size: 13px; }
  .mono { font-family: var(--mono); }
  .pills { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 18px; }
  .pill { padding: 4px 10px; border-radius: 999px; font-family: var(--mono); font-size: 12px; font-weight: 600; border: 1px solid var(--border); background: var(--card); }
  .pill.a { color: var(--tier-a); background: var(--tier-a-bg); border-color: #fecaca; }
  .pill.b { color: var(--tier-b); background: var(--tier-b-bg); border-color: #fde68a; }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 18px 20px; margin-bottom: 16px; box-shadow: 0 1px 2px rgba(15,23,42,.04); }
  .card.warn { background: var(--tier-b-bg); border-color: #fcd34d; }
  .card-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
  .box { border-radius: 8px; padding: 11px 14px; margin-bottom: 10px; border-left: 3px solid transparent; }
  .box.where { background: var(--where-bg); border-left-color: #3b82f6; }
  .box.why { background: var(--why-bg); border-left-color: #eab308; }
  .box.how { background: var(--how-bg); border-left-color: #10b981; }
  .box-lbl { font-family: var(--mono); font-size: 11px; font-weight: 700; letter-spacing: 0.04em; color: var(--muted); margin-bottom: 4px; text-transform: uppercase; }
  pre { margin: 8px 0 0; padding: 10px 12px; background: #0f172a; color: #e2e8f0; border-radius: 6px; overflow-x: auto; font-family: var(--mono); font-size: 12.5px; }
  .vote-bar { display: flex; gap: 8px; align-items: center; }
  .vbtn { border: 1px solid var(--border); background: var(--card); border-radius: 8px; padding: 5px 10px; cursor: pointer; font-size: 13px; font-weight: 600; color: var(--muted); }
  .vbtn:hover { background: var(--bg); color: var(--text); }
  .vbtn.active-accept { background: #ecfdf5; color: #059669; border-color: #6ee7b7; }
  .vbtn.active-reject { background: #fef2f2; color: #dc2626; border-color: #fca5a5; }
  .vbtn.active-unsure { background: #fffbeb; color: #b45309; border-color: #fcd34d; }
  .export-btn { background: #0f172a; color: #fff; border: none; border-radius: 8px; padding: 9px 14px; font-weight: 600; cursor: pointer; font-size: 13px; }
  .export-btn:hover { background: #1e293b; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1 id="docTitle">CI4Sci Local Diagnostic Report</h1>
      <div class="muted small" id="docSub"></div>
    </div>
    <button class="export-btn" id="btnExport">Export Author Ratings (JSON)</button>
  </header>
  <div class="pills" id="summaryPills"></div>
  <div id="statusBanner">__STATUS_BANNER__</div>
  <div id="findingsRoot"></div>
</div>
<script id="audit-data" type="application/json">__JSON__</script>
<script>
const REPORT = JSON.parse(document.getElementById("audit-data").textContent);
const RATINGS = {};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

document.getElementById("docTitle").textContent = REPORT.title || "CI4Sci Local Diagnostic Report";
document.getElementById("docSub").textContent = (REPORT.manuscript ? "Manuscript: " + REPORT.manuscript + " · " : "") + "Rendered locally in your browser.";

const items = Array.isArray(REPORT.findings) ? REPORT.findings : null;
const scanStatus = REPORT.scan_status || "complete";
const warnings = Array.isArray(REPORT.warnings) ? REPORT.warnings : [];

if (!document.getElementById("statusBanner").innerHTML.trim() && (scanStatus !== "complete" || warnings.length)) {
  const warnLines = warnings.length
    ? `<ul class="small" style="margin:6px 0 0;padding-left:18px">${warnings.map(w => `<li>${esc(w)}</li>`).join("")}</ul>`
    : "";
  document.getElementById("statusBanner").innerHTML =
    `<div class="card warn"><strong>Incomplete / Unchecked (${esc(scanStatus)}):</strong> Do not interpret zero findings as a clean audit.${warnLines}</div>`;
}

const root = document.getElementById("findingsRoot");
if (!items) {
  root.innerHTML = `<div class="card warn"><strong>Invalid report schema:</strong> Missing findings list.</div>`;
} else {
  const nA = items.filter(x => (x.tier || "A") === "A").length;
  const nB = items.filter(x => x.tier === "B").length;
  document.getElementById("summaryPills").innerHTML = `
    <span class="pill a">Tier-A Hard Blocks: ${nA}</span>
    <span class="pill b">Tier-B Caveats: ${nB}</span>
    <span class="pill">Total Findings: ${items.length}</span>
    <span class="pill">Status: ${esc(scanStatus)}</span>
  `;

  function setVote(id, val, btn) {
    RATINGS[id] = val;
    const bar = btn.parentElement;
    bar.querySelectorAll(".vbtn").forEach(b => { b.className = "vbtn"; b.setAttribute("aria-pressed", "false"); });
    btn.className = "vbtn active-" + val;
    btn.setAttribute("aria-pressed", "true");
  }
  window.setVote = setVote;

  if (!items.length) {
    if (scanStatus === "complete") {
      root.innerHTML = `<div class="card"><strong>No findings recorded:</strong> Zero Tier-A or Tier-B issues are listed in this completed findings document. This does not rule out errors outside automated checks.</div>`;
    } else {
      root.innerHTML = `<div class="card warn"><strong>No findings displayed:</strong> Audit status is <code>${esc(scanStatus)}</code>; coverage was incomplete.</div>`;
    }
  } else {
    root.innerHTML = items.map((f, i) => {
      const fid = f.id || ("F" + (i + 1));
      const isA = (f.tier || "A") === "A";
      return `
        <div class="card">
          <div class="card-top">
            <div>
              <span class="pill ${isA ? "a" : "b"}">Tier-${esc(f.tier || "A")} · ${esc(f.severity || "moderate")}</span>
              <strong style="margin-left:8px;font-size:16px">${esc(f.title || fid)}</strong>
            </div>
            <div class="vote-bar" role="group" aria-label="Rate finding ${esc(fid)}">
              <button class="vbtn" type="button" aria-pressed="false" onclick="setVote('${esc(fid)}','accept',this)">&#10003; Accept</button>
              <button class="vbtn" type="button" aria-pressed="false" onclick="setVote('${esc(fid)}','unsure',this)">? Unsure</button>
              <button class="vbtn" type="button" aria-pressed="false" onclick="setVote('${esc(fid)}','reject',this)">&#10007; Reject</button>
            </div>
          </div>
          <div class="box where">
            <div class="box-lbl">Where &middot; ${esc(f.location || "Manuscript")}</div>
            <div class="mono small">${esc(f.quote || "-")}</div>
          </div>
          <div class="box why">
            <div class="box-lbl">Why (First-Principles Verification)</div>
            <div>${esc(f.why || f.reasoning || "-")}</div>
            ${f.sympy_output ? `<pre>${esc(f.sympy_output)}</pre>` : ""}
          </div>
          <div class="box how">
            <div class="box-lbl">How (Suggested Fix)</div>
            <div>${esc(f.how || f.corrected || "-")}</div>
          </div>
        </div>
      `;
    }).join("");
  }
}

document.getElementById("btnExport").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ manuscript: REPORT.manuscript, scan_status: scanStatus, ratings: RATINGS }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "ci4sci_author_ratings.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
</script>
</body>
</html>
"""


def _build_status_banner(data: dict[str, Any]) -> str:
    scan_status = str(data.get("scan_status") or "complete")
    raw_warnings = data.get("warnings")
    warnings = raw_warnings if isinstance(raw_warnings, list) else []
    if scan_status == "complete" and not warnings:
        return ""
    warn_lines = ""
    if warnings:
        lis = "".join(f"<li>{html.escape(str(w))}</li>" for w in warnings)
        warn_lines = f'<ul class="small" style="margin:6px 0 0;padding-left:18px">{lis}</ul>'
    return (
        f'<div class="card warn"><strong>Incomplete / Unchecked ({html.escape(scan_status)}):</strong> '
        f'Do not interpret zero findings as a clean audit.{warn_lines}</div>'
    )


def validate_findings_doc(data: Any) -> dict[str, Any]:
    if not isinstance(data, dict):
        raise ValueError("Expected top-level JSON object with a 'findings' list.")
    if "findings" not in data:
        hint = " (looks like check_refs.py output with 'flagged_references')" if "flagged_references" in data else ""
        raise ValueError(f"Missing required 'findings' key{hint}; refusing to render a clean report.")
    if not isinstance(data["findings"], list):
        raise ValueError("'findings' must be a JSON list.")
    for idx, item in enumerate(data["findings"]):
        if not isinstance(item, dict):
            raise ValueError(f"findings[{idx}] must be a JSON object.")
    return data


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Render local CI4Sci (Where/Why/How) HTML report.")
    ap.add_argument("input_json", type=Path, help="JSON file containing {title, manuscript, findings:[...]}")
    ap.add_argument("-o", "--out", type=Path, default=Path("ci4sci_report.html"))
    args = ap.parse_args(argv)

    if not args.input_json.exists() or not args.input_json.is_file():
        print(f"ERROR: Input JSON not found or not a file: {args.input_json}", file=sys.stderr)
        return 2
    try:
        data = json.loads(args.input_json.read_text(encoding="utf-8"))
        validate_findings_doc(data)
    except (OSError, json.JSONDecodeError, UnicodeDecodeError, ValueError) as exc:
        print(f"ERROR: Invalid audit JSON ({args.input_json}): {exc}", file=sys.stderr)
        return 2

    safe_json = json.dumps(data, indent=2).replace("</", "<\\/")
    banner_html = _build_status_banner(data)
    out_html = TEMPLATE.replace("__STATUS_BANNER__", banner_html).replace("__JSON__", safe_json)
    args.out.write_text(out_html, encoding="utf-8")
    print(f"Wrote local diagnostic report: {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
