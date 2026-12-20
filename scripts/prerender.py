#!/usr/bin/env python3
"""Static HTML pre-renderer for Portfolio/index.html.

Injects full semantic HTML from data/pipelines.json into index.html so
non-JS crawlers, ATS parsers, and link previewers index every credential,
case study, pipeline workflow, and GIAB hap.py benchmark metric without JS.
"""

from __future__ import annotations

import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "pipelines.json"
INDEX_PATH = ROOT / "index.html"


def e(val: object) -> str:
    return html.escape("" if val is None else str(val), quote=True)


def render_jsonld(data: dict) -> str:
    p = data["profile"]
    payload = {
        "@context": "https://schema.org",
        "@type": "Person",
        "name": p["name"],
        "jobTitle": p["title"],
        "description": p["about"],
        "url": "https://s-sethupathy.github.io/Portfolio/",
        "email": p["email"],
        "sameAs": [p["github"]],
        "knowsAbout": [
            "Nextflow DSL2",
            "Clinical Genomics",
            "Whole Exome Sequencing (WES)",
            "Whole Genome Sequencing (WGS)",
            "Variant Calling",
            "hap.py GIAB Benchmarking",
            "Apptainer / Docker",
            "Python",
            "FastAPI",
        ],
    }
    return '<script type="application/ld+json">\n' + json.dumps(payload, indent=2, ensure_ascii=False) + "\n</script>"


def render_highlights(data: dict) -> str:
    return "\n".join(
        f'<div class="py-2 sm:py-3 sm:pr-4">'
        f'<div class="text-xl sm:text-2xl font-semibold tracking-tight">{e(h["value"])}</div>'
        f'<div class="text-xs text-muted mt-0.5">{e(h["label"])}</div>'
        f"</div>"
        for h in data.get("highlights", [])
    )


def render_giab_validation(data: dict) -> str:
    val = data.get("giabValidation")
    if not val:
        return (
            '<div class="surface rounded-lg p-5 text-sm text-secondary">'
            "GIAB HG002 hap.py benchmark pending publication."
            "</div>"
        )
    rows_html = "\n".join(
        f"<tr>"
        f"<td class=\"py-2 px-3 font-medium\">{e(r['type'])}</td>"
        f"<td class=\"py-2 px-3 text-right tabular-nums\">{e(r['truth_total'])}</td>"
        f"<td class=\"py-2 px-3 text-right tabular-nums\">{e(r['tp'])}</td>"
        f"<td class=\"py-2 px-3 text-right tabular-nums\">{e(r['fn'])}</td>"
        f"<td class=\"py-2 px-3 text-right tabular-nums\">{e(r['fp'])}</td>"
        f"<td class=\"py-2 px-3 text-right tabular-nums font-semibold accent-text\">{e(r['recall'])}</td>"
        f"<td class=\"py-2 px-3 text-right tabular-nums font-semibold accent-text\">{e(r['precision'])}</td>"
        f"<td class=\"py-2 px-3 text-right tabular-nums font-semibold\">{e(r['f1'])}</td>"
        f"</tr>"
        for r in val.get("happyMetrics", [])
    )
    trace_rows = "\n".join(
        f"<tr>"
        f"<td class=\"py-1.5 px-3 font-medium\">{e(t['process'])}</td>"
        f"<td class=\"py-1.5 px-3 text-right tabular-nums\">{e(t['realtime'])}</td>"
        f"<td class=\"py-1.5 px-3 text-right tabular-nums\">{e(t['cpu'])}</td>"
        f"<td class=\"py-1.5 px-3 text-right tabular-nums\">{e(t['peak_rss'])}</td>"
        f"</tr>"
        for t in val.get("runtimeTrace", [])
    )
    return (
        f'<div class="grid lg:grid-cols-12 gap-6">'
        f'<div class="lg:col-span-7 min-w-0 surface rounded-lg p-5">'
        f'<div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-hairline">'
        f'<div><h3 class="text-sm font-semibold">{e(val["title"])}</h3>'
        f'<p class="text-xs text-muted mt-0.5">{e(val["dataset"])}</p></div>'
        f'<a href="{e(val["repoUrl"])}" target="_blank" rel="noopener noreferrer" class="btn-secondary px-3 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5"><i class="fab fa-github"></i> Benchmark Repo</a>'
        f'</div>'
        f'<div class="overflow-x-auto mt-3">'
        f'<table class="w-full text-xs border-collapse">'
        f'<thead><tr class="border-b border-hairline text-muted text-left">'
        f'<th class="py-2 px-3">Type</th><th class="py-2 px-3 text-right">Truth</th><th class="py-2 px-3 text-right">TP</th><th class="py-2 px-3 text-right">FN</th><th class="py-2 px-3 text-right">FP</th><th class="py-2 px-3 text-right">Recall</th><th class="py-2 px-3 text-right">Precision</th><th class="py-2 px-3 text-right">F1</th>'
        f'</tr></thead>'
        f'<tbody class="divide-y divide-zinc-200 dark:divide-zinc-800">{rows_html}</tbody>'
        f'</table></div></div>'
        f'<div class="lg:col-span-5 min-w-0 surface rounded-lg p-5">'
        f'<h3 class="text-sm font-semibold pb-3 border-b border-hairline">Nextflow Execution Trace ({e(val.get("totalWallTime", ""))})</h3>'
        f'<div class="overflow-x-auto mt-3">'
        f'<table class="w-full text-xs border-collapse">'
        f'<thead><tr class="border-b border-hairline text-muted text-left">'
        f'<th class="py-1.5 px-3">Process</th><th class="py-1.5 px-3 text-right">Wall</th><th class="py-1.5 px-3 text-right">%CPU</th><th class="py-1.5 px-3 text-right">Peak RSS</th>'
        f'</tr></thead>'
        f'<tbody class="divide-y divide-zinc-200 dark:divide-zinc-800">{trace_rows}</tbody>'
        f'</table></div></div></div>'
    )


