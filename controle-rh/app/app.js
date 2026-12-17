// Bem Viver Pessoas — sistema de RH sob medida para uma clínica pequena.
// Roda dentro do Google Apps Script (dados numa planilha Google) ou sozinho no navegador (demonstração).

/* =================== Acesso aos dados =================== */
const NO_GOOGLE = typeof google !== "undefined" && google.script && google.script.run;
const CHAVE = "bemviver-rh-demo";

const api = NO_GOOGLE ? {
  carregar: () => chamar("carregar"),
  marcarFerias: (f) => chamar("marcarFerias", f),
  lancarHoras: (h) => chamar("lancarHoras", h),
} : {
  carregar: async () => {
    const extra = JSON.parse(localStorage.getItem(CHAVE) || '{"ferias":[],"horas":[]}');
    return { ...window.DEMO, ferias: [...window.DEMO.ferias, ...extra.ferias], horas: [...window.DEMO.horas, ...extra.horas] };
  },
  marcarFerias: async (f) => guardar("ferias", f),
  lancarHoras: async (h) => guardar("horas", h),
};
function guardar(tipo, item) {
  const extra = JSON.parse(localStorage.getItem(CHAVE) || '{"ferias":[],"horas":[]}');
  extra[tipo].push(item);
  localStorage.setItem(CHAVE, JSON.stringify(extra));
}
function chamar(nome, ...args) {
  return new Promise((ok, erro) => google.script.run.withSuccessHandler(ok).withFailureHandler(erro)[nome](...args));
}

/* =================== Utilidades =================== */
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MES_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const $ = (id) => document.getElementById(id);
const dt = (iso) => new Date(iso + "T12:00:00");
const iso = (d) => d.toISOString().slice(0, 10);
const somaDias = (s, n) => iso(new Date(dt(s).getTime() + n * 864e5));
const diasEntre = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
const dataBR = (s) => (s ? `${Number(s.slice(8))} de ${MES_CURTO[Number(s.slice(5, 7)) - 1]}${s.slice(0, 4) !== HOJE.slice(0, 4) ? ` de ${s.slice(0, 4)}` : ""}` : "-");
const iniciais = (n) => n.split(" ").map((p) => p[0]).slice(0, 2).join("");
const primeiro = (n) => n.split(" ")[0];
const ENCARGOS = { fgts: 0.08, decimo: 1 / 12, ferias: (1 / 12) * (4 / 3) }; // Simples Nacional, sem INSS patronal
const custoMensal = (s) => s * (1 + ENCARGOS.fgts + ENCARGOS.decimo + ENCARGOS.ferias);

let D, HOJE;
const ativos = () => D.funcionarios.filter((f) => !f.desligamento);

/* =================== Regras de férias (CLT) =================== */
function mesesEntre(a, b) {
  const [ya, ma, da] = a.split("-").map(Number), [yb, mb, db] = b.split("-").map(Number);
  return (yb - ya) * 12 + (mb - ma) - (db < da ? 1 : 0);
}
function somaMeses(s, n) {
  const [y, m, d] = s.split("-").map(Number);
  const r = new Date(Date.UTC(y, m - 1 + n, 1));
  r.setUTCDate(Math.min(d, new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate()));
  return iso(r);
}
// A cada 12 meses a pessoa ganha 30 dias, que devem ser tirados nos 12 meses seguintes.
function situacao(f) {
  const periodos = Math.floor(mesesEntre(f.admissao, HOJE) / 12);
  const marcadas = D.ferias.filter((x) => x.matricula === f.matricula);
  const usados = marcadas.reduce((s, x) => s + x.dias, 0);
  const saldo = periodos * 30 - usados;
  const atual = marcadas.find((x) => x.inicio <= HOJE && somaDias(x.inicio, x.dias - 1) >= HOJE);
  const proxima = marcadas.filter((x) => x.inicio > HOJE).sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
  let prazo = null, status = "Em dia";
  if (saldo > 0) {
    prazo = somaDias(somaMeses(f.admissao, 12 * (Math.floor(usados / 30) + 2)), -1);
    status = prazo < HOJE ? "Vencida" : diasEntre(HOJE, prazo) <= 90 ? "Programar já" : "A programar";
  }
  const horas = D.horas.filter((h) => h.matricula === f.matricula).reduce((s, h) => s + h.horas, 0);
  return { saldo, prazo, status, atual, proxima, horas, anos: mesesEntre(f.admissao, HOJE) / 12 };
}
const classeSit = (s) => ({ "Vencida": "vencida", "Programar já": "programar", "A programar": "aprogramar", "Em dia": "emdia" })[s];

