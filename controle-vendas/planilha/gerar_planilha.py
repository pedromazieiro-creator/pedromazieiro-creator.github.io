"""Gera a planilha "Controle de Vendas" com dados fictícios.

Uso:  python gerar_planilha.py
Saída: controle-vendas.xlsx (abre no Excel, LibreOffice e Google Sheets)

Preço, custo e totais dos pedidos vêm de fórmulas ligadas aos cadastros;
Metas, Ranking e Painel se atualizam ao lançar novos pedidos.
"""
import json
import random
from datetime import date, timedelta
from pathlib import Path

from openpyxl import Workbook
from openpyxl.chart import BarChart, LineChart, Reference
from openpyxl.formatting.rule import CellIsRule, DataBarRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

AQUI = Path(__file__).parent
ANO = 2026
HOJE = date(ANO, 12, 17)
EMPRESA = "Casa Ipê Decor (empresa fictícia)"

VERDE = "00463C"
LIMA = "E6F5C8"
CORAL = "F2705A"
CINZA = "F4F6F5"
MOEDA = 'R$ #,##0.00;[Red]-R$ #,##0.00'
MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]

# (código, produto, categoria, preço, custo)
PRODUTOS = [
    ("P001", "Almofada linho 45cm", "Têxtil", 89.90, 38.00),
    ("P002", "Manta tricô", "Têxtil", 219.00, 96.00),
    ("P003", "Tapete sisal 1,5x2m", "Têxtil", 649.00, 310.00),
    ("P004", "Vaso cerâmica M", "Decoração", 129.00, 52.00),
    ("P005", "Vaso cerâmica G", "Decoração", 189.00, 79.00),
    ("P006", "Espelho redondo 60cm", "Decoração", 359.00, 160.00),
    ("P007", "Quadro botânico 40x60", "Decoração", 159.00, 61.00),
    ("P008", "Luminária de mesa", "Iluminação", 279.00, 128.00),
    ("P009", "Pendente palha", "Iluminação", 399.00, 182.00),
    ("P010", "Vela aromática", "Aromas", 59.90, 21.00),
    ("P011", "Difusor de varetas", "Aromas", 79.90, 29.00),
    ("P012", "Jogo americano (4 un.)", "Mesa posta", 119.00, 47.00),
    ("P013", "Conjunto de taças (6 un.)", "Mesa posta", 249.00, 118.00),
    ("P014", "Bandeja madeira", "Mesa posta", 139.00, 58.00),
]
VENDEDORES = [("Ana Ribeiro", 11000), ("Bruno Costa", 8500), ("Carla Nunes", 7500), ("Loja online", 7000)]
CANAIS = ["Loja física", "Instagram", "Site", "WhatsApp"]
STATUS = ["Entregue", "Faturado", "Em separação", "Cancelado"]
NOMES = ["Mariana", "João", "Fernanda", "Ricardo", "Patrícia", "Lucas", "Beatriz", "Gustavo", "Juliana", "Rafael",
         "Camila", "Thiago", "Larissa", "Diego", "Aline", "Felipe", "Renata", "André", "Sofia", "Marcelo"]
SOBRENOMES = ["Almeida", "Barros", "Cardoso", "Dias", "Esteves", "Farias", "Gomes", "Lima", "Moura", "Pires"]