def render_case_studies(data: dict) -> str:
    cards = []
    for cs in data.get("caseStudies", []):
        cards.append(
            f'<article class="surface rounded-lg p-5 flex flex-col justify-between">'
            f'<div>'
            f'<div class="text-[11px] uppercase tracking-wider accent-text font-semibold">{e(cs["context"])}</div>'
            f'<h3 class="text-base font-semibold mt-1">{e(cs["title"])}</h3>'
            f'<dl class="mt-3.5 space-y-2.5 text-xs text-secondary leading-relaxed">'
            f'<div><dt class="font-semibold text-[11px] uppercase tracking-wider text-muted">Problem</dt><dd class="mt-0.5">{e(cs["problem"])}</dd></div>'
            f'<div><dt class="font-semibold text-[11px] uppercase tracking-wider text-muted">Architecture</dt><dd class="mt-0.5">{e(cs["architecture"])}</dd></div>'
            f'<div><dt class="font-semibold text-[11px] uppercase tracking-wider text-muted">Trade-offs</dt><dd class="mt-0.5">{e(cs["tradeoffs"])}</dd></div>'
            f'<div><dt class="font-semibold text-[11px] uppercase tracking-wider text-muted">Lessons</dt><dd class="mt-0.5">{e(cs["lessons"])}</dd></div>'
            f'</dl></div></article>'
        )
    return "\n".join(cards)


def render_pipeline_static(data: dict) -> tuple[str, str]:
    pipes = data.get("pipelines", [])
    if not pipes:
        return "", ""
    list_html = []
    for idx, p in enumerate(pipes):
        active = "active" if idx == 0 else ""
        list_html.append(
            f'<button data-pipeline-id="{e(p["id"])}" class="pipeline-item {active} w-full text-left px-4 py-3.5 block">'
            f'<div class="flex items-center justify-between gap-2">'
            f'<span class="text-[11px] text-muted font-medium">{e(p["category"])}</span>'
            f'<span class="text-[11px] accent-text font-medium">{e(p["status"])}</span>'
            f'</div>'
            f'<div class="font-medium text-sm mt-1 leading-snug">{e(p["title"])}</div>'
            f'<div class="text-xs text-muted mt-1 truncate">{e(p["subtitle"])}</div>'
            f"</button>"
        )

    p0 = pipes[0]
    stages = p0.get("stages") or (list(p0["tracks"].values())[0] if p0.get("tracks") else [])
    metrics_html = "".join(
        f'<div><div class="text-base font-semibold">{e(m["value"])}</div><div class="text-xs text-muted">{e(m["label"])}</div></div>'
        for m in p0.get("metrics", [])
    )
    stages_html = "".join(
        f'<div class="stage-btn rounded-md p-3 text-left">'
        f'<div class="flex items-center gap-2"><span class="text-xs font-semibold accent-text tabular-nums">0{e(st["step"])}</span>'
        f'<span class="text-xs font-medium leading-snug">{e(st["name"])}</span></div>'
        f'<div class="text-[11px] text-muted mt-1">{e(st["summary"])}</div>'
        f"</div>"
        for st in stages
    )
    inspector_html = (
        f'<div class="surface rounded-lg p-4 sm:p-6 min-w-0">'
        f'<div class="pb-4 border-b border-hairline">'
        f'<div class="text-xs text-muted"><span class="accent-text font-medium">{e(p0["status"])}</span> / {e(p0["category"])}</div>'
        f'<h3 class="text-lg sm:text-xl font-semibold mt-1">{e(p0["title"])}</h3>'
        f'<p class="text-xs sm:text-sm text-secondary mt-0.5">{e(p0["subtitle"])}</p>'
        f'</div>'
        f'<p class="text-sm text-secondary mt-4">{e(p0["summary"])}</p>'
        f'<div class="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5 py-4 border-y border-hairline">{metrics_html}</div>'
        f'<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-5">{stages_html}</div>'
        f"</div>"
    )
    return "\n".join(list_html), inspector_html


