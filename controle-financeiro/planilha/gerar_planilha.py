"""Gera a planilha "Controle Financeiro" com dados fictícios.

Uso:  python gerar_planilha.py
Saída: controle-financeiro.xlsx (abre no Excel, LibreOffice e Google Sheets)

Todas as contas da planilha são fórmulas: ao lançar um novo registro na aba
Lançamentos, Fluxo de Caixa, DRE e Painel se atualizam sozinhos.
"""
import json
import random
from datetime import date, timedelta
from pathlib import Path

from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.table import Table, TableStyleInfo

AQUI = Path(__file__).parent
ANO = 2026
EMPRESA = "Café Aurora (empresa fictícia)"

VERDE = "00463C"
LIMA = "E6F5C8"
CORAL = "F2705A"
CINZA = "F4F6F5"

MOEDA = 'R$ #,##0.00;[Red]-R$ #,##0.00'

# Categorias: (nome, tipo, grupo da DRE)
CATEGORIAS = [
    ("Vendas balcão", "Entrada", "Receita"),
    ("Vendas delivery", "Entrada", "Receita"),
    ("Encomendas", "Entrada", "Receita"),
    ("Insumos", "Saída", "Custo variável"),
    ("Embalagens", "Saída", "Custo variável"),
    ("Taxas de cartão e app", "Saída", "Custo variável"),
    ("Aluguel", "Saída", "Despesa fixa"),
    ("Salários e encargos", "Saída", "Despesa fixa"),
    ("Energia e água", "Saída", "Despesa fixa"),
    ("Internet e sistemas", "Saída", "Despesa fixa"),
    ("Marketing", "Saída", "Despesa fixa"),
    ("Manutenção", "Saída", "Despesa fixa"),
    ("Impostos (Simples)", "Saída", "Impostos"),
    ("Equipamentos", "Saída", "Investimento"),
]
CONTAS = ["Banco", "Caixa", "Maquininha"]
GRUPOS_DRE = ["Receita", "Impostos", "Custo variável", "Despesa fixa", "Investimento"]
MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]


def gerar_lancamentos(seed=42):
    """Cria um ano de movimentação fictícia, com sazonalidade leve."""
    rnd = random.Random(seed)
    hoje = date(ANO, 12, 17)
    linhas = []

    def add(d, desc, cat, valor, conta, venc=None):
        tipo = next(t for n, t, _ in CATEGORIAS if n == cat)
        venc = venc or d
        pago = venc <= hoje and not (venc > hoje - timedelta(days=10) and rnd.random() < 0.35)
        linhas.append({
            "data": d, "descricao": desc, "tipo": tipo, "categoria": cat,
            "conta": conta, "valor": round(valor, 2), "vencimento": venc,
            "status": "Pago" if pago else "Pendente",
        })

    for mes in range(1, 13):
        saz = 1 + 0.18 * (mes in (5, 6, 7, 12)) - 0.08 * (mes in (1, 2))
        # receitas semanais
        d = date(ANO, mes, 1)
        while d.month == mes:
            if d > date(ANO, 12, 31):
                break
            add(d, "Vendas da semana", "Vendas balcão", rnd.uniform(5200, 6800) * saz, "Maquininha")
            add(d, "Repasse do aplicativo", "Vendas delivery", rnd.uniform(2100, 3200) * saz, "Banco",
                d + timedelta(days=7))
            d += timedelta(days=7)
        for _ in range(rnd.randint(2, 5)):
            dia = rnd.randint(1, 28)
            add(date(ANO, mes, dia), "Encomenda de evento", "Encomendas", rnd.uniform(450, 1900), "Banco",
                date(ANO, mes, min(dia + 5, 28)))
        receita_mes = sum(l["valor"] for l in linhas if l["data"].month == mes and l["tipo"] == "Entrada")
        # custos variáveis
        add(date(ANO, mes, 5), "Fornecedor de grãos e laticínios", "Insumos", receita_mes * rnd.uniform(.21, .25),
            "Banco", date(ANO, mes, 15))
        add(date(ANO, mes, 12), "Padaria parceira", "Insumos", receita_mes * rnd.uniform(.07, .09), "Banco",
            date(ANO, mes, 20))
        add(date(ANO, mes, 8), "Copos, tampas e sacolas", "Embalagens", receita_mes * rnd.uniform(.025, .035),
            "Banco", date(ANO, mes, 18))
        add(date(ANO, mes, 28), "Taxas do mês", "Taxas de cartão e app", receita_mes * rnd.uniform(.05, .06),
            "Maquininha")
        # fixas
        add(date(ANO, mes, 1), "Aluguel do ponto", "Aluguel", 4800, "Banco", date(ANO, mes, 5))
        add(date(ANO, mes, 1), "Folha de pagamento", "Salários e encargos", 9800 + 400 * (mes >= 7), "Banco",
            date(ANO, mes, 5))
        add(date(ANO, mes, 3), "Conta de luz e água", "Energia e água", rnd.uniform(1100, 1550), "Banco",
            date(ANO, mes, 10))
        add(date(ANO, mes, 3), "Internet + sistema PDV", "Internet e sistemas", 389.90, "Banco", date(ANO, mes, 10))
        add(date(ANO, mes, 10), "Anúncios e impulsionamento", "Marketing", rnd.uniform(400, 900), "Banco")
        if rnd.random() < 0.4:
            add(date(ANO, mes, rnd.randint(1, 28)), "Reparo de equipamento", "Manutenção", rnd.uniform(250, 1200),
                "Caixa")
        add(date(ANO, mes, 15), "DAS - Simples Nacional", "Impostos (Simples)", receita_mes * 0.06, "Banco",
            date(ANO, mes, 20))
    add(date(ANO, 3, 14), "Moedor novo", "Equipamentos", 3890, "Banco")
    add(date(ANO, 9, 2), "Vitrine refrigerada", "Equipamentos", 6450, "Banco", date(ANO, 9, 30))

    return sorted([l for l in linhas if l["data"] <= hoje],
                  key=lambda l: l["data"])


