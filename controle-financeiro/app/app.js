// Aurora Finanças — sistema financeiro sob medida para um pequeno café.
// O mesmo código roda de dois jeitos:
//   • dentro do Google Apps Script, lendo e gravando numa planilha Google;
//   • sozinho no navegador (demonstração), com dados fictícios salvos no próprio navegador.

/* =================== Acesso aos dados =================== */
const NO_GOOGLE = typeof google !== "undefined" && google.script && google.script.run;

const api = NO_GOOGLE ? {
  // cada função chama a função de mesmo nome em apps-script/Code.gs
  carregar: () => chamar("carregar"),
  salvar: (l) => chamar("salvar", l),
  marcarPago: (id) => chamar("marcarPago", id),
} : {
  carregar: async () => {
    const salvo = JSON.parse(localStorage.getItem("aurora-demo") || "null");
    return { ...window.DEMO, lancamentos: salvo || window.DEMO.lancamentos };
  },
  salvar: async (l) => {
    const lista = (await api.carregar()).lancamentos;
    lista.push({ ...l, id: Math.max(0, ...lista.map((x) => x.id)) + 1 });
    localStorage.setItem("aurora-demo", JSON.stringify(lista));
  },
  marcarPago: async (id) => {
    const lista = (await api.carregar()).lancamentos;
    lista.find((x) => x.id === id).pago = true;
    localStorage.setItem("aurora-demo", JSON.stringify(lista));
  },
};

function chamar(nome, ...args) {
  return new Promise((ok, erro) =>
    google.script.run.withSuccessHandler(ok).withFailureHandler(erro)[nome](...args));
}

/* =================== Utilidades =================== */
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MES_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const brl = (v, casas = 0) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: casas, maximumFractionDigits: casas });
const pct = (v) => `${Math.round(v * 100)}%`;
const $ = (id) => document.getElementById(id);
const dt = (iso) => new Date(iso + "T12:00:00");
const isoDe = (d) => d.toISOString().slice(0, 10);
const somaDias = (iso, n) => isoDe(new Date(dt(iso).getTime() + n * 864e5));
const diasEntre = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
const soma = (lista) => lista.reduce((s, l) => s + l.valor, 0);
const chaveMes = (iso) => iso.slice(0, 7);
const nomeMes = (chave) => MESES[Number(chave.slice(5, 7)) - 1];

let D = null;      // dados carregados
let HOJE = null;   // data de referência (na demo, fixa no fim dos dados)
let CAT = {};      // categoria -> {tipo, grupo}

