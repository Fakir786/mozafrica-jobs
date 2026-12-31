const DICTIONARY = {
  pt: {
    pageTitle: "MozAfrica Jobs | Empregos em Moçambique, África e Trabalho Remoto",
    navJobs: "Vagas",
    navCategories: "Categorias",
    navCountries: "Países",
    navRemote: "Remoto",
    navPortals: "Portais",
    navEmployers: "Empregadores",
    navAbout: "Sobre",
    navContact: "Contacto",
    langToggle: "EN",
    heroTitle: "Oportunidades reais em Moçambique, África e no mundo",
    heroSubtitle: "Portal bilingue com vagas verificadas, link oficial de candidatura e expiração automática.",
    searchPlaceholder: "Pesquisar cargo, empresa, país ou habilidade...",
    allModes: "Todos os regimes",
    allCategories: "Todas as categorias",
    featuredHeading: "Vagas em Destaque",
    latestHeading: "Vagas Ativas Recentes",
    featuredBadge: "Destaque",
    noJobs: "Ainda não existem vagas ativas verificadas neste filtro. Adicione vagas reais em data/jobs-active.json.",
    loadError: "Não foi possível carregar os dados das vagas. Execute o site através de um servidor local ou GitHub Pages.",
    privacy: "Privacidade",
    terms: "Termos",
    noFeeNotice: "Candidaturas 100% gratuitas — nunca pagues para te candidatares.",
    fallbackLangNote: "Original EN"
  },
  en: {
    pageTitle: "MozAfrica Jobs | Jobs in Mozambique, Africa & Remote Work",
    navJobs: "Jobs",
    navCategories: "Categories",
    navCountries: "Countries",
    navRemote: "Remote",
    navPortals: "Portals",
    navEmployers: "Employers",
    navAbout: "About",
    navContact: "Contact",
    langToggle: "PT",
    heroTitle: "Real opportunities across Mozambique, Africa, and the world",
    heroSubtitle: "Bilingual job board with verified listings, official apply links, and automatic expiration.",
    searchPlaceholder: "Search role, company, country, or skill...",
    allModes: "All work modes",
    allCategories: "All categories",
    featuredHeading: "Featured Jobs",
    latestHeading: "Recent Active Jobs",
    featuredBadge: "Featured",
    noJobs: "No verified active jobs match this filter yet. Add real listings in data/jobs-active.json.",
    loadError: "Could not load job data. Serve the site over a local HTTP server or GitHub Pages.",
    privacy: "Privacy",
    terms: "Terms",
    noFeeNotice: "100% free to apply — we never charge job seekers.",
    fallbackLangNote: "Original PT"
  }
};

export function getLocale() {
  const saved = localStorage.getItem("mozafrica_lang");
  return saved === "en" ? "en" : "pt";
}

export function setLocale(lang) {
  const next = lang === "en" ? "en" : "pt";
  localStorage.setItem("mozafrica_lang", next);
  document.documentElement.lang = next;
  return next;
}

export function t(lang, key) {
  return (DICTIONARY[lang] && DICTIONARY[lang][key]) || DICTIONARY.pt[key] || key;
}

export function localizeField(field, lang) {
  if (!field) return { text: "", isFallback: false };
  if (typeof field === "string") return { text: field, isFallback: false };
  if (field[lang] && field[lang].trim()) return { text: field[lang], isFallback: false };
  const fallback = lang === "pt" ? field.en : field.pt;
  return { text: fallback || "", isFallback: Boolean(fallback) };
}

export function applyBilingualBlocks(lang) {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(lang, el.dataset.i18n);
  });
  document.querySelectorAll("[data-lang]").forEach((el) => {
    el.hidden = el.dataset.lang !== lang;
  });
  const langBtn = document.getElementById("lang-toggle");
  if (langBtn) langBtn.textContent = t(lang, "langToggle");
}

export function initStaticPageI18n() {
  let lang = getLocale();
  const update = () => {
    applyBilingualBlocks(lang);
    const titleKey = document.body.dataset.titlePt && document.body.dataset.titleEn;
    if (titleKey) {
      document.title = lang === "en" ? document.body.dataset.titleEn : document.body.dataset.titlePt;
    }
  };
  update();
  document.getElementById("lang-toggle")?.addEventListener("click", () => {
    lang = setLocale(lang === "pt" ? "en" : "pt");
    update();
  });
}