def estilo_titulo(ws, texto, sub):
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


def aba_instrucoes(wb):
    ws = wb.active
    ws.title = "Início"
    estilo_titulo(ws, "Controle Financeiro", EMPRESA)
    passos = [
        ("Como usar", None),
        ("1. Lançamentos", "Registre cada entrada ou saída em uma linha. Tipo e grupo vêm da categoria."),
        ("2. Status", "Marque Pago quando o dinheiro entrar ou sair. Pendentes viram contas a pagar/receber."),
        ("3. Fluxo de Caixa", "Resumo mês a mês por categoria, só com o que foi efetivamente pago."),
        ("4. DRE", "Resultado do ano: receita, impostos, custos, margem de contribuição e lucro."),
        ("5. Painel", "Indicadores do ano, saldo atual, pendências e gráfico de entradas x saídas."),
        ("6. Cadastros", "Inclua novas categorias ou contas aqui; as listas se atualizam."),
        ("", None),
        ("Observação", "Todos os dados são fictícios e servem apenas como demonstração."),
    ]
    for i, (a, b) in enumerate(passos, start=4):
        ws.cell(row=i, column=1, value=a).font = Font(bold=True, color=VERDE if b else "000000",
                                                      size=12 if b is None else 11)
        if b:
            ws.cell(row=i, column=2, value=b)
    ws.column_dimensions["A"].width = 20
    ws.column_dimensions["B"].width = 95


def aba_cadastros(wb):
    ws = wb.create_sheet("Cadastros")
    estilo_titulo(ws, "Cadastros", "Categorias e contas usadas nas listas")
    cabecalho(ws, 4, ["Categoria", "Tipo", "Grupo DRE"])
    for i, row in enumerate(CATEGORIAS, start=5):
        for j, v in enumerate(row, start=1):
            ws.cell(row=i, column=j, value=v)
    fim = 4 + len(CATEGORIAS)
    t = Table(displayName="tbCategorias", ref=f"A4:C{fim}")
    t.tableStyleInfo = TableStyleInfo(name="TableStyleLight1", showRowStripes=True)
    ws.add_table(t)
    cabecalho(ws, 4, ["Conta"], col=5)
    for i, c in enumerate(CONTAS, start=5):
        ws.cell(row=i, column=5, value=c)
    for col, w in zip("ABCDE", (26, 10, 18, 3, 14)):
        ws.column_dimensions[col].width = w
    return fim, 4 + len(CONTAS)


