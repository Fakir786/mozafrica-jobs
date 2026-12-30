import { getLocale, setLocale, t, localizeField } from "./i18n.js";
import { injectJobPostingSchema } from "./seo-schema.js";

const UI = {
  pt: {
    back: "← Voltar às vagas",
    notFound: "Vaga não encontrada ou já expirada.",
    expiredNotice: "Esta vaga expirou e não está mais ativa.",
    apply: "Candidatar no site oficial",
    source: "Ver fonte original",
    requirements: "Requisitos",
    verified: "Verificada em",
    published: "Publicada em",
    expires: "Expira em",
    salary: "Salário verificado",
    salaryNotDisclosed: "Não divulgado na fonte oficial",
    externalWarning: "A candidatura ocorre diretamente no site oficial do empregador. O MozAfrica Jobs nunca cobra taxas."
  },
  en: {
    back: "← Back to jobs",
    notFound: "Job not found or already expired.",
    expiredNotice: "This job has expired and is no longer active.",
    apply: "Apply on official site",
    source: "View original source",
    requirements: "Requirements",
    verified: "Verified on",
    published: "Published on",
    expires: "Expires on",
    salary: "Verified salary",
    salaryNotDisclosed: "Not disclosed on official source",
    externalWarning: "Applications happen directly on the employer's official site. MozAfrica Jobs never charges fees."
  }
};

let currentLang = getLocale();
let currentJob = null;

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

function formatSalary(salary, lang) {
  if (!salary || !salary.verified || !salary.currency) return UI[lang].salaryNotDisclosed;
  const min = salary.min ?? "";
  const max = salary.max ?? "";
  const range = min && max ? `${min} – ${max}` : (min || max || "");
  return `${salary.currency} ${range} / ${salary.period || ""}`.trim();
}

function render() {
  const l = UI[currentLang];
  document.documentElement.lang = currentLang;

  const langBtn = document.getElementById("lang-toggle");
  if (langBtn) langBtn.textContent = t(currentLang, "langToggle");

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(currentLang, el.dataset.i18n);
  });

  const backLink = document.getElementById("back-link");
  if (backLink) backLink.textContent = l.back;

  const container = document.getElementById("job-detail-content");
  if (!container) return;

  if (!currentJob) {
    container.innerHTML = `<div class="empty-state">${escapeHtml(l.notFound)}</div>`;
    return;
  }

  const isExpired = currentJob.status === "expired" || (currentJob.expires_at && currentJob.expires_at < todayIso());
  const hasValidUrls = isSafeHttpsUrl(currentJob.apply_url) && isSafeHttpsUrl(currentJob.source_url);
  const title = localizeField(currentJob.title, currentLang);
  const desc = localizeField(currentJob.description, currentLang);
  const reqs = (currentJob.requirements && (currentJob.requirements[currentLang] || currentJob.requirements.pt || currentJob.requirements.en)) || [];

  document.title = `${title.text} — ${currentJob.company} | MozAfrica Jobs`;
  injectJobPostingSchema(currentJob, currentLang);

  container.innerHTML = `
    <article class="section-block prose-card" style="margin-top:1.25rem;">
      ${isExpired ? `<div class="empty-state" style="margin:0 0 1.2rem; border-color:#f87171; color:#991b1b;">${escapeHtml(l.expiredNotice)}</div>` : ""}
      <div class="job-company">${escapeHtml(currentJob.company)} · ${escapeHtml(currentJob.country)} · ${escapeHtml(currentJob.location)}</div>
      <h1 style="font-size:1.65rem; font-weight:800; margin:0.4rem 0 1rem;">${escapeHtml(title.text)}</h1>

      <div class="job-tags" style="justify-content:flex-start; margin-bottom:1.2rem;">
        <span class="tag">${escapeHtml(currentJob.work_mode)}</span>
        <span class="tag">${escapeHtml(currentJob.employment_type)}</span>
        <span class="tag">${escapeHtml(currentJob.experience_level)}</span>
      </div>

      <p style="margin-bottom:1.2rem; color:var(--text-secondary); white-space:pre-line;">${escapeHtml(desc.text)}</p>

      ${reqs.length ? `
        <h2 style="font-size:1.1rem; font-weight:800; margin-bottom:0.5rem;">${escapeHtml(l.requirements)}</h2>
        <ul style="margin:0 0 1.4rem 1.2rem; color:var(--text-secondary);">
          ${reqs.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}
        </ul>
      ` : ""}

      <div style="border-top:1px solid var(--border); padding-top:1rem; margin-bottom:1.2rem; font-size:0.9rem; color:var(--text-muted); display:grid; gap:0.35rem;">
        <div><strong>${escapeHtml(l.salary)}:</strong> ${escapeHtml(formatSalary(currentJob.salary, currentLang))}</div>
        <div><strong>${escapeHtml(l.published)}:</strong> ${escapeHtml(currentJob.published_at)} · <strong>${escapeHtml(l.expires)}:</strong> ${escapeHtml(currentJob.expires_at)} · <strong>${escapeHtml(l.verified)}:</strong> ${escapeHtml(currentJob.verified_at)}</div>
      </div>

      ${(!isExpired && hasValidUrls) ? `
        <div style="display:flex; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.9rem;">
          <a href="${escapeHtml(currentJob.apply_url)}" target="_blank" rel="noopener noreferrer" class="btn-primary">${escapeHtml(l.apply)}</a>
          <a href="${escapeHtml(currentJob.source_url)}" target="_blank" rel="noopener noreferrer" class="chip" style="text-decoration:none; padding:0.6rem 1rem;">${escapeHtml(l.source)}</a>
        </div>
      ` : ""}
      <p style="font-size:0.84rem; color:var(--text-muted); margin-bottom:0;">${escapeHtml(l.externalWarning)}</p>
    </article>
  `;
}

async function init() {
  document.getElementById("lang-toggle")?.addEventListener("click", () => {
    currentLang = setLocale(currentLang === "pt" ? "en" : "pt");
    render();
  });

  const params = new URLSearchParams(window.location.search);
  const jobId = params.get("id");
  if (!jobId) {
    render();
    return;
  }

  try {
    const res = await fetch("../data/jobs-active.json");
    const jobs = await res.json();
    currentJob = Array.isArray(jobs) ? jobs.find((j) => j.id === jobId) || null : null;
  } catch {
    currentJob = null;
  }
  render();
}

init();