const tipo = (l) => CAT[l.categoria]?.tipo || "saida";
const grupo = (l) => CAT[l.categoria]?.grupo || "Custos fixos";
const entradas = (lista) => lista.filter((l) => tipo(l) === "entrada");
const saidas = (lista) => lista.filter((l) => tipo(l) === "saida");
const doMes = (chave, ateDia = 31) => D.lancamentos.filter((l) => chaveMes(l.data) === chave && Number(l.data.slice(8)) <= ateDia);
const mesAnterior = (chave) => { const [y, m] = chave.split("-").map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`; };
const resultado = (lista) => soma(entradas(lista)) - soma(saidas(lista));

/* =================== Indicadores =================== */
function indicadores() {
  const mes = chaveMes(HOJE), dia = Number(HOJE.slice(8));
  const ant = mesAnterior(mes);
  const janela = (de, ate) => D.lancamentos.filter((l) => l.data > de && l.data <= ate);
  const lucro30 = resultado(janela(somaDias(HOJE, -30), HOJE));
  const lucro30ant = resultado(janela(somaDias(HOJE, -60), somaDias(HOJE, -30)));
  const vendas30 = soma(entradas(janela(somaDias(HOJE, -30), HOJE)));
  const vendasMes = soma(entradas(doMes(mes)));

  const pagos = D.lancamentos.filter((l) => l.pago);
  const caixa = soma(entradas(pagos)) - soma(saidas(pagos));
  const inicio90 = somaDias(HOJE, -90);
  const gasto90 = soma(saidas(pagos.filter((l) => l.data > inicio90 && l.data <= HOJE)));
  const folego = gasto90 > 0 ? Math.floor(caixa / (gasto90 / 90)) : 999;

  // ponto de equilíbrio com base nos últimos 3 meses fechados
  const ult3 = [1, 2, 3].map((k) => { let c = mes; for (let i = 0; i < k; i++) c = mesAnterior(c); return c; });
  const base = D.lancamentos.filter((l) => ult3.includes(chaveMes(l.data)));
  const vendas3 = soma(entradas(base));
  const variaveis3 = soma(base.filter((l) => ["Fornecedores", "Taxas e impostos"].includes(grupo(l))));
  const fixos3 = soma(base.filter((l) => grupo(l) === "Custos fixos"));
  const margem = vendas3 ? 1 - variaveis3 / vendas3 : 0;
  const equilibrio = margem > 0 ? fixos3 / 3 / margem : 0;

  return { mes, dia, ant, lucro30, lucro30ant, vendas30, vendasMes, caixa, folego, equilibrio, margem };
}

/* =================== Tela: Como estou =================== */
function telaInicio() {
  const k = indicadores();
  const d = dt(HOJE);
  $("hoje-texto").textContent = `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
  const h = new Date().getHours();
  $("saudacao").textContent = `${h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}! Veja como está o ${D.empresa}.`;

  // ---- destaque com sinal verde / amarelo / vermelho (últimos 30 dias, para não depender do dia do mês)
  const variacao = k.lucro30ant ? (k.lucro30 - k.lucro30ant) / Math.abs(k.lucro30ant) : 0;
  let cor = "verde", icone = "✓", titulo;
  if (k.lucro30 < 0 || k.folego < 15) { cor = "vermelho"; icone = "!"; }
  else if (k.lucro30 < k.vendas30 * 0.08 || k.folego < 30) { cor = "amarelo"; icone = "~"; }
  if (k.lucro30 < 0) titulo = "Atenção: nos últimos 30 dias saiu mais dinheiro do que entrou.";
  else if (cor === "verde") titulo = "O negócio está saudável: está sobrando dinheiro.";
  else titulo = "O negócio está no azul, mas com pouca folga.";
  const comp = k.lucro30ant
    ? `Nos últimos 30 dias sobraram ${brl(k.lucro30)}, ${pct(Math.abs(variacao))} ${variacao >= 0 ? "a mais" : "a menos"} que nos 30 dias anteriores.`
    : "";
  $("destaque").innerHTML = `
    <div class="sinal ${cor}">${icone}</div>
    <div><h2>${titulo}</h2><p>${comp}</p></div>
    <div class="numero"><small>Lucro dos últimos 30 dias</small><strong>${brl(k.lucro30)}</strong></div>`;

  // ---- fôlego do caixa
  const corF = k.folego >= 45 ? "" : k.folego >= 20 ? "amarelo" : "vermelho";
  const blocos = Array.from({ length: 12 }, (_, i) => `<span class="${i < Math.min(12, Math.round(k.folego / 7.5)) ? "cheio " + corF : ""}"></span>`).join("");
  $("c-folego").innerHTML = `
    <h3><span class="ponto ${corF || "verde"}"></span>Fôlego do caixa</h3>
    <p class="grande-frase">Com o dinheiro que tem hoje, o café paga as contas por <b>${k.folego} dias</b>.</p>
    <div class="folego">${blocos}</div>
    <p class="sub">Caixa atual: ${brl(k.caixa)}. Recomendado: pelo menos 30 dias.</p>`;

  // ---- ponto de equilíbrio
  const prog = k.equilibrio ? k.vendasMes / k.equilibrio : 0;
  const falta = Math.max(0, k.equilibrio - k.vendasMes);
  $("c-equilibrio").innerHTML = `
    <h3><span class="ponto ${prog >= 1 ? "verde" : "amarelo"}"></span>Meta para não ter prejuízo</h3>
    <p class="grande-frase">${prog >= 1
      ? `As vendas de ${nomeMes(k.mes)} <b>já cobriram os custos fixos</b>. A partir de agora, cada R$ 100 vendidos deixam R$ ${Math.round(k.margem * 100)} de lucro.`
      : `Faltam <b>${brl(falta)}</b> em vendas para cobrir os custos de ${nomeMes(k.mes)}.`}</p>
    <div class="trilho"><div class="${prog < 1 ? "meio" : ""}" style="width:${Math.min(100, prog * 100)}%"></div></div>
    <p class="sub">Vendido: ${brl(k.vendasMes)} de ${brl(k.equilibrio)} necessários por mês (${pct(prog)}).</p>`;

  // ---- contas da semana
  const limite = somaDias(HOJE, 7);
  const pend = D.lancamentos.filter((l) => !l.pago && l.vencimento <= limite).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const totPagar = soma(saidas(pend)), totReceber = soma(entradas(pend));
  $("c-semana").innerHTML = `
    <h3><span class="ponto ${pend.some((l) => l.vencimento < HOJE) ? "vermelho" : "verde"}"></span>Próximos 7 dias</h3>
    <p class="grande-frase">${pend.length
      ? `Você tem <b>${brl(totPagar)}</b> para pagar e <b>${brl(totReceber)}</b> para receber nesta semana.`
      : "Nenhuma conta vence nos próximos 7 dias."}</p>
    ${pend.slice(0, 6).map(itemConta).join("")}
    ${pend.length > 6 ? `<p class="sub">e mais ${pend.length - 6}… <button class="link" data-ir="contas">ver todas</button></p>` : ""}`;

  // ---- 12 meses
  const chaves = [];
  for (let c = k.mes, i = 0; i < 12; i++, c = mesAnterior(c)) chaves.unshift(c);
  const res = chaves.map((c) => resultado(doMes(c)));
  const maxPos = Math.max(0, ...res), maxNeg = Math.max(0, ...res.map((v) => -v));
  const escala = 130 / (maxPos + maxNeg || 1);
  const positivos = res.slice(0, 11).filter((v) => v > 0).length;
  const melhor = res.indexOf(Math.max(...res.slice(0, 11)));
  $("c-meses").innerHTML = `
    <h3>Últimos 12 meses</h3>
    <p class="grande-frase">Sobrou dinheiro em <b>${positivos} dos últimos 11 meses fechados</b>. O melhor foi ${nomeMes(chaves[melhor])}, com ${brl(res[melhor])} de lucro.</p>
    <div class="meses" style="--pos:${maxPos * escala}px;--neg:${maxNeg * escala}px">${chaves.map((c, i) => `
      <div class="mes ${i === 11 ? "atual" : ""}" data-tip="${cap(nomeMes(c))}: ${brl(res[i])}${i === 11 ? " (mês em andamento)" : ""}">
        <div class="sobe">${res[i] > 0 ? `<div class="b ${i === 11 ? "parcial" : ""}" style="height:${res[i] * escala}px"></div>` : ""}</div>
        <div class="desce">${res[i] < 0 ? `<div class="b neg ${i === 11 ? "parcial" : ""}" style="height:${-res[i] * escala}px"></div>` : ""}</div>
        <small>${MES_CURTO[Number(c.slice(5)) - 1]}</small></div>`).join("")}</div>
    <p class="sub">O mês atual (listrado) ainda está em andamento: aluguel e fornecedores são pagos no começo do mês e as vendas entram ao longo dele.</p>`;

  // ---- alertas automáticos
  $("c-alertas").innerHTML = `<h3>O que o sistema percebeu</h3>${alertas(k).join("") || '<p class="vazio">Nada fora do normal.</p>'}`;
  $("bolha-contas").textContent = D.lancamentos.filter((l) => !l.pago && l.vencimento < HOJE).length || "";
}