def aba_lancamentos(wb, lancs, fim_cat, fim_conta):
    ws = wb.create_sheet("Lançamentos")
    estilo_titulo(ws, "Lançamentos", "Uma linha por movimentação. Colunas cinzas são calculadas.")
    cols = ["Data", "Descrição", "Categoria", "Conta", "Valor", "Vencimento", "Status",
            "Tipo", "Grupo DRE", "Mês", "Valor com sinal"]
    cabecalho(ws, 4, cols)
    ws.freeze_panes = "A5"
    primeira = 5
    # espaço para novos lançamentos: fórmulas e validações vão além dos dados
    ultima = primeira + len(lancs) + 300
    calc_fill = PatternFill("solid", fgColor=CINZA)
    for i in range(primeira, ultima + 1):
        idx = i - primeira
        if idx < len(lancs):
            l = lancs[idx]
            ws.cell(row=i, column=1, value=l["data"])
            ws.cell(row=i, column=2, value=l["descricao"])
            ws.cell(row=i, column=3, value=l["categoria"])
            ws.cell(row=i, column=4, value=l["conta"])
            ws.cell(row=i, column=5, value=l["valor"])
            ws.cell(row=i, column=6, value=l["vencimento"])
            ws.cell(row=i, column=7, value=l["status"])
        ws.cell(row=i, column=8,
                value=f'=IF(C{i}="","",IFERROR(VLOOKUP(C{i},Cadastros!$A$5:$C${fim_cat},2,FALSE),"?"))')
        ws.cell(row=i, column=9,
                value=f'=IF(C{i}="","",IFERROR(VLOOKUP(C{i},Cadastros!$A$5:$C${fim_cat},3,FALSE),"?"))')
        ws.cell(row=i, column=10, value=f'=IF(A{i}="","",MONTH(A{i}))')
        ws.cell(row=i, column=11, value=f'=IF(E{i}="","",IF(H{i}="Saída",-E{i},E{i}))')
        for c in (1, 6):
            ws.cell(row=i, column=c).number_format = "DD/MM/YYYY"
        for c in (5, 11):
            ws.cell(row=i, column=c).number_format = MOEDA
        for c in range(8, 12):
            ws.cell(row=i, column=c).fill = calc_fill

    dv_cat = DataValidation(type="list", formula1=f"=Cadastros!$A$5:$A${fim_cat}", allow_blank=True)
    dv_conta = DataValidation(type="list", formula1=f"=Cadastros!$E$5:$E${fim_conta}", allow_blank=True)
    dv_status = DataValidation(type="list", formula1='"Pago,Pendente"', allow_blank=True)
    dv_valor = DataValidation(type="decimal", operator="greaterThan", formula1="0", allow_blank=True,
                              error="Digite o valor positivo; o tipo (entrada/saída) vem da categoria.",
                              showErrorMessage=True)
    for dv, col in ((dv_cat, "C"), (dv_conta, "D"), (dv_status, "G"), (dv_valor, "E")):
        ws.add_data_validation(dv)
        dv.add(f"{col}{primeira}:{col}{ultima}")

    rng = f"A{primeira}:K{ultima}"
    ws.conditional_formatting.add(
        rng, FormulaRule(formula=[f'AND($G{primeira}="Pendente",$F{primeira}<TODAY())'],
                         fill=PatternFill("solid", fgColor="FBE0DA"), font=Font(color="9C2A16")))
    ws.conditional_formatting.add(
        f"G{primeira}:G{ultima}", CellIsRule(operator="equal", formula=['"Pago"'],
                                              font=Font(color=VERDE, bold=True)))
    ws.auto_filter.ref = f"A4:K{ultima}"
    for col, w in zip("ABCDEFGHIJK", (12, 34, 22, 13, 14, 12, 11, 9, 15, 6, 15)):
        ws.column_dimensions[col].width = w
    return primeira, ultima


def ref(col, p, u):
    return f"Lançamentos!${col}${p}:${col}${u}"


