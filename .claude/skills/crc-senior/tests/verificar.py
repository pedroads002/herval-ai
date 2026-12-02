#!/usr/bin/env python3
"""Verificações determinísticas da skill crc-senior.

(1) estrutura e frontmatter, (2) links entre arquivos, (3) segurança (sem chaves,
telefones, e-mails nem dado de clínica real), (4) exemplos de fala da Helô na
biblioteca de casos respeitam regras objetivas de produção (palavras proibidas,
uma pergunta, tamanho). Não substitui a avaliação comportamental.
Uso: python3 -I verificar.py
"""
import re, sys, pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent
falhas = []

def ok(cond, msg):
    print(("OK    " if cond else "FALHA ") + msg)
    if not cond:
        falhas.append(msg)

modulos = [
    "01-fundamentos-crc", "02-psicologia-do-consumidor", "03-qualificacao-avancada",
    "04-conexao-e-humanizacao", "05-construcao-de-valor", "06-persuasao-e-conducao",
    "07-objecoes-e-negociacao", "08-agendamento-e-compromisso", "09-reducao-de-no-show",
    "10-follow-up-e-reativacao", "11-comunicacao-whatsapp", "12-jornada-comercial",
    "13-metricas-e-performance", "14-personalizacao-por-clinica",
    "15-seguranca-e-limites-clinicos", "16-avaliacao-de-atendimentos",
    "17-biblioteca-de-casos",
]
for m in modulos:
    p = RAIZ / "references" / f"{m}.md"
    ok(p.is_file() and p.stat().st_size > 1800, f"módulo existe e tem conteúdo: {m}")

skill = (RAIZ / "SKILL.md").read_text(encoding="utf-8")
m = re.match(r"---\n(.*?)\n---\n", skill, re.S)
ok(bool(m), "SKILL.md tem frontmatter")
if m:
    fm = m.group(1)
    ok(re.search(r"^name:\s*crc-senior\s*$", fm, re.M) is not None, "name = crc-senior (igual à pasta)")
    d = re.search(r"description:\s*>-?\n((?:  .*\n?)+)", fm)
    ok(bool(d) and len(" ".join(d.group(1).split())) <= 1024, "description <= 1024 caracteres")
ok(len(skill.splitlines()) <= 500, f"SKILL.md curto ({len(skill.splitlines())} linhas)")

citados = set(re.findall(r"`(references/[\w\-]+\.md)`", skill))
ok(len(citados) == 17, f"SKILL.md cita os 17 módulos ({len(citados)})")
for ref in sorted(citados):
    ok((RAIZ / ref).is_file(), f"referência citada existe: {ref}")

# Links internos entre módulos (`NN` ou `NN e NN`) apontam para módulos existentes
for arq in (RAIZ / "references").glob("*.md"):
    txt = arq.read_text(encoding="utf-8")
    for num in re.findall(r"`(\d{2})`", txt):
        ok(any(x.startswith(num + "-") for x in modulos), f"remissão `{num}` válida em {arq.name}")

# Segurança
padroes = {
    "chave/token": r"(eyJ[A-Za-z0-9_\-]{20,}|sk-[A-Za-z0-9]{20,}|service_role|apikey\s*[:=])",
    "telefone": r"\(?\b\d{2}\)?\s?9?\d{4}-?\d{4}\b",
    "e-mail": r"[\w.+-]+@[\w-]+\.[\w.]+",
    "clínica real": r"(Geronimo|Mediterr[âa]neo|Jardim do Mar|goo\.gl)",
}
for arq in RAIZ.rglob("*.md"):
    t = arq.read_text(encoding="utf-8")
    for nome, pad in padroes.items():
        ok(re.search(pad, t) is None, f"sem {nome}: {arq.relative_to(RAIZ)}")

# Exemplos de fala da Helô (linhas "H:") na biblioteca de casos
casos = (RAIZ / "references" / "17-biblioteca-de-casos.md").read_text(encoding="utf-8")
proibidas = re.compile(r"gr[aá]tis|gratuit|de gra[cç]a|sem custo|sem compromisso|n[aã]o custa nada|sem pagar|n[aã]o paga", re.I)
falas = re.findall(r'\*\*Exemplo:\*\* H: "(.*?)"\s*$', casos, re.M)
ok(len(falas) >= 10, f"falas de exemplo encontradas ({len(falas)})")
for i, f in enumerate(falas, 1):
    blocos = [b for b in f.split(" / ") if b.strip()]
    ok(proibidas.search(f) is None, f"fala {i}: sem palavra proibida")
    ok(f.count("?") <= 1, f"fala {i}: no máximo uma pergunta")
    ok(len(blocos) <= 2, f"fala {i}: no máximo dois blocos")
    ok(all(len(b.split()) <= 40 for b in blocos), f"fala {i}: blocos curtos (<= 40 palavras)")
    ok(not re.match(r"^(Claro|Ok|Certo|Perfeito)\.", f), f"fala {i}: sem palavra solta de abertura")

# Os 17 casos pedidos existem
ok(len(re.findall(r"^## C\d+\.", casos, re.M)) == 17, "17 casos C1–C17 na biblioteca")
ok(len(re.findall(r"^### \d+\. ", (RAIZ / "references" / "16-avaliacao-de-atendimentos.md").read_text(encoding="utf-8"), re.M)) == 15, "15 critérios na matriz de auditoria")
ok(len(re.findall(r"^## \d+\. ", (RAIZ / "references" / "07-objecoes-e-negociacao.md").read_text(encoding="utf-8"), re.M)) == 14, "14 objeções cobertas no módulo 07")

print()
print("RESULTADO:", "TODAS AS VERIFICAÇÕES PASSARAM" if not falhas else f"{len(falhas)} FALHA(S)")
sys.exit(1 if falhas else 0)