function alertas(k) {
  const out = [];
  const atrasadas = D.lancamentos.filter((l) => !l.pago && l.vencimento < HOJE);
  if (atrasadas.length) {
    const pagar = saidas(atrasadas), receber = entradas(atrasadas);
    out.push(alerta("ruim", "⏰", `${atrasadas.length} conta${atrasadas.length > 1 ? "s" : ""} atrasada${atrasadas.length > 1 ? "s" : ""}`,
      [pagar.length && `${brl(soma(pagar))} que você ainda não pagou`, receber.length && `${brl(soma(receber))} que ainda não caiu na conta`].filter(Boolean).join(" e ") + "."));
  }
  // categoria de gasto que passou a pesar mais nas vendas (últimos 3 meses x 6 meses anteriores)
  const janela = (de, ate) => D.lancamentos.filter((l) => l.data >= de && l.data < ate);
  const iniMes = `${k.mes}-01`;
  const recente = janela(somaDias(iniMes, -91), iniMes), antes = janela(somaDias(iniMes, -273), somaDias(iniMes, -91));
  const peso = (lista, cat) => soma(lista.filter((l) => l.categoria === cat)) / (soma(entradas(lista)) || 1);
  let pior = null;
  for (const c of D.categorias.filter((c) => c.tipo === "saida" && ["Fornecedores", "Taxas e impostos"].includes(c.grupo))) {
    const a = peso(antes, c.nome), r = peso(recente, c.nome), dif = r - a;
    if (dif > 0.015 && (!pior || dif > pior.dif)) pior = { c: c.nome, a, r, dif };
  }
  if (pior) {
    const extra = pior.dif * soma(entradas(recente)) / 3;
    out.push(alerta("ruim", "📈", `O custo com ${pior.c.toLowerCase()} subiu`,
      `De cada R$ 100 vendidos, R$ ${Math.round(pior.r * 100)} vão para ${pior.c.toLowerCase()} (antes eram R$ ${Math.round(pior.a * 100)}). São cerca de ${brl(extra)} a menos de lucro por mês. Vale renegociar com o fornecedor ou rever os preços do cardápio.`));
  }
  // canal de venda que mais cresceu
  let melhor = null;
  for (const c of D.categorias.filter((c) => c.tipo === "entrada")) {
    const a = soma(antes.filter((l) => l.categoria === c.nome)) / 6, r = soma(recente.filter((l) => l.categoria === c.nome)) / 3;
    const cres = a ? r / a - 1 : 0;
    if (cres > 0.05 && (!melhor || cres > melhor.cres)) melhor = { c: c.nome, cres, r };
  }
  if (melhor) out.push(alerta("bom", "🚀", `${melhor.c} cresceram ${pct(melhor.cres)}`,
    `Nos últimos 3 meses a média foi de ${brl(melhor.r)} por mês. É o canal que mais cresce.`));
  if (k.folego < 30) out.push(alerta("ruim", "🛟", "Reserva de caixa baixa", "O ideal é ter dinheiro para pelo menos 30 dias de contas."));
  return out;
}
const alerta = (tipo, ic, titulo, texto) => `<div class="alerta ${tipo}"><div class="ic">${ic}</div><div><b>${titulo}</b><span>${texto}</span></div></div>`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function itemConta(l) {
  const atrasada = l.vencimento < HOJE;
  const d = dt(l.vencimento);
  const quando = atrasada ? `atrasada há ${diasEntre(l.vencimento, HOJE)} dia(s)` : l.vencimento === HOJE ? "vence hoje" : `vence ${DIAS_SEMANA[d.getDay()]}`;
  const entra = tipo(l) === "entrada";
  return `<div class="conta">
    <div class="dia ${atrasada ? "atrasada" : ""}"><b>${d.getDate()}</b><small>${MES_CURTO[d.getMonth()]}</small></div>
    <div class="desc">${l.descricao}<small>${l.categoria} · ${quando}</small></div>
    <div class="v ${entra ? "entra" : ""}">${entra ? "+" : "−"} ${brl(l.valor, 2)}</div>
    <button class="btn mini claro" data-pagar="${l.id}">${entra ? "Recebi" : "Paguei"}</button></div>`;
}

