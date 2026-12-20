const state = {
  data: null,
  activeCategory: 'All',
  searchQuery: '',
  selectedPipelineId: null,
  selectedTrackByPipeline: {},
  selectedStageByPipeline: {},
  activeDb: 'ClinVar'
};

const qs = (sel, root = document) => root.querySelector(sel);
const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function initTheme() {
  const saved = localStorage.getItem('portfolio_theme');
  const html = document.documentElement;
  if (saved === 'dark') {
    html.classList.add('dark');
  } else {
    html.classList.remove('dark');
  }
  updateThemeButton();

  const btn = qs('#theme-toggle');
  if (btn) {
    btn.addEventListener('click', () => {
      html.classList.toggle('dark');
      const isDark = html.classList.contains('dark');
      localStorage.setItem('portfolio_theme', isDark ? 'dark' : 'light');
      updateThemeButton();
    });
  }
}

function updateThemeButton() {
  const icon = qs('#theme-icon');
  const label = qs('#theme-label');
  const isDark = document.documentElement.classList.contains('dark');
  if (icon) icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
  if (label) label.textContent = isDark ? 'Light' : 'Dark';
}

function getStagesForPipeline(pipeline) {
  if (pipeline.tracks) {
    const trackNames = Object.keys(pipeline.tracks);
    const activeTrack = state.selectedTrackByPipeline[pipeline.id] || trackNames[0];
    return {
      trackNames,
      activeTrack,
      stages: pipeline.tracks[activeTrack] || []
    };
  }
  return {
    trackNames: null,
    activeTrack: null,
    stages: pipeline.stages || []
  };
}

function filteredPipelines() {
  if (!state.data) return [];
  const q = state.searchQuery.trim().toLowerCase();
  return state.data.pipelines.filter((p) => {
    const catOk = state.activeCategory === 'All' || p.category === state.activeCategory;
    if (!catOk) return false;
    if (!q) return true;
    const { stages } = getStagesForPipeline(p);
    const hay = [
      p.title,
      p.subtitle,
      p.category,
      p.summary,
      ...(p.tags || []),
      ...stages.flatMap((s) => [s.name, s.summary, ...(s.tools || [])])
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
}

function renderHighlights() {
  const wrap = qs('#hero-highlights');
  if (!wrap || !state.data) return;
  wrap.innerHTML = state.data.highlights
    .map(
      (h) => `
      <div class="py-3 pr-4">
        <div class="text-2xl font-semibold tracking-tight">${esc(h.value)}</div>
        <div class="text-xs text-muted mt-0.5">${esc(h.label)}</div>
      </div>`
    )
    .join('');
}

function renderCategories() {
  const wrap = qs('#pipeline-categories');
  if (!wrap || !state.data) return;
  const cats = ['All', ...new Set(state.data.pipelines.map((p) => p.category))];
  wrap.innerHTML = cats
    .map((c) => {
      const count =
        c === 'All'
          ? state.data.pipelines.length
          : state.data.pipelines.filter((p) => p.category === c).length;
      const active = state.activeCategory === c ? 'active' : '';
      return `<button data-cat="${esc(c)}" class="filter-tab ${active} px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5">
        <span>${esc(c)}</span>
        <span class="tabular-nums opacity-70">${count}</span>
      </button>`;
    })
    .join('');

  qsa('button[data-cat]', wrap).forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeCategory = btn.dataset.cat;
      const list = filteredPipelines();
      if (list.length && !list.some((p) => p.id === state.selectedPipelineId)) {
        state.selectedPipelineId = list[0].id;
      }
      renderCategories();
      renderPipelineGridAndInspector();
    });
  });
}