def render_experience_and_edu(data: dict) -> tuple[str, str]:
    exp_blocks = []
    for exp in data.get("experience", []):
        bullets = "".join(f"<li>{e(b)}</li>" for b in exp.get("bullets", []))
        chips = "".join(
            f'<span class="tag-chip text-[11px] px-2 py-0.5 rounded">{e(s)}</span>'
            for s in exp.get("stack", [])
        )
        env_line = (
            f'<div class="text-xs text-secondary mt-0.5">{e(exp["environment"])}</div>'
            if exp.get("environment")
            else ""
        )
        exp_blocks.append(
            f'<div class="py-6 first:pt-0 border-b border-hairline last:border-b-0">'
            f'<div class="grid md:grid-cols-12 gap-4">'
            f'<div class="md:col-span-4">'
            f'<div class="text-xs text-muted">{e(exp["period"])}</div>'
            f'<div class="text-xs text-muted mt-1">{e(exp["type"])} · {e(exp["location"])}</div>'
            f'</div>'
            f'<div class="md:col-span-8">'
            f'<h3 class="text-base font-semibold">{e(exp["role"])}</h3>'
            f'{env_line}'
            f'<ul class="mt-3 space-y-1.5 text-sm text-secondary list-disc pl-4">{bullets}</ul>'
            f'<div class="flex flex-wrap gap-1.5 mt-3.5">{chips}</div>'
            f"</div></div></div>"
        )

    edu_blocks = []
    for ed in data.get("education", []):
        edu_blocks.append(
            f'<div class="surface rounded-lg p-5">'
            f'<div class="text-xs text-muted">{e(ed["period"])} · {e(ed["grade"])}</div>'
            f'<h3 class="text-sm font-semibold mt-1">{e(ed["degree"])}</h3>'
            f'<div class="text-xs text-secondary mt-0.5">{e(ed["institution"])}</div>'
            f'<p class="text-xs text-muted mt-2.5 leading-relaxed">{e(ed["details"])}</p>'
            f"</div>"
        )
    for c in data.get("certifications", []):
        edu_blocks.append(
            f'<div class="surface rounded-lg p-5">'
            f'<div class="text-xs text-muted">Certification · {e(c["issued"])}</div>'
            f'<h3 class="text-sm font-semibold mt-1">{e(c["title"])}</h3>'
            f'<div class="text-xs text-secondary mt-0.5">{e(c["issuer"])} · ID: {e(c["credentialId"])}</div>'
            f'<p class="text-xs text-muted mt-2.5 leading-relaxed">{e(c["details"])}</p>'
            f"</div>"
        )
    return "\n".join(exp_blocks), "\n".join(edu_blocks)


def render_skills(data: dict) -> str:
    return "\n".join(
        f'<div class="surface rounded-lg p-5">'
        f'<h3 class="text-sm font-semibold pb-2.5 border-b border-hairline">{e(g["group"])}</h3>'
        f'<ul class="mt-3 space-y-2 text-xs text-secondary">'
        + "".join(f'<li class="leading-relaxed">{e(it)}</li>' for it in g.get("items", []))
        + "</ul></div>"
        for g in data.get("skills", [])
    )


