"""Gera a planilha "Controle de RH" com dados fictícios.

Uso:  python gerar_planilha.py
Saída: controle-rh.xlsx (abre no Excel, LibreOffice e Google Sheets)

Situação de férias, saldo do banco de horas, custo da folha e indicadores
são fórmulas: basta lançar férias, horas ou um novo funcionário.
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

AQUI = Path(__file__).parent
HOJE = date(2026, 12, 17)
EMPRESA = "Clínica Bem Viver (empresa fictícia)"

VERDE = "00463C"
LIMA = "E6F5C8"
CORAL = "F2705A"
CINZA = "F4F6F5"
AMARELO = "FFF0CC"
MOEDA = 'R$ #,##0.00;[Red]-R$ #,##0.00'

# Encargos estimados sobre o salário (empresa do Simples Nacional, sem INSS patronal)
FGTS = 0.08
PROV_13 = 1 / 12
PROV_FERIAS = (1 / 12) * (4 / 3)

CARGOS = [  # (cargo, setor, faixa salarial)
    ("Recepcionista", "Atendimento", (1900, 2300)),
    ("Técnico(a) de enfermagem", "Assistencial", (2600, 3100)),
    ("Enfermeiro(a)", "Assistencial", (4300, 5200)),
    ("Fisioterapeuta", "Assistencial", (3800, 4600)),
    ("Auxiliar administrativo", "Administrativo", (2100, 2600)),
    ("Analista financeiro", "Administrativo", (3600, 4300)),
    ("Auxiliar de limpeza", "Apoio", (1700, 1950)),
    ("Coordenador(a)", "Gestão", (6500, 7800)),
]
QUADRO = [0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5, 6, 6, 7, 1, 0, 3, 6]
NOMES = ["Adriana", "Bruna", "Carlos", "Daniela", "Eduardo", "Flávia", "Gabriel", "Helena", "Igor", "Jéssica",
         "Kátia", "Leonardo", "Mônica", "Nathalia", "Otávio", "Paula", "Raquel", "Samuel", "Tatiane", "Vinícius",
         "Yasmin", "Wesley", "Luana", "Marcos"]
SOBRENOMES = ["Araújo", "Batista", "Campos", "Duarte", "Freitas", "Gonçalves", "Lopes", "Macedo", "Neves",
              "Oliveira", "Prado", "Queiroz", "Rocha", "Silveira", "Teixeira", "Vieira"]
MOTIVOS_POS = ["Plantão extra", "Cobertura de folga", "Mutirão de atendimentos", "Fechamento do mês"]
MOTIVOS_NEG = ["Saída antecipada", "Compensação de horas", "Atraso"]


def add_anos(d, n):
    try:
        return d.replace(year=d.year + n)
    except ValueError:  # 29/02
        return d.replace(year=d.year + n, day=28)


def gerar(seed=11):
    rnd = random.Random(seed)
    funcs, ferias, horas = [], [], []
    nomes = rnd.sample(NOMES, len(QUADRO))
    programadas = 0
    for i, ci in enumerate(QUADRO):
        cargo, setor, (smin, smax) = CARGOS[ci]
        adm = date(2026, 1, 1) - timedelta(days=rnd.randint(60, 365 * 9))
        if i in (20, 21):  # contratações recentes
            adm = date(2026, rnd.randint(3, 9), rnd.randint(1, 28))
        if i == 3:  # caso de férias que precisam ser programadas logo
            adm = date(2024, 2, 10)
        nasc = date(rnd.randint(1972, 2003), rnd.randint(1, 12), rnd.randint(1, 28))
        desl = None
        if i in (5, 14, 22):
            desl = date(2026, rnd.randint(2, 10), rnd.randint(1, 28))
        f = {"matricula": f"F{i + 1:03d}", "nome": f"{nomes[i]} {rnd.choice(SOBRENOMES)}", "cargo": cargo,
             "setor": setor, "admissao": adm, "nascimento": nasc,
             "salario": round(rnd.uniform(smin, smax) / 10) * 10, "desligamento": desl}
        funcs.append(f)

        # férias: cada período aquisitivo completo é tirado dentro do período concessivo,
        # exceto alguns casos recentes (para o painel ter alertas)
        fim = desl or HOJE
        periodos = 0
        while add_anos(adm, periodos + 1) <= fim:
            periodos += 1
        pendente = False
        for k in range(1, periodos + 1):
            ultimo = k == periodos
            penultimo = k == periodos - 1
            if (ultimo and (i == 3 or rnd.random() < 0.55)) or (i == 9 and (ultimo or penultimo)):
                pendente = True
                continue
            ini = add_anos(adm, k) + timedelta(days=rnd.randint(20, 300))
            if ini >= fim:
                continue
            ini2 = ini + timedelta(days=rnd.randint(60, 120))
            if rnd.random() < 0.3 and ini2 + timedelta(days=10) < fim:  # férias fracionadas: 20 + 10 dias
                ferias.append({"matricula": f["matricula"], "inicio": ini, "dias": 20})
                ferias.append({"matricula": f["matricula"], "inicio": ini2, "dias": 10})
            else:
                ferias.append({"matricula": f["matricula"], "inicio": ini, "dias": 30})
        # algumas férias pendentes já programadas para as próximas semanas
        if pendente and not desl and i not in (3, 9) and programadas < 2:
            ferias.append({"matricula": f["matricula"], "inicio": date(2026, 12, 21) + timedelta(days=14 * programadas),
                           "dias": 30})
            programadas += 1

        # banco de horas no último semestre
        if setor in ("Assistencial", "Atendimento", "Administrativo"):
            d = date(2026, 7, 1)
            while d < min(fim, HOJE):
                if rnd.random() < 0.12:
                    if rnd.random() < 0.68:
                        horas.append({"data": d, "matricula": f["matricula"], "horas": rnd.choice([1, 2, 2, 3, 4, 6]),
                                      "motivo": rnd.choice(MOTIVOS_POS)})
                    else:
                        horas.append({"data": d, "matricula": f["matricula"], "horas": -rnd.choice([1, 1, 2, 4, 8]),
                                      "motivo": rnd.choice(MOTIVOS_NEG)})
                d += timedelta(days=1)
    ferias.sort(key=lambda x: x["inicio"])
    horas.sort(key=lambda x: x["data"])
    return funcs, ferias, horas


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
    ws.row_dimensions[linha].height = 30


def larguras(ws, valores):
    for i, w in enumerate(valores, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w


def main():
    funcs, ferias, horas = gerar()
    wb = Workbook()
    cinza = PatternFill("solid", fgColor=CINZA)

    # ---------- Início ----------
    ws = wb.active
    ws.title = "Início"
    titulo(ws, "Controle de RH", EMPRESA)
    passos = [
        ("1. Funcionários", "Cadastro com cargo, setor, admissão, salário e desligamento. O resto é calculado."),
        ("2. Férias", "Lance cada período de férias (início e dias). A situação de cada pessoa se atualiza."),
        ("3. Banco de horas", "Horas extras positivas, compensações e atrasos negativos."),
        ("4. Folha", "Custo mensal estimado por pessoa: salário, FGTS e provisões de 13º e férias."),
        ("5. Painel", "Quadro ativo, custo da folha, turnover, férias a vencer e aniversariantes do mês."),
        ("", ""),
        ("Regras de férias", "A cada 12 meses de trabalho a pessoa ganha 30 dias, que devem ser tirados nos 12 "
                             "meses seguintes. Passou do prazo, a situação fica Vencida (risco de pagar em dobro)."),
        ("Observação", "Encargos estimados para empresa do Simples Nacional (sem INSS patronal). "
                       "Todos os dados são fictícios."),
    ]
    for i, (a, b) in enumerate(passos, start=4):
        ws.cell(row=i, column=1, value=a).font = Font(bold=True, color=VERDE)
        c = ws.cell(row=i, column=2, value=b)
        c.alignment = Alignment(wrap_text=True, vertical="top")
    larguras(ws, [18, 100])

    # ---------- Férias e Banco de horas (antes, pois Funcionários referencia) ----------
    wf = wb.create_sheet("Férias")
    wh = wb.create_sheet("Banco de horas")
    wfun = wb.create_sheet("Funcionários", 1)

    fp, fu = 5, 4 + len(funcs) + 60
    MAT = f"Funcionários!$A${fp}:$A${fu}"

    titulo(wf, "Férias", "Uma linha por período de férias (pode ser fracionado)")
    cabecalho(wf, 4, ["Matrícula", "Início", "Dias", "Nome", "Fim", "Situação"])
    p1, u1 = 5, 5 + len(ferias) + 150
    for i in range(p1, u1 + 1):
        k = i - p1
        if k < len(ferias):
            x = ferias[k]
            wf.cell(row=i, column=1, value=x["matricula"])
            wf.cell(row=i, column=2, value=x["inicio"])
            wf.cell(row=i, column=3, value=x["dias"])
        wf.cell(row=i, column=4, value=f'=IF(A{i}="","",IFERROR(INDEX(Funcionários!$B${fp}:$B${fu},MATCH(A{i},{MAT},0)),"?"))')
        wf.cell(row=i, column=5, value=f'=IF(B{i}="","",B{i}+C{i}-1)')
        wf.cell(row=i, column=6, value=f'=IF(B{i}="","",IF(B{i}>TODAY(),"Programada",IF(E{i}>=TODAY(),"Em gozo","Concluída")))')
        wf.cell(row=i, column=2).number_format = "DD/MM/YYYY"
        wf.cell(row=i, column=5).number_format = "DD/MM/YYYY"
        for c in (4, 5, 6):
            wf.cell(row=i, column=c).fill = cinza
    dv = DataValidation(type="list", formula1=f"={MAT}", allow_blank=True)
    wf.add_data_validation(dv)
    dv.add(f"A{p1}:A{u1}")
    dvd = DataValidation(type="whole", operator="between", formula1="5", formula2="30", allow_blank=True,
                         showErrorMessage=True, error="Pela CLT, cada período tem entre 5 e 30 dias.")
    wf.add_data_validation(dvd)
    dvd.add(f"C{p1}:C{u1}")
    wf.freeze_panes = "A5"
    larguras(wf, [11, 12, 7, 24, 12, 13])

    titulo(wh, "Banco de horas", "Positivo = horas extras; negativo = compensação, saída antecipada ou atraso")
    cabecalho(wh, 4, ["Data", "Matrícula", "Horas", "Motivo", "Nome"])
    p2, u2 = 5, 5 + len(horas) + 300
    for i in range(p2, u2 + 1):
        k = i - p2
        if k < len(horas):
            x = horas[k]
            wh.cell(row=i, column=1, value=x["data"])
            wh.cell(row=i, column=2, value=x["matricula"])
            wh.cell(row=i, column=3, value=x["horas"])
            wh.cell(row=i, column=4, value=x["motivo"])
        wh.cell(row=i, column=5, value=f'=IF(B{i}="","",IFERROR(INDEX(Funcionários!$B${fp}:$B${fu},MATCH(B{i},{MAT},0)),"?"))')
        wh.cell(row=i, column=5).fill = cinza
        wh.cell(row=i, column=1).number_format = "DD/MM/YYYY"
        wh.cell(row=i, column=3).number_format = '+0;-0;0'
    dv2 = DataValidation(type="list", formula1=f"={MAT}", allow_blank=True)
    wh.add_data_validation(dv2)
    dv2.add(f"B{p2}:B{u2}")
    wh.conditional_formatting.add(f"C{p2}:C{u2}", CellIsRule(operator="lessThan", formula=["0"],
                                                             font=Font(color="9C2A16")))
    wh.freeze_panes = "A5"
    larguras(wh, [12, 11, 8, 26, 24])

    def F(col):
        return f"Férias!${col}${p1}:${col}${u1}"

    def H(col):
        return f"'Banco de horas'!${col}${p2}:${col}${u2}"

    # ---------- Funcionários ----------
    titulo(wfun, "Funcionários", "Colunas cinzas são calculadas")
    cols = ["Matrícula", "Nome", "Cargo", "Setor", "Admissão", "Nascimento", "Salário", "Desligamento",
            "Status", "Tempo de casa (anos)", "Períodos adquiridos", "Dias de férias tirados ou programados", "Saldo de férias (dias)",
            "Prazo para tirar", "Situação das férias", "Banco de horas (h)"]
    cabecalho(wfun, 4, cols)
    for i in range(fp, fu + 1):
        k = i - fp
        if k < len(funcs):
            x = funcs[k]
            for j, key in enumerate(("matricula", "nome", "cargo", "setor", "admissao", "nascimento", "salario",
                                     "desligamento"), start=1):
                wfun.cell(row=i, column=j, value=x[key])
        fim = f'IF(H{i}="",TODAY(),H{i})'
        wfun.cell(row=i, column=9, value=f'=IF(A{i}="","",IF(H{i}="","Ativo","Desligado"))')
        wfun.cell(row=i, column=10, value=f'=IF(A{i}="","",DATEDIF(E{i},{fim},"m")/12)')
        wfun.cell(row=i, column=11, value=f'=IF(A{i}="","",INT(DATEDIF(E{i},{fim},"m")/12))')
        wfun.cell(row=i, column=12, value=f'=IF(A{i}="","",SUMIFS({F("C")},{F("A")},A{i}))')
        wfun.cell(row=i, column=13, value=f'=IF(A{i}="","",K{i}*30-L{i})')
        # prazo do período mais antigo ainda não tirado: admissão + (períodos tirados + 2) anos - 1 dia
        wfun.cell(row=i, column=14,
                  value=f'=IF(OR(A{i}="",H{i}<>"",M{i}<=0),"",EDATE(E{i},12*(INT(L{i}/30)+2))-1)')
        wfun.cell(row=i, column=15, value=(
            f'=IF(A{i}="","",IF(H{i}<>"","-",IF(M{i}<=0,"Em dia",IF(N{i}<TODAY(),"Vencida",'
            f'IF(N{i}-TODAY()<=90,"Programar já","A programar")))))'))
        wfun.cell(row=i, column=16, value=f'=IF(A{i}="","",SUMIFS({H("C")},{H("B")},A{i}))')
        for c in (5, 6, 8, 14):
            wfun.cell(row=i, column=c).number_format = "DD/MM/YYYY"
        wfun.cell(row=i, column=7).number_format = MOEDA
        wfun.cell(row=i, column=10).number_format = "0.0"
        wfun.cell(row=i, column=16).number_format = '+0;-0;0'
        for c in range(9, 17):
            wfun.cell(row=i, column=c).fill = cinza
    rng = f"O{fp}:O{fu}"
    wfun.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"Vencida"'],
                                                    fill=PatternFill("solid", fgColor="FBE0DA"),
                                                    font=Font(color="9C2A16", bold=True)))
    wfun.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"Programar já"'],
                                                    fill=PatternFill("solid", fgColor=AMARELO)))
    wfun.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"Em dia"'],
                                                    font=Font(color=VERDE, bold=True)))
    wfun.conditional_formatting.add(f"A{fp}:H{fu}", FormulaRule(formula=[f'$H{fp}<>""'],
                                                                font=Font(color="999999")))
    setores = sorted({c[1] for c in CARGOS})
    dvs = DataValidation(type="list", formula1='"' + ",".join(setores) + '"', allow_blank=True)
    wfun.add_data_validation(dvs)
    dvs.add(f"D{fp}:D{fu}")
    wfun.freeze_panes = "C5"
    wfun.auto_filter.ref = f"A4:P{fu}"
    larguras(wfun, [10, 22, 22, 14, 12, 12, 12, 13, 10, 10, 10, 10, 10, 12, 14, 10])

    def FU(col):
        return f"Funcionários!${col}${fp}:${col}${fu}"

    # ---------- Folha ----------
    wfo = wb.create_sheet("Folha", 2)
    titulo(wfo, "Folha resumida", "Custo mensal estimado dos funcionários ativos")
    cabecalho(wfo, 4, ["Setor", "Pessoas", "Salários", f"FGTS ({FGTS:.0%})", "Provisão 13º", "Provisão férias + 1/3",
                       "Custo total", "% da folha"])
    for i, s in enumerate(setores, start=5):
        wfo.cell(row=i, column=1, value=s)
        wfo.cell(row=i, column=2, value=f'=COUNTIFS({FU("D")},A{i},{FU("I")},"Ativo")')
        wfo.cell(row=i, column=3, value=f'=SUMIFS({FU("G")},{FU("D")},A{i},{FU("I")},"Ativo")')
        wfo.cell(row=i, column=4, value=f"=C{i}*{FGTS}")
        wfo.cell(row=i, column=5, value=f"=C{i}/12")
        wfo.cell(row=i, column=6, value=f"=C{i}/12*4/3")
        wfo.cell(row=i, column=7, value=f"=SUM(C{i}:F{i})")
    ult = 4 + len(setores)
    tot = ult + 1
    wfo.cell(row=tot, column=1, value="Total")
    for col in range(2, 8):
        L = get_column_letter(col)
        wfo.cell(row=tot, column=col, value=f"=SUM({L}5:{L}{ult})")
    for i in range(5, tot + 1):
        wfo.cell(row=i, column=8, value=f"=IFERROR(G{i}/$G${tot},0)").number_format = "0.0%"
        for col in range(3, 8):
            wfo.cell(row=i, column=col).number_format = MOEDA
    for col in range(1, 9):
        c = wfo.cell(row=tot, column=col)
        c.font = Font(bold=True, color=VERDE)
        c.fill = PatternFill("solid", fgColor=LIMA)
    wfo.cell(row=tot + 2, column=1, value=(
        "Estimativa para empresa do Simples Nacional (sem INSS patronal). Não substitui o cálculo da contabilidade."
    )).font = Font(italic=True, size=9, color="666666")
    larguras(wfo, [16, 9, 14, 13, 13, 16, 15, 10])

    # ---------- Painel ----------
    wp = wb.create_sheet("Painel", 1)
    titulo(wp, "Painel de RH", EMPRESA)
    borda = Border(*(Side(style="thin", color="D0D7D4"),) * 4)
    kpis = [
        ("Funcionários ativos", f'=COUNTIF({FU("I")},"Ativo")', "0"),
        ("Custo mensal da folha", f"=Folha!G{tot}", MOEDA),
        ("Turnover no ano", (f'=IFERROR(COUNTIFS({FU("H")},">="&DATE(YEAR(TODAY()),1,1))/'
                             f'((A5+COUNTIFS({FU("A")},"<>",{FU("E")},"<"&DATE(YEAR(TODAY()),1,1),'
                             f'{FU("H")},"")+COUNTIFS({FU("E")},"<"&DATE(YEAR(TODAY()),1,1),'
                             f'{FU("H")},">="&DATE(YEAR(TODAY()),1,1)))/2),0)'), "0.0%"),
        ("Tempo médio de casa (anos)", f'=IFERROR(AVERAGEIFS({FU("J")},{FU("I")},"Ativo"),0)', "0.0"),
        ("Férias vencidas", f'=COUNTIF({FU("O")},"Vencida")', "0"),
        ("Férias a programar (90 dias)", f'=COUNTIF({FU("O")},"Programar já")', "0"),
        ("Saldo do banco de horas (h)", f'=SUMIFS({FU("P")},{FU("I")},"Ativo")', '+0;-0;0'),
        ("Salário médio", f'=IFERROR(AVERAGEIFS({FU("G")},{FU("I")},"Ativo"),0)', MOEDA),
    ]
    for idx, (nome, f, fmt) in enumerate(kpis):
        col = 1 + (idx % 4) * 2
        row = 4 + (idx // 4) * 3
        a = wp.cell(row=row, column=col, value=nome)
        a.font = Font(size=9, color="666666")
        v = wp.cell(row=row + 1, column=col, value=f)
        v.font = Font(size=16, bold=True, color=CORAL if "Férias" in nome else VERDE)
        v.number_format = fmt
        for r in (row, row + 1):
            wp.cell(row=r, column=col).border = borda
            wp.cell(row=r, column=col).fill = PatternFill("solid", fgColor=CINZA)
    for col in range(1, 9):
        wp.column_dimensions[get_column_letter(col)].width = 26 if col % 2 else 3

    # quadro por setor + gráfico
    wp.cell(row=11, column=1, value="Setor").font = Font(bold=True)
    wp.cell(row=11, column=2, value="Pessoas").font = Font(bold=True)
    for i, s in enumerate(setores, start=12):
        wp.cell(row=i, column=1, value=s)
        wp.cell(row=i, column=2, value=f"=Folha!B{i - 7}")
    ch = BarChart()
    ch.type = "bar"
    ch.title = "Pessoas por setor"
    ch.add_data(Reference(wp, min_col=2, min_row=11, max_row=11 + len(setores)), titles_from_data=True)
    ch.set_categories(Reference(wp, min_col=1, min_row=12, max_row=11 + len(setores)))
    ch.series[0].graphicalProperties.solidFill = VERDE
    ch.legend = None
    ch.height, ch.width = 7, 14
    wp.add_chart(ch, "E11")

    # aniversariantes do mês (até 8, por fórmula)
    r0 = 13 + len(setores)
    wp.cell(row=r0, column=1, value="Aniversariantes do mês").font = Font(bold=True, color=VERDE)
    for k in range(1, 9):
        wp.cell(row=r0 + k, column=1, value=(
            f'=IFERROR(INDEX({FU("B")},_xlfn.AGGREGATE(15,6,(ROW({FU("A")})-{fp - 1})/'
            f'((MONTH({FU("F")})=MONTH(TODAY()))*({FU("I")}="Ativo")),{k})),"")'))

    wb.save(AQUI / "controle-rh.xlsx")

    # mesmos dados para a demo web
    iso = lambda d: d.isoformat() if d else None  # noqa: E731
    (AQUI.parent / "demo" / "dados.js").write_text(
        "// Gerado por planilha/gerar_planilha.py — dados fictícios\n"
        f"const FUNCIONARIOS = {json.dumps([{**f, 'admissao': iso(f['admissao']), 'nascimento': iso(f['nascimento']), 'desligamento': iso(f['desligamento'])} for f in funcs], ensure_ascii=False)};\n"
        f"const FERIAS = {json.dumps([{**x, 'inicio': iso(x['inicio'])} for x in ferias], ensure_ascii=False)};\n"
        f"const HORAS = {json.dumps([{**x, 'data': iso(x['data'])} for x in horas], ensure_ascii=False)};\n"
        f"const ENCARGOS = {json.dumps({'fgts': FGTS, 'prov13': PROV_13, 'provFerias': PROV_FERIAS})};\n",
        encoding="utf-8")
    print(f"{len(funcs)} funcionários, {len(ferias)} férias, {len(horas)} lançamentos de horas")


if __name__ == "__main__":
    main()