function renderPipelineGridAndInspector() {
  const listWrap = qs('#pipeline-list');
  const inspectorWrap = qs('#pipeline-inspector');
  const countEl = qs('#pipeline-count');
  if (!listWrap || !inspectorWrap) return;

  const list = filteredPipelines();
  if (countEl) {
    countEl.textContent = `${list.length} of ${state.data.pipelines.length} workflows`;
  }

  if (!list.length) {
    listWrap.innerHTML = `
      <div class="p-6 text-center">
        <p class="text-sm text-secondary">No pipelines match "<span class="font-medium">${esc(state.searchQuery)}</span>".</p>
        <button id="clear-filter-btn" class="mt-3 px-3 py-1.5 rounded-md btn-secondary text-xs">Reset filters</button>
      </div>`;
    inspectorWrap.innerHTML = `
      <div class="surface rounded-lg p-8 text-center text-sm text-muted">
        Select a pipeline from the index to inspect stages, tools, inputs, and outputs.
      </div>`;
    const resetBtn = qs('#clear-filter-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        state.activeCategory = 'All';
        state.searchQuery = '';
        const input = qs('#pipeline-search');
        if (input) input.value = '';
        renderCategories();
        renderPipelineGridAndInspector();
      });
    }
    return;
  }

  if (!list.some((p) => p.id === state.selectedPipelineId)) {
    state.selectedPipelineId = list[0].id;
  }

  listWrap.innerHTML = list
    .map((p) => {
      const selected = p.id === state.selectedPipelineId ? 'active' : '';
      return `
      <button data-pipeline-id="${esc(p.id)}" class="pipeline-item ${selected} w-full text-left px-4 py-3.5 block">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] text-muted font-medium">${esc(p.category)}</span>
          <span class="text-[11px] accent-text font-medium">${esc(p.status)}</span>
        </div>
        <div class="font-medium text-sm mt-1 leading-snug">${esc(p.title)}</div>
        <div class="text-xs text-muted mt-1 truncate">${esc(p.subtitle)}</div>
      </button>`;
    })
    .join('');

  qsa('button[data-pipeline-id]', listWrap).forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedPipelineId = btn.dataset.pipelineId;
      renderPipelineGridAndInspector();
      if (window.innerWidth < 1024) {
        const target = qs('#pipeline-inspector');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  const active = list.find((p) => p.id === state.selectedPipelineId) || list[0];
  renderInspector(active, inspectorWrap);
}

