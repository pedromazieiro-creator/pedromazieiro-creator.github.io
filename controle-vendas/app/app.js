// Ipê Vendas — sistema de vendas sob medida para uma loja de decoração.
// Roda dentro do Google Apps Script (dados numa planilha Google) ou sozinho no navegador (demonstração).

/* =================== Acesso aos dados =================== */
const NO_GOOGLE = typeof google !== "undefined" && google.script && google.script.run;
const CHAVE = "ipe-vendas-demo";

const api = NO_GOOGLE ? {
  carregar: () => chamar("carregar"),
  salvarVenda: (v) => chamar("salvarVenda", v),
} : {
  carregar: async () => {
    const extra = JSON.parse(localStorage.getItem(CHAVE) || "[]");
    return { ...window.DEMO, itens: [...window.DEMO.itens, ...extra] };
  },
  salvarVenda: async (v) => {
    const extra = JSON.parse(localStorage.getItem(CHAVE) || "[]");
    const n = Math.max(...window.DEMO.itens.concat(extra).map((i) => Number(i.pedido.slice(1)))) + 1;
    const pedido = `V${String(n).padStart(4, "0")}`;
    v.itens.forEach((i) => extra.push({ pedido, data: v.data, cliente: v.cliente, vendedor: v.vendedor, canal: v.canal,
      produto: i.produto, qtd: i.qtd, desconto: v.desconto }));
    localStorage.setItem(CHAVE, JSON.stringify(extra));
    return pedido;
  },
};
function chamar(nome, ...args) {
  return new Promise((ok, erro) => google.script.run.withSuccessHandler(ok).withFailureHandler(erro)[nome](...args));
}

/* =================== Utilidades =================== */
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const brl = (v, c = 0) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: c, maximumFractionDigits: c });
const pct = (v) => `${Math.round(v * 100)}%`;
const $ = (id) => document.getElementById(id);
const dt = (iso) => new Date(iso + "T12:00:00");
const somaDias = (iso, n) => new Date(dt(iso).getTime() + n * 864e5).toISOString().slice(0, 10);
const diasEntre = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const iniciais = (n) => n.split(" ").map((p) => p[0]).slice(0, 2).join("");

let D, HOJE, PROD = {};
const total = (i) => i.qtd * PROD[i.produto].preco * (1 - i.desconto);
const custo = (i) => i.qtd * PROD[i.produto].custo;
const somaT = (lista) => lista.reduce((s, i) => s + total(i), 0);
const entre = (de, ate) => D.itens.filter((i) => i.data > de && i.data <= ate);
const pedidos = (lista) => new Set(lista.map((i) => i.pedido)).size;
const doMesAtual = () => D.itens.filter((i) => i.data.slice(0, 7) === HOJE.slice(0, 7) && i.data <= HOJE);

function porCliente(lista) {
  const m = {};
  for (const i of lista) {
    const c = (m[i.cliente] ||= { nome: i.cliente, total: 0, pedidos: new Set(), ultima: "", primeira: "9999" });
    c.total += total(i); c.pedidos.add(i.pedido);
    if (i.data > c.ultima) c.ultima = i.data;
    if (i.data < c.primeira) c.primeira = i.data;
  }
  return Object.values(m).map((c) => ({ ...c, pedidos: c.pedidos.size }));
}

/* =================== Indicadores =================== */
function ritmo() {
  const d = dt(HOJE);
  const diasMes = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const dia = d.getDate();
  const vendido = somaT(doMesAtual());
  const meta = D.vendedores.reduce((s, v) => s + v.meta, 0);
  const projecao = (vendido / dia) * diasMes;
  return { diasMes, dia, vendido, meta, projecao, faltam: Math.max(0, meta - vendido), restantes: diasMes - dia };
}

