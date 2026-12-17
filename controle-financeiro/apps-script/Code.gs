/**
 * Aurora Finanças · back-end em Google Apps Script.
 *
 * A planilha Google funciona como banco de dados e o dono do negócio usa só as telas do sistema.
 * Instalação: veja a seção "Como instalar" no README do projeto.
 */

const ABA_LANC = 'Lançamentos';
const ABA_CAT = 'Categorias';
const ABA_CONFIG = 'Configurações';
const CAB_LANC = ['ID', 'Data', 'Descrição', 'Categoria', 'Valor', 'Vencimento', 'Pago'];

const CATEGORIAS_PADRAO = [
  ['Vendas no balcão', 'entrada', 'Vendas'],
  ['Vendas por aplicativo', 'entrada', 'Vendas'],
  ['Encomendas', 'entrada', 'Vendas'],
  ['Ingredientes', 'saida', 'Fornecedores'],
  ['Embalagens', 'saida', 'Fornecedores'],
  ['Taxas de cartão e app', 'saida', 'Taxas e impostos'],
  ['Impostos', 'saida', 'Taxas e impostos'],
  ['Aluguel', 'saida', 'Custos fixos'],
  ['Equipe', 'saida', 'Custos fixos'],
  ['Luz e água', 'saida', 'Custos fixos'],
  ['Internet e sistemas', 'saida', 'Custos fixos'],
  ['Divulgação', 'saida', 'Custos fixos'],
  ['Manutenção', 'saida', 'Custos fixos'],
  ['Equipamentos', 'saida', 'Investimentos'],
];

/** Abre o sistema quando o link do app da Web é acessado. */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Aurora Finanças')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Menu dentro da planilha, para quem preferir abrir por lá. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Aurora Finanças')
    .addItem('Abrir o sistema', 'abrirNaPlanilha')
    .addSeparator()
    .addItem('Preparar planilha (primeira vez)', 'instalar')
    .addToUi();
}

function abrirNaPlanilha() {
  const html = HtmlService.createHtmlOutputFromFile('Index').setWidth(1280).setHeight(800);
  SpreadsheetApp.getUi().showModelessDialog(html, 'Aurora Finanças');
}

/** Cria as abas, cabeçalhos e categorias. Pode rodar mais de uma vez sem apagar dados. */
function instalar() {
  const ss = SpreadsheetApp.getActive();
  const lanc = ss.getSheetByName(ABA_LANC) || ss.insertSheet(ABA_LANC);
  if (lanc.getLastRow() === 0) {
    lanc.appendRow(CAB_LANC);
    lanc.setFrozenRows(1);
    lanc.getRange('B:B').setNumberFormat('dd/mm/yyyy');
    lanc.getRange('F:F').setNumberFormat('dd/mm/yyyy');
    lanc.getRange('E:E').setNumberFormat('R$ #,##0.00');
  }
  const cat = ss.getSheetByName(ABA_CAT) || ss.insertSheet(ABA_CAT);
  if (cat.getLastRow() === 0) {
    cat.appendRow(['Categoria', 'Tipo (entrada/saida)', 'Grupo']);
    cat.getRange(2, 1, CATEGORIAS_PADRAO.length, 3).setValues(CATEGORIAS_PADRAO);
    cat.setFrozenRows(1);
  }
  const cfg = ss.getSheetByName(ABA_CONFIG) || ss.insertSheet(ABA_CONFIG);
  if (cfg.getLastRow() === 0) cfg.getRange(1, 1, 2, 2).setValues([['Empresa', 'Meu negócio'], ['', '']]);
  [lanc, cat, cfg].forEach((aba) => aba.getRange(1, 1, 1, aba.getLastColumn() || 1).setFontWeight('bold'));
}

/** Tudo que a tela precisa, num formato simples (datas como texto aaaa-mm-dd). */
function carregar() {
  const ss = SpreadsheetApp.getActive();
  const tz = ss.getSpreadsheetTimeZone();
  const iso = (d) => (d instanceof Date ? Utilities.formatDate(d, tz, 'yyyy-MM-dd') : String(d));

  const lancamentos = linhas_(ss.getSheetByName(ABA_LANC)).map((r) => ({
    id: Number(r[0]),
    data: iso(r[1]),
    descricao: String(r[2]),
    categoria: String(r[3]),
    valor: num_(r[4]),
    vencimento: iso(r[5] || r[1]),
    pago: String(r[6]).trim().toLowerCase() === 'sim' || r[6] === true,
  }));
  const categorias = linhas_(ss.getSheetByName(ABA_CAT))
    .map((r) => ({ nome: String(r[0]), tipo: String(r[1]).toLowerCase(), grupo: String(r[2]) }));
  const empresa = ss.getSheetByName(ABA_CONFIG).getRange('B1').getValue() || 'Meu negócio';
  return { hoje: null, empresa: empresa, categorias: categorias, lancamentos: lancamentos };
}

/** Grava um novo lançamento vindo do formulário. */
function salvar(l) {
  const aba = SpreadsheetApp.getActive().getSheetByName(ABA_LANC);
  const lock = LockService.getDocumentLock();
  lock.waitLock(10000);
  try {
    const ids = linhas_(aba).map((r) => Number(r[0]) || 0);
    const id = Math.max(0, ...ids) + 1;
    aba.appendRow([id, data_(l.data), l.descricao, l.categoria, Number(l.valor), data_(l.vencimento || l.data),
      l.pago ? 'Sim' : 'Não']);
    return id;
  } finally {
    lock.releaseLock();
  }
}

/** Botões "Paguei" e "Recebi". */
function marcarPago(id) {
  const aba = SpreadsheetApp.getActive().getSheetByName(ABA_LANC);
  const ids = aba.getRange(2, 1, Math.max(aba.getLastRow() - 1, 1), 1).getValues().flat().map(Number);
  const i = ids.indexOf(Number(id));
  if (i < 0) throw new Error('Lançamento não encontrado: ' + id);
  aba.getRange(i + 2, CAB_LANC.indexOf('Pago') + 1).setValue('Sim');
}

function linhas_(aba) {
  if (!aba || aba.getLastRow() < 2) return [];
  return aba.getRange(2, 1, aba.getLastRow() - 1, aba.getLastColumn()).getValues().filter((r) => r[0] !== '');
}

/** Aceita número ou texto no formato brasileiro (1.234,56) ou com ponto decimal (1234.56). */
function num_(v) {
  if (typeof v === 'number') return v;
  const s = String(v).replace(/[R$\s]/g, '');
  return Number(s.indexOf(',') >= 0 ? s.replace(/\./g, '').replace(',', '.') : s) || 0;
}

function data_(iso) {
  const [a, m, d] = String(iso).split('-').map(Number);
  return new Date(a, m - 1, d);
}