/* =================== Tela: Contas =================== */
function telaContas() {
  const pend = D.lancamentos.filter((l) => !l.pago).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const limite = somaDias(HOJE, 7);
  for (const [el, lista] of [["lista-pagar", saidas(pend)], ["lista-receber", entradas(pend)]]) {
    const grupos = [
      ["Atrasadas", lista.filter((l) => l.vencimento < HOJE), "atrasada"],
      ["Esta semana", lista.filter((l) => l.vencimento >= HOJE && l.vencimento <= limite), ""],
      ["Mais adiante", lista.filter((l) => l.vencimento > limite), ""],
    ].filter(([, l]) => l.length);
    $(el).innerHTML = grupos.length
      ? `<p class="sub">Total: <b>${brl(soma(lista), 2)}</b></p>` + grupos.map(([t, l, c]) => `<p class="grupo ${c}">${t}</p>${l.map(itemConta).join("")}`).join("")
      : `<p class="vazio">Nada pendente. 🎉</p>`;
  }
}

/* =================== Tela: Para onde foi =================== */
const CORES = { "Taxas e impostos": "#8a9a95", "Fornecedores": "#f5b83d", "Custos fixos": "#ff6f59", "Investimentos": "#6c8cff", "Sobrou": "#1f9d6b" };

function telaRelatorio() {
  const sel = $("periodo").value;
  if (!sel) return; // seletor ainda não montado
  const lista = sel === "12m" ? D.lancamentos.filter((l) => l.data > somaDias(HOJE, -365)) : doMes(sel);
  const vendas = soma(entradas(lista));
  const g = (nome) => soma(lista.filter((l) => grupo(l) === nome));
  const partes = ["Taxas e impostos", "Fornecedores", "Custos fixos", "Investimentos"].map((n) => [n, g(n)]);
  const sobrou = vendas - partes.reduce((s, [, v]) => s + v, 0);
  partes.push(["Sobrou", sobrou]);
  const por100 = (v) => (vendas ? Math.round((v / vendas) * 100) : 0);
  const periodo = sel === "12m" ? "nos últimos 12 meses" : `em ${nomeMes(sel)}`;
  $("cem-frase").innerHTML = sobrou >= 0
    ? `De cada <b>R$ 100</b> que o café vendeu ${periodo}, sobraram <b style="color:var(--ok)">R$ ${por100(sobrou)}</b> no bolso.`
    : `${cap(periodo)} o café gastou mais do que vendeu: faltaram <b style="color:#c2412b">R$ ${-por100(sobrou)}</b> a cada R$ 100.`;
  $("cem").innerHTML = partes.filter(([, v]) => v > 0).map(([n, v]) =>
    `<div style="flex:${v};background:${CORES[n]}" title="${n}: ${brl(v)}">${por100(v) >= 5 ? "R$ " + por100(v) : ""}</div>`).join("");
  $("cem-legenda").innerHTML = partes.map(([n, v]) => `<div><i style="background:${CORES[n]}"></i>${n}<b>${brl(v)}</b></div>`).join("");

  // categorias de gasto com comparação ao período anterior
  const anterior = sel === "12m" ? null : doMes(mesAnterior(sel));
  const porCat = {};
  saidas(lista).forEach((l) => { porCat[l.categoria] = (porCat[l.categoria] || 0) + l.valor; });
  const ordem = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
  const max = ordem[0]?.[1] || 1;
  $("c-categorias").innerHTML = `<h3>Maiores gastos ${periodo}</h3>` + ordem.map(([c, v]) => {
    let varTxt = "";
    if (anterior) {
      const a = soma(anterior.filter((l) => l.categoria === c));
      const d = a ? v / a - 1 : 0;
      if (Math.abs(d) >= 0.01) varTxt = `<span class="var ${d > 0 ? "sobe" : "desce"}">${d > 0 ? "▲" : "▼"} ${pct(Math.abs(d))}</span>`;
    }
    return `<div class="cat"><span>${c}</span><div class="barra" style="width:${(v / max) * 100}%"></div><span class="num">${brl(v)}</span>${varTxt || "<span></span>"}</div>`;
  }).join("") + (anterior ? `<p class="sub" style="margin-top:8px">▲▼ comparação com ${nomeMes(mesAnterior(sel))}.</p>` : "");

  // DRE em linguagem simples
  const ti = g("Taxas e impostos"), fo = g("Fornecedores"), cf = g("Custos fixos"), inv = g("Investimentos");
  const linhas = [
    ["Vendas (receita bruta)", vendas], ["− Taxas e impostos", -ti], ["= O que realmente entrou", vendas - ti, 1],
    ["− Fornecedores (custo do que foi vendido)", -fo], ["= Margem de contribuição", vendas - ti - fo, 1],
    ["− Custos fixos (aluguel, equipe, contas)", -cf], ["= Lucro operacional", vendas - ti - fo - cf, 1],
    ["− Investimentos (equipamentos)", -inv], ["= Resultado final", sobrou, 1],
  ];
  $("dre").innerHTML = linhas.map(([n, v, t]) => `<tr class="${t ? "total" : ""}"><td>${n}</td><td>${brl(v, 2)}</td><td>${vendas ? ((v / vendas) * 100).toFixed(1).replace(".", ",") : 0}%</td></tr>`).join("");
}

