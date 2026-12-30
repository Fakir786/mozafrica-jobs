import { getLocale, setLocale, t, localizeField } from "./i18n.js";

const BASE = document.body.dataset.base || "";
const DEFAULT_MODE = document.body.dataset.defaultMode || "";
const urlParams = new URLSearchParams(window.location.search);

const state = {
  lang: getLocale(),
  category: urlParams.get("category") || "all",
  workMode: DEFAULT_MODE || urlParams.get("mode") || "all",
  country: urlParams.get("country") || "",
  query: urlParams.get("q") || "",
  taxonomies: { categories: [], work_modes: [] },
  jobs: []
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isSafeHttpsUrl(value) {
  return typeof value === "string" && value.startsWith("https://");
}

function isJobActive(job) {
  if (!job || !["active", "featured"].includes(job.status)) return false;
  if (!isSafeHttpsUrl(job.apply_url) || !isSafeHttpsUrl(job.source_url)) return false;
  if (job.expires_at && job.expires_at < todayIso()) return false;
  return true;
}

function applyStaticTranslations() {
  document.documentElement.lang = state.lang;

  if (document.body.dataset.titlePt && document.body.dataset.titleEn) {
    document.title = state.lang === "en" ? document.body.dataset.titleEn : document.body.dataset.titlePt;
  } else {
    document.title = t(state.lang, "pageTitle");
  }

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(state.lang, el.dataset.i18n);
  });

  document.querySelectorAll("[data-lang]").forEach((el) => {
    el.hidden = el.dataset.lang !== state.lang;
  });

  const searchInput = document.getElementById("search-input");
  if (searchInput) {
    searchInput.placeholder = t(state.lang, "searchPlaceholder");
    if (searchInput.value !== state.query) searchInput.value = state.query;
  }

  const langBtn = document.getElementById("lang-toggle");
  if (langBtn) langBtn.textContent = t(state.lang, "langToggle");
}

function renderCategoryChips() {
  const strip = document.getElementById("category-chips");
  if (!strip) return;

  const allChip = `<button type="button" class="chip ${state.category === "all" ? "active" : ""}" data-cat="all">${escapeHtml(t(state.lang, "allCategories"))}</button>`;
  const catChips = state.taxonomies.categories.map((cat) => {
    const active = state.category === cat.id ? "active" : "";
    return `<button type="button" class="chip ${active}" data-cat="${escapeHtml(cat.id)}">${escapeHtml(cat[state.lang] || cat.pt)}</button>`;
  }).join("");

  strip.innerHTML = allChip + catChips;
  strip.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.category = btn.dataset.cat;
      render();
    });
  });
}

function renderModeSelect() {
  const select = document.getElementById("mode-select");
  if (!select) return;

  const options = [
    `<option value="all">${escapeHtml(t(state.lang, "allModes"))}</option>`,
    ...state.taxonomies.work_modes.map((m) =>
      `<option value="${escapeHtml(m.id)}" ${state.workMode === m.id ? "selected" : ""}>${escapeHtml(m[state.lang] || m.pt)}</option>`
    )
  ];
  select.innerHTML = options.join("");
}

function renderActiveCountryBadge() {
  const el = document.getElementById("active-filters");
  if (!el) return;
  if (!state.country) {
    el.innerHTML = "";
    return;
  }
  const label = state.lang === "en" ? "Country" : "País";
  const clearLabel = state.lang === "en" ? "Clear" : "Limpar";
  el.innerHTML = `<span class="tag">${escapeHtml(label)}: ${escapeHtml(state.country)}</span> <button type="button" class="chip" id="clear-country-btn">${escapeHtml(clearLabel)}</button>`;
  document.getElementById("clear-country-btn")?.addEventListener("click", () => {
    state.country = "";
    render();
  });
}

