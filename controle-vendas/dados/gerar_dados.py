"""Gera os dados fictícios da Casa Ipê Decor.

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

# código, produto, categoria, preço, custo
PRODUTOS = [
    ("P01", "Almofada de linho", "Têxtil", 89.90, 38.00),
    ("P02", "Manta de tricô", "Têxtil", 219.00, 96.00),
    ("P03", "Tapete de sisal 1,5×2m", "Têxtil", 649.00, 310.00),
    ("P04", "Vaso de cerâmica M", "Decoração", 129.00, 52.00),
    ("P05", "Vaso de cerâmica G", "Decoração", 189.00, 79.00),
    ("P06", "Espelho redondo 60cm", "Decoração", 359.00, 160.00),
    ("P07", "Quadro botânico", "Decoração", 159.00, 61.00),
    ("P08", "Luminária de mesa", "Iluminação", 279.00, 128.00),
    ("P09", "Pendente de palha", "Iluminação", 399.00, 182.00),
    ("P10", "Vela aromática", "Aromas", 59.90, 21.00),
    ("P11", "Difusor de varetas", "Aromas", 79.90, 29.00),
    ("P12", "Jogo americano (4 un.)", "Mesa posta", 119.00, 47.00),
    ("P13", "Taças de cristal (6 un.)", "Mesa posta", 249.00, 118.00),
    ("P14", "Bandeja de madeira", "Mesa posta", 139.00, 58.00),
]
VENDEDORES = [("Ana", 11000), ("Bruno", 8500), ("Carla", 7500), ("Loja online", 7000)]
CANAIS = ["Loja", "Instagram", "WhatsApp", "Site"]
NOMES = ["Mariana", "João", "Fernanda", "Ricardo", "Patrícia", "Lucas", "Beatriz", "Gustavo", "Juliana", "Rafael",
         "Camila", "Thiago", "Larissa", "Diego", "Aline", "Felipe", "Renata", "André", "Sofia", "Marcelo"]
SOBRENOMES = ["Almeida", "Barros", "Cardoso", "Dias", "Esteves", "Farias", "Gomes", "Lima", "Moura", "Pires"]


def gerar(seed=7):
    rnd = random.Random(seed)
    nomes = sorted({f"{rnd.choice(NOMES)} {rnd.choice(SOBRENOMES)}" for _ in range(90)})[:60]
    clientes = [{"nome": n, "telefone": f"(61) 9{rnd.randint(8000, 9999)}-{rnd.randint(1000, 9999)}"} for n in nomes]
    peso = [rnd.paretovariate(2.0) for _ in clientes]
    # três bons clientes que pararam de comprar em setembro (o sistema deve avisar)
    ordem = sorted(range(len(clientes)), key=lambda i: -peso[i])
    sumidos = {clientes[i]["nome"] for i in ordem[2:5]}
    # clientes novos que chegaram em novembro/dezembro (vindos do Instagram)
    novos = [{"nome": n, "telefone": f"(61) 9{rnd.randint(8000, 9999)}-{rnd.randint(1000, 9999)}"}
             for n in ["Helena Prado", "Vitor Saraiva", "Clara Nogueira", "Otávio Reis"]]
    inicio_novo = {c["nome"]: date(2026, 11, rnd.randint(1, 28)) for c in novos}
    clientes += novos
    peso += [1.2] * len(novos)
    # produto que parou de vender em outubro (estoque parado)
    peso_prod = [5, 2, 1, 4, 3, 1.5, 3, 2, 1.2, 6, 5, 3, 1.5, 2.5]
    itens, n = [], 1
    d = date(2026, 1, 2)
    while d <= HOJE:
        saz = 1.0 + 0.6 * (d.month in (11, 12)) + 0.25 * (d.month == 5) - 0.15 * (d.month in (1, 2))
        for _ in range(rnd.choices([2, 3, 4, 5, 6], [1, 3, 4, 2, 1])[0] if d.weekday() < 6 else 0):
            if rnd.random() > 0.85 * saz * (1.25 if d.weekday() == 5 else 1):
                continue
            vend = rnd.choices([v[0] for v in VENDEDORES], [4, 3, 3, 3])[0]
            canal = "Site" if vend == "Loja online" else rnd.choices(CANAIS[:3], [5, 2, 3])[0]
            while True:
                cli = rnd.choices(clientes, peso)[0]["nome"]
                if not (cli in sumidos and d.month >= 9) and not (cli in inicio_novo and d < inicio_novo[cli]):
                    break
            pedido = f"V{n:04d}"
            for _i in range(rnd.choices([1, 2, 3], [5, 3, 1])[0]):
                pw = list(peso_prod)
                if d.month >= 10:
                    pw[8] = 0  # pendente de palha parou de sair
                if d.month >= 9:
                    pw[10] *= 1.8  # difusor virou febre no Instagram
                prod = rnd.choices(PRODUTOS, pw)[0]
                itens.append({"pedido": pedido, "data": d.isoformat(), "cliente": cli, "vendedor": vend, "canal": canal,
                              "produto": prod[0], "qtd": rnd.choices([1, 2, 3], [7, 3, 1])[0],
                              "desconto": rnd.choices([0, 0.05, 0.1], [7, 2, 1])[0]})
            n += 1
        d += timedelta(days=1)
    return clientes, itens


def main():
    clientes, itens = gerar()
    prods = [{"codigo": c, "nome": n, "categoria": cat, "preco": p, "custo": cu} for c, n, cat, p, cu in PRODUTOS]
    vends = [{"nome": n, "meta": m} for n, m in VENDEDORES]
    demo = {"hoje": HOJE.isoformat(), "empresa": "Casa Ipê Decor", "produtos": prods, "vendedores": vends,
            "canais": CANAIS, "clientes": clientes, "itens": itens}
    (RAIZ / "app" / "dados.js").write_text(
        "// Dados fictícios da demonstração · gerado por dados/gerar_dados.py\n"
        f"window.DEMO = {json.dumps(demo, ensure_ascii=False)};\n", encoding="utf-8")

    def salvar_csv(nome, cab, linhas):
        with open(RAIZ / "dados" / nome, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(cab)
            w.writerows(linhas)

    brn = lambda v: f"{v:.2f}".replace(".", ",")  # noqa: E731
    br = lambda iso: "/".join(reversed(iso.split("-")))  # noqa: E731
    salvar_csv("vendas.csv", ["Pedido", "Data", "Cliente", "Vendedor", "Canal", "Produto", "Qtd", "Desconto"],
               [[i["pedido"], br(i["data"]), i["cliente"], i["vendedor"], i["canal"], i["produto"], i["qtd"],
                 f'{i["desconto"]:.0%}'] for i in itens])
    salvar_csv("produtos.csv", ["Código", "Produto", "Categoria", "Preço", "Custo"], [[c, n, cat, brn(p), brn(cu)] for c, n, cat, p, cu in PRODUTOS])
    salvar_csv("clientes.csv", ["Cliente", "Telefone"], [[c["nome"], c["telefone"]] for c in clientes])
    salvar_csv("vendedores.csv", ["Vendedor", "Meta mensal"], [list(v) for v in VENDEDORES])
    print(f"{len(itens)} itens em {len({i['pedido'] for i in itens})} vendas, {len(clientes)} clientes")


if __name__ == "__main__":
    main()
