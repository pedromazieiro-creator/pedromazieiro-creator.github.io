"""Gera os dados fictícios da Clínica Bem Viver.

Uso:  python dados/gerar_dados.py
Saídas:
  app/dados.js          dados da demonstração que roda no navegador
  dados/*.csv           os mesmos dados, para importar na planilha Google
"""
import csv
import json
import random
from datetime import date, timedelta
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
HOJE = date(2026, 12, 17)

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
        if i == 20:  # contratação recente
            adm = date(2026, 7, 8)
        if i == 21:  # ainda no contrato de experiência (90 dias)
            adm = date(2026, 10, 13)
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
            ferias.append({"matricula": f["matricula"], "inicio": [date(2026, 12, 8), date(2027, 1, 11)][programadas],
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

def main():
    funcs, ferias, horas = gerar()
    iso = lambda d: d.isoformat() if d else None  # noqa: E731
    br = lambda d: d.strftime("%d/%m/%Y") if d else ""  # noqa: E731
    demo = {
        "hoje": HOJE.isoformat(), "empresa": "Clínica Bem Viver",
        "funcionarios": [{**f, "admissao": iso(f["admissao"]), "nascimento": iso(f["nascimento"]),
                          "desligamento": iso(f["desligamento"])} for f in funcs],
        "ferias": [{**x, "inicio": iso(x["inicio"])} for x in ferias],
        "horas": [{**x, "data": iso(x["data"])} for x in horas],
    }
    (RAIZ / "app" / "dados.js").write_text(
        "// Dados fictícios da demonstração · gerado por dados/gerar_dados.py\n"
        f"window.DEMO = {json.dumps(demo, ensure_ascii=False)};\n", encoding="utf-8")

    def salvar_csv(nome, cab, linhas):
        with open(RAIZ / "dados" / nome, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(cab)
            w.writerows(linhas)

    salvar_csv("funcionarios.csv", ["Matrícula", "Nome", "Cargo", "Setor", "Admissão", "Nascimento", "Salário", "Desligamento"],
               [[f["matricula"], f["nome"], f["cargo"], f["setor"], br(f["admissao"]), br(f["nascimento"]),
                 f'{f["salario"]:.2f}'.replace(".", ","), br(f["desligamento"])] for f in funcs])
    salvar_csv("ferias.csv", ["Matrícula", "Início", "Dias"], [[x["matricula"], br(x["inicio"]), x["dias"]] for x in ferias])
    salvar_csv("banco-de-horas.csv", ["Data", "Matrícula", "Horas", "Motivo"],
               [[br(x["data"]), x["matricula"], x["horas"], x["motivo"]] for x in horas])
    print(f"{len(funcs)} funcionários, {len(ferias)} férias, {len(horas)} lançamentos de horas")


if __name__ == "__main__":
    main()