/* =================== Pendências (o que o dono precisa fazer) =================== */
function pendencias() {
  const p = [];
  for (const f of ativos()) {
    const s = situacao(f);
    if (s.status === "Vencida") {
      p.push({ peso: 0, html: alerta("ruim", "⚠️", `${f.nome}: férias vencidas desde ${dataBR(s.prazo)}`,
        `Pela CLT, férias fora do prazo são pagas em dobro: cerca de ${brl(f.salario * 4 / 3)} a mais. Marque o quanto antes.`, `data-ferias="${f.matricula}"`, "Marcar férias") });
    } else if (s.status === "Programar já") {
      p.push({ peso: 1, html: alerta("ruim", "📅", `${f.nome} precisa sair de férias até ${dataBR(s.prazo)}`,
        `Faltam ${diasEntre(HOJE, s.prazo)} dias para o prazo. Combine a data e cubra a escala de ${f.setor.toLowerCase()}.`, `data-ferias="${f.matricula}"`, "Marcar férias") });
    }
    // contrato de experiência: 45 + 45 dias
    for (const [d, nome] of [[44, "primeira fase (45 dias)"], [89, "experiência (90 dias)"]]) {
      const fim = somaDias(f.admissao, d);
      const falta = diasEntre(HOJE, fim);
      if (falta >= 0 && falta <= 30) p.push({ peso: 2, html: alerta("", "📝", `${f.nome} termina a ${nome} em ${dataBR(fim)}`,
        `Decida até lá se ${primeiro(f.nome)} será efetivado(a). Depois dessa data o contrato vira por tempo indeterminado.`) });
    }
  }
  // banco de horas alto: um lembrete só, com os nomes
  const altos = ativos().map((f) => ({ f, h: situacao(f).horas })).filter((x) => x.h >= 40).sort((a, b) => b.h - a.h);
  if (altos.length) {
    const valor = altos.reduce((t, x) => t + (x.f.salario / 220) * 1.5 * x.h, 0);
    p.push({ peso: 3, html: alerta("", "⏱️", `${altos.length} pessoa${altos.length > 1 ? "s passaram" : " passou"} de 40 horas extras acumuladas`,
      `${altos.map((x) => `${primeiro(x.f.nome)} (${x.h} h)`).join(", ")}. Se forem pagas, custam cerca de ${brl(valor)}. Dá para compensar com folgas nas próximas semanas.`, 'data-ir="horas"', "Ver banco de horas") });
  }
  return p.sort((a, b) => a.peso - b.peso);
}
const alerta = (tipo, ic, titulo, texto, attr, botao) => `<div class="alerta ${tipo}"><div class="ic">${ic}</div><div style="flex:1"><b>${titulo}</b><span>${texto}</span></div>${botao ? `<button class="btn mini claro" ${attr}>${botao}</button>` : ""}</div>`;

