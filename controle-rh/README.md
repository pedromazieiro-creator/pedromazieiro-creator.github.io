# Controle de RH para pequenas empresas

Pequeno sistema de gestão de pessoas para empresas com 5 a 50 funcionários que ainda não têm um software de RH. Ele reúne o cadastro da equipe, controla férias e prazos da CLT, acompanha o banco de horas e estima o custo real da folha por setor.

**[Abrir a demonstração](https://pedromazieiro-creator.github.io/controle-rh/demo/)** · roda no navegador, sem login.

![Painel de RH](docs/painel.png)

## O problema

Em empresas pequenas o RH costuma ser "o dono e o contador". Férias vencem sem ninguém perceber (e pela CLT passam a ser pagas em dobro), o banco de horas fica no papel e ninguém sabe quanto cada setor custa de verdade, com FGTS e provisões.

## O que o sistema faz

- **Cadastro da equipe:** cargo, setor, admissão, salário e desligamento. Status e tempo de casa são calculados.
- **Férias pela regra da CLT:** a cada 12 meses a pessoa ganha 30 dias, que precisam ser tirados nos 12 meses seguintes. O sistema calcula o saldo, o prazo e a situação de cada um:
  - **Em dia** · nada pendente, ou férias já programadas;
  - **A programar** · tem saldo, prazo distante;
  - **Programar já** · prazo nos próximos 90 dias;
  - **Vencida** · passou do prazo, risco de pagar em dobro.
- **Férias fracionadas:** aceita períodos de 5 a 30 dias (ex.: 20 + 10).
- **Banco de horas:** horas extras e compensações por pessoa, com saldo atualizado.
- **Folha resumida:** salário, FGTS, provisão de 13º e de férias com 1/3, por setor.
- **Painel:** funcionários ativos, custo da folha, turnover do ano, tempo médio de casa, alertas de férias e aniversariantes do mês.

## Duas versões

| Versão | Para quem | Onde |
|---|---|---|
| Planilha (Excel / Google Sheets) | Uso no dia a dia, sem instalar nada | [`planilha/controle-rh.xlsx`](planilha/controle-rh.xlsx) |
| Demonstração web | Testar a lógica em um clique | [`demo/`](demo/) |

| Equipe | Folha por setor |
|---|---|
| ![Equipe](docs/equipe.png) | ![Folha](docs/folha.png) |

## Como foi feito

- `planilha/gerar_planilha.py` gera a planilha e os dados de exemplo com Python + openpyxl. As regras de férias usam `DATEDIF` e `EDATE`; os totais usam `SUMIFS`, `COUNTIFS` e `AVERAGEIFS`. Tudo continua funcionando quando novos funcionários, férias ou horas são lançados.
- `demo/` é HTML, CSS e JavaScript puro, sem frameworks, com as mesmas regras da planilha. As férias que você programa ficam salvas só no seu navegador.

## Observações

- Os encargos são uma estimativa para empresas do Simples Nacional (sem INSS patronal) e não substituem o cálculo da contabilidade.
- Todos os dados são fictícios. A "Clínica Bem Viver" e seus funcionários não existem; os nomes foram gerados aleatoriamente.

---

Feito por **Pedro Mazieiro** · sistemas sob medida para organizar finanças, vendas e rotinas de pequenas empresas. [LinkedIn](https://www.linkedin.com/in/pedromazieiro) · [Site](https://pedromazieiro-creator.github.io)
