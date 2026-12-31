import { getLocale, setLocale, applyBilingualBlocks } from "./i18n.js";

const UI = {
  pt: {
    visit: "Visitar site oficial ↗",
    loadError: "Não foi possível carregar o diretório de portais. Execute o site através de um servidor local ou GitHub Pages.",
    empty: "Nenhum portal disponível neste momento.",
    singular: "fonte",
    plural: "fontes"
  },
  en: {
    visit: "Visit official site ↗",
    loadError: "Could not load the portals directory. Serve the site over a local HTTP server or GitHub Pages.",
    empty: "No portals available at this time.",
    singular: "source",
    plural: "sources"
  }
};

let lang = getLocale();
let data = { categories: [], portals: [] };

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

function render() {
  applyBilingualBlocks(lang);
  document.title = lang === "en" ? document.body.dataset.titleEn : document.body.dataset.titlePt;

  const container = document.getElementById("portals-content");
  if (!container) return;

  const l = UI[lang];
  const categories = Array.isArray(data.categories) ? data.categories : [];
  const portals = (Array.isArray(data.portals) ? data.portals : []).filter((p) => isSafeHttpsUrl(p.url));

  if (portals.length === 0) {
    container.innerHTML = `<div class="empty-state">${escapeHtml(l.empty)}</div>`;
    return;
  }

  const sections = categories.map((cat) => {
    const items = portals.filter((p) => p.category === cat.id);
    if (items.length === 0) return "";
    const catTitle = (cat.title && (cat.title[lang] || cat.title.pt || cat.title.en)) || cat.id;
    const countLabel = `${items.length} ${items.length === 1 ? l.singular : l.plural}`;

    const cards = items.map((portal) => {
      const name = (portal.name && (portal.name[lang] || portal.name.pt || portal.name.en)) || portal.id;
      const desc = (portal.description && (portal.description[lang] || portal.description.pt || portal.description.en)) || "";
      return `
        <article class="info-card" style="justify-content:space-between; gap:0.75rem;">
          <div style="display:flex; flex-direction:column; gap:0.45rem;">
            <div>
              <span class="tag">${escapeHtml(catTitle)}</span>
            </div>
            <h3>${escapeHtml(name)}</h3>
            <p>${escapeHtml(desc)}</p>
          </div>
          <div>
            <a class="chip" href="${escapeHtml(portal.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block; text-decoration:none; border-color:var(--accent); color:var(--accent);">${escapeHtml(l.visit)}</a>
          </div>
        </article>
      `;
    }).join("");

    return `
      <section class="section-block">
        <div class="section-heading">
          <h2>${escapeHtml(catTitle)}</h2>
          <span class="section-count">${escapeHtml(countLabel)}</span>
        </div>
        <div class="card-grid" style="margin-top:0.85rem;">${cards}</div>
      </section>
    `;
  }).join("");

  container.innerHTML = sections || `<div class="empty-state">${escapeHtml(l.empty)}</div>`;
}

async function init() {
  applyBilingualBlocks(lang);

  document.getElementById("lang-toggle")?.addEventListener("click", () => {
    lang = setLocale(lang === "pt" ? "en" : "pt");
    render();
  });

  try {
    const res = await fetch("../data/portals.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
    render();
  } catch {
    const container = document.getElementById("portals-content");
    if (container) {
      container.innerHTML = `<div class="empty-state">${escapeHtml(UI[lang].loadError)}</div>`;
    }
  }
}

init();
