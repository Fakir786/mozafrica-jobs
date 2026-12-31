#!/usr/bin/env python3
"""Importa vagas de Arbeitnow e ReliefWeb para revisão no MozAfrica Jobs.

Uso:
  python atualizar_vagas.py

ReliefWeb requer um appname aprovado. Defina RELIEFWEB_APPNAME no ambiente.
Opcional: defina JOBS_OUTPUT para alterar o ficheiro de saída.

As vagas são guardadas como rascunhos em data/jobs-imported.json.
Este script NÃO altera data/jobs-active.json nem publica vagas automaticamente.
"""

from __future__ import annotations

import html
import json
import os
import re
import sys
import time
import unicodedata
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
OUTPUT = Path(os.getenv("JOBS_OUTPUT", ROOT / "data" / "jobs-imported.json"))
ARBEITNOW_URL = "https://www.arbeitnow.com/api/job-board-api"
RELIEFWEB_URL = "https://api.reliefweb.int/v2/jobs"
USER_AGENT = "MozAfricaJobsImporter/1.0 (+https://github.com/Fakir786/mozafrica-jobs)"
TIMEOUT = 25
MAX_ARBEITNOW_PAGES = 5
RELIEFWEB_LIMIT = 100

AFRICAN_COUNTRIES = {
    "algeria", "angola", "benin", "botswana", "burkina faso", "burundi",
    "cabo verde", "cameroon", "central african republic", "chad", "comoros",
    "congo", "democratic republic of the congo", "djibouti", "egypt",
    "equatorial guinea", "eritrea", "eswatini", "ethiopia", "gabon",
    "gambia", "ghana", "guinea", "guinea-bissau", "ivory coast", "kenya",
    "lesotho", "liberia", "libya", "madagascar", "malawi", "mali",
    "mauritania", "mauritius", "morocco", "mozambique", "namibia", "niger",
    "nigeria", "rwanda", "sao tome and principe", "senegal", "seychelles",
    "sierra leone", "somalia", "south africa", "south sudan", "sudan",
    "tanzania", "togo", "tunisia", "uganda", "zambia", "zimbabwe",
}

def http_json(url: str, *, method: str = "GET", payload: dict | None = None) -> dict:
    """Faz um pedido HTTP e devolve JSON, com erros claros."""
    body = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}
    if body is not None:
        headers["Content-Type"] = "application/json"
    request = Request(url, data=body, headers=headers, method=method)
    try:
        with urlopen(request, timeout=TIMEOUT) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:500]
        raise RuntimeError(f"HTTP {exc.code} ao consultar {url}: {detail}") from exc
    except (URLError, TimeoutError, json.JSONDecodeError) as exc:
        raise RuntimeError(f"Falha ao consultar {url}: {exc}") from exc

def clean_text(value: Any) -> str:
    """Remove HTML e normaliza espaços sem inventar conteúdo."""
    if not value:
        return ""
    text = re.sub(r"(?is)<(script|style).*?>.*?</\\1>", " ", str(value))
    text = re.sub(r"(?s)<[^>]+>", " ", text)
    return re.sub(r"\\s+", " ", html.unescape(text)).strip()

def as_date(value: Any) -> str | None:
    if value in (None, ""):
        return None
    try:
        if isinstance(value, (int, float)):
            return datetime.fromtimestamp(value, timezone.utc).date().isoformat()
        return datetime.fromisoformat(str(value).replace("Z", "+00:00")).date().isoformat()
    except (ValueError, TypeError, OSError):
        return None

def slugify(value: str) -> str:
    value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode()
    value = re.sub(r"[^a-zA-Z0-9]+", "-", value.lower()).strip("-")
    return value[:90] or "vaga-sem-titulo"

def employment_type(values: Any) -> str:
    text = " ".join(values) if isinstance(values, list) else str(values or "")
    text = text.lower()
    if any(word in text for word in ("intern", "internship", "estágio")):
        return "internship"
    if any(word in text for word in ("part-time", "part time", "part time")):
        return "part-time"
    if any(word in text for word in ("freelance", "consultant", "consultancy")):
        return "freelance"
    if any(word in text for word in ("contract", "temporary", "fixed term")):
        return "contract"
    return "full-time"

