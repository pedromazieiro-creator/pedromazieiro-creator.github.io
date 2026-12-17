# Aurora Finanças · o dono do café entende o caixa em 5 segundos

> Caso fictício para portfólio. O Café Aurora não existe e todos os números foram inventados.

**[Abrir o sistema (demonstração)](https://pedromazieiro-creator.github.io/controle-financeiro/app/)** · roda no navegador, sem login.

![Tela inicial do Aurora Finanças](docs/inicio.png)

## O problema

O Café Aurora vendia bem, mas a dona nunca sabia responder três perguntas: *estou tendo lucro?*, *o dinheiro aguenta até o fim do mês?* e *para onde está indo o que eu vendo?*. Ela anotava tudo numa planilha cheia de abas e fórmulas que só o contador entendia, e descobria problemas quando já era tarde: uma conta atrasada, um fornecedor que tinha subido o preço.

## A solução

Um sistema simples, com cara de aplicativo, em que ela lança o que entrou e o que saiu e recebe de volta **respostas em português claro**, não tabelas:

- **Sinal verde, amarelo ou vermelho** dizendo se o negócio está saudável, com o lucro dos últimos 30 dias.
- **Fôlego do caixa:** "com o dinheiro de hoje, o café paga as contas por 111 dias".
- **Meta para não ter prejuízo:** quanto falta vender no mês para cobrir os custos fixos.
- **Contas da semana** com botão "Paguei" / "Recebi", e as atrasadas em destaque.
- **O que o sistema percebeu:** alertas automáticos, como *"o custo com ingredientes subiu: de cada R$ 100 vendidos, R$ 30 vão para ingredientes (antes eram R$ 29)"*.
- **Para onde foi o dinheiro:** "de cada R$ 100 vendidos, sobraram R$ 14", com a DRE completa escondida em "ver detalhes" para quando o contador pedir.

| Para onde foi o dinheiro | Contas a pagar e receber |
|---|---|
| ![Relatório](docs/relatorio.png) | ![Contas](docs/contas.png) |

## Por que Google Sheets por trás

A dona do café já usava a conta Google. Os dados ficam numa planilha dela (backup, histórico e acesso do contador de graça), mas **ninguém precisa mexer na planilha**: o dia a dia acontece só nas telas. Sem mensalidade de software e sem instalar nada.

## Como instalar numa planilha Google

1. Crie uma planilha Google nova e abra **Extensões → Apps Script**.
2. Cole o conteúdo de [`apps-script/Code.gs`](apps-script/Code.gs) no arquivo `Code.gs`.
3. Crie um arquivo HTML chamado `Index` e cole o conteúdo de [`apps-script/Index.html`](apps-script/Index.html).
4. Rode a função `instalar` uma vez (o Google vai pedir autorização). Ela cria as abas com os cabeçalhos.
5. Opcional: importe os arquivos da pasta [`dados/`](dados/) (`lancamentos.csv` vai na aba Lançamentos) para começar com os dados de exemplo.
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