def aba_fluxo(wb, p, u, fim_cat):
    ws = wb.create_sheet("Fluxo de Caixa")
    estilo_titulo(ws, "Fluxo de Caixa", "Somente valores com status Pago, por mês de lançamento")
    cabecalho(ws, 4, ["Categoria"] + MESES + ["Total"])
    linha = 5
    blocos = {}
    for tipo in ("Entrada", "Saída"):
        ws.cell(row=linha, column=1, value="ENTRADAS" if tipo == "Entrada" else "SAÍDAS").font = Font(
            bold=True, color=VERDE)
        linha += 1
        ini = linha
        for nome, t, _ in CATEGORIAS:
            if t != tipo:
                continue
            ws.cell(row=linha, column=1, value=nome)
            for m in range(1, 13):
                c = ws.cell(row=linha, column=1 + m, value=(
                    f'=SUMIFS({ref("E", p, u)},{ref("C", p, u)},$A{linha},'
                    f'{ref("J", p, u)},{m},{ref("G", p, u)},"Pago")'))
                c.number_format = MOEDA
            ws.cell(row=linha, column=14, value=f"=SUM(B{linha}:M{linha})").number_format = MOEDA
            linha += 1
        ws.cell(row=linha, column=1, value=f"Total de {tipo.lower()}s").font = Font(bold=True)
        for col in range(2, 15):
            L = get_column_letter(col)
            c = ws.cell(row=linha, column=col, value=f"=SUM({L}{ini}:{L}{linha - 1})")
            c.number_format = MOEDA
            c.font = Font(bold=True)
            c.fill = PatternFill("solid", fgColor=LIMA)
        blocos[tipo] = linha
        linha += 2
    ws.cell(row=linha, column=1, value="Saldo do mês").font = Font(bold=True, color="FFFFFF")
    ws.cell(row=linha + 1, column=1, value="Saldo acumulado").font = Font(bold=True)
    for col in range(1, 15):
        ws.cell(row=linha, column=col).fill = PatternFill("solid", fgColor=VERDE)
    for col in range(2, 15):
        L = get_column_letter(col)
        c = ws.cell(row=linha, column=col, value=f"={L}{blocos['Entrada']}-{L}{blocos['Saída']}")
        c.number_format = MOEDA
        c.font = Font(bold=True, color="FFFFFF")
        if col <= 13:
            prev = f"{get_column_letter(col - 1)}{linha + 1}+" if col > 2 else ""
            ws.cell(row=linha + 1, column=col, value=f"={prev}{L}{linha}").number_format = MOEDA
    ws.column_dimensions["A"].width = 24
    for col in range(2, 15):
        ws.column_dimensions[get_column_letter(col)].width = 13
    ws.freeze_panes = "B5"
    return blocos, linha


def aba_dre(wb, p, u):
    ws = wb.create_sheet("DRE")
    estilo_titulo(ws, "DRE simplificada", f"Demonstração do resultado de {ANO} (regime de competência)")
    cabecalho(ws, 4, ["Linha", "Valor", "% da receita"])

    def soma(grupo):
        return f'SUMIFS({ref("E", p, u)},{ref("I", p, u)},"{grupo}")'

    linhas = [
        ("Receita bruta", f"={soma('Receita')}", False),
        ("(-) Impostos", f"=-{soma('Impostos')}", False),
        ("Receita líquida", "=B5+B6", True),
        ("(-) Custos variáveis", f"=-{soma('Custo variável')}", False),
        ("Margem de contribuição", "=B7+B8", True),
        ("(-) Despesas fixas", f"=-{soma('Despesa fixa')}", False),
        ("Resultado operacional", "=B9+B10", True),
        ("(-) Investimentos", f"=-{soma('Investimento')}", False),
        ("Resultado final", "=B11+B12", True),
    ]
    for i, (nome, f, destaque) in enumerate(linhas, start=5):
        ws.cell(row=i, column=1, value=nome)
        ws.cell(row=i, column=2, value=f).number_format = MOEDA
        pc = ws.cell(row=i, column=3, value=f"=IFERROR(B{i}/$B$5,0)")
        pc.number_format = "0.0%"
        if destaque:
            for col in (1, 2, 3):
                ws.cell(row=i, column=col).font = Font(bold=True, color=VERDE)
                ws.cell(row=i, column=col).fill = PatternFill("solid", fgColor=LIMA)
    ws.cell(row=15, column=1, value="Ponto de equilíbrio mensal").font = Font(bold=True)
    c = ws.cell(row=15, column=2, value="=IFERROR((-B10/12)/(B9/B5),0)")
    c.number_format = MOEDA
    ws.cell(row=16, column=1, value="Receita média de vendas que paga todos os custos fixos do mês.").font = Font(
        italic=True, size=9, color="666666")
    ws.column_dimensions["A"].width = 30
    ws.column_dimensions["B"].width = 18
    ws.column_dimensions["C"].width = 14