function renderInspector(pipeline, container) {
  const { trackNames, activeTrack, stages } = getStagesForPipeline(pipeline);
  const stageIdx = Math.min(
    state.selectedStageByPipeline[pipeline.id] || 0,
    Math.max(stages.length - 1, 0)
  );
  const activeStage = stages[stageIdx];

  container.innerHTML = `
    <div class="surface rounded-lg p-4 sm:p-6 min-w-0">
      <div class="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-hairline">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span class="accent-text font-medium">${esc(pipeline.status)}</span>
            <span>/</span>
            <span>${esc(pipeline.category)}</span>
            ${pipeline.badge ? `<span>·</span><span>${esc(pipeline.badge)}</span>` : ''}
          </div>
          <h3 class="text-lg sm:text-xl font-semibold mt-1.5 tracking-tight break-words">${esc(pipeline.title)}</h3>
          <p class="text-xs sm:text-sm text-secondary mt-0.5">${esc(pipeline.subtitle)}</p>
        </div>
        ${
          pipeline.repoUrl
            ? `<a href="${esc(pipeline.repoUrl)}" target="_blank" rel="noopener noreferrer" class="btn-secondary px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5">
                 <i class="fab fa-github"></i> Repository
               </a>`
            : ''
        }
      </div>

      <p class="text-sm text-secondary mt-4 leading-relaxed">${esc(pipeline.summary)}</p>

      ${
        pipeline.metrics && pipeline.metrics.length
          ? `<div class="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5 py-4 border-y border-hairline">
              ${pipeline.metrics
                .map(
                  (m) => `
                <div>
                  <div class="text-base font-semibold">${esc(m.value)}</div>
                  <div class="text-xs text-muted">${esc(m.label)}</div>
                </div>`
                )
                .join('')}
            </div>`
          : ''
      }

      ${
        trackNames
          ? `<div class="mt-5">
              <div class="text-xs text-muted uppercase tracking-wider font-medium mb-2">Workflow Track</div>
              <div class="inline-flex flex-wrap gap-1.5 p-1 rounded-md surface-subtle">
                ${trackNames
                  .map(
                    (tn) => `<button data-track="${esc(tn)}" class="filter-tab ${tn === activeTrack ? 'active' : ''} px-3 py-1 rounded text-xs font-medium">${esc(tn)}</button>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }

      <div class="mt-6">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span class="text-xs text-muted uppercase tracking-wider font-medium">Pipeline Stages</span>
          <span class="text-xs text-muted">Click a step to inspect I/O (${stages.length} steps)</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          ${stages
            .map(
              (st, idx) => `
            <button data-stage-idx="${idx}" class="stage-btn ${idx === stageIdx ? 'active' : ''} rounded-md p-3 text-left">
              <div class="flex items-center gap-2">
                <span class="text-xs font-semibold accent-text tabular-nums">0${esc(st.step)}</span>
                <span class="text-xs font-medium leading-snug">${esc(st.name)}</span>
              </div>
              <div class="text-[11px] text-muted mt-1 truncate">${esc((st.tools || []).join(', '))}</div>
            </button>`
            )
            .join('')}
        </div>

        ${
          activeStage
            ? `<div class="mt-4 surface-subtle rounded-md p-4">
                <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-hairline">
                  <h4 class="text-sm font-semibold">
                    <span class="accent-text mr-1.5 tabular-nums">Step ${esc(activeStage.step)}</span>
                    ${esc(activeStage.name)}
                  </h4>
                  <div class="flex flex-wrap gap-1.5">
                    ${(activeStage.tools || [])
                      .map((t) => `<span class="tag-chip text-[11px] px-2 py-0.5 rounded">${esc(t)}</span>`)
                      .join('')}
                  </div>
                </div>
                <p class="text-xs text-secondary mt-2.5 leading-relaxed">${esc(activeStage.summary)}</p>
                <div class="grid sm:grid-cols-2 gap-4 mt-3 pt-3 border-t border-hairline text-xs">
                  <div>
                    <span class="text-[10px] uppercase tracking-wider font-medium text-muted block">Inputs</span>
                    <span class="mt-0.5 block">${esc(activeStage.inputs)}</span>
                  </div>
                  <div>
                    <span class="text-[10px] uppercase tracking-wider font-medium text-muted block">Outputs</span>
                    <span class="mt-0.5 block">${esc(activeStage.outputs)}</span>
                  </div>
                </div>
              </div>`
            : ''
        }
      </div>

      ${
        pipeline.cliExample
          ? `<div class="mt-6">
              <div class="flex items-center justify-between mb-1.5">
                <span class="text-xs text-muted uppercase tracking-wider font-medium">Example Invocation</span>
                <button id="copy-cli-btn" class="text-xs text-secondary hover:underline inline-flex items-center gap-1.5">
                  <i class="far fa-copy"></i> <span>Copy</span>
                </button>
              </div>
              <pre class="cli-box mono text-xs p-3.5 rounded-md overflow-x-auto"><code>${esc(pipeline.cliExample)}</code></pre>
            </div>`
          : ''
      }

      <div class="mt-5 pt-4 border-t border-hairline flex flex-wrap gap-1.5">
        ${(pipeline.tags || [])
          .map((t) => `<span class="tag-chip text-[11px] px-2 py-0.5 rounded">${esc(t)}</span>`)
          .join('')}
      </div>
    </div>`;

  qsa('button[data-track]', container).forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedTrackByPipeline[pipeline.id] = btn.dataset.track;
      state.selectedStageByPipeline[pipeline.id] = 0;
      renderInspector(pipeline, container);
    });
  });

  qsa('button[data-stage-idx]', container).forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedStageByPipeline[pipeline.id] = Number(btn.dataset.stageIdx);
      renderInspector(pipeline, container);
    });
  });

  const copyBtn = qs('#copy-cli-btn', container);
  if (copyBtn && pipeline.cliExample) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pipeline.cliExample);
        const span = qs('span', copyBtn);
        if (span) {
          span.textContent = 'Copied';
          setTimeout(() => (span.textContent = 'Copy'), 1500);
        }
      } catch (_) {}
    });
  }
}