def render_repos(data: dict) -> str:
    return "\n".join(
        f'<a href="{e(r["url"])}" target="_blank" rel="noopener noreferrer" class="repo-card rounded-lg p-5 flex flex-col justify-between">'
        f'<div><div class="flex items-center justify-between gap-2">'
        f'<span class="font-semibold text-sm">{e(r["name"])}</span>'
        f'<span class="tag-chip text-[11px] px-2 py-0.5 rounded">{e(r.get("language", "Code"))}</span>'
        f'</div><p class="text-xs text-secondary mt-2.5 leading-relaxed">{e(r["description"])}</p></div>'
        f'<div class="flex items-center justify-between mt-4 pt-3 border-t border-hairline text-xs text-muted">'
        f'<span>{e(r.get("visibility", "Public"))}</span><span class="accent-text">github.com &rarr;</span>'
        f"</div></a>"
        for r in data.get("repos", [])
    )


def render_omixhelm_suite(data: dict) -> str:
    suite = data.get("omixhelmSuite") or {}
    if not suite:
        return ""
    mods_html = "\n".join(
        f'<div class="surface rounded-lg p-4 flex flex-col justify-between">'
        f'<div><div class="flex items-center justify-between gap-2">'
        f'<span class="font-semibold text-sm">{e(m["name"])}</span>'
        f'<span class="tag-chip text-[11px] px-2 py-0.5 rounded">{e(m["status"])}</span>'
        f'</div><div class="text-[11px] text-muted mt-1">{e(m["scope"])}</div>'
        f'<p class="text-xs text-secondary mt-2 leading-relaxed">{e(m["summary"])}</p></div>'
        f'<div class="flex flex-wrap gap-3 mt-3 pt-2 border-t border-hairline text-[11px]">'
        f'<a href="{e(m.get("sampleReportUrl", ""))}" target="_blank" rel="noopener noreferrer" class="accent-text font-medium hover:underline">Sample PDF &rarr;</a>'
        f'<a href="{e(m.get("cohortReportUrl", ""))}" target="_blank" rel="noopener noreferrer" class="accent-text font-medium hover:underline">Cohort PDF &rarr;</a>'
        f'</div></div>'
        for m in suite.get("modules", [])
    )
    subs_html = "\n".join(
        f'<article class="surface rounded-lg p-4 flex flex-col justify-between">'
        f'<div><div class="flex items-center justify-between gap-2">'
        f'<code class="text-xs font-semibold accent-text">{e(s["name"])}</code>'
        f'<span class="text-[11px] text-muted mono">{e(s["runtime"])}</span>'
        f'</div>'
        f'<div class="text-xs font-semibold mt-1">{e(s["headline"])}</div>'
        f'<div class="text-[11px] text-muted mt-0.5">{e(s["category"])}</div>'
        f'<p class="text-xs text-secondary mt-2 leading-relaxed">{e(s["summary"])}</p>'
        f'<div class="text-[11px] text-muted mt-2.5 pt-2 border-t border-hairline"><strong>Benchmark:</strong> {e(s["results"])}</div></div>'
        f'<div class="flex items-center justify-between mt-3 pt-2 border-t border-hairline text-[11px]">'
        f'<span class="text-muted">Private Source · Public Report</span>'
        f'<a href="{e(s["artifactUrl"])}" target="_blank" rel="noopener noreferrer" class="accent-text font-medium hover:underline">Validation Report (PDF) &rarr;</a>'
        f'</div></article>'
        for s in suite.get("deeplocusSubmodules", [])
    )
    mo_html = "\n".join(
        f'<article class="surface rounded-lg p-4 flex flex-col justify-between">'
        f'<div><div class="flex items-center justify-between gap-2">'
        f'<code class="text-xs font-semibold accent-text">{e(s["name"])}</code>'
        f'<span class="tag-chip text-[11px] px-2 py-0.5 rounded">{e(s["module"])}</span>'
        f'</div>'
        f'<div class="text-xs font-semibold mt-1">{e(s["headline"])}</div>'
        f'<div class="text-[11px] text-muted mt-0.5">{e(s["category"])}</div>'
        f'<p class="text-xs text-secondary mt-2 leading-relaxed">{e(s["summary"])}</p>'
        f'<div class="text-[11px] text-muted mt-2.5 pt-2 border-t border-hairline"><strong>Validation:</strong> {e(s["results"])}</div></div>'
        f'<div class="flex items-center justify-between mt-3 pt-2 border-t border-hairline text-[11px]">'
        f'<span class="text-muted">Private Source · Public Report</span>'
        f'<a href="{e(s["artifactUrl"])}" target="_blank" rel="noopener noreferrer" class="accent-text font-medium hover:underline">Validation Report (PDF) &rarr;</a>'
        f'</div></article>'
        for s in suite.get("multiOmicsSubmodules", [])
    )
    return (
        f'<div class="surface rounded-lg p-5 mb-6">'
        f'<div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-hairline">'
        f'<div><h3 class="text-base font-semibold">{e(suite.get("name", "OmixHelm"))} Master Orchestrator</h3>'
        f'<p class="text-xs text-muted mt-0.5">{e(suite.get("tagline", ""))}</p></div>'
        f'<div class="flex flex-wrap gap-2">'
        f'<a href="{e(suite.get("sampleReportUrl", ""))}" target="_blank" rel="noopener noreferrer" class="btn-secondary px-3 py-1.5 rounded text-xs font-medium inline-flex items-center gap-1.5"><i class="far fa-file-pdf"></i> GIAB Sample PDF</a>'
        f'<a href="{e(suite.get("cohortReportUrl", ""))}" target="_blank" rel="noopener noreferrer" class="btn-secondary px-3 py-1.5 rounded text-xs font-medium inline-flex items-center gap-1.5"><i class="far fa-file-pdf"></i> Cohort Summary PDF</a>'
        f'</div></div>'
        f'<p class="text-xs sm:text-sm text-secondary mt-3 leading-relaxed">{e(suite.get("description", ""))}</p>'
        f'<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">{mods_html}</div>'
        f'</div>'
        f'<h3 class="text-sm font-semibold mb-3">DeepLocus · 7 Validated Complex-Genomic Engines (Benchmark Results)</h3>'
        f'<div class="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">{subs_html}</div>'
        f'<h3 class="text-sm font-semibold mb-3">Epigenetics, RNA-Seq &amp; Metagenomics · 9 Validated Specialty Engines</h3>'
        f'<div class="grid md:grid-cols-2 lg:grid-cols-3 gap-4">{mo_html}</div>'
    )