def gerar(seed=7):
    rnd = random.Random(seed)
    clientes = sorted({f"{rnd.choice(NOMES)} {rnd.choice(SOBRENOMES)}" for _ in range(70)})[:55]
    peso_cli = [rnd.paretovariate(2.0) for _ in clientes]  # poucos clientes compram muito (curva ABC)
    peso_prod = [5, 2, 1, 4, 3, 1.5, 3, 2, 1.2, 6, 5, 3, 1.5, 2.5]
    pedidos = []
    n = 1
    d = date(ANO, 1, 2)
    while d <= HOJE:
        saz = 1.0 + 0.6 * (d.month in (11, 12)) + 0.25 * (d.month == 5) - 0.15 * (d.month in (1, 2))
        for _ in range(rnd.choices([2, 3, 4, 5, 6], [1, 3, 4, 2, 1])[0] if d.weekday() < 6 else 0):
            if rnd.random() > 0.85 * saz:
                continue
            vend, _ = rnd.choices(VENDEDORES, [4, 3, 3, 3])[0]
            canal = "Site" if vend == "Loja online" else rnd.choices(CANAIS, [5, 2, 0, 3])[0]
            cli = rnd.choices(clientes, peso_cli)[0]
            for _item in range(rnd.choices([1, 2, 3], [5, 3, 1])[0]):
                prod = rnd.choices(PRODUTOS, peso_prod)[0]
                qtd = rnd.choices([1, 2, 3, 4], [6, 3, 1, 0.5])[0]
                desc = rnd.choices([0, 0.05, 0.1], [7, 2, 1])[0]
                idade = (HOJE - d).days
                status = ("Em separação" if idade < 3 else "Faturado" if idade < 8 else "Entregue")
                if rnd.random() < 0.03:
                    status = "Cancelado"
                pedidos.append({"pedido": f"PV-{n:04d}", "data": d, "cliente": cli, "vendedor": vend,
                                "canal": canal, "codigo": prod[0], "qtd": qtd, "desconto": desc, "status": status})
            n += 1
        d += timedelta(days=1)
    return pedidos, clientes


def titulo(ws, texto, sub):
    ws["A1"] = texto
    ws["A1"].font = Font(size=18, bold=True, color=VERDE)
    ws["A2"] = sub
    ws["A2"].font = Font(size=10, italic=True, color="666666")
    ws.sheet_view.showGridLines = False


def cabecalho(ws, linha, valores, col=1):
    for i, v in enumerate(valores):
        c = ws.cell(row=linha, column=col + i, value=v)
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor=VERDE)
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)