function renderExperienceAndCredentials() {
  const expWrap = qs('#experience-list');
  const eduWrap = qs('#education-certs');
  if (expWrap && state.data.experience) {
    expWrap.innerHTML = state.data.experience
      .map(
        (exp) => `
      <div class="py-6 first:pt-0 border-b border-hairline last:border-b-0">
        <div class="grid md:grid-cols-12 gap-4">
          <div class="md:col-span-4">
            <div class="text-xs mono text-muted">${esc(exp.period)}</div>
            <div class="text-xs text-muted mt-1">${esc(exp.type)} · ${esc(exp.location)}</div>
          </div>
          <div class="md:col-span-8">
            <h3 class="text-base font-semibold">${esc(exp.role)}</h3>
            ${exp.environment ? `<div class="text-xs text-secondary mt-0.5">${esc(exp.environment)}</div>` : ''}
            <ul class="mt-3 space-y-1.5 text-sm text-secondary list-disc pl-4">
              ${exp.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}
            </ul>
            <div class="flex flex-wrap gap-1.5 mt-3.5">
              ${exp.stack.map((s) => `<span class="tag-chip text-[11px] px-2 py-0.5 rounded mono">${esc(s)}</span>`).join('')}
            </div>
          </div>
        </div>
      </div>`
      )
      .join('');
  }

  if (eduWrap) {
    const eduHtml = (state.data.education || [])
      .map(
        (ed) => `
      <div class="surface rounded-lg p-5">
        <div class="text-xs mono text-muted">${esc(ed.period)} · ${esc(ed.grade)}</div>
        <h3 class="text-sm font-semibold mt-1">${esc(ed.degree)}</h3>
        <div class="text-xs text-secondary mt-0.5">${esc(ed.institution)}</div>
        <p class="text-xs text-muted mt-2.5 leading-relaxed">${esc(ed.details)}</p>
      </div>`
      )
      .join('');

    const certHtml = (state.data.certifications || [])
      .map(
        (c) => `
      <div class="surface rounded-lg p-5">
        <div class="text-xs mono text-muted">Certification · ${esc(c.issued)}</div>
        <h3 class="text-sm font-semibold mt-1">${esc(c.title)}</h3>
        <div class="text-xs text-secondary mt-0.5">${esc(c.issuer)} · ID: <span class="mono">${esc(c.credentialId)}</span></div>
        <p class="text-xs text-muted mt-2.5 leading-relaxed">${esc(c.details)}</p>
      </div>`
      )
      .join('');

    eduWrap.innerHTML = eduHtml + certHtml;
  }
}

function renderSkillsAndDatabases() {
  const skillsWrap = qs('#skills-grid');
  if (skillsWrap && state.data.skills) {
    skillsWrap.innerHTML = state.data.skills
      .map(
        (g) => `
      <div class="surface rounded-lg p-5">
        <h3 class="text-sm font-semibold pb-2.5 border-b border-hairline">${esc(g.group)}</h3>
        <ul class="mt-3 space-y-2 text-xs text-secondary">
          ${g.items.map((it) => `<li class="leading-relaxed">${esc(it)}</li>`).join('')}
        </ul>
      </div>`
      )
      .join('');
  }

  renderDatabases();
}

function renderDatabases() {
  const chipsWrap = qs('#db-chips');
  const detailWrap = qs('#db-detail');
  if (!chipsWrap || !detailWrap || !state.data.databases) return;

  chipsWrap.innerHTML = state.data.databases
    .map(
      (d) => `<button data-db="${esc(d.name)}" class="db-btn ${d.name === state.activeDb ? 'active' : ''} px-3 py-1.5 rounded-md text-xs font-medium mono">${esc(d.name)}</button>`
    )
    .join('');

  const cur = state.data.databases.find((d) => d.name === state.activeDb) || state.data.databases[0];
  detailWrap.innerHTML = `
    <div class="text-xs mono font-semibold accent-text">${esc(cur.name)}</div>
    <p class="text-sm text-secondary mt-1">${esc(cur.role)}</p>
  `;

  qsa('button[data-db]', chipsWrap).forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeDb = btn.dataset.db;
      renderDatabases();
    });
  });
}

function renderRepos() {
  const wrap = qs('#repos-grid');
  if (!wrap || !state.data.repos) return;

  const draw = (repos) => {
    wrap.innerHTML = repos
      .map(
        (r) => `
      <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer" class="repo-card rounded-lg p-5 flex flex-col justify-between">
        <div>
          <div class="flex items-center justify-between gap-2">
            <span class="font-semibold text-sm">${esc(r.name)}</span>
            <span class="tag-chip text-[11px] px-2 py-0.5 rounded mono">${esc(r.language || 'Code')}</span>
          </div>
          <p class="text-xs text-secondary mt-2.5 leading-relaxed">${esc(r.description)}</p>
        </div>
        <div class="flex items-center justify-between mt-4 pt-3 border-t border-hairline text-xs text-muted mono">
          <span>${r.stars !== undefined ? `★ ${r.stars}` : esc(r.visibility || 'Public')}</span>
          <span class="accent-text">github.com →</span>
        </div>
      </a>`
      )
      .join('');
  };

  draw(state.data.repos);

  fetch('https://api.github.com/users/s-sethupathy/repos?per_page=30')
    .then((res) => (res.ok ? res.json() : null))
    .then((ghRepos) => {
      if (!Array.isArray(ghRepos)) return;
      const byName = new Map(ghRepos.map((x) => [x.name, x]));
      const merged = state.data.repos.map((r) => {
        const live = byName.get(r.name);
        return live ? { ...r, stars: live.stargazers_count } : r;
      });
      draw(merged);
    })
    .catch(() => {});
}