function clientesSumidos() {
  const ano = porCliente(entre(somaDias(HOJE, -365), HOJE)).sort((a, b) => b.total - a.total);
  const top = ano.slice(0, 20);
  return top.filter((c) => c.pedidos >= 3 && diasEntre(c.ultima, HOJE) > 60)
    .map((c) => ({ ...c, dias: diasEntre(c.ultima, HOJE), media: c.total / c.pedidos }));
}

function produtosStatus(janela) {
  const rec = entre(somaDias(HOJE, -janela), HOJE);
  const ant = entre(somaDias(HOJE, -janela * 3), somaDias(HOJE, -janela));
  return D.produtos.map((p) => {
    const r = rec.filter((i) => i.produto === p.codigo), a = ant.filter((i) => i.produto === p.codigo);
    const fat = somaT(r), fatAnt = somaT(a) / 2;
    const todas = D.itens.filter((i) => i.produto === p.codigo).map((i) => i.data).sort();
    const ultima = todas.at(-1);
    const parado = ultima ? diasEntre(ultima, HOJE) : 999;
    return { ...p, fat, qtd: r.reduce((s, i) => s + i.qtd, 0), margem: fat ? 1 - r.reduce((s, i) => s + custo(i), 0) / fat : 0,
      cresc: fatAnt ? fat / fatAnt - 1 : 0, parado };
  });
}