function jobRowHtml(job) {
  const title = localizeField(job.title, state.lang);
  const modeObj = state.taxonomies.work_modes.find((m) => m.id === job.work_mode);
  const modeLabel = modeObj ? (modeObj[state.lang] || modeObj.pt) : job.work_mode;
  const initials = (job.company || "M").trim().slice(0, 2).toUpperCase();
  const featuredClass = job.status === "featured" ? "is-featured" : "";

  return `
    <a class="job-row ${featuredClass}" href="${BASE}vagas/vaga.html?id=${encodeURIComponent(job.id)}">
      <div class="job-main">
        <div class="job-avatar" aria-hidden="true">${escapeHtml(initials)}</div>
        <div>
          <div class="job-company">${escapeHtml(job.company)} · ${escapeHtml(job.country)}</div>
          <div class="job-title">${escapeHtml(title.text)}</div>
        </div>
      </div>
      <div class="job-tags">
        ${job.status === "featured" ? `<span class="tag featured">${escapeHtml(t(state.lang, "featuredBadge"))}</span>` : ""}
        <span class="tag">${escapeHtml(modeLabel)}</span>
        <span class="tag">${escapeHtml(job.location)}</span>
      </div>
    </a>
  `;
}

function renderJobs() {
  const container = document.getElementById("board-content");
  if (!container) return;

  const q = state.query.trim().toLowerCase();
  const countryFilter = state.country.trim().toLowerCase();
  const filtered = state.jobs.filter((job) => {
    const matchCat = state.category === "all" || (Array.isArray(job.categories) && job.categories.includes(state.category));
    const matchMode = state.workMode === "all" || job.work_mode === state.workMode;
    const matchCountry = !countryFilter || String(job.country || "").toLowerCase() === countryFilter;
    const titlePt = (job.title && job.title.pt) || "";
    const titleEn = (job.title && job.title.en) || "";
    const haystack = `${titlePt} ${titleEn} ${job.company} ${job.country} ${job.location}`.toLowerCase();
    return matchCat && matchMode && matchCountry && (!q || haystack.includes(q));
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="empty-state">${escapeHtml(t(state.lang, "noJobs"))}</div>`;
    return;
  }

  const featured = filtered.filter((j) => j.status === "featured");
  const regular = filtered.filter((j) => j.status !== "featured");

  let html = "";
  if (featured.length > 0) {
    html += `
      <section class="section-block">
        <div class="section-heading">
          <h2>${escapeHtml(t(state.lang, "featuredHeading"))}</h2>
          <span class="section-count">${featured.length}</span>
        </div>
        <div class="job-list">${featured.map(jobRowHtml).join("")}</div>
      </section>
    `;
  }

  if (regular.length > 0 || featured.length === 0) {
    html += `
      <section class="section-block">
        <div class="section-heading">
          <h2>${escapeHtml(t(state.lang, "latestHeading"))}</h2>
          <span class="section-count">${regular.length}</span>
        </div>
        <div class="job-list">${regular.map(jobRowHtml).join("")}</div>
      </section>
    `;
  }

  container.innerHTML = html;
}

function render() {
  applyStaticTranslations();
  renderCategoryChips();
  renderModeSelect();
  renderActiveCountryBadge();
  renderJobs();
}

async function init() {
  applyStaticTranslations();

  document.getElementById("lang-toggle")?.addEventListener("click", () => {
    state.lang = setLocale(state.lang === "pt" ? "en" : "pt");
    render();
  });

  document.getElementById("search-input")?.addEventListener("input", (e) => {
    state.query = e.target.value;
    renderJobs();
  });

  document.getElementById("mode-select")?.addEventListener("change", (e) => {
    state.workMode = e.target.value;
    renderJobs();
  });

  try {
    const [taxRes, jobsRes] = await Promise.all([
      fetch(`${BASE}data/taxonomies.json`),
      fetch(`${BASE}data/jobs-active.json`)
    ]);
    state.taxonomies = await taxRes.json();
    const rawJobs = await jobsRes.json();
    state.jobs = Array.isArray(rawJobs) ? rawJobs.filter(isJobActive) : [];
    render();
  } catch {
    const container = document.getElementById("board-content");
    if (container) {
      container.innerHTML = `<div class="empty-state">${escapeHtml(t(state.lang, "loadError"))}</div>`;
    }
  }
}

init();