function initSearchAndShortcuts() {
  const searchInput = qs('#pipeline-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderPipelineGridAndInspector();
    });
  }

  document.addEventListener('keydown', (e) => {
    if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && document.activeElement !== searchInput) {
      e.preventDefault();
      if (searchInput) {
        searchInput.focus();
        searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  });
}

function initMobileMenu() {
  const btn = qs('#mobile-menu-btn');
  const nav = qs('#mobile-nav');
  if (!btn || !nav) return;
  btn.addEventListener('click', () => {
    const isHidden = nav.classList.contains('hidden');
    nav.classList.toggle('hidden');
    btn.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
  });
  qsa('.mobile-nav-link', nav).forEach((link) => {
    link.addEventListener('click', () => {
      nav.classList.add('hidden');
      btn.setAttribute('aria-expanded', 'false');
    });
  });
}

function renderGiabValidation() {
  const wrap = qs('#giab-validation-block');
  if (!wrap || !state.data || !state.data.giabValidation) return;
  const val = state.data.giabValidation;
  const rowsHtml = (val.happyMetrics || [])
    .map(
      (r) => `
      <tr>
        <td class="py-2 px-3 font-medium">${esc(r.type)}</td>
        <td class="py-2 px-3 text-right tabular-nums">${esc(r.truth_total)}</td>
        <td class="py-2 px-3 text-right tabular-nums">${esc(r.tp)}</td>
        <td class="py-2 px-3 text-right tabular-nums">${esc(r.fn)}</td>
        <td class="py-2 px-3 text-right tabular-nums">${esc(r.fp)}</td>
        <td class="py-2 px-3 text-right tabular-nums font-semibold accent-text">${esc(r.recall)}</td>
        <td class="py-2 px-3 text-right tabular-nums font-semibold accent-text">${esc(r.precision)}</td>
        <td class="py-2 px-3 text-right tabular-nums font-semibold">${esc(r.f1)}</td>
      </tr>`
    )
    .join('');

  const traceHtml = (val.runtimeTrace || [])
    .map(
      (t) => `
      <tr>
        <td class="py-1.5 px-3 font-medium">${esc(t.process)}</td>
        <td class="py-1.5 px-3 text-right tabular-nums">${esc(t.realtime)}</td>
        <td class="py-1.5 px-3 text-right tabular-nums">${esc(t.cpu)}</td>
        <td class="py-1.5 px-3 text-right tabular-nums">${esc(t.peak_rss)}</td>
      </tr>`
    )
    .join('');

  wrap.innerHTML = `
    <div class="grid lg:grid-cols-12 gap-6">
      <div class="lg:col-span-7 min-w-0 surface rounded-lg p-5">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-hairline">
          <div>
            <h3 class="text-sm font-semibold">${esc(val.title)}</h3>
            <p class="text-xs text-muted mt-0.5">${esc(val.dataset)}</p>
          </div>
          <a href="${esc(val.repoUrl)}" target="_blank" rel="noopener noreferrer" class="btn-secondary px-3 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5">
            <i class="fab fa-github"></i> Benchmark Repo
          </a>
        </div>
        <div class="overflow-x-auto mt-3">
          <table class="w-full text-xs border-collapse">
            <thead>
              <tr class="border-b border-hairline text-muted text-left">
                <th class="py-2 px-3">Type</th><th class="py-2 px-3 text-right">Truth</th><th class="py-2 px-3 text-right">TP</th><th class="py-2 px-3 text-right">FN</th><th class="py-2 px-3 text-right">FP</th><th class="py-2 px-3 text-right">Recall</th><th class="py-2 px-3 text-right">Precision</th><th class="py-2 px-3 text-right">F1</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-200 dark:divide-zinc-800">${rowsHtml}</tbody>
          </table>
        </div>
      </div>
      <div class="lg:col-span-5 min-w-0 surface rounded-lg p-5">
        <h3 class="text-sm font-semibold pb-3 border-b border-hairline">Nextflow Execution Trace (${esc(val.totalWallTime || '')})</h3>
        <div class="overflow-x-auto mt-3">
          <table class="w-full text-xs border-collapse">
            <thead>
              <tr class="border-b border-hairline text-muted text-left">
                <th class="py-1.5 px-3">Process</th><th class="py-1.5 px-3 text-right">Wall</th><th class="py-1.5 px-3 text-right">%CPU</th><th class="py-1.5 px-3 text-right">Peak RSS</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-200 dark:divide-zinc-800">${traceHtml}</tbody>
          </table>
        </div>
      </div>
    </div>`;
}