/* =================== Visão geral =================== */
function telaInicio() {
  const d = dt(HOJE), h = new Date().getHours();
  $("hoje-texto").textContent = `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
  $("saudacao").textContent = `${h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}! Veja como está a equipe.`;
  const pend = pendencias();
  const urg = pend.filter((p) => p.peso <= 1).length;
  const at = ativos();
  const fora = at.filter((f) => situacao(f).atual);
  const cor = urg === 0 ? "verde" : urg <= 2 ? "amarelo" : "vermelho";
  $("destaque").innerHTML = `<div class="sinal ${cor}">${urg ? "!" : "✓"}</div>
    <div><h2>${urg ? `${urg} assunto${urg > 1 ? "s" : ""} de férias precisa${urg > 1 ? "m" : ""} da sua atenção.` : "Tudo em dia com a equipe."}</h2>
    <p>${at.length} pessoas na equipe${fora.length ? `, ${fora.length} de férias agora` : ""}. ${pend.length - urg ? `Há mais ${pend.length - urg} lembrete${pend.length - urg > 1 ? "s" : ""} abaixo.` : ""}</p></div>
    <div class="numero"><small>Pessoas trabalhando hoje</small><strong>${at.length - fora.length}</strong><small>de ${at.length}</small></div>`;
  $("c-pendencias").innerHTML = `<h3>O que fazer</h3>${pend.map((p) => p.html).join("") || '<p class="vazio">Nada pendente. 🎉</p>'}`;
  $("bolha-ferias").textContent = urg || "";

  // quem está fora
  const proximas = at.map((f) => ({ f, s: situacao(f) })).filter((x) => x.s.proxima && diasEntre(HOJE, x.s.proxima.inicio) <= 45);
  $("c-fora").innerHTML = `<h3><span class="ponto verde"></span>Quem está fora</h3>
    <p class="grande-frase">${fora.length ? `<b>${fora.map((f) => primeiro(f.nome)).join(" e ")}</b> ${fora.length > 1 ? "estão" : "está"} de férias.` : "Ninguém de férias hoje."}</p>
    ${fora.map((f) => { const a = situacao(f).atual; return `<div class="pessoa"><div class="avatar">${iniciais(f.nome)}</div><div>${f.nome}<small>${f.cargo} · volta em ${dataBR(somaDias(a.inicio, a.dias))}</small></div><span class="sit fora">de férias</span></div>`; }).join("")}
    ${proximas.map(({ f, s }) => `<div class="pessoa"><div class="avatar">${iniciais(f.nome)}</div><div>${f.nome}<small>${f.cargo} · sai em ${dataBR(s.proxima.inicio)} por ${s.proxima.dias} dias</small></div><span class="sit aprogramar">em breve</span></div>`).join("")}`;

  // banco de horas
  const saldos = at.map((f) => ({ f, h: situacao(f).horas })).filter((x) => x.h > 0).sort((a, b) => b.h - a.h);
  const totH = saldos.reduce((s, x) => s + x.h, 0);
  const valor = saldos.reduce((s, x) => s + (x.f.salario / 220) * 1.5 * x.h, 0);
  $("c-horas").innerHTML = `<h3><span class="ponto ${valor > 5000 ? "amarelo" : "verde"}"></span>Banco de horas</h3>
    <p class="grande-frase">A equipe tem <b>${totH} horas extras</b> para compensar, o que valeria <b>${brl(valor)}</b> se fossem pagas.</p>
    <p class="sub">Quem mais acumulou: ${saldos.slice(0, 3).map((x) => `${primeiro(x.f.nome)} (${x.h} h)`).join(", ")}.</p>`;

  // custo
  const sal = at.reduce((s, f) => s + f.salario, 0), custo = at.reduce((s, f) => s + custoMensal(f.salario), 0);
  $("c-custo").innerHTML = `<h3><span class="ponto verde"></span>Custo da equipe</h3>
    <p class="grande-frase">A equipe custa <b>${brl(custo)} por mês</b>. Para cada R$ 100 de salário, a clínica gasta R$ ${Math.round((custo / sal) * 100)}.</p>
    <p class="sub">A diferença é FGTS e o dinheiro que precisa ser guardado para 13º e férias. <button class="link" data-ir="custos">Ver detalhes</button></p>`;

  // datas
  const mes = Number(HOJE.slice(5, 7));
  const aniv = at.filter((f) => Number(f.nascimento.slice(5, 7)) === mes).sort((a, b) => a.nascimento.slice(8).localeCompare(b.nascimento.slice(8)));
  const casa = at.filter((f) => Number(f.admissao.slice(5, 7)) === mes && Math.round(situacao(f).anos) >= 1);
  $("c-datas").innerHTML = `<h3>Datas do mês</h3>
    ${aniv.map((f) => `<div class="pessoa"><div class="avatar">🎂</div><div>${f.nome}<small>aniversário dia ${Number(f.nascimento.slice(8))}</small></div></div>`).join("")}
    ${casa.map((f) => `<div class="pessoa"><div class="avatar">⭐</div><div>${f.nome}<small>completa ${Math.round(situacao(f).anos)} ano(s) de casa dia ${Number(f.admissao.slice(8))}</small></div></div>`).join("")}
    ${aniv.length + casa.length ? "" : '<p class="vazio">Nenhuma data especial este mês.</p>'}`;
}

/* =================== Equipe =================== */
function telaEquipe() {
  const setor = $("filtro-setor").value;
  const lista = ativos().filter((f) => !setor || f.setor === setor);
  $("titulo-equipe").textContent = `${lista.length} pessoas${setor ? ` em ${setor.toLowerCase()}` : " na equipe"}`;
  $("lista-equipe").innerHTML = lista.map((f) => {
    const s = situacao(f);
    const sit = s.atual ? '<span class="sit fora">de férias</span>' : `<span class="sit ${classeSit(s.status)}">férias: ${s.status.toLowerCase()}</span>`;
    return `<div class="ficha"><div class="topo-f"><div class="avatar">${iniciais(f.nome)}</div><div><b>${f.nome}</b><small>${f.cargo}</small></div></div>
      <dl><dt>Setor</dt><dd>${f.setor}</dd><dt>Na clínica há</dt><dd>${s.anos < 1 ? `${Math.round(s.anos * 12)} meses` : `${s.anos.toFixed(1).replace(".", ",")} anos`}</dd>
      <dt>Salário</dt><dd>${brl(f.salario)}</dd><dt>Banco de horas</dt><dd>${s.horas > 0 ? "+" : ""}${s.horas} h</dd>
      <dt>Saldo de férias</dt><dd>${Math.max(0, s.saldo)} dias</dd></dl><div style="margin-top:10px">${sit}</div></div>`;
  }).join("");
}

/* =================== Férias =================== */
function telaFerias() {
  const ini = HOJE.slice(0, 8) + "01", fim = somaMeses(ini, 6);
  const total = diasEntre(ini, fim);
  const x = (s) => Math.max(0, Math.min(100, (diasEntre(ini, s) / total) * 100));
  const meses = Array.from({ length: 6 }, (_, k) => somaMeses(ini, k));
  const linhas = ativos().map((f) => ({ f, s: situacao(f), fer: D.ferias.filter((v) => v.matricula === f.matricula && somaDias(v.inicio, v.dias) > ini && v.inicio < fim) }))
    .filter((l) => l.fer.length || (l.s.prazo && l.s.prazo < fim))
    .sort((a, b) => (a.s.prazo || "9").localeCompare(b.s.prazo || "9"));
  $("linha-tempo").innerHTML = `<div class="lt-meses"><span></span>${meses.map((m) => `<span>${MES_CURTO[Number(m.slice(5, 7)) - 1]}</span>`).join("")}</div>` +
    linhas.map((l) => `<div class="lt-linha"><span>${l.f.nome}</span><div class="lt-trilho">
      ${l.fer.map((v) => `<div class="lt-barra" style="left:${x(v.inicio)}%;width:${x(somaDias(v.inicio, v.dias)) - x(v.inicio)}%">${v.dias} dias</div>`).join("")}
      ${l.s.prazo && l.s.prazo >= ini ? `<div class="lt-barra prazo" style="left:${x(l.s.prazo)}%">prazo</div>` : ""}
      ${l.s.prazo && l.s.prazo < ini ? `<div class="lt-barra" style="left:0;background:var(--coral)">vencida</div>` : ""}</div></div>`).join("") +
    `<div class="lt-hoje" style="left:calc(170px + (100% - 170px) * ${x(HOJE) / 100})"></div>`;

  const lista = ativos().map((f) => ({ f, s: situacao(f) })).filter((l) => l.s.saldo > 0 && !l.s.proxima).sort((a, b) => a.s.prazo.localeCompare(b.s.prazo));
  $("c-prazos").innerHTML = `<h3>Ainda sem data marcada</h3>` + (lista.map((l) => `<div class="pessoa"><div class="avatar ${l.s.status === "Vencida" ? "alerta" : ""}">${iniciais(l.f.nome)}</div>
    <div>${l.f.nome}<small>${l.s.saldo} dias · prazo ${dataBR(l.s.prazo)}</small></div><span class="sit ${classeSit(l.s.status)}">${l.s.status}</span></div>`).join("") || '<p class="vazio">Todo mundo com férias em dia.</p>');
  avisoFerias();
}
function avisoFerias() {
  const f = D.funcionarios.find((x) => x.matricula === $("form-ferias").matricula.value);
  if (!f) return;
  const s = situacao(f);
  $("aviso-ferias").textContent = s.saldo > 0 ? `${primeiro(f.nome)} tem ${s.saldo} dias para tirar. Prazo: ${dataBR(s.prazo)}.` : `${primeiro(f.nome)} não tem férias vencendo agora.`;
}

/* =================== Banco de horas =================== */
function telaHoras() {
  const l = ativos().map((f) => ({ f, h: situacao(f).horas })).filter((x) => x.h !== 0).sort((a, b) => b.h - a.h);
  $("c-saldos").innerHTML = `<h3>Saldo de cada pessoa</h3>` + l.map(({ f, h }) => `<div class="pessoa"><div class="avatar ${h >= 40 ? "alerta" : ""}">${iniciais(f.nome)}</div>
    <div>${f.nome}<small>${f.cargo}${h > 0 ? ` · vale ${brl((f.salario / 220) * 1.5 * h)} se pago` : ""}</small></div><strong style="color:${h < 0 ? "#c2412b" : "var(--ink)"}">${h > 0 ? "+" : ""}${h} h</strong></div>`).join("");
}