def experience_level(value: Any) -> str:
    text = clean_text(value).lower()
    if any(x in text for x in ("entry", "junior", "graduate", "no experience", "intern")):
        return "entry"
    if any(x in text for x in ("student", "trainee")):
        return "student"
    if "lead" in text or "director" in text:
        return "lead"
    if any(x in text for x in ("senior", "experienced", "10+ years")):
        return "senior"
    return "mid" if text else "entry"

def categories_for(title: str, description: str, remote: bool, country: str) -> list[str]:
    text = f"{title} {description}".lower()
    categories = []
    if remote:
        categories.append("remote-jobs")
    if country.lower() == "mozambique":
        categories.append("jobs-in-mozambique")
    elif country.lower() in AFRICAN_COUNTRIES:
        categories.append("jobs-in-africa")
    else:
        categories.append("international-jobs")
    if any(x in text for x in ("data", "ai ", "artificial intelligence", "machine learning", "annotation")):
        categories.append("ai-and-data")
    if any(x in text for x in ("customer support", "customer service", "support agent")):
        categories.append("customer-support")
    if any(x in text for x in ("engineer", "developer", "software", "it ", "technology")):
        categories.append("engineering-and-technology")
    if any(x in text for x in ("intern", "internship", "estágio")):
        categories.append("internships")
    return list(dict.fromkeys(categories or ["other-opportunities"]))

def make_record(*, source: str, source_id: str, title: str, company: str,
                country: str, location: str, remote: bool, kind: Any,
                experience: Any, description: str, requirements: list[str],
                apply_url: str, source_url: str, published: str | None,
                expires: str | None) -> dict:
    today = date.today().isoformat()
    safe_title = clean_text(title) or "Vaga sem título"
    description = clean_text(description) or "Consulte o anúncio original para obter a descrição completa."
    country = clean_text(country) or "GLOBAL"
    location = clean_text(location) or ("Remoto" if remote else country)
    stable = slugify(f"{source}-{source_id or safe_title}")
    return {
        "id": stable,
        "title": {"pt": safe_title, "en": safe_title},
        "company": clean_text(company) or "Empresa não indicada na fonte",
        "country": country.upper() if len(country) == 2 else country,
        "location": location,
        "work_mode": "remote" if remote else "onsite",
        "employment_type": employment_type(kind),
        "experience_level": experience_level(experience),
        "categories": categories_for(safe_title, description, remote, country),
        "salary": None,
        "description": {"pt": description, "en": description},
        "requirements": {"pt": requirements, "en": requirements},
        "apply_url": apply_url,
        "source_url": source_url or apply_url,
        "published_at": published or today,
        "expires_at": expires,
        "verified_at": None,
        "status": "draft",
        "source_api": source,
        "source_id": str(source_id),
        "review_required": True,
    }

def fetch_arbeitnow() -> list[dict]:
    records = []
    next_url: str | None = ARBEITNOW_URL
    seen_pages = set()
    for _ in range(MAX_ARBEITNOW_PAGES):
        if not next_url or next_url in seen_pages:
            break
        seen_pages.add(next_url)
        payload = http_json(next_url)
        for job in payload.get("data", []):
            if not job.get("remote"):
                continue
            title = clean_text(job.get("title"))
            company = clean_text(job.get("company_name"))
            url = job.get("url") or ""
            if not title or not url.startswith("https://"):
                continue
            published = as_date(job.get("created_at"))
            records.append(make_record(
                source="Arbeitnow",
                source_id=job.get("slug") or url,
                title=title,
                company=company,
                country="GLOBAL",
                location=job.get("location") or "Remote — localização global a confirmar",
                remote=True,
                kind=job.get("job_types") or [],
                experience=" ".join(job.get("job_types") or []),
                description=job.get("description") or "",
                requirements=[],
                apply_url=url,
                source_url=url,
                published=published,
                expires=None,
            ))
        links = payload.get("links") or {}
        next_url = links.get("next")
        time.sleep(0.2)
    return records

