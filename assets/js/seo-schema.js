export function injectJobPostingSchema(job, lang) {
  const existing = document.getElementById("job-posting-jsonld");
  if (existing) existing.remove();

  if (!job || !["active", "featured"].includes(job.status)) return;
  if (
    !job.apply_url || !String(job.apply_url).startsWith("https://") ||
    !job.source_url || !String(job.source_url).startsWith("https://")
  ) return;

  const today = new Date().toISOString().slice(0, 10);
  if (job.expires_at && job.expires_at < today) return;

  const title = (job.title && (job.title[lang] || job.title.pt || job.title.en)) || "";
  const description = (job.description && (job.description[lang] || job.description.pt || job.description.en)) || "";

  const employmentMap = {
    "full-time": "FULL_TIME",
    "part-time": "PART_TIME",
    "contract": "CONTRACTOR",
    "internship": "INTERN",
    "freelance": "CONTRACTOR"
  };

  const schema = {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title,
    description,
    datePosted: job.published_at,
    validThrough: job.expires_at,
    employmentType: employmentMap[job.employment_type] || "OTHER",
    hiringOrganization: {
      "@type": "Organization",
      name: job.company
    },
    jobLocationType: job.work_mode === "remote" ? "TELECOMMUTE" : undefined,
    jobLocation: job.work_mode === "remote" ? undefined : {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: job.location,
        addressCountry: job.country
      }
    }
  };

  if (job.salary && job.salary.verified && job.salary.currency) {
    schema.baseSalary = {
      "@type": "MonetaryAmount",
      currency: job.salary.currency,
      value: {
        "@type": "QuantitativeValue",
        minValue: job.salary.min ?? undefined,
        maxValue: job.salary.max ?? undefined,
        unitText: (job.salary.period || "month").toUpperCase()
      }
    };
  }

  const script = document.createElement("script");
  script.id = "job-posting-jsonld";
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(schema);
  document.head.appendChild(script);
}
