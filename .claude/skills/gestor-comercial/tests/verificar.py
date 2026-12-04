#!/usr/bin/env python3
"""Verificações determinísticas da skill gestor-comercial.

Executa (1) contas dos cenários 1, 3 e 8, (2) estrutura/frontmatter,
(3) links entre arquivos, (4) busca por dados sensíveis/reais nos arquivos.
Não substitui a avaliação comportamental (ver testes-validacao.md).
Uso: python3 verificar.py
"""
import re, sys, pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent
falhas = []

def ok(cond, msg):
    print(("OK    " if cond else "FALHA ") + msg)
    if not cond:
        falhas.append(msg)

def pct(a, b):
    return round(a / b * 100, 2)

# --- Cenário 1
ok(pct(200, 1000) == 20.0, "T1 agendamento 200/1000 = 20%")
ok(pct(80, 1000) == 8.0, "T1 comparecimento s/ leads 80/1000 = 8%")
ok(pct(80, 200) == 40.0, "T1 show-rate 80/200 = 40%")
ok(pct(200 - 80, 200) == 60.0, "T1 no-show 60% (se todos elegíveis)")

# --- Cenário 3
ok(180 > 150, "T3 inconsistência: vendas (180) > comparecimentos (150)")
ok(pct(300, 1000) == 30.0, "T3 agendamento 300/1000 = 30%")
ok(pct(150, 1000) == 15.0, "T3 comparecimento s/ leads 15%")
ok(pct(150, 300) == 50.0, "T3 show-rate 150/300 = 50%")
ok(pct(180, 150) == 120.0, "T3 vendas/comparecimentos = 120% (impossível na mesma coorte)")
ok(90000 / 180 == 500.0, "T3 ticket = R$ 500 (conferir conceito de venda)")

# --- Cenário 8: as três taxas não fecham entre si
esperado = 18 * 0.75
ok(abs(esperado - 13.5) < 1e-9, "T8 comparecimento esperado s/ leads = 18% x 75% = 13,5%")
ok(round(8 / 0.75, 2) == 10.67, "T8 agendamentos elegíveis implícitos = 8%/0,75 = 10,67% dos leads")
ok(round(8 / 18 * 100, 1) == 44.4, "T8 8%/18% = 44,4% (não 75%) se mesma base")

# --- Cenários B/C/D/F/G (benchmarks de consulta paga — Modelo B)
ok(pct(15, 100) == 15.0 and round(15 * 0.75, 2) == 11.25, "Categoria 1 (R$1-99): agendamento min 15%, comparecimento esperado 11,25%")
ok(pct(12, 100) == 12.0 and round(12 * 0.75, 2) == 9.0, "Categoria 2 (R$100-199): agendamento min 12%, comparecimento esperado 9%")
ok(pct(10, 100) == 10.0 and round(10 * 0.75, 2) == 7.5, "Categoria 3 (R$200+): agendamento min 10%, comparecimento esperado 7,5%")
ok(20 >= 15, "Cenário F: agendamento 20% está acima do mínimo gratuito/pago")
ok(55 < 70, "Cenário F: show-rate 55% está abaixo da faixa 70-80% (gargalo no comparecimento)")
ok(9 < 10, "Cenário G: agendamento 9% com consulta de R$300 está abaixo do mínimo da Categoria 3 (10%)")

# --- Estrutura
esperados = [
    "SKILL.md",
    "references/indicadores-e-metricas.md", "references/gestao-crc-e-sdr.md",
    "references/diagnostico-comercial.md", "references/relatorios-gerenciais.md",
    "references/crm-e-processos.md", "references/gestao-de-pessoas.md",
    "references/marketing-e-performance.md", "references/vendas-e-conversao.md",
    "references/planos-de-acao.md", "references/isolamento-multicliente.md",
    "tests/testes-validacao.md",
]
for e in esperados:
    p = RAIZ / e
    ok(p.is_file() and p.stat().st_size > 1500, f"arquivo existe e não é vazio: {e}")

skill = (RAIZ / "SKILL.md").read_text(encoding="utf-8")
m = re.match(r"---\n(.*?)\n---\n", skill, re.S)
ok(bool(m), "SKILL.md tem frontmatter")
if m:
    fm = m.group(1)
    ok(re.search(r"^name:\s*gestor-comercial\s*$", fm, re.M) is not None, "frontmatter name = gestor-comercial (igual à pasta)")
    ok("description:" in fm, "frontmatter tem description")
    desc = re.search(r"description:\s*>-?\n((?:  .*\n?)+)", fm)
    ok(bool(desc) and len(" ".join(desc.group(1).split())) <= 1024, "description <= 1024 caracteres")
ok(len(skill.splitlines()) <= 500, f"SKILL.md curto ({len(skill.splitlines())} linhas)")

# links references/*.md citados em SKILL.md existem
for ref in set(re.findall(r"`((?:references|tests)/[\w\-]+\.md)`", skill)):
    ok((RAIZ / ref).is_file(), f"referência citada existe: {ref}")

# --- Segurança: sem credenciais nem telefones/e-mails reais
padroes = {
    "chave/token": r"(eyJ[A-Za-z0-9_\-]{20,}|sk-[A-Za-z0-9]{20,}|service_role|apikey\s*[:=])",
    "telefone": r"\(?\b\d{2}\)?\s?9?\d{4}-?\d{4}\b",
    "e-mail": r"[\w.+-]+@[\w-]+\.[\w.]+",
}
for arq in RAIZ.rglob("*.md"):
    txt = arq.read_text(encoding="utf-8")
    for nome, pad in padroes.items():
        ok(re.search(pad, txt) is None, f"sem {nome}: {arq.relative_to(RAIZ)}")

print()
print("RESULTADO:", "TODAS AS VERIFICAÇÕES PASSARAM" if not falhas else f"{len(falhas)} FALHA(S)")
sys.exit(1 if falhas else 0)