def nested_names(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    names = []
    for item in value:
        if isinstance(item, dict) and item.get("name"):
            names.append(clean_text(item["name"]))
        elif isinstance(item, str):
            names.append(clean_text(item))
    return names

def fetch_reliefweb() -> list[dict]:
    appname = os.getenv("RELIEFWEB_APPNAME", "").strip()
    if not appname:
        print("AVISO: RELIEFWEB_APPNAME não definido; ReliefWeb será ignorada.", file=sys.stderr)
        return []
    query = urlencode({"appname": appname})
    url = f"{RELIEFWEB_URL}?{query}"
    payload = {
        "limit": RELIEFWEB_LIMIT,
        "offset": 0,
        "profile": "list",
        "sort": ["date:desc"],
        "query": {"value": "Mozambique OR Africa"},
    }
    response = http_json(url, method="POST", payload=payload)
    records = []
    for item in response.get("data", []):
        fields = item.get("fields") or {}
        countries = nested_names(fields.get("country"))
        country = countries[0] if countries else "Africa"
        country_names = {c.lower() for c in countries}
        title = clean_text(fields.get("title"))
        body = clean_text(fields.get("body"))
        how_to_apply = clean_text(fields.get("how_to_apply"))
        item_url = fields.get("url") or ""
        if not title or not item_url.startswith("https://"):
            continue
        if countries and not (country_names & AFRICAN_COUNTRIES):
            continue
        if not countries and not re.search(r"mozambique|africa", f"{title} {body}", re.I):
            continue
        closing = fields.get("date", {}).get("closing") if isinstance(fields.get("date"), dict) else None
        created = fields.get("date", {}).get("created") if isinstance(fields.get("date"), dict) else None
        published = as_date(created)
        expires = as_date(closing)
        if expires and expires < date.today().isoformat():
            continue
        source_names = nested_names(fields.get("source"))
        location_parts = countries + nested_names(fields.get("city"))
        records.append(make_record(
            source="ReliefWeb",
            source_id=item.get("id") or item_url,
            title=title,
            company=source_names[0] if source_names else "Organização indicada no anúncio",
            country=country,
            location=", ".join(dict.fromkeys(location_parts)) or country,
            remote=bool(re.search(r"remote|remotely|home.?based|telecommut", f"{title} {body}", re.I)),
            kind=fields.get("type") or "full-time",
            experience=fields.get("experience") or "",
            description=body or how_to_apply,
            requirements=[],
            apply_url=item_url,
            source_url=item_url,
            published=published,
            expires=expires,
        ))
    return records

def main() -> int:
    all_records = []
    failures = []
    for name, fetcher in (("Arbeitnow", fetch_arbeitnow), ("ReliefWeb", fetch_reliefweb)):
        try:
            found = fetcher()
            print(f"{name}: {len(found)} vaga(s) recolhida(s).")
            all_records.extend(found)
        except Exception as exc:  # uma API indisponível não impede a outra
            failures.append(f"{name}: {exc}")
            print(f"ERRO {name}: {exc}", file=sys.stderr)

    # Deduplicação por URL de candidatura, preservando a primeira fonte.
    unique = {}
    for job in all_records:
        key = job["apply_url"].rstrip("/").lower()
        unique.setdefault(key, job)

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(
        json.dumps(list(unique.values()), ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Total: {len(unique)} vaga(s) guardadas em {OUTPUT.relative_to(ROOT) if OUTPUT.is_relative_to(ROOT) else OUTPUT}.")
    print("Todas as vagas ficam como draft e exigem revisão humana antes da publicação.")
    if failures:
        print("Concluído com avisos: " + " | ".join(failures), file=sys.stderr)
        return 1 if not unique else 0
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