function renderOmixHelmSuite() {
  const wrap = qs('#omixhelm-suite-block');
  if (!wrap || !state.data || !state.data.omixhelmSuite) return;
  const suite = state.data.omixhelmSuite;
  const modsHtml = (suite.modules || [])
    .map(
      (m) => `
      <div class="surface rounded-lg p-4 flex flex-col justify-between">
        <div>
          <div class="flex items-center justify-between gap-2">
            <span class="font-semibold text-sm">${esc(m.name)}</span>
            <span class="tag-chip text-[11px] px-2 py-0.5 rounded">${esc(m.status)}</span>
          </div>
          <div class="text-[11px] text-muted mt-1">${esc(m.scope)}</div>
          <p class="text-xs text-secondary mt-2 leading-relaxed">${esc(m.summary)}</p>
        </div>
        <div class="flex flex-wrap gap-3 mt-3 pt-2 border-t border-hairline text-[11px]">
          <a href="${esc(m.sampleReportUrl || '')}" target="_blank" rel="noopener noreferrer" class="accent-text font-medium hover:underline">Sample PDF &rarr;</a>
          <a href="${esc(m.cohortReportUrl || '')}" target="_blank" rel="noopener noreferrer" class="accent-text font-medium hover:underline">Cohort PDF &rarr;</a>
        </div>
      </div>`
    )
    .join('');

  const subsHtml = (suite.deeplocusSubmodules || [])
    .map(
      (s) => `
      <article class="surface rounded-lg p-4 flex flex-col justify-between">
        <div>
          <div class="flex items-center justify-between gap-2">
            <code class="text-xs font-semibold accent-text">${esc(s.name)}</code>
            <span class="text-[11px] text-muted mono">${esc(s.runtime)}</span>
          </div>
          <div class="text-xs font-semibold mt-1">${esc(s.headline)}</div>
          <div class="text-[11px] text-muted mt-0.5">${esc(s.category)}</div>
          <p class="text-xs text-secondary mt-2 leading-relaxed">${esc(s.summary)}</p>
          <div class="text-[11px] text-muted mt-2.5 pt-2 border-t border-hairline"><strong>Benchmark:</strong> ${esc(s.results)}</div>
        </div>
        <div class="flex items-center justify-between mt-3 pt-2 border-t border-hairline text-[11px]">
          <span class="text-muted">Private Source · Public Report</span>
          <a href="${esc(s.artifactUrl)}" target="_blank" rel="noopener noreferrer" class="accent-text font-medium hover:underline">Validation Report (PDF) &rarr;</a>
        </div>
      </article>`
    )
    .join('');

  const moHtml = (suite.multiOmicsSubmodules || [])
    .map(
      (s) => `
      <article class="surface rounded-lg p-4 flex flex-col justify-between">
        <div>
          <div class="flex items-center justify-between gap-2">
            <code class="text-xs font-semibold accent-text">${esc(s.name)}</code>
            <span class="tag-chip text-[11px] px-2 py-0.5 rounded">${esc(s.module)}</span>
          </div>
          <div class="text-xs font-semibold mt-1">${esc(s.headline)}</div>
          <div class="text-[11px] text-muted mt-0.5">${esc(s.category)}</div>
          <p class="text-xs text-secondary mt-2 leading-relaxed">${esc(s.summary)}</p>
          <div class="text-[11px] text-muted mt-2.5 pt-2 border-t border-hairline"><strong>Validation:</strong> ${esc(s.results)}</div>
        </div>
        <div class="flex items-center justify-between mt-3 pt-2 border-t border-hairline text-[11px]">
          <span class="text-muted">Private Source · Public Report</span>
          <a href="${esc(s.artifactUrl)}" target="_blank" rel="noopener noreferrer" class="accent-text font-medium hover:underline">Validation Report (PDF) &rarr;</a>
        </div>
      </article>`
    )
    .join('');

  wrap.innerHTML = `
    <div class="surface rounded-lg p-5 mb-6">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-hairline">
        <div>
          <h3 class="text-base font-semibold">${esc(suite.name || 'OmixHelm')} Master Orchestrator</h3>
          <p class="text-xs text-muted mt-0.5">${esc(suite.tagline || '')}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <a href="${esc(suite.sampleReportUrl)}" target="_blank" rel="noopener noreferrer" class="btn-secondary px-3 py-1.5 rounded text-xs font-medium inline-flex items-center gap-1.5">
            <i class="far fa-file-pdf"></i> GIAB Sample PDF
          </a>
          <a href="${esc(suite.cohortReportUrl)}" target="_blank" rel="noopener noreferrer" class="btn-secondary px-3 py-1.5 rounded text-xs font-medium inline-flex items-center gap-1.5">
            <i class="far fa-file-pdf"></i> Cohort Summary PDF
          </a>
        </div>
      </div>
      <p class="text-xs sm:text-sm text-secondary mt-3 leading-relaxed">${esc(suite.description || '')}</p>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">${modsHtml}</div>
    </div>
    <h3 class="text-sm font-semibold mb-3">DeepLocus · 7 Validated Complex-Genomic Engines (Benchmark Results)</h3>
    <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">${subsHtml}</div>
    <h3 class="text-sm font-semibold mb-3">Epigenetics, RNA-Seq &amp; Metagenomics · 9 Validated Specialty Engines</h3>
    <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-4">${moHtml}</div>`;
}

