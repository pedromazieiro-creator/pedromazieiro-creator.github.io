"""Gera os dados fictícios do Café Aurora.

Uso:  python dados/gerar_dados.py
Saídas:
  app/dados.js             dados da demonstração que roda no navegador
  dados/lancamentos.csv    os mesmos dados, para importar na planilha Google
"""
import csv
import json
import random
from datetime import date, timedelta
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
HOJE = date(2026, 12, 17)

# nome, tipo, grupo (usado no relatório "para onde foi o dinheiro")
CATEGORIAS = [
    ("Vendas no balcão", "entrada", "Vendas"),
    ("Vendas por aplicativo", "entrada", "Vendas"),
    ("Encomendas", "entrada", "Vendas"),
    ("Ingredientes", "saida", "Fornecedores"),
    ("Embalagens", "saida", "Fornecedores"),
    ("Taxas de cartão e app", "saida", "Taxas e impostos"),
    ("Impostos", "saida", "Taxas e impostos"),
    ("Aluguel", "saida", "Custos fixos"),
    ("Equipe", "saida", "Custos fixos"),
    ("Luz e água", "saida", "Custos fixos"),
    ("Internet e sistemas", "saida", "Custos fixos"),
    ("Divulgação", "saida", "Custos fixos"),
    ("Manutenção", "saida", "Custos fixos"),
    ("Equipamentos", "saida", "Investimentos"),
]
TIPO = {n: t for n, t, _ in CATEGORIAS}


def gerar(seed=42):
    rnd = random.Random(seed)
    lancs = []

    def add(d, desc, cat, valor, venc=None):
        venc = venc or d
        recente = venc > HOJE - timedelta(days=12)
        pago = venc <= HOJE and not (recente and cat != "Vendas no balcão" and rnd.random() < 0.25)
        lancs.append({"data": d, "descricao": desc, "categoria": cat, "valor": round(valor, 2),
                      "vencimento": venc, "pago": pago})

    for mes in range(1, 13):
        saz = 1 + 0.18 * (mes in (5, 6, 7, 12)) - 0.08 * (mes in (1, 2))
        # em outubro um fornecedor reajustou preços: o sistema deve apontar isso
        alta_insumos = 1.16 if mes >= 10 else 1.0
        d = date(2026, mes, 1)
        while d.month == mes:
            add(d, "Vendas da semana", "Vendas no balcão", rnd.uniform(5200, 6800) * saz)
            add(d, "Repasse do iFood", "Vendas por aplicativo", rnd.uniform(2100, 3200) * saz, d + timedelta(days=7))
            d += timedelta(days=7)
        for _ in range(rnd.randint(2, 5)):
            dia = rnd.randint(1, 28)
            add(date(2026, mes, dia), f"Encomenda · {rnd.choice(['aniversário', 'café da manhã corporativo', 'coffee break', 'chá de bebê'])}",
                "Encomendas", rnd.uniform(450, 1900), date(2026, mes, min(dia + 5, 28)))
        receita = sum(l["valor"] for l in lancs if l["data"].month == mes and TIPO[l["categoria"]] == "entrada")
        add(date(2026, mes, 5), "Grãos e laticínios · Distribuidora Serra", "Ingredientes",
            receita * rnd.uniform(.19, .21) * alta_insumos, date(2026, mes, 15))
        add(date(2026, mes, 12), "Pães e doces · Padaria parceira", "Ingredientes",
            receita * rnd.uniform(.07, .085), date(2026, mes, 20))
        add(date(2026, mes, 8), "Copos, tampas e sacolas", "Embalagens", receita * rnd.uniform(.025, .035),
            date(2026, mes, 18))
        add(date(2026, mes, 28), "Taxas da maquininha e do app", "Taxas de cartão e app", receita * rnd.uniform(.05, .06))
        add(date(2026, mes, 1), "Aluguel do ponto", "Aluguel", 4800, date(2026, mes, 5))
        add(date(2026, mes, 1), "Salários e encargos", "Equipe", 9200 + 400 * (mes >= 7), date(2026, mes, 5))
        add(date(2026, mes, 3), "Conta de luz e água", "Luz e água", rnd.uniform(1100, 1550), date(2026, mes, 10))
        add(date(2026, mes, 3), "Internet + sistema do caixa", "Internet e sistemas", 389.90, date(2026, mes, 10))
        add(date(2026, mes, 10), "Anúncios no Instagram", "Divulgação", rnd.uniform(400, 900))
        if rnd.random() < 0.4:
            add(date(2026, mes, rnd.randint(1, 28)), "Conserto da máquina de café", "Manutenção", rnd.uniform(250, 1200))
        add(date(2026, mes, 15), "DAS · Simples Nacional", "Impostos", receita * 0.06, date(2026, mes, 20))
    add(date(2026, 3, 14), "Moedor novo", "Equipamentos", 3890)
    add(date(2026, 9, 2), "Vitrine refrigerada", "Equipamentos", 6450, date(2026, 9, 30))
    # contas que ainda vão vencer (já lançadas)
    add(date(2026, 12, 15), "13º salário (2ª parcela)", "Equipe", 5100, date(2026, 12, 20))

    lancs = [l for l in lancs if l["data"] <= HOJE]
    lancs.sort(key=lambda l: (l["data"], l["descricao"]))
    for i, l in enumerate(lancs, start=1):
        l["id"] = i
    return lancs


def main():
    lancs = gerar()
    cats = [{"nome": n, "tipo": t, "grupo": g} for n, t, g in CATEGORIAS]
    js = [{**l, "data": l["data"].isoformat(), "vencimento": l["vencimento"].isoformat()} for l in lancs]
    (RAIZ / "app" / "dados.js").write_text(
        "// Dados fictícios da demonstração · gerado por dados/gerar_dados.py\n"
        f"window.DEMO = {json.dumps({'hoje': HOJE.isoformat(), 'empresa': 'Café Aurora', 'categorias': cats, 'lancamentos': js}, ensure_ascii=False)};\n",
        encoding="utf-8")
    with open(RAIZ / "dados" / "lancamentos.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["ID", "Data", "Descrição", "Categoria", "Valor", "Vencimento", "Pago"])
        for l in lancs:
            w.writerow([l["id"], l["data"].strftime("%d/%m/%Y"), l["descricao"], l["categoria"],
                        f'{l["valor"]:.2f}'.replace(".", ","), l["vencimento"].strftime("%d/%m/%Y"),
                        "Sim" if l["pago"] else "Não"])
    print(f"{len(lancs)} lançamentos")


if __name__ == "__main__":
    main()