/* =================== Tela inicial =================== */
function telaInicio() {
  const r = ritmo();
  const d = dt(HOJE);
  const h = new Date().getHours();
  $("hoje-texto").textContent = `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
  $("saudacao").textContent = `${h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}! Veja como estão as vendas.`;

  const p = r.projecao / r.meta;
  const cor = p >= 1 ? "verde" : p >= 0.8 ? "amarelo" : "vermelho";
  const mes = MESES[d.getMonth()];
  const titulo = p >= 1 ? `${cap(mes)} vai bem: no ritmo atual, a loja bate a meta.`
    : p >= 0.8 ? `${cap(mes)} está perto da meta, mas precisa acelerar.` : `Atenção: no ritmo atual, ${mes} fica abaixo da meta.`;
  $("destaque").innerHTML = `
    <div class="sinal ${cor}">${p >= 1 ? "✓" : p >= 0.8 ? "~" : "!"}</div>
    <div><h2>${titulo}</h2><p>Vendido até hoje: ${brl(r.vendido)}. Se continuar assim, o mês fecha em ${brl(r.projecao)} (meta: ${brl(r.meta)}).</p></div>
    <div class="numero"><small>Previsão para o mês</small><strong>${pct(p)}</strong><small>da meta</small></div>`;

  // ritmo
  const ontem = somaT(D.itens.filter((i) => i.data === somaDias(HOJE, -1)));
  const porDia = Array(7).fill(0);
  entre(somaDias(HOJE, -90), HOJE).forEach((i) => { porDia[dt(i.data).getDay()] += total(i); });
  const melhorDia = porDia.indexOf(Math.max(...porDia));
  $("c-ritmo").innerHTML = `
    <h3><span class="ponto ${cor}"></span>Ritmo do mês</h3>
    <p class="grande-frase">${r.faltam > 0 ? `Faltam <b>${brl(r.faltam)}</b> para a meta: dá <b>${brl(r.faltam / Math.max(1, r.restantes))} por dia</b> até o fim do mês.` : "A meta do mês <b>já foi batida</b>. Tudo que vender agora é extra."}</p>
    <div class="trilho duplo" style="height:14px"><div class="proj" style="width:${Math.min(100, p * 100)}%;height:100%"></div><div style="width:${Math.min(100, (r.vendido / r.meta) * 100)}%;height:100%"></div></div>
    <p class="sub">Ontem a loja vendeu ${brl(ontem)}. ${cap(DIAS_SEMANA[melhorDia])} é o dia mais forte da semana.</p>`;

  // ticket médio
  const t3 = entre(somaDias(HOJE, -90), HOJE), tAnt = entre(somaDias(HOJE, -180), somaDias(HOJE, -90));
  const tk = somaT(t3) / pedidos(t3), tkAnt = somaT(tAnt) / pedidos(tAnt);
  const porPed = {};
  t3.forEach((i) => { (porPed[i.pedido] ||= []).push(i); });
  const multi = Object.values(porPed).filter((l) => l.length > 1), uma = Object.values(porPed).filter((l) => l.length === 1);
  const tkMulti = multi.reduce((s, l) => s + somaT(l), 0) / multi.length, tkUma = uma.reduce((s, l) => s + somaT(l), 0) / uma.length;
  $("c-ticket").innerHTML = `
    <h3><span class="ponto ${tk >= tkAnt ? "verde" : "amarelo"}"></span>Quanto cada cliente gasta</h3>
    <p class="grande-frase">Em média, <b>${brl(tk)} por compra</b>, ${pct(Math.abs(tk / tkAnt - 1))} ${tk >= tkAnt ? "a mais" : "a menos"} que no trimestre anterior.</p>
    <p class="sub">Quem leva mais de um item gasta ${brl(tkMulti)}; quem leva um só, ${brl(tkUma)}. Sugerir um segundo produto no caixa faz diferença.</p>`;

  // clientes sumidos
  const sum = clientesSumidos();
  const perdido = sum.reduce((s, c) => s + c.total / 12, 0);
  $("c-sumidos").innerHTML = `
    <h3><span class="ponto ${sum.length ? "vermelho" : "verde"}"></span>Bons clientes que sumiram</h3>
    <p class="grande-frase">${sum.length ? `<b>${sum.length} clientes</b> que compravam com frequência não aparecem há mais de 2 meses.` : "Nenhum cliente importante sumiu."}</p>
    ${sum.slice(0, 3).map((c) => `<div class="pessoa"><div class="avatar alerta">${iniciais(c.nome)}</div><div>${c.nome}<small>última compra há ${c.dias} dias · ${c.pedidos} compras no ano</small></div><strong>${brl(c.total)}</strong></div>`).join("")}
    ${sum.length ? `<p class="sub" style="margin-top:8px">Eles somavam cerca de ${brl(perdido)} por mês. <button class="link" data-ir="clientes">Ver mensagens prontas</button></p>` : ""}`;
  $("bolha-clientes").textContent = sum.length || "";

  // equipe
  const mesItens = doMesAtual();
  const eq = D.vendedores.map((v) => { const t = somaT(mesItens.filter((i) => i.vendedor === v.nome)); return { ...v, t, proj: (t / r.dia) * r.diasMes }; })
    .sort((a, b) => b.proj / b.meta - a.proj / a.meta);
  $("c-equipe").innerHTML = `
    <h3><span class="ponto verde"></span>Equipe</h3>
    <p class="grande-frase"><b>${eq[0].nome}</b> está na frente: deve fechar o mês em ${pct(eq[0].proj / eq[0].meta)} da meta.</p>
    ${eq.map((v) => `<div class="meta-linha"><div class="topo"><span>${v.nome}</span><small>${brl(v.t)} · previsão ${pct(v.proj / v.meta)}</small></div>
      <div class="trilho" style="margin:6px 0 0"><div class="${v.proj < v.meta * 0.85 ? "meio" : ""}" style="width:${Math.min(100, (v.proj / v.meta) * 100)}%"></div></div></div>`).join("")}`;

  // alertas
  const st = produtosStatus(60);
  const parados = st.filter((p) => p.parado >= 45).sort((a, b) => b.parado - a.parado);
  const alta = st.filter((p) => p.cresc > 0.25 && p.fat > 1500).sort((a, b) => b.cresc - a.cresc);
  const al = [];
  parados.forEach((p) => al.push(alerta("ruim", "📦", `${p.nome} parou de vender`,
    `Nenhuma unidade vendida há ${p.parado} dias. Vale fazer uma promoção ou colocar em destaque na vitrine antes de comprar mais.`)));
  alta.slice(0, 1).forEach((p) => al.push(alerta("bom", "🔥", `${p.nome} está em alta`,
    `Vendas ${pct(p.cresc)} maiores nos últimos 60 dias. Confira o estoque para não faltar no fim de ano.`)));
  const canal = {}, canalAnt = {};
  entre(somaDias(HOJE, -60), HOJE).forEach((i) => { canal[i.canal] = (canal[i.canal] || 0) + total(i); });
  entre(somaDias(HOJE, -180), somaDias(HOJE, -60)).forEach((i) => { canalAnt[i.canal] = (canalAnt[i.canal] || 0) + total(i) / 2; });
  const cres = Object.keys(canal).map((c) => [c, canalAnt[c] ? canal[c] / canalAnt[c] - 1 : 0]).sort((a, b) => b[1] - a[1])[0];
  if (cres && cres[1] > 0.15) al.push(alerta("bom", "📱", `Vendas pelo ${cres[0]} cresceram ${pct(cres[1])}`, "Comparando os últimos 60 dias com a média dos 4 meses anteriores."));
  $("c-alertas").innerHTML = `<h3>O que o sistema percebeu</h3>${al.join("") || '<p class="vazio">Nada fora do normal.</p>'}`;
}
const alerta = (tipo, ic, titulo, texto) => `<div class="alerta ${tipo}"><div class="ic">${ic}</div><div><b>${titulo}</b><span>${texto}</span></div></div>`;

/* =================== Clientes =================== */
function telaClientes() {
  const sum = clientesSumidos();
  const tel = Object.fromEntries(D.clientes.map((c) => [c.nome, c.telefone]));
  $("c-recuperar").innerHTML = `
    <h3><span class="ponto ${sum.length ? "vermelho" : "verde"}"></span>Para chamar de volta</h3>
    <p class="grande-frase">${sum.length ? "Estes clientes compravam bem e sumiram. Uma mensagem pessoal costuma trazer de volta." : "Ninguém para recuperar agora."}</p>
    ${sum.map((c) => `<div class="pessoa"><div class="avatar alerta">${iniciais(c.nome)}</div>
      <div>${c.nome}<small>${tel[c.nome] || ""} · última compra em ${c.ultima.split("-").reverse().join("/")} · gastava ${brl(c.media)} por compra</small></div>
      <button class="btn mini claro copiar" data-msg="${c.nome}">Copiar mensagem</button></div>`).join("")}`;

  const ano = porCliente(entre(somaDias(HOJE, -365), HOJE)).sort((a, b) => b.total - a.total);
  const totAno = ano.reduce((s, c) => s + c.total, 0);
  const top5 = ano.slice(0, 5);
  $("c-vip").innerHTML = `<h3>Clientes mais valiosos</h3>
    <p class="grande-frase">Os 5 melhores clientes respondem por <b>${pct(top5.reduce((s, c) => s + c.total, 0) / totAno)}</b> do faturamento do ano.</p>
    ${top5.map((c) => `<div class="pessoa"><div class="avatar">${iniciais(c.nome)}</div><div>${c.nome}<span class="selo vip">VIP</span><small>${c.pedidos} compras</small></div><strong>${brl(c.total)}</strong></div>`).join("")}`;

  const novos = porCliente(D.itens).filter((c) => diasEntre(c.primeira, HOJE) <= 60).sort((a, b) => b.primeira.localeCompare(a.primeira));
  $("c-novos").innerHTML = `<h3>Clientes novos</h3>
    <p class="grande-frase"><b>${novos.length}</b> ${novos.length === 1 ? "cliente comprou" : "clientes compraram"} pela primeira vez nos últimos 60 dias.</p>
    ${novos.slice(0, 5).map((c) => `<div class="pessoa"><div class="avatar">${iniciais(c.nome)}</div><div>${c.nome}<span class="selo novo">novo</span><small>primeira compra em ${c.primeira.split("-").reverse().join("/")}</small></div><strong>${brl(c.total)}</strong></div>`).join("") || '<p class="vazio">Nenhum cliente novo no período.</p>'}`;

  const termo = $("busca").value.toLowerCase();
  const todos = porCliente(D.itens).filter((c) => c.nome.toLowerCase().includes(termo)).sort((a, b) => b.ultima.localeCompare(a.ultima));
  $("c-todos").innerHTML = `<h3>Todos os clientes (${todos.length})${todos.length > 12 ? " · use a busca para encontrar alguém" : ""}</h3>` + todos.slice(0, 12).map((c) => {
    const dias = diasEntre(c.ultima, HOJE);
    return `<div class="pessoa"><div class="avatar ${dias > 60 ? "alerta" : ""}">${iniciais(c.nome)}</div>
      <div>${c.nome}<small>${c.pedidos} compras · última ${dias === 0 ? "hoje" : dias === 1 ? "ontem" : `há ${dias} dias`}</small></div><strong>${brl(c.total)}</strong></div>`;
  }).join("");
}

function mensagem(nome) {
  return `Oi, ${nome.split(" ")[0]}! Aqui é da ${D.empresa}. Sentimos sua falta por aqui 😊 Chegaram novidades para o fim de ano e separei um cupom de 10% para a sua próxima compra. Quer que eu mande as fotos?`;
}

/* =================== Produtos =================== */
function telaProdutos() {
  const j = Number($("periodo").value);
  const st = produtosStatus(j).sort((a, b) => b.fat - a.fat);
  const tot = st.reduce((s, p) => s + p.fat, 0);
  $("prod-frase").innerHTML = `Os 3 produtos que mais vendem (${st.slice(0, 3).map((p) => p.nome.toLowerCase()).join(", ")}) somam <b>${pct(st.slice(0, 3).reduce((s, p) => s + p.fat, 0) / tot)}</b> do faturamento.`;
  $("prod-grade").innerHTML = st.map((p) => {
    const cls = p.parado >= 45 ? "parado" : p.cresc > 0.25 ? "alta" : "";
    const tag = p.parado >= 45 ? `<span class="selo" style="background:#ffe1db;color:#9c2a16;margin:0">parado há ${p.parado} dias</span>`
      : p.cresc > 0.25 ? `<span class="selo" style="margin:0">em alta · +${pct(p.cresc)}</span>` : "";
    return `<div class="prod ${cls}"><b>${p.nome}</b><small>${p.categoria} · ${brl(p.preco, 2)}</small>
      <div class="n">${brl(p.fat)}</div><small>${p.qtd} unidades · margem ${pct(p.margem)}</small><div style="margin-top:8px">${tag}</div></div>`;
  }).join("");
}

/* =================== Equipe =================== */
function telaEquipe() {
  const r = ritmo();
  const mesItens = doMesAtual();
  $("metas").innerHTML = `<p class="frase">Faltam ${r.restantes} dias para o fim de ${MESES[dt(HOJE).getMonth()]}. A barra clara mostra onde cada um deve chegar se mantiver o ritmo.</p>` +
    D.vendedores.map((v) => {
      const l = mesItens.filter((i) => i.vendedor === v.nome);
      const t = somaT(l), proj = (t / r.dia) * r.diasMes, falta = Math.max(0, v.meta - t);
      return `<div class="meta-linha" style="padding:14px 0;border-bottom:1px solid var(--line)">
        <div class="topo"><strong>${v.nome}</strong><small>${pedidos(l)} vendas · ${brl(t)} de ${brl(v.meta)}</small></div>
        <div class="trilho duplo" style="height:16px"><div class="proj" style="width:${Math.min(100, (proj / v.meta) * 100)}%;height:100%"></div><div class="${proj < v.meta * 0.85 ? "meio" : ""}" style="width:${Math.min(100, (t / v.meta) * 100)}%;height:100%"></div></div>
        <p class="sub">${falta ? `Faltam ${brl(falta)} (${brl(falta / Math.max(1, r.restantes))} por dia). Previsão: ${pct(proj / v.meta)} da meta.` : "Meta batida! 🎉"}</p></div>`;
    }).join("");
}

/* =================== Nova venda =================== */
let carrinho = [];
function desenharCarrinho() {
  const desc = Math.min(50, Number($("form").desconto.value) || 0) / 100;
  $("carrinho").innerHTML = carrinho.length ? carrinho.map((c, k) => `<div class="item-c"><span>${PROD[c.produto].nome}</span>
      <input type="number" min="1" value="${c.qtd}" data-qtd="${k}"><span style="text-align:right">${brl(c.qtd * PROD[c.produto].preco, 2)}</span>
      <button type="button" class="x" data-rem="${k}">×</button></div>`).join("")
    : '<p class="vazio" style="padding:12px">Nenhum produto adicionado.</p>';
  $("total").textContent = brl(carrinho.reduce((s, c) => s + c.qtd * PROD[c.produto].preco, 0) * (1 - desc), 2);
}

async function concluir(e) {
  e.preventDefault();
  if (!carrinho.length) { toast("Adicione pelo menos um produto."); return; }
  const f = $("form");
  const venda = { data: HOJE, cliente: f.cliente.value.trim(), vendedor: f.vendedor.value, canal: f.canal.value,
    desconto: Math.min(50, Number(f.desconto.value) || 0) / 100, itens: carrinho };
  const num = await api.salvarVenda(venda);
  const valor = $("total").textContent;
  carrinho = []; f.cliente.value = ""; f.desconto.value = 0;
  await recarregar();
  desenharCarrinho();
  toast(`Venda ${num} registrada: ${valor}.`);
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
  HOJE = D.hoje || new Date().toISOString().slice(0, 10);
  PROD = Object.fromEntries(D.produtos.map((p) => [p.codigo, p]));
  telaInicio(); telaClientes(); telaProdutos(); telaEquipe();
}

async function iniciar() {
  await recarregar();
  $("empresa").textContent = D.empresa;
  $("modo").textContent = NO_GOOGLE ? "Conectado à planilha Google" : "Demonstração com dados fictícios";
  const f = $("form");
  f.vendedor.innerHTML = D.vendedores.map((v) => `<option>${v.nome}</option>`).join("");
  f.canal.innerHTML = D.canais.map((c) => `<option>${c}</option>`).join("");
  f.produto.innerHTML = D.produtos.map((p) => `<option value="${p.codigo}">${p.nome} · ${brl(p.preco, 2)}</option>`).join("");
  $("lista-clientes").innerHTML = D.clientes.map((c) => `<option value="${c.nome}">`).join("");
  desenharCarrinho();

  $("periodo").addEventListener("change", telaProdutos);
  $("busca").addEventListener("input", telaClientes);
  f.desconto.addEventListener("input", desenharCarrinho);
  f.addEventListener("submit", concluir);
  $("carrinho").addEventListener("input", (e) => {
    const k = e.target.dataset.qtd;
    if (k !== undefined) { carrinho[k].qtd = Math.max(1, Number(e.target.value) || 1); desenharCarrinho(); }
  });
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.tela) irPara(b.dataset.tela);
    if (b.dataset.ir) irPara(b.dataset.ir);
    if (b.id === "add-item") {
      const ex = carrinho.find((c) => c.produto === f.produto.value);
      ex ? ex.qtd++ : carrinho.push({ produto: f.produto.value, qtd: 1 });
      desenharCarrinho();
    }
    if (b.dataset.rem !== undefined) { carrinho.splice(Number(b.dataset.rem), 1); desenharCarrinho(); }
    if (b.dataset.msg) {
      try { await navigator.clipboard.writeText(mensagem(b.dataset.msg)); toast("Mensagem copiada. É só colar no WhatsApp."); }
      catch (_) { toast(mensagem(b.dataset.msg)); }
    }
  });
}
iniciar();
