# Bem Viver Pessoas · nenhuma férias vencida pega a clínica de surpresa

> Caso fictício para portfólio. A Clínica Bem Viver e sua equipe não existem; nomes e números foram gerados aleatoriamente.

**[Abrir o sistema (demonstração)](https://pedromazieiro-creator.github.io/controle-rh/app/)** · roda no navegador, sem login.

![Tela inicial do Bem Viver Pessoas](docs/inicio.png)

## O problema

A clínica tem 21 funcionários e nenhum setor de RH. Férias eram controladas de memória, e uma enfermeira passou do prazo, o que pela CLT obriga a pagar as férias **em dobro**. O banco de horas ficava no papel e ninguém sabia quanto a equipe custava de verdade, com FGTS, 13º e férias.

## A solução

Um sistema de RH que transforma as regras da CLT em avisos simples:

- **"O que fazer":** lista de pendências em ordem de urgência, com botão para resolver na hora.
  - férias vencidas, com o custo do pagamento em dobro;
  - quem precisa sair de férias nos próximos 90 dias;
  - fim do contrato de experiência (45 e 90 dias);
  - quem passou de 40 horas extras acumuladas.
- **Quem está fora** hoje e quem sai nas próximas semanas.
- **Linha do tempo de férias** dos próximos 6 meses, com o prazo-limite de cada pessoa.
- **Banco de horas** com o valor que as horas custariam se fossem pagas.
- **Custo real da equipe:** "para cada R$ 100 de salário, a clínica gasta R$ 127", e quanto guardar por mês para 13º e férias.

| Férias | Custo da equipe |
|---|---|
| ![Férias](docs/ferias.png) | ![Custos](docs/custos.png) |

## Regras usadas

- A cada 12 meses de trabalho a pessoa ganha 30 dias de férias, que precisam ser tirados nos 12 meses seguintes (CLT, arts. 130 e 134). Férias podem ser divididas em até 3 períodos.
- Encargos estimados para empresa do Simples Nacional (sem INSS patronal): FGTS de 8% e reservas de 1/12 para o 13º e 1/12 + 1/3 para as férias. É uma estimativa e não substitui a contabilidade.

## Como instalar numa planilha Google

1. Crie uma planilha Google nova e abra **Extensões → Apps Script**.
2. Cole o conteúdo de [`apps-script/Code.gs`](apps-script/Code.gs) no arquivo `Code.gs`.
3. Crie um arquivo HTML chamado `Index` e cole o conteúdo de [`apps-script/Index.html`](apps-script/Index.html).
4. Rode a função `instalar` uma vez (o Google vai pedir autorização). Ela cria as abas com os cabeçalhos.
5. Opcional: importe os arquivos da pasta [`dados/`](dados/) nas abas de mesmo nome para começar com os dados de exemplo.
6. Em **Implantar → Nova implantação → App da Web**, gere o link. Esse link é o sistema.

O sistema também abre pela própria planilha, no menu que aparece ao lado de "Ajuda".

## Estrutura

| Pasta | O que tem |
|---|---|
| `app/` | As telas (HTML, CSS e JavaScript puro). Rodam sozinhas no navegador como demonstração. |
| `apps-script/` | O back-end para Google Apps Script e o `Index.html` com as telas prontas para colar. |
| `dados/` | Gerador dos dados fictícios (Python) e os CSVs para importar na planilha. |

`apps-script/montar.py` junta os arquivos de `app/` num único `Index.html`, porque o Apps Script não serve arquivos separados. O mesmo código de tela funciona nos dois lugares: se estiver dentro do Google, lê e grava na planilha; se não, usa os dados de demonstração.

---

Projeto de portfólio de **Pedro Mazieiro**: pequenos sistemas sob medida para organizar finanças, vendas e rotinas de pequenas empresas. [Site](https://pedromazieiro-creator.github.io) · [LinkedIn](https://www.linkedin.com/in/pedromazieiro)
