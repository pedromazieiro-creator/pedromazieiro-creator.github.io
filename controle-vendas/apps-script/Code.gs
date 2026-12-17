/**
 * Ipê Vendas · back-end em Google Apps Script.
 *
 * A planilha Google guarda vendas, produtos, clientes e metas; a equipe usa só as telas do sistema.
 * Instalação: veja a seção "Como instalar" no README do projeto.
 */

const ABAS = {
  vendas: ['Vendas', ['Pedido', 'Data', 'Cliente', 'Vendedor', 'Canal', 'Produto', 'Qtd', 'Desconto']],
  produtos: ['Produtos', ['Código', 'Produto', 'Categoria', 'Preço', 'Custo']],
  clientes: ['Clientes', ['Cliente', 'Telefone']],
  vendedores: ['Vendedores', ['Vendedor', 'Meta mensal']],
  config: ['Configurações', ['Empresa', 'Canais (separados por vírgula)']],
};

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Ipê Vendas')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Ipê Vendas')
    .addItem('Abrir o sistema', 'abrirNaPlanilha')
    .addSeparator()
    .addItem('Preparar planilha (primeira vez)', 'instalar')
    .addToUi();
}

function abrirNaPlanilha() {
  const html = HtmlService.createHtmlOutputFromFile('Index').setWidth(1280).setHeight(800);
  SpreadsheetApp.getUi().showModelessDialog(html, 'Ipê Vendas');
}

/** Cria as abas que faltam, com cabeçalho. Não apaga nada. */
function instalar() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(ABAS).forEach((k) => {
    const [nome, cab] = ABAS[k];
    const aba = ss.getSheetByName(nome) || ss.insertSheet(nome);
    if (aba.getLastRow() === 0) {
      aba.appendRow(cab);
      aba.setFrozenRows(1);
      aba.getRange(1, 1, 1, cab.length).setFontWeight('bold');
    }
  });
  const cfg = ss.getSheetByName(ABAS.config[0]);
  if (cfg.getLastRow() === 1) cfg.appendRow(['Minha loja', 'Loja, Instagram, WhatsApp, Site']);
  ss.getSheetByName(ABAS.vendas[0]).getRange('B:B').setNumberFormat('dd/mm/yyyy');
}

/** Tudo que as telas precisam. Datas vão como texto aaaa-mm-dd. */
function carregar() {
  const ss = SpreadsheetApp.getActive();
  const tz = ss.getSpreadsheetTimeZone();
  const iso = (d) => (d instanceof Date ? Utilities.formatDate(d, tz, 'yyyy-MM-dd') : String(d));
  const desconto = (v) => (typeof v === 'number' ? (v > 1 ? v / 100 : v) : Number(String(v).replace('%', '').replace(',', '.')) / 100 || 0);
  const cfg = linhas_('config')[0] || ['Minha loja', 'Loja'];
  return {
    hoje: null,
    empresa: String(cfg[0]),
    canais: String(cfg[1]).split(',').map((c) => c.trim()).filter(String),
    produtos: linhas_('produtos').map((r) => ({ codigo: String(r[0]), nome: String(r[1]), categoria: String(r[2]), preco: num_(r[3]), custo: num_(r[4]) })),
    clientes: linhas_('clientes').map((r) => ({ nome: String(r[0]), telefone: String(r[1]) })),
    vendedores: linhas_('vendedores').map((r) => ({ nome: String(r[0]), meta: num_(r[1]) })),
    itens: linhas_('vendas').map((r) => ({
      pedido: String(r[0]), data: iso(r[1]), cliente: String(r[2]), vendedor: String(r[3]), canal: String(r[4]),
      produto: String(r[5]), qtd: num_(r[6]), desconto: desconto(r[7]),
    })),
  };
}

/** Grava uma venda (uma linha por produto) e cadastra o cliente se ele for novo. */
function salvarVenda(v) {
  const ss = SpreadsheetApp.getActive();
  const lock = LockService.getDocumentLock();
  lock.waitLock(10000);
  try {
    const nums = linhas_('vendas').map((r) => Number(String(r[0]).replace(/\D/g, '')) || 0);
    const pedido = 'V' + String(Math.max(0, ...nums) + 1).padStart(4, '0');
    const [a, m, d] = v.data.split('-').map(Number);
    const aba = ss.getSheetByName(ABAS.vendas[0]);
    v.itens.forEach((i) => aba.appendRow([pedido, new Date(a, m - 1, d), v.cliente, v.vendedor, v.canal, i.produto, i.qtd, v.desconto]));
    const conhecidos = linhas_('clientes').map((r) => String(r[0]).toLowerCase());
    if (conhecidos.indexOf(v.cliente.toLowerCase()) < 0) ss.getSheetByName(ABAS.clientes[0]).appendRow([v.cliente, '']);
    return pedido;
  } finally {
    lock.releaseLock();
  }
}

function linhas_(chave) {
  const aba = SpreadsheetApp.getActive().getSheetByName(ABAS[chave][0]);
  if (!aba || aba.getLastRow() < 2) return [];
  return aba.getRange(2, 1, aba.getLastRow() - 1, aba.getLastColumn()).getValues().filter((r) => r[0] !== '');
}

/** Aceita número ou texto no formato brasileiro (1.234,56) ou com ponto decimal (1234.56). */
function num_(v) {
  if (typeof v === 'number') return v;
  const s = String(v).replace(/[R$\s]/g, '');
  return Number(s.indexOf(',') >= 0 ? s.replace(/\./g, '').replace(',', '.') : s) || 0;
}
