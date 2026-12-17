/**
 * Bem Viver Pessoas · back-end em Google Apps Script.
 *
 * A planilha Google guarda o cadastro da equipe, as férias e o banco de horas;
 * quem usa o sistema só vê as telas. Instalação: veja "Como instalar" no README do projeto.
 */

const ABAS = {
  funcionarios: ['Funcionários', ['Matrícula', 'Nome', 'Cargo', 'Setor', 'Admissão', 'Nascimento', 'Salário', 'Desligamento']],
  ferias: ['Férias', ['Matrícula', 'Início', 'Dias']],
  horas: ['Banco de horas', ['Data', 'Matrícula', 'Horas', 'Motivo']],
  config: ['Configurações', ['Empresa']],
};

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Bem Viver Pessoas')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Bem Viver Pessoas')
    .addItem('Abrir o sistema', 'abrirNaPlanilha')
    .addSeparator()
    .addItem('Preparar planilha (primeira vez)', 'instalar')
    .addToUi();
}

function abrirNaPlanilha() {
  const html = HtmlService.createHtmlOutputFromFile('Index').setWidth(1280).setHeight(800);
  SpreadsheetApp.getUi().showModelessDialog(html, 'Bem Viver Pessoas');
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
  if (cfg.getLastRow() === 1) cfg.appendRow(['Minha empresa']);
}

/** Tudo que as telas precisam. Datas vão como texto aaaa-mm-dd. */
function carregar() {
  const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  const iso = (d) => (d instanceof Date ? Utilities.formatDate(d, tz, 'yyyy-MM-dd') : (d ? String(d) : null));
  return {
    hoje: null,
    empresa: String((linhas_('config')[0] || ['Minha empresa'])[0]),
    funcionarios: linhas_('funcionarios').map((r) => ({
      matricula: String(r[0]), nome: String(r[1]), cargo: String(r[2]), setor: String(r[3]),
      admissao: iso(r[4]), nascimento: iso(r[5]), salario: num_(r[6]), desligamento: iso(r[7]),
    })),
    ferias: linhas_('ferias').map((r) => ({ matricula: String(r[0]), inicio: iso(r[1]), dias: num_(r[2]) })),
    horas: linhas_('horas').map((r) => ({ data: iso(r[0]), matricula: String(r[1]), horas: num_(r[2]), motivo: String(r[3]) })),
  };
}

/** Botão "Marcar férias". */
function marcarFerias(f) {
  if (f.dias < 5 || f.dias > 30) throw new Error('Cada período de férias deve ter entre 5 e 30 dias.');
  aba_('ferias').appendRow([f.matricula, data_(f.inicio), f.dias]);
}

/** Lançamento no banco de horas (positivo = extra, negativo = folga ou atraso). */
function lancarHoras(h) {
  aba_('horas').appendRow([data_(h.data), h.matricula, Number(h.horas), h.motivo]);
}

function aba_(chave) {
  return SpreadsheetApp.getActive().getSheetByName(ABAS[chave][0]);
}

function linhas_(chave) {
  const aba = aba_(chave);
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