/* =================== Tela: Histórico =================== */
function telaHistorico() {
  const termo = $("busca").value.toLowerCase();
  const lista = D.lancamentos.filter((l) => !termo || `${l.descricao} ${l.categoria}`.toLowerCase().includes(termo))
    .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id).slice(0, 150);
  let html = "", ultimo = "";
  for (const l of lista) {
    if (l.data !== ultimo) {
      const d = dt(l.data);
      html += `<p class="dia-sep">${l.data === HOJE ? "Hoje" : `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`}</p>`;
      ultimo = l.data;
    }
    const t = tipo(l);
    html += `<div class="mov"><div class="seta ${t}">${t === "entrada" ? "↓" : "↑"}</div>
      <div>${l.descricao}<small>${l.categoria}${l.pago ? "" : ` · pendente, vence ${l.vencimento.split("-").reverse().join("/")}`}</small></div>
      <div class="v">${t === "entrada" ? "+" : "−"} ${brl(l.valor, 2)}</div></div>`;
  }
  $("lista-hist").innerHTML = html || '<p class="vazio">Nada encontrado.</p>';
}

/* =================== Tela: Lançar =================== */
function montarChips() {
  const t = document.querySelector("input[name=tipo]:checked").value;
  $("chips").innerHTML = D.categorias.filter((c) => c.tipo === t)
    .map((c, i) => `<button type="button" class="${i === 0 ? "sel" : ""}" data-cat="${c.nome}">${c.nome}</button>`).join("");
}

