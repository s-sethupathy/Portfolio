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
  if (saved === 'light') {
    html.classList.add('light');
  }
  updateThemeButton();

  const btn = qs('#theme-toggle');
  if (btn) {
    btn.addEventListener('click', () => {
      html.classList.toggle('light');
      const isLight = html.classList.contains('light');
      localStorage.setItem('portfolio_theme', isLight ? 'light' : 'dark');
      updateThemeButton();
    });
  }
}

function updateThemeButton() {
  const icon = qs('#theme-icon');
  const label = qs('#theme-label');
  const isLight = document.documentElement.classList.contains('light');
  if (icon) icon.className = isLight ? 'fas fa-moon' : 'fas fa-sun';
  if (label) label.textContent = isLight ? 'Dark' : 'Light';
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
      <div class="card-panel rounded-xl p-4 text-left">
        <div class="text-2xl font-bold gradient-text">${esc(h.value)}</div>
        <div class="text-xs muted mt-1">${esc(h.label)}</div>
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
      return `<button data-cat="${esc(c)}" class="tab-btn ${active} px-3.5 py-2 rounded-lg text-sm font-medium flex items-center gap-2">
        <span>${esc(c)}</span>
        <span class="text-xs opacity-75 mono">${count}</span>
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
    countEl.textContent = `${list.length} workflow${list.length === 1 ? '' : 's'} shown`;
  }

  if (!list.length) {
    listWrap.innerHTML = `
      <div class="card-panel rounded-xl p-6 text-center">
        <p class="text-sm muted">No pipelines matched "<span class="mono">${esc(state.searchQuery)}</span>".</p>
        <button id="clear-filter-btn" class="mt-3 px-3 py-1.5 rounded-lg tab-btn text-xs">Reset Filters</button>
      </div>`;
    inspectorWrap.innerHTML = `
      <div class="card-panel rounded-2xl p-8 text-center muted text-sm">
        Select or search a pipeline to inspect its interactive stages, tools, and CLI command.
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
      const selected = p.id === state.selectedPipelineId;
      const borderCls = selected
        ? 'border-cyan-400 shadow-lg shadow-cyan-500/10 ring-1 ring-cyan-400/40'
        : '';
      return `
      <button data-pipeline-id="${esc(p.id)}" class="card-panel ${borderCls} w-full text-left rounded-xl p-4 block">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[11px] uppercase tracking-wider mono text-cyan-400">${esc(p.category)}</span>
            <h3 class="font-semibold text-base mt-0.5 leading-snug">${esc(p.title)}</h3>
          </div>
          <span class="pill text-[11px] px-2 py-0.5 rounded-full shrink-0">${esc(p.badge || p.status)}</span>
        </div>
        <p class="text-xs muted mt-2 line-clamp-2">${esc(p.summary)}</p>
        <div class="flex flex-wrap gap-1.5 mt-3">
          ${(p.tags || [])
            .slice(0, 4)
            .map((t) => `<span class="pill text-[11px] px-2 py-0.5 rounded-md mono">${esc(t)}</span>`)
            .join('')}
          ${p.tags && p.tags.length > 4 ? `<span class="text-[11px] muted px-1">+${p.tags.length - 4}</span>` : ''}
        </div>
      </button>`;
    })
    .join('');

  qsa('button[data-pipeline-id]', listWrap).forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedPipelineId = btn.dataset.pipelineId;
      renderPipelineGridAndInspector();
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
    <div class="card-panel rounded-2xl p-6">
      <div class="flex flex-wrap items-start justify-between gap-4 border-b border-slate-700/40 pb-5">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="pill text-xs px-2.5 py-0.5 rounded-full mono text-cyan-400">${esc(pipeline.status)}</span>
            <span class="pill text-xs px-2.5 py-0.5 rounded-full">${esc(pipeline.category)}</span>
          </div>
          <h3 class="text-2xl font-bold mt-2">${esc(pipeline.title)}</h3>
          <p class="text-sm muted mt-1">${esc(pipeline.subtitle)}</p>
        </div>
        ${
          pipeline.repoUrl
            ? `<a href="${esc(pipeline.repoUrl)}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-lg tab-btn text-xs font-medium inline-flex items-center gap-2">
                 <i class="fab fa-github"></i> View Repository
               </a>`
            : ''
        }
      </div>

      <p class="text-sm muted mt-4 leading-relaxed">${esc(pipeline.summary)}</p>

      ${
        pipeline.metrics && pipeline.metrics.length
          ? `<div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
              ${pipeline.metrics
                .map(
                  (m) => `
                <div class="pill rounded-xl p-3">
                  <div class="text-lg font-bold gradient-text">${esc(m.value)}</div>
                  <div class="text-[11px] muted mt-0.5">${esc(m.label)}</div>
                </div>`
                )
                .join('')}
            </div>`
          : ''
      }

      ${
        trackNames
          ? `<div class="mt-6">
              <div class="text-xs uppercase tracking-wider muted mb-2 mono">Select Analysis Track</div>
              <div class="flex flex-wrap gap-2">
                ${trackNames
                  .map(
                    (tn) => `<button data-track="${esc(tn)}" class="tab-btn ${tn === activeTrack ? 'active' : ''} px-3 py-1.5 rounded-lg text-xs font-medium">${esc(tn)}</button>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }

      <div class="mt-6">
        <div class="flex items-center justify-between mb-3">
          <span class="text-xs uppercase tracking-wider muted mono">Interactive Workflow Stages (Click Any Stage)</span>
          <span class="text-xs muted mono">${stages.length} steps</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          ${stages
            .map(
              (st, idx) => `
            <button data-stage-idx="${idx}" class="stage-node ${idx === stageIdx ? 'active' : ''} rounded-xl p-3 text-left">
              <div class="flex items-center gap-2">
                <span class="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-400 text-xs font-bold flex items-center justify-center mono">${esc(st.step)}</span>
                <span class="font-medium text-xs leading-tight">${esc(st.name)}</span>
              </div>
              <div class="text-[11px] muted mt-1.5 truncate mono">${esc((st.tools || []).join(' · '))}</div>
            </button>`
            )
            .join('')}
        </div>

        ${
          activeStage
            ? `<div class="mt-4 rounded-xl p-4 border border-cyan-500/30 bg-slate-950/40">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <h4 class="font-semibold text-sm text-cyan-400">
                    Stage ${esc(activeStage.step)}: ${esc(activeStage.name)}
                  </h4>
                  <div class="flex flex-wrap gap-1.5">
                    ${(activeStage.tools || [])
                      .map((t) => `<span class="pill text-[11px] px-2 py-0.5 rounded-md mono">${esc(t)}</span>`)
                      .join('')}
                  </div>
                </div>
                <p class="text-xs muted mt-2 leading-relaxed">${esc(activeStage.summary)}</p>
                <div class="grid sm:grid-cols-2 gap-3 mt-3 pt-3 border-t border-slate-700/40 text-xs">
                  <div>
                    <span class="muted uppercase text-[10px] tracking-wider mono block">Inputs</span>
                    <span class="mt-0.5 block">${esc(activeStage.inputs)}</span>
                  </div>
                  <div>
                    <span class="muted uppercase text-[10px] tracking-wider mono block">Outputs</span>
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
                <span class="text-xs uppercase tracking-wider muted mono">Representative CLI Invocation</span>
                <button id="copy-cli-btn" class="text-xs text-cyan-400 hover:underline inline-flex items-center gap-1">
                  <i class="far fa-copy"></i> <span>Copy</span>
                </button>
              </div>
              <pre class="mono text-xs p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 overflow-x-auto text-cyan-300"><code>${esc(pipeline.cliExample)}</code></pre>
            </div>`
          : ''
      }

      <div class="mt-5 flex flex-wrap gap-1.5">
        ${(pipeline.tags || [])
          .map((t) => `<span class="pill text-[11px] px-2.5 py-1 rounded-md mono">${esc(t)}</span>`)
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
          span.textContent = 'Copied!';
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
      <div class="card-panel rounded-2xl p-6">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <span class="text-xs mono text-cyan-400">${esc(exp.period)} · ${esc(exp.type)}</span>
            <h3 class="text-lg font-bold mt-1">${esc(exp.role)}</h3>
            <p class="text-xs muted mt-0.5">${esc(exp.organization)} · ${esc(exp.location)}</p>
          </div>
        </div>
        <ul class="mt-4 space-y-2 text-sm muted list-disc list-inside">
          ${exp.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}
        </ul>
        <div class="flex flex-wrap gap-1.5 mt-4">
          ${exp.stack.map((s) => `<span class="pill text-[11px] px-2.5 py-0.5 rounded-md mono">${esc(s)}</span>`).join('')}
        </div>
      </div>`
      )
      .join('');
  }

  if (eduWrap) {
    const eduHtml = (state.data.education || [])
      .map(
        (ed) => `
      <div class="card-panel rounded-2xl p-5">
        <span class="text-xs mono text-cyan-400">${esc(ed.period)} · ${esc(ed.grade)}</span>
        <h3 class="text-base font-bold mt-1">${esc(ed.degree)}</h3>
        <p class="text-xs muted mt-0.5">${esc(ed.institution)}</p>
        <p class="text-xs muted mt-2.5 leading-relaxed">${esc(ed.details)}</p>
      </div>`
      )
      .join('');

    const certHtml = (state.data.certifications || [])
      .map(
        (c) => `
      <div class="card-panel rounded-2xl p-5">
        <span class="text-xs mono text-purple-400">License / Certification · ${esc(c.issued)}</span>
        <h3 class="text-base font-bold mt-1">${esc(c.title)}</h3>
        <p class="text-xs muted mt-0.5">${esc(c.issuer)} · Credential ID: <span class="mono">${esc(c.credentialId)}</span></p>
        <p class="text-xs muted mt-2.5 leading-relaxed">${esc(c.details)}</p>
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
      <div class="card-panel rounded-2xl p-5">
        <div class="flex items-center gap-2.5 mb-3">
          <span class="w-8 h-8 rounded-lg bg-cyan-500/15 text-cyan-400 flex items-center justify-center">
            <i class="fas ${esc(g.icon)}"></i>
          </span>
          <h3 class="font-semibold text-base">${esc(g.group)}</h3>
        </div>
        <ul class="space-y-2 text-xs muted">
          ${g.items.map((it) => `<li class="flex gap-2"><span class="text-cyan-400">▸</span><span>${esc(it)}</span></li>`).join('')}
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
      (d) => `<button data-db="${esc(d.name)}" class="db-chip ${d.name === state.activeDb ? 'active text-cyan-400' : 'muted'} px-3 py-1.5 rounded-lg text-xs font-medium mono">${esc(d.name)}</button>`
    )
    .join('');

  const cur = state.data.databases.find((d) => d.name === state.activeDb) || state.data.databases[0];
  detailWrap.innerHTML = `
    <div class="text-xs mono text-cyan-400 uppercase tracking-wider">${esc(cur.name)}</div>
    <p class="text-sm mt-1 muted">${esc(cur.role)}</p>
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
      <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer" class="card-panel rounded-2xl p-5 block">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <i class="fab fa-github text-cyan-400"></i>
            <h3 class="font-semibold text-base">${esc(r.name)}</h3>
          </div>
          <span class="pill text-[11px] px-2 py-0.5 rounded-full mono">${esc(r.language || 'Code')}</span>
        </div>
        <p class="text-xs muted mt-2.5 leading-relaxed">${esc(r.description)}</p>
        <div class="flex items-center justify-between mt-4 pt-3 border-t border-slate-700/40 text-xs muted mono">
          <span>${r.stars !== undefined ? `★ ${r.stars}` : 'Open Source'}</span>
          <span class="text-cyan-400">Open Repo →</span>
        </div>
      </a>`
      )
      .join('');
  };

  draw(state.data.repos);

  // Opportunistically enrich star counts from public GitHub API without failing if rate-limited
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

async function boot() {
  initTheme();
  initSearchAndShortcuts();
  try {
    const res = await fetch('data/pipelines.json');
    state.data = await res.json();
    if (state.data.pipelines && state.data.pipelines.length) {
      state.selectedPipelineId = state.data.pipelines[0].id;
    }
    renderHighlights();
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
