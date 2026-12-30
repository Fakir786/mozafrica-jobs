# MozAfrica Jobs

Portal bilingue (PT por defeito / EN) de vagas reais e verificadas em Moçambique, África, mercados internacionais e trabalho remoto. Arquitetura estática de orçamento zero para **GitHub Pages** — sem backend próprio e 100% gratuito para candidatos.

## Regras estritas
- Nunca inventar vagas, empresas, salários ou links de candidatura.
- Nunca cobrar taxas a candidatos.
- Nunca guardar senhas, tokens ou credenciais em ficheiros públicos.
- Vagas com `expires_at` anterior à data atual são ocultadas automaticamente e não recebem `JobPosting` JSON-LD.

## Como adicionar uma vaga real verificada
1. Confirme a fonte oficial da vaga e copie os URLs exatos em `https://` (`apply_url` e `source_url`).
2. Edite `data/jobs-active.json` seguindo o esquema em `data/job-schema.json`.
3. Use apenas IDs de categoria existentes em `data/taxonomies.json` (15 categorias canónicas).
4. Garanta que o `id` é único (`^[a-z0-9-]+$`) e não existe em `data/jobs-active.json` nem em `data/jobs-archive.json`.
5. Defina `salary` como `null` (ou `verified: false`) se o salário não estiver divulgado na fonte oficial.
6. Quando uma vaga expirar, mova o registo de `data/jobs-active.json` para `data/jobs-archive.json` com `"status": "expired"`.

## Validar localmente
```bash
node -e '
const fs = require("fs");
for (const f of ["data/taxonomies.json", "data/job-schema.json", "data/jobs-active.json", "data/jobs-archive.json"]) {
  JSON.parse(fs.readFileSync(f, "utf8"));
  console.log("OK:", f);
}
'
```
O workflow `.github/workflows/validate-jobs.yml` corre automaticamente no GitHub Actions em pushes/PRs para `data/**`, validando sintaxe JSON, IDs únicos, campos obrigatórios, categorias, datas e URLs `https://`.

## Ativar o GitHub Pages
1. Faça push do repositório para o GitHub (`main`).
2. Abra **Settings → Pages**.
3. Em **Build and deployment**, escolha **Deploy from a branch**.
4. Selecione a branch **`main`** e a pasta **`/ (root)`**, depois clique em **Save**.
5. O site ficará disponível em `https://fakir786.github.io/mozafrica-jobs/`.
