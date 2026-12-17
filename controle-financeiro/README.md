# Controle Financeiro para pequenas empresas

Pequeno sistema de gestão financeira para negócios que hoje controlam o caixa "de cabeça" ou em várias planilhas soltas. Ele organiza entradas e saídas, mostra o que está a pagar e a receber, avisa sobre contas atrasadas e monta a DRE do ano automaticamente.

**[Abrir a demonstração](https://pedromazieiro-creator.github.io/controle-financeiro/demo/)** · roda no navegador, sem login.

![Painel do sistema](docs/painel.png)

## O problema

Em pequenos negócios é comum o dono saber quanto vendeu, mas não quanto sobrou. Contas vencem sem ninguém perceber, o dinheiro de cartão e aplicativo cai em datas diferentes, e o lucro real só aparece (quando aparece) no fim do ano, pelo contador.

## O que o sistema faz

- **Lançamentos:** cada movimentação em uma linha. O tipo (entrada ou saída) e o grupo da DRE vêm da categoria, então não há como classificar errado.
- **Contas a pagar e a receber:** tudo que está pendente, ordenado por vencimento, com destaque para o que já venceu.
- **Fluxo de caixa mensal:** entradas e saídas por categoria, mês a mês, com saldo acumulado.
- **DRE simplificada:** receita, impostos, custos variáveis, margem de contribuição, despesas fixas e resultado.
- **Ponto de equilíbrio:** quanto a empresa precisa faturar por mês para pagar todos os custos fixos.
- **Painel:** saldo em caixa, resultado, margem, pendências e gráfico de entradas x saídas.

## Duas versões

| Versão | Para quem | Onde |
|---|---|---|
| Planilha (Excel / Google Sheets) | Uso no dia a dia, sem instalar nada | [`planilha/controle-financeiro.xlsx`](planilha/controle-financeiro.xlsx) |
| Demonstração web | Testar a lógica em um clique | [`demo/`](demo/) |

Na planilha, todas as contas são fórmulas (`SUMIFS`, `VLOOKUP`, `COUNTIFS`): basta lançar uma nova linha e Fluxo de Caixa, DRE e Painel se atualizam. Listas suspensas evitam erros de digitação e lançamentos atrasados ficam em vermelho. Para usar no Google Sheets, abra o arquivo pelo Google Drive.

| Lançamentos | DRE |
|---|---|
| ![Lançamentos](docs/lancamentos.png) | ![DRE](docs/dre.png) |

## Como foi feito

- `planilha/gerar_planilha.py` gera a planilha e os dados de exemplo com Python + openpyxl. A mesma base alimenta a demo, então os números batem nas duas versões.
- `demo/` é HTML, CSS e JavaScript puro, sem frameworks. Os dados que você adiciona ficam salvos só no seu navegador (localStorage).

## Dados

Todos os dados são fictícios. O "Café Aurora" não existe; os valores foram gerados com variação sazonal para parecerem um ano real de um café pequeno.

---

Feito por **Pedro Mazieiro** · sistemas sob medida para organizar finanças, vendas e rotinas de pequenas empresas. [LinkedIn](https://www.linkedin.com/in/pedromazieiro) · [Site](https://pedromazieiro-creator.github.io)