def aba_painel(wb, p, u, blocos, linha_saldo):
    ws = wb.create_sheet("Painel", 1)
    estilo_titulo(ws, "Painel financeiro", EMPRESA)
    borda = Border(*(Side(style="thin", color="D0D7D4"),) * 4)
    kpis = [
        ("Saldo em caixa", f"=SUMIFS({ref('K', p, u)},{ref('G', p, u)},\"Pago\")"),
        ("Receita do ano", "=DRE!B5"),
        ("Lucro do ano", "=DRE!B13"),
        ("Margem líquida", "=DRE!C13"),
        ("A receber", f'=SUMIFS({ref("E", p, u)},{ref("H", p, u)},"Entrada",{ref("G", p, u)},"Pendente")'),
        ("A pagar", f'=SUMIFS({ref("E", p, u)},{ref("H", p, u)},"Saída",{ref("G", p, u)},"Pendente")'),
        ("Contas atrasadas", f'=COUNTIFS({ref("G", p, u)},"Pendente",{ref("F", p, u)},"<"&TODAY())'),
        ("Ponto de equilíbrio/mês", "=DRE!B15"),
    ]
    for i, (nome, f) in enumerate(kpis):
        col = 1 + (i % 4) * 2
        row = 4 + (i // 4) * 3
        a = ws.cell(row=row, column=col, value=nome)
        a.font = Font(size=9, color="666666")
        v = ws.cell(row=row + 1, column=col, value=f)
        v.font = Font(size=16, bold=True, color=CORAL if "pagar" in nome or "atras" in nome else VERDE)
        v.number_format = "0.0%" if "Margem" in nome else ("0" if "atras" in nome else MOEDA)
        for r in (row, row + 1):
            ws.cell(row=r, column=col).border = borda
            ws.cell(row=r, column=col).fill = PatternFill("solid", fgColor=CINZA)
    for col in range(1, 9):
        ws.column_dimensions[get_column_letter(col)].width = 22 if col % 2 else 3

    # tabela de apoio do gráfico
    ws.cell(row=11, column=1, value="Mês").font = Font(bold=True)
    ws.cell(row=11, column=2, value="Entradas").font = Font(bold=True)
    ws.cell(row=11, column=3, value="Saídas").font = Font(bold=True)
    ws.cell(row=11, column=4, value="Saldo").font = Font(bold=True)
    for m in range(12):
        L = get_column_letter(2 + m)
        r = 12 + m
        ws.cell(row=r, column=1, value=MESES[m])
        ws.cell(row=r, column=2, value=f"='Fluxo de Caixa'!{L}{blocos['Entrada']}").number_format = MOEDA
        ws.cell(row=r, column=3, value=f"='Fluxo de Caixa'!{L}{blocos['Saída']}").number_format = MOEDA
        ws.cell(row=r, column=4, value=f"='Fluxo de Caixa'!{L}{linha_saldo}").number_format = MOEDA
    ch = BarChart()
    ch.type = "col"
    ch.title = "Entradas x Saídas por mês"
    ch.add_data(Reference(ws, min_col=2, max_col=3, min_row=11, max_row=23), titles_from_data=True)
    ch.set_categories(Reference(ws, min_col=1, min_row=12, max_row=23))
    ch.series[0].graphicalProperties.solidFill = VERDE
    ch.series[1].graphicalProperties.solidFill = CORAL
    ch.height, ch.width = 8, 22
    ws.add_chart(ch, "F11")


def exportar_json(lancs):
    """Mesmos dados para a demo web."""
    destino = AQUI.parent / "demo" / "dados.js"
    dados = [{**l, "data": l["data"].isoformat(), "vencimento": l["vencimento"].isoformat()} for l in lancs]
    cats = [{"nome": n, "tipo": t, "grupo": g} for n, t, g in CATEGORIAS]
    destino.write_text("// Gerado por planilha/gerar_planilha.py — dados fictícios\n"
                       f"const CATEGORIAS = {json.dumps(cats, ensure_ascii=False)};\n"
                       f"const CONTAS = {json.dumps(CONTAS, ensure_ascii=False)};\n"
                       f"const LANCAMENTOS_EXEMPLO = {json.dumps(dados, ensure_ascii=False)};\n",
                       encoding="utf-8")


def main():
    lancs = gerar_lancamentos()
    wb = Workbook()
    aba_instrucoes(wb)
    fim_cat, fim_conta = aba_cadastros(wb)
    p, u = aba_lancamentos(wb, lancs, fim_cat, fim_conta)
    blocos, linha_saldo = aba_fluxo(wb, p, u, fim_cat)
    aba_dre(wb, p, u)
    aba_painel(wb, p, u, blocos, linha_saldo)
    wb.save(AQUI / "controle-financeiro.xlsx")
    exportar_json(lancs)
    print(f"{len(lancs)} lançamentos gerados")


if __name__ == "__main__":
    main()