def larguras(ws, valores):
    for i, w in enumerate(valores, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w


def main():
    pedidos, clientes = gerar()
    wb = Workbook()

    # ---------- Início ----------
    ws = wb.active
    ws.title = "Início"
    titulo(ws, "Controle de Vendas", EMPRESA)
    passos = [
        ("1. Pedidos", "Uma linha por item vendido. Preço, custo, total e margem são calculados pelo código do produto."),
        ("2. Produtos", "Cadastro com preço de venda e custo. Mudou o preço? Altere aqui."),
        ("3. Vendedores", "Meta mensal de cada vendedor ou canal."),
        ("4. Metas", "Realizado x meta por mês e vendedor, com % de atingimento."),
        ("5. Ranking", "Produtos e clientes que mais faturam, com curva ABC de clientes."),
        ("6. Painel", "Faturamento, ticket médio, margem e gráfico mensal contra a meta."),
        ("", ""),
        ("Observação", "Pedidos cancelados não entram em nenhum total. Todos os dados são fictícios."),
    ]
    for i, (a, b) in enumerate(passos, start=4):
        ws.cell(row=i, column=1, value=a).font = Font(bold=True, color=VERDE)
        ws.cell(row=i, column=2, value=b)
    larguras(ws, [16, 100])

    # ---------- Produtos ----------
    wp = wb.create_sheet("Produtos")
    titulo(wp, "Produtos", "Preço de venda e custo unitário")
    cabecalho(wp, 4, ["Código", "Produto", "Categoria", "Preço", "Custo", "Margem"])
    for i, (cod, nome, cat, preco, custo) in enumerate(PRODUTOS, start=5):
        for j, v in enumerate((cod, nome, cat, preco, custo), start=1):
            wp.cell(row=i, column=j, value=v)
        wp.cell(row=i, column=4).number_format = MOEDA
        wp.cell(row=i, column=5).number_format = MOEDA
        wp.cell(row=i, column=6, value=f"=IFERROR(1-E{i}/D{i},0)").number_format = "0.0%"
    fim_prod = 4 + len(PRODUTOS) + 30  # espaço para novos produtos
    larguras(wp, [9, 28, 14, 12, 12, 9])

    # ---------- Vendedores ----------
    wv = wb.create_sheet("Vendedores")
    titulo(wv, "Vendedores e canais", "Meta mensal de faturamento")
    cabecalho(wv, 4, ["Vendedor", "Meta mensal"])
    for i, (nome, meta) in enumerate(VENDEDORES, start=5):
        wv.cell(row=i, column=1, value=nome)
        wv.cell(row=i, column=2, value=meta).number_format = MOEDA
    fim_vend = 4 + len(VENDEDORES)
    cabecalho(wv, 4, ["Canal"], col=4)
    for i, c in enumerate(CANAIS, start=5):
        wv.cell(row=i, column=4, value=c)
    cabecalho(wv, 4, ["Status"], col=6)
    for i, s in enumerate(STATUS, start=5):
        wv.cell(row=i, column=6, value=s)
    larguras(wv, [18, 14, 3, 14, 3, 14])

    # ---------- Clientes ----------
    wc = wb.create_sheet("Clientes")
    titulo(wc, "Clientes", "Cadastro simples (dados fictícios)")
    cabecalho(wc, 4, ["Cliente", "Cidade", "Primeira compra", "Itens comprados", "Total comprado"])
    rnd = random.Random(3)
    cidades = ["Brasília", "Taguatinga", "Sobradinho", "Águas Claras", "Guará", "Lago Sul"]
    for i, c in enumerate(clientes, start=5):
        wc.cell(row=i, column=1, value=c)
        wc.cell(row=i, column=2, value=rnd.choice(cidades))
    fim_cli = 4 + len(clientes)

    # ---------- Pedidos ----------
    wped = wb.create_sheet("Pedidos")
    titulo(wped, "Pedidos", "Uma linha por item. Colunas cinzas são calculadas.")
    cols = ["Pedido", "Data", "Cliente", "Vendedor", "Canal", "Código", "Qtd", "Desconto", "Status",
            "Produto", "Preço un.", "Total", "Custo", "Lucro bruto", "Mês"]
    cabecalho(wped, 4, cols)
    wped.freeze_panes = "A5"
    p, u = 5, 5 + len(pedidos) + 300
    cinza = PatternFill("solid", fgColor=CINZA)
    prod_rng = f"Produtos!$A$5:$E${fim_prod}"
    for i in range(p, u + 1):
        k = i - p
        if k < len(pedidos):
            x = pedidos[k]
            for j, key in enumerate(("pedido", "data", "cliente", "vendedor", "canal", "codigo", "qtd",
                                     "desconto", "status"), start=1):
                wped.cell(row=i, column=j, value=x[key])
        wped.cell(row=i, column=10, value=f'=IF(F{i}="","",IFERROR(VLOOKUP(F{i},{prod_rng},2,FALSE),"?"))')
        wped.cell(row=i, column=11, value=f'=IF(F{i}="","",IFERROR(VLOOKUP(F{i},{prod_rng},4,FALSE),0))')
        wped.cell(row=i, column=12, value=f'=IF(F{i}="","",IF(I{i}="Cancelado",0,G{i}*K{i}*(1-H{i})))')
        wped.cell(row=i, column=13,
                  value=f'=IF(F{i}="","",IF(I{i}="Cancelado",0,G{i}*IFERROR(VLOOKUP(F{i},{prod_rng},5,FALSE),0)))')
        wped.cell(row=i, column=14, value=f'=IF(F{i}="","",L{i}-M{i})')
        wped.cell(row=i, column=15, value=f'=IF(B{i}="","",MONTH(B{i}))')
        wped.cell(row=i, column=2).number_format = "DD/MM/YYYY"
        wped.cell(row=i, column=8).number_format = "0%"
        for c in (11, 12, 13, 14):
            wped.cell(row=i, column=c).number_format = MOEDA
        for c in range(10, 16):
            wped.cell(row=i, column=c).fill = cinza
    for formula, col in ((f"=Produtos!$A$5:$A${fim_prod}", "F"), (f"=Clientes!$A$5:$A${fim_cli + 200}", "C"),
                         (f"=Vendedores!$A$5:$A${fim_vend}", "D"), ("=Vendedores!$D$5:$D$8", "E"),
                         ("=Vendedores!$F$5:$F$8", "I")):
        dv = DataValidation(type="list", formula1=formula, allow_blank=True)
        wped.add_data_validation(dv)
        dv.add(f"{col}{p}:{col}{u}")
    wped.conditional_formatting.add(f"I{p}:I{u}", CellIsRule(operator="equal", formula=['"Cancelado"'],
                                                             font=Font(color="9C2A16", strike=True)))
    wped.auto_filter.ref = f"A4:O{u}"
    larguras(wped, [10, 11, 20, 14, 12, 8, 5, 9, 13, 26, 11, 12, 11, 12, 5])

    def R(col):
        return f"Pedidos!${col}${p}:${col}${u}"

    # completa Clientes com fórmulas
    for i in range(5, fim_cli + 1):
        wc.cell(row=i, column=3, value=f'=IFERROR(_xlfn.MINIFS({R("B")},{R("C")},A{i}),"")').number_format = "DD/MM/YYYY"
        wc.cell(row=i, column=4, value=f'=COUNTIFS({R("C")},A{i})')
        wc.cell(row=i, column=5, value=f'=SUMIFS({R("L")},{R("C")},A{i})').number_format = MOEDA
        # posição única no ranking (desempate pela linha)
        wc.cell(row=i, column=6, value=f"=RANK(E{i},$E$5:$E${fim_cli})+COUNTIF($E$5:E{i},E{i})-1")
    cabecalho(wc, 4, ["Posição"], col=6)
    larguras(wc, [22, 14, 15, 9, 15, 9])

    # ---------- Metas ----------
    wm = wb.create_sheet("Metas")
    titulo(wm, "Metas", "Realizado x meta por vendedor (pedidos cancelados não contam)")
    cabecalho(wm, 4, ["Vendedor"] + MESES + ["Ano"])
    linha = 5
    for nome, _ in VENDEDORES:
        wm.cell(row=linha, column=1, value=nome).font = Font(bold=True)
        wm.cell(row=linha + 1, column=1, value="  Meta")
        wm.cell(row=linha + 2, column=1, value="  % atingido")
        for m in range(1, 13):
            L = get_column_letter(m + 1)
            wm.cell(row=linha, column=m + 1,
                    value=f'=SUMIFS({R("L")},{R("D")},$A{linha},{R("O")},{m})').number_format = MOEDA
            wm.cell(row=linha + 1, column=m + 1,
                    value=f'=VLOOKUP($A{linha},Vendedores!$A$5:$B${fim_vend},2,FALSE)').number_format = MOEDA
            wm.cell(row=linha + 2, column=m + 1,
                    value=f"=IFERROR({L}{linha}/{L}{linha + 1},0)").number_format = "0%"
        wm.cell(row=linha, column=14, value=f"=SUM(B{linha}:M{linha})").number_format = MOEDA
        wm.cell(row=linha + 1, column=14, value=f"=SUM(B{linha + 1}:M{linha + 1})").number_format = MOEDA
        wm.cell(row=linha + 2, column=14, value=f"=IFERROR(N{linha}/N{linha + 1},0)").number_format = "0%"
        rng = f"B{linha + 2}:N{linha + 2}"
        wm.conditional_formatting.add(rng, CellIsRule(operator="greaterThanOrEqual", formula=["1"],
                                                      fill=PatternFill("solid", fgColor=LIMA),
                                                      font=Font(color=VERDE, bold=True)))
        wm.conditional_formatting.add(rng, CellIsRule(operator="lessThan", formula=["0.8"],
                                                      font=Font(color="9C2A16")))
        linha += 4
    larguras(wm, [18] + [12] * 13)
    wm.freeze_panes = "B5"

    # ---------- Ranking ----------
    wr = wb.create_sheet("Ranking")
    titulo(wr, "Ranking", "Produtos e clientes por faturamento")
    cabecalho(wr, 4, ["Código", "Produto", "Qtd vendida", "Faturamento", "Lucro bruto", "Posição"])
    pi, pf = 5, 4 + len(PRODUTOS)
    for i, prod in enumerate(PRODUTOS, start=pi):
        wr.cell(row=i, column=1, value=prod[0])
        wr.cell(row=i, column=2, value=f"=VLOOKUP(A{i},{prod_rng},2,FALSE)")
        wr.cell(row=i, column=3, value=f'=SUMIFS({R("G")},{R("F")},A{i},{R("I")},"<>Cancelado")')
        wr.cell(row=i, column=4, value=f'=SUMIFS({R("L")},{R("F")},A{i})').number_format = MOEDA
        wr.cell(row=i, column=5, value=f'=SUMIFS({R("N")},{R("F")},A{i})').number_format = MOEDA
        wr.cell(row=i, column=6, value=f"=RANK(D{i},$D${pi}:$D${pf})")
    wr.conditional_formatting.add(f"D{pi}:D{pf}", DataBarRule(start_type="min", end_type="max", color="7FB8A4"))

    cabecalho(wr, 4, ["Cliente", "Faturamento", "% do total", "% acumulado", "Classe ABC"], col=8)
    # clientes em ordem de faturamento, pela coluna Posição da aba Clientes
    ci, cf = 5, 4 + len(clientes)
    for k in range(len(clientes)):
        r = ci + k
        wr.cell(row=r, column=8,
                value=f"=INDEX(Clientes!$A$5:$A${fim_cli},MATCH({k + 1},Clientes!$F$5:$F${fim_cli},0))")
        wr.cell(row=r, column=9, value=f"=SUMIFS(Clientes!$E$5:$E${fim_cli},Clientes!$A$5:$A${fim_cli},H{r})"
                ).number_format = MOEDA
        wr.cell(row=r, column=10, value=f"=IFERROR(I{r}/SUM($I${ci}:$I${cf}),0)").number_format = "0.0%"
        wr.cell(row=r, column=11, value=f"=SUM($J${ci}:J{r})").number_format = "0.0%"
        wr.cell(row=r, column=12, value=f'=IF(K{r}-J{r}<0.8,"A",IF(K{r}-J{r}<0.95,"B","C"))')
    for letra, cor in (("A", LIMA), ("B", "FFF3D6"), ("C", "FBE0DA")):
        wr.conditional_formatting.add(f"L{ci}:L{cf}", CellIsRule(operator="equal", formula=[f'"{letra}"'],
                                                                 fill=PatternFill("solid", fgColor=cor)))
    larguras(wr, [8, 26, 11, 14, 14, 8, 3, 22, 14, 10, 12, 10])

    # ---------- Painel ----------
    wpn = wb.create_sheet("Painel", 1)
    titulo(wpn, "Painel de vendas", EMPRESA)
    borda = Border(*(Side(style="thin", color="D0D7D4"),) * 4)
    kpis = [
        ("Faturamento no ano", f"=SUM({R('L')})", MOEDA),
        ("Pedidos", f'=SUMPRODUCT(({R("A")}<>"")*({R("I")}<>"Cancelado")/COUNTIFS({R("A")},{R("A")}&""))', "0"),
        ("Ticket médio", "=IFERROR(A5/C5,0)", MOEDA),
        ("Margem bruta", f"=IFERROR(SUM({R('N')})/A5,0)", "0.0%"),
        ("Faturamento do mês", f"=SUMIFS({R('L')},{R('O')},MONTH(TODAY()))", MOEDA),
        ("Meta do mês", "=SUM(Vendedores!B5:B8)", MOEDA),
        ("% da meta do mês", "=IFERROR(A8/C8,0)", "0%"),
        ("Clientes ativos", '=COUNTIF(Clientes!D5:D200,">0")', "0"),
    ]
    for idx, (nome, f, fmt) in enumerate(kpis):
        col = 1 + (idx % 4) * 2
        row = 4 + (idx // 4) * 3
        a = wpn.cell(row=row, column=col, value=nome)
        a.font = Font(size=9, color="666666")
        v = wpn.cell(row=row + 1, column=col, value=f)
        v.font = Font(size=16, bold=True, color=VERDE)
        v.number_format = fmt
        for r in (row, row + 1):
            wpn.cell(row=r, column=col).border = borda
            wpn.cell(row=r, column=col).fill = PatternFill("solid", fgColor=CINZA)
    # KPIs ficam nas colunas A, C, E e G (linhas 5 e 8); as fórmulas acima dependem disso
    for col in range(1, 9):
        wpn.column_dimensions[get_column_letter(col)].width = 22 if col % 2 else 3
    wpn.cell(row=11, column=1, value="Mês").font = Font(bold=True)
    wpn.cell(row=11, column=2, value="Faturamento").font = Font(bold=True)
    wpn.cell(row=11, column=3, value="Meta").font = Font(bold=True)
    for m in range(12):
        r = 12 + m
        wpn.cell(row=r, column=1, value=MESES[m])
        wpn.cell(row=r, column=2, value=f"=SUMIFS({R('L')},{R('O')},{m + 1})").number_format = MOEDA
        wpn.cell(row=r, column=3, value="=SUM(Vendedores!$B$5:$B$8)").number_format = MOEDA
    bar = BarChart()
    bar.title = "Faturamento mensal x meta"
    bar.add_data(Reference(wpn, min_col=2, min_row=11, max_row=23), titles_from_data=True)
    bar.set_categories(Reference(wpn, min_col=1, min_row=12, max_row=23))
    bar.series[0].graphicalProperties.solidFill = VERDE
    line = LineChart()
    line.add_data(Reference(wpn, min_col=3, min_row=11, max_row=23), titles_from_data=True)
    line.series[0].graphicalProperties.line.solidFill = CORAL
    line.series[0].graphicalProperties.line.dashStyle = "dash"
    bar += line
    bar.height, bar.width = 8, 22
    wpn.add_chart(bar, "E11")

    wb.save(AQUI / "controle-vendas.xlsx")

    # mesmos dados para a demo web
    prods = [{"codigo": c, "nome": n, "categoria": cat, "preco": pr, "custo": cu} for c, n, cat, pr, cu in PRODUTOS]
    vends = [{"nome": n, "meta": m} for n, m in VENDEDORES]
    itens = [{**x, "data": x["data"].isoformat()} for x in pedidos]
    (AQUI.parent / "demo" / "dados.js").write_text(
        "// Gerado por planilha/gerar_planilha.py — dados fictícios\n"
        f"const PRODUTOS = {json.dumps(prods, ensure_ascii=False)};\n"
        f"const VENDEDORES = {json.dumps(vends, ensure_ascii=False)};\n"
        f"const CANAIS = {json.dumps(CANAIS, ensure_ascii=False)};\n"
        f"const CLIENTES = {json.dumps(clientes, ensure_ascii=False)};\n"
        f"const ITENS_EXEMPLO = {json.dumps(itens, ensure_ascii=False)};\n", encoding="utf-8")
    print(f"{len(itens)} itens, {len({x['pedido'] for x in pedidos})} pedidos, {len(clientes)} clientes")


if __name__ == "__main__":
    main()