async function salvar(e) {
  e.preventDefault();
  const f = $("form");
  const valor = Number(f.valor.value.replace(/\./g, "").replace(",", "."));
  if (!(valor > 0)) { f.valor.focus(); return; }
  const l = {
    data: f.data.value, descricao: f.descricao.value.trim(), valor,
    categoria: document.querySelector("#chips .sel").dataset.cat,
    vencimento: f.vencimento.value || f.data.value, pago: f.pago.checked,
  };
  await api.salvar(l);
  await recarregar();
  toast(`${tipo(l) === "entrada" ? "Entrada" : "Saída"} de ${brl(valor, 2)} salva.`);
  f.valor.value = ""; f.descricao.value = "";
}

/* =================== Navegação e início =================== */
function irPara(tela) {
  document.querySelectorAll(".tela").forEach((s) => s.classList.toggle("ativa", s.id === tela));
  document.querySelectorAll(".menu nav button").forEach((b) => b.classList.toggle("ativo", b.dataset.tela === tela));
  window.scrollTo(0, 0);
}
function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.add("on");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2600);
}
function desenhar() { telaInicio(); telaContas(); telaRelatorio(); telaHistorico(); }

async function recarregar() {
  D = await api.carregar();
  HOJE = D.hoje || isoDe(new Date());
  CAT = Object.fromEntries(D.categorias.map((c) => [c.nome, c]));
  desenhar();
}

async function iniciar() {
  await recarregar();
  $("empresa").textContent = D.empresa;
  $("modo").textContent = NO_GOOGLE ? "Conectado à planilha Google" : "Demonstração com dados fictícios";

  const opts = [];
  for (let c = chaveMes(HOJE), i = 0; i < 12; i++, c = mesAnterior(c)) opts.push(`<option value="${c}">${cap(nomeMes(c))} de ${c.slice(0, 4)}</option>`);
  $("periodo").innerHTML = `<option value="12m">Últimos 12 meses</option>` + opts.join("");
  $("periodo").value = mesAnterior(chaveMes(HOJE));
  $("periodo").addEventListener("change", telaRelatorio);
  telaRelatorio();
  $("busca").addEventListener("input", telaHistorico);

  document.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.tela) irPara(b.dataset.tela);
    if (b.dataset.ir) irPara(b.dataset.ir);
    if (b.dataset.cat) { document.querySelectorAll("#chips button").forEach((x) => x.classList.remove("sel")); b.classList.add("sel"); }
    if (b.dataset.pagar) {
      const l = D.lancamentos.find((x) => x.id === Number(b.dataset.pagar));
      await api.marcarPago(l.id); await recarregar();
      toast(`${l.descricao}: marcado como ${tipo(l) === "entrada" ? "recebido" : "pago"}.`);
    }
  });
  document.querySelectorAll("input[name=tipo]").forEach((r) => r.addEventListener("change", montarChips));
  $("form").addEventListener("submit", salvar);
  $("form").data.value = HOJE;
  $("reset").addEventListener("click", async () => { localStorage.removeItem("aurora-demo"); await recarregar(); toast("Dados de exemplo restaurados."); });
  montarChips();
}
iniciar();
