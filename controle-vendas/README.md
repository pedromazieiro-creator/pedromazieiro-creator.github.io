# Controle de Vendas para pequenas empresas

Pequeno sistema de gestão comercial para lojas e negócios que vendem por vários canais (loja física, Instagram, WhatsApp, site). Ele registra os pedidos, calcula faturamento e margem automaticamente, acompanha a meta de cada vendedor e mostra quais produtos e clientes realmente sustentam o negócio.

**[Abrir a demonstração](https://pedromazieiro-creator.github.io/controle-vendas/demo/)** · roda no navegador, sem login.

![Painel de vendas](docs/painel.png)

## O problema

Pequenas lojas costumam anotar vendas em cadernos, no WhatsApp ou em planilhas sem padrão. Na hora de responder perguntas simples (quanto vendemos este mês? batemos a meta? qual produto dá mais lucro? quem são os melhores clientes?) ninguém tem o número na mão.

## O que o sistema faz

- **Pedidos:** uma linha por item vendido. Basta escolher o produto: preço, custo, total com desconto e lucro bruto são calculados.
- **Cadastros:** produtos (preço e custo), clientes, vendedores, canais e status, com listas suspensas para evitar erro de digitação.
- **Metas:** realizado x meta de cada vendedor, mês a mês, com cores para quem bateu e para quem está abaixo de 80%.
- **Ranking de produtos:** quantidade, faturamento, lucro bruto e posição.
- **Curva ABC de clientes:** mostra o pequeno grupo de clientes que responde por 80% do faturamento.
- **Painel:** faturamento, número de pedidos, ticket médio, margem, meta do mês e gráfico mensal contra a meta.
- **Cancelamentos:** pedidos cancelados ficam registrados, mas não entram em nenhum total.

## Duas versões

| Versão | Para quem | Onde |
|---|---|---|
| Planilha (Excel / Google Sheets) | Uso no dia a dia, sem instalar nada | [`planilha/controle-vendas.xlsx`](planilha/controle-vendas.xlsx) |
| Demonstração web | Testar a lógica em um clique | [`demo/`](demo/) |

| Metas por vendedor | Ranking e curva ABC |
|---|---|
| ![Metas](docs/metas.png) | ![Ranking](docs/ranking.png) |

## Como foi feito

- `planilha/gerar_planilha.py` gera a planilha e os dados de exemplo com Python + openpyxl. Na planilha, tudo é fórmula (`VLOOKUP`, `SUMIFS`, `MINIFS`, `RANK`, `INDEX/MATCH`), então ela continua funcionando sozinha quando novos pedidos são lançados.
- `demo/` é HTML, CSS e JavaScript puro, sem frameworks, com os mesmos dados e as mesmas regras de cálculo da planilha. As vendas que você registra ficam salvas só no seu navegador.

## Dados

Todos os dados são fictícios. A "Casa Ipê Decor", seus vendedores e clientes não existem; os nomes foram gerados aleatoriamente.

---

Feito por **Pedro Mazieiro** · sistemas sob medida para organizar finanças, vendas e rotinas de pequenas empresas. [LinkedIn](https://www.linkedin.com/in/pedromazieiro) · [Site](https://pedromazieiro-creator.github.io)