def replace_block(src: str, tag: str, content: str) -> str:
    pattern = re.compile(
        rf"(<!-- PRERENDER:{tag}:START -->)(.*?)(<!-- PRERENDER:{tag}:END -->)",
        re.DOTALL,
    )
    if not pattern.search(src):
        raise RuntimeError(f"Missing prerender marker: {tag}")
    return pattern.sub(lambda m: f"{m.group(1)}\n{content}\n{m.group(3)}", src, count=1)


def main() -> None:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    html_src = INDEX_PATH.read_text(encoding="utf-8")

    pipe_list, pipe_insp = render_pipeline_static(data)
    exp_html, edu_html = render_experience_and_edu(data)

    html_src = replace_block(html_src, "JSONLD", render_jsonld(data))
    html_src = replace_block(html_src, "HERO_HIGHLIGHTS", render_highlights(data))
    html_src = replace_block(html_src, "CONFIDENTIALITY", e(data["profile"].get("confidentialityNote", "")))
    html_src = replace_block(html_src, "GIAB_VALIDATION", render_giab_validation(data))
    html_src = replace_block(html_src, "OMIXHELM_SUITE", render_omixhelm_suite(data))
    html_src = replace_block(html_src, "CASE_STUDIES", render_case_studies(data))
    html_src = replace_block(html_src, "PIPELINE_LIST", pipe_list)
    html_src = replace_block(html_src, "PIPELINE_INSPECTOR", pipe_insp)
    html_src = replace_block(html_src, "EXPERIENCE_LIST", exp_html)
    html_src = replace_block(html_src, "EDUCATION_CERTS", edu_html)
    html_src = replace_block(html_src, "SKILLS_GRID", render_skills(data))
    html_src = replace_block(html_src, "REPOS_GRID", render_repos(data))

    INDEX_PATH.write_text(html_src, encoding="utf-8")
    print(f"Pre-rendered {INDEX_PATH} from {DATA_PATH} cleanly.")


if __name__ == "__main__":
    main()