/* =================== Custos =================== */
function telaCustos() {
  const at = ativos();
  const sal = at.reduce((s, f) => s + f.salario, 0);
  const partes = [["Salários", sal, "#00463c"], ["FGTS (8%)", sal * ENCARGOS.fgts, "#8a9a95"], ["Reserva do 13º", sal * ENCARGOS.decimo, "#f5b83d"], ["Reserva de férias + 1/3", sal * ENCARGOS.ferias, "#ff6f59"]];
  const tot = partes.reduce((s, p) => s + p[1], 0);
  $("custo-frase").innerHTML = `Os salários somam ${brl(sal)}, mas a equipe custa <b>${brl(tot)} por mês</b>. Por mês, ${brl(sal * (ENCARGOS.decimo + ENCARGOS.ferias))} deveriam ir para uma reserva, para o 13º e as férias não pegarem a clínica de surpresa.`;
  $("custo-barra").innerHTML = partes.map(([n, v, c]) => `<div style="flex:${v};background:${c}" title="${n}">${v / tot > 0.1 ? brl(v) : ""}</div>`).join("");
  $("custo-legenda").innerHTML = partes.map(([n, v, c]) => `<div><i style="background:${c}"></i>${n}<b>${brl(v)}</b></div>`).join("");
  const set = {};
  at.forEach((f) => { const s = (set[f.setor] ||= { n: 0, c: 0 }); s.n++; s.c += custoMensal(f.salario); });
  const ord = Object.entries(set).sort((a, b) => b[1].c - a[1].c);
  $("custo-setores").innerHTML = `<h3>Por setor</h3>` + ord.map(([n, s]) => `<div class="cat"><span>${n}</span><div class="barra" style="width:${(s.c / ord[0][1].c) * 100}%"></div><span class="num">${brl(s.c)}</span><span class="var">${s.n} pessoa${s.n > 1 ? "s" : ""}</span></div>`).join("") +
    `<p class="sub" style="margin-top:8px">Estimativa para empresa do Simples Nacional (sem INSS patronal). Não substitui o cálculo da contabilidade.</p>`;
}

