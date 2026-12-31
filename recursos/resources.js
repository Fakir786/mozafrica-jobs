import { getLocale, setLocale, applyBilingualBlocks } from "../assets/js/i18n.js";

const UI = {
  pt: {
    visit: "Abrir diretório externo ↗",
    boardBadge: "Listagem externa / sem vaga individual garantida",
    trackBadge: "Em curadoria / Aguardando vagas verificadas",
    loadError: "Não foi possível carregar os recursos. Execute o site através de um servidor local ou GitHub Pages.",
    empty: "Nenhum recurso disponível neste momento."
  },
  en: {
    visit: "Open external directory ↗",
    boardBadge: "External listing / no guaranteed individual vacancy",
    trackBadge: "Under curation / Awaiting verified listings",
    loadError: "Could not load resources. Serve the site over a local HTTP server or GitHub Pages.",
    empty: "No resources available at this time."
  }
};

let lang = getLocale();
let resources = { freelance_boards: [], multi_background_tracks: [] };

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

  const l = UI[lang];
  const boardsEl = document.getElementById("freelance-boards");
  const tracksEl = document.getElementById("curation-tracks");

  const boards = (Array.isArray(resources.freelance_boards) ? resources.freelance_boards : []).filter((b) => isSafeHttpsUrl(b.url));
  if (boardsEl) {
    boardsEl.innerHTML = boards.length
      ? boards.map((item) => {
          const name = (item.name && (item.name[lang] || item.name.pt || item.name.en)) || item.id;
          const desc = (item.description && (item.description[lang] || item.description.pt || item.description.en)) || "";
          return `
            <article class="info-card" style="justify-content:space-between; gap:0.75rem;">
              <div style="display:flex; flex-direction:column; gap:0.45rem;">
                <div><span class="tag">${escapeHtml(l.boardBadge)}</span></div>
                <h3>${escapeHtml(name)}</h3>
                <p>${escapeHtml(desc)}</p>
              </div>
              <div>
                <a class="chip" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block; text-decoration:none; border-color:var(--accent); color:var(--accent);">${escapeHtml(l.visit)}</a>
              </div>
            </article>
          `;
        }).join("")
      : `<div class="empty-state">${escapeHtml(l.empty)}</div>`;
  }

  const tracks = Array.isArray(resources.multi_background_tracks) ? resources.multi_background_tracks : [];
  if (tracksEl) {
    tracksEl.innerHTML = tracks.length
      ? tracks.map((track) => {
          const name = (track.name && (track.name[lang] || track.name.pt || track.name.en)) || track.id;
          return `
            <article class="info-card" style="gap:0.5rem;">
              <h3>${escapeHtml(name)}</h3>
              <div><span class="tag">${escapeHtml(l.trackBadge)}</span></div>
            </article>
          `;
        }).join("")
      : `<div class="empty-state">${escapeHtml(l.empty)}</div>`;
  }
}

async function init() {
  applyBilingualBlocks(lang);

  document.getElementById("lang-toggle")?.addEventListener("click", () => {
    lang = setLocale(lang === "pt" ? "en" : "pt");
    render();
  });

  try {
    const res = await fetch("../data/resources.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    resources = await res.json();
    render();
  } catch {
    const boardsEl = document.getElementById("freelance-boards");
    const tracksEl = document.getElementById("curation-tracks");
    if (boardsEl) boardsEl.innerHTML = `<div class="empty-state">${escapeHtml(UI[lang].loadError)}</div>`;
    if (tracksEl) tracksEl.innerHTML = "";
  }
}

init();
