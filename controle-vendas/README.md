# Ipê Vendas · a loja sabe quem sumiu e o que encalhou

> Caso fictício para portfólio. A Casa Ipê Decor, seus vendedores e clientes não existem; todos os dados foram inventados.

**[Abrir o sistema (demonstração)](https://pedromazieiro-creator.github.io/controle-vendas/app/)** · roda no navegador, sem login.

![Tela inicial do Ipê Vendas](docs/inicio.png)

## O problema

A Casa Ipê Decor vende na loja, no Instagram, no WhatsApp e no site. As vendas eram anotadas em lugares diferentes, a meta só era conferida no último dia do mês, e ninguém percebia quando um bom cliente parava de comprar ou quando um produto ficava meses parado no estoque.

## A solução

Um sistema de vendas em que a equipe registra cada venda em poucos cliques e o dono vê, logo na primeira tela:

- **Previsão do mês:** "no ritmo atual, dezembro fecha em 84% da meta", com sinal verde, amarelo ou vermelho.
- **Quanto falta por dia** para bater a meta, e qual o dia mais forte da semana.
- **Bons clientes que sumiram:** quem comprava com frequência e não aparece há mais de 2 meses, com uma **mensagem pronta para copiar e mandar no WhatsApp**.
- **Ticket médio explicado:** "quem leva mais de um item gasta R$ 423; quem leva um só, R$ 203".
- **Equipe:** quem deve bater a meta e quem precisa de ajuda.
- **O que o sistema percebeu:** produto que parou de vender, produto em alta, canal que mais cresce.

| Clientes | Produtos |
|---|---|
| ![Clientes](docs/clientes.png) | ![Produtos](docs/produtos.png) |

## Por que Google Sheets por trás

Os dados ficam numa planilha Google da loja (fácil de exportar, sem mensalidade), mas vendedores e dono só usam as telas. Cliente novo digitado numa venda entra sozinho no cadastro.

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