/* =================== Geral =================== */
function irPara(tela) {
  document.querySelectorAll(".tela").forEach((s) => s.classList.toggle("ativa", s.id === tela));
  document.querySelectorAll(".menu nav button").forEach((b) => b.classList.toggle("ativo", b.dataset.tela === tela));
  window.scrollTo(0, 0);
}
function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.add("on");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2600);
}
async function recarregar() {
  D = await api.carregar();
  HOJE = D.hoje || iso(new Date());
  telaInicio(); telaEquipe(); telaFerias(); telaHoras(); telaCustos();
}

async function iniciar() {
  D = await api.carregar();
  HOJE = D.hoje || iso(new Date());
  $("empresa").textContent = D.empresa;
  $("modo").textContent = NO_GOOGLE ? "Conectado à planilha Google" : "Demonstração com dados fictícios";
  const setores = [...new Set(ativos().map((f) => f.setor))].sort();
  $("filtro-setor").innerHTML = `<option value="">Todos os setores</option>` + setores.map((s) => `<option>${s}</option>`).join("");
  const opts = ativos().map((f) => `<option value="${f.matricula}">${f.nome}</option>`).join("");
  const ff = $("form-ferias"), fh = $("form-horas");
  ff.matricula.innerHTML = opts; fh.matricula.innerHTML = opts;
  ff.inicio.value = somaDias(HOJE, 30); fh.data.value = HOJE;
  await recarregar();

  $("filtro-setor").addEventListener("change", telaEquipe);
  ff.matricula.addEventListener("change", avisoFerias);
  ff.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = D.funcionarios.find((x) => x.matricula === ff.matricula.value);
    await api.marcarFerias({ matricula: f.matricula, inicio: ff.inicio.value, dias: Number(ff.dias.value) });
    await recarregar();
    toast(`Férias de ${primeiro(f.nome)} marcadas a partir de ${dataBR(ff.inicio.value)}.`);
  });
  fh.addEventListener("submit", async (e) => {
    e.preventDefault();
    const horas = Number(fh.horas.value.replace(",", ".")) * Number(fh.querySelector("input[name=sinal]:checked").value);
    if (!horas) return;
    await api.lancarHoras({ data: fh.data.value, matricula: fh.matricula.value, horas, motivo: fh.motivo.value.trim() });
    await recarregar();
    fh.horas.value = ""; fh.motivo.value = "";
    toast("Horas lançadas.");
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.tela) irPara(b.dataset.tela);
    if (b.dataset.ir) irPara(b.dataset.ir);
    if (b.dataset.ferias) { irPara("ferias"); ff.matricula.value = b.dataset.ferias; avisoFerias(); ff.inicio.focus(); }
  });
}
iniciar();