function renderCaseStudies() {
  const wrap = qs('#case-studies-grid');
  if (!wrap || !state.data || !state.data.caseStudies) return;
  wrap.innerHTML = state.data.caseStudies
    .map(
      (cs) => `
      <article class="surface rounded-lg p-5 flex flex-col justify-between">
        <div>
          <div class="text-[11px] uppercase tracking-wider accent-text font-semibold">${esc(cs.context)}</div>
          <h3 class="text-base font-semibold mt-1">${esc(cs.title)}</h3>
          <dl class="mt-3.5 space-y-2.5 text-xs text-secondary leading-relaxed">
            <div><dt class="font-semibold text-[11px] uppercase tracking-wider text-muted">Problem</dt><dd class="mt-0.5">${esc(cs.problem)}</dd></div>
            <div><dt class="font-semibold text-[11px] uppercase tracking-wider text-muted">Architecture</dt><dd class="mt-0.5">${esc(cs.architecture)}</dd></div>
            <div><dt class="font-semibold text-[11px] uppercase tracking-wider text-muted">Trade-offs</dt><dd class="mt-0.5">${esc(cs.tradeoffs)}</dd></div>
            <div><dt class="font-semibold text-[11px] uppercase tracking-wider text-muted">Lessons</dt><dd class="mt-0.5">${esc(cs.lessons)}</dd></div>
          </dl>
        </div>
      </article>`
    )
    .join('');
}

async function boot() {
  initTheme();
  initMobileMenu();
  initSearchAndShortcuts();
  try {
    const res = await fetch('data/pipelines.json');
    state.data = await res.json();
    if (state.data.pipelines && state.data.pipelines.length) {
      state.selectedPipelineId = state.data.pipelines[0].id;
    }
    const conf = qs('#confidentiality-note');
    if (conf && state.data.profile && state.data.profile.confidentialityNote) {
      conf.textContent = state.data.profile.confidentialityNote;
    }
    renderHighlights();
    renderGiabValidation();
    renderOmixHelmSuite();
    renderCaseStudies();
    renderCategories();
    renderPipelineGridAndInspector();
    renderExperienceAndCredentials();
    renderSkillsAndDatabases();
    renderRepos();
  } catch (err) {
    console.error('Failed to load portfolio data:', err);
  }
}

document.addEventListener('DOMContentLoaded', boot);
