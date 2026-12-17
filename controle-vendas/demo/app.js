// Controle de Vendas — demonstração. Mesma lógica da planilha, em JavaScript puro.
const CHAVE = "controle-vendas-demo";
const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v) => `${(v * 100).toFixed(0)}%`;
const dataBR = (iso) => iso.split("-").reverse().join("/");
const hojeISO = () => new Date().toISOString().slice(0, 10);
const prod = Object.fromEntries(PRODUTOS.map((p) => [p.codigo, p]));
const META_LOJA = VENDEDORES.reduce((s, v) => s + v.meta, 0);

let itens = carregar();

function carregar() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (Array.isArray(salvo)) return salvo;
  } catch (_) { /* usa o exemplo */ }
  return ITENS_EXEMPLO.map((x) => ({ ...x }));
}
function salvar() { localStorage.setItem(CHAVE, JSON.stringify(itens)); }

// mesmas colunas calculadas da planilha
const total = (x) => (x.status === "Cancelado" ? 0 : x.qtd * prod[x.codigo].preco * (1 - x.desconto));
const custo = (x) => (x.status === "Cancelado" ? 0 : x.qtd * prod[x.codigo].custo);
const mes = (x) => Number(x.data.slice(5, 7));
const validos = () => itens.filter((x) => x.status !== "Cancelado");
const somaPor = (lista, chave, f = total) => lista.reduce((o, x) => ((o[chave(x)] = (o[chave(x)] || 0) + f(x)), o), {});

function barras(el, mapa) {
  const ordem = Object.entries(mapa).sort((a, b) => b[1] - a[1]);
  const max = ordem[0]?.[1] || 1;
  document.getElementById(el).innerHTML = ordem.map(([k, v]) =>
    `<div class="cat"><span>${k}</span><div class="barra-h" style="width:${(v / max) * 100}%;background:var(--acento)"></div><span>${brl(v)}</span></div>`).join("")
    || `<p class="vazio">Sem vendas no período.</p>`;
}

// ---------- Painel ----------
function desenharPainel() {
  const p = document.getElementById("periodo").value;
  const lista = validos().filter((x) => p === "ano" || mes(x) === Number(p));
  const fat = lista.reduce((s, x) => s + total(x), 0);
  const luc = fat - lista.reduce((s, x) => s + custo(x), 0);
  const pedidos = new Set(lista.map((x) => x.pedido)).size;
  const clientes = new Set(lista.map((x) => x.cliente)).size;
  const meta = p === "ano" ? META_LOJA * 12 : META_LOJA;
  const kpis = [
    ["Faturamento", brl(fat), p === "ano" ? "no ano" : "no mês"],
    ["Pedidos", String(pedidos), `${clientes} clientes diferentes`],
    ["Ticket médio", brl(pedidos ? fat / pedidos : 0), "por pedido"],
    ["Margem bruta", pct(fat ? luc / fat : 0), `${brl(luc)} de lucro bruto`],
    ["Meta atingida", pct(fat / meta), `meta de ${brl(meta)}`, fat / meta < 0.8],
  ];
  document.getElementById("kpis").innerHTML = kpis.map(([t, v, s, alerta]) =>
    `<div class="kpi${alerta ? " alerta" : ""}"><p>${t}</p><strong>${v}</strong><small>${s}</small></div>`).join("");
  desenharGrafico(p);
  barras("canais", somaPor(lista, (x) => x.canal));
  barras("categorias", somaPor(lista, (x) => prod[x.codigo].categoria));
}

function desenharGrafico(sel) {
  const fat = Array(12).fill(0);
  validos().forEach((x) => { fat[mes(x) - 1] += total(x); });
  const W = 900, H = 280, m = { t: 14, r: 10, b: 26, l: 56 };
  const maxV = Math.max(...fat, META_LOJA) * 1.12;
  const y = (v) => m.t + (H - m.t - m.b) * (1 - v / maxV);
  const bw = (W - m.l - m.r) / 12;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Faturamento mensal comparado à meta">`;
  for (let k = 0; k <= 4; k++) {
    const v = (maxV * k) / 4;
    svg += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v / 1000)}k</text>`;
  }
  fat.forEach((v, i) => {
    const x = m.l + i * bw;
    const op = sel === "ano" || Number(sel) === i + 1 ? 1 : 0.3;
    svg += `<rect x="${x + bw * 0.2}" y="${y(v)}" width="${bw * 0.6}" height="${y(0) - y(v)}" rx="3" fill="var(--acento)" opacity="${op}"><title>${MESES[i]}: ${brl(v)} (${pct(v / META_LOJA)} da meta)</title></rect>`;
    svg += `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${MESES[i]}</text>`;
  });
  svg += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(META_LOJA)}" y2="${y(META_LOJA)}" stroke="var(--coral)" stroke-width="2" stroke-dasharray="6 5"/>`;
  document.getElementById("grafico").innerHTML = svg + "</svg>";
}

// ---------- Metas ----------
function desenharMetas() {
  const m = Number(document.getElementById("mes-meta").value);
  const real = somaPor(validos().filter((x) => mes(x) === m), (x) => x.vendedor);
  document.getElementById("lista-metas").innerHTML = VENDEDORES.map((v) => {
    const r = real[v.nome] || 0, at = r / v.meta;
    return `<div class="meta-v"><div class="topo-meta"><strong>${v.nome}</strong>
      <span>${brl(r)} <small>de ${brl(v.meta)} · ${pct(at)}</small></span></div>
      <div class="trilho"><div class="${at < 0.8 ? "baixo" : ""}" style="width:${Math.min(at, 1) * 100}%"></div></div></div>`;
  }).join("");
}

// ---------- Ranking ----------
function desenharRanking() {
  const v = validos();
  const fat = somaPor(v, (x) => x.codigo);
  const qtd = somaPor(v, (x) => x.codigo, (x) => x.qtd);
  const luc = somaPor(v, (x) => x.codigo, (x) => total(x) - custo(x));
  const ordem = Object.keys(fat).sort((a, b) => fat[b] - fat[a]);
  document.getElementById("rank-prod").innerHTML = `<thead><tr><th>#</th><th>Produto</th><th class="num">Qtd</th><th class="num">Faturamento</th><th class="num">Margem</th></tr></thead><tbody>` +
    ordem.map((c, i) => `<tr><td>${i + 1}</td><td>${prod[c].nome}</td><td class="num">${qtd[c]}</td><td class="num">${brl(fat[c])}</td><td class="num">${pct(luc[c] / fat[c])}</td></tr>`).join("") + "</tbody>";

  const cli = Object.entries(somaPor(v, (x) => x.cliente)).sort((a, b) => b[1] - a[1]);
  const tot = cli.reduce((s, [, x]) => s + x, 0);
  let acum = 0;
  const cont = { A: 0, B: 0, C: 0 };
  const linhas = cli.map(([nome, x], i) => {
    const antes = acum; acum += x / tot;
    const classe = antes < 0.8 ? "A" : antes < 0.95 ? "B" : "C";
    cont[classe]++;
    return `<tr><td>${i + 1}</td><td>${nome}</td><td class="num">${brl(x)}</td><td class="num">${(acum * 100).toFixed(1)}%</td><td><span class="abc ${classe}">${classe}</span></td></tr>`;
  });
  document.getElementById("rank-cli").innerHTML = `<thead><tr><th>#</th><th>Cliente</th><th class="num">Faturamento</th><th class="num">% acum.</th><th>ABC</th></tr></thead><tbody>${linhas.join("")}</tbody>`;
  document.getElementById("abc-resumo").textContent =
    `${cont.A} clientes (classe A) somam 80% do faturamento. São eles que merecem atendimento prioritário.`;
}

// ---------- Pedidos ----------
function desenharTabela() {
  const termo = document.getElementById("busca").value.toLowerCase();
  const lista = itens.filter((x) => !termo || `${x.pedido} ${x.cliente} ${prod[x.codigo].nome}`.toLowerCase().includes(termo))
    .sort((a, b) => b.data.localeCompare(a.data) || b.pedido.localeCompare(a.pedido)).slice(0, 400);
  document.getElementById("tabela").innerHTML = `<thead><tr><th>Pedido</th><th>Data</th><th>Cliente</th><th>Vendedor</th><th>Produto</th><th class="num">Qtd</th><th class="num">Desc.</th><th class="num">Total</th><th>Status</th></tr></thead><tbody>` +
    lista.map((x) => `<tr${x.status === "Cancelado" ? ' style="text-decoration:line-through;opacity:.6"' : ""}><td>${x.pedido}</td><td>${dataBR(x.data)}</td><td>${x.cliente}</td><td>${x.vendedor}</td><td>${prod[x.codigo].nome}</td><td class="num">${x.qtd}</td><td class="num">${x.desconto ? pct(x.desconto) : "-"}</td><td class="num">${brl(total(x))}</td><td>${x.status}</td></tr>`).join("") + "</tbody>";
}

function desenharTudo() { desenharPainel(); desenharMetas(); desenharRanking(); desenharTabela(); }

// ---------- Eventos ----------
function iniciar() {
  const opMeses = MESES.map((m, i) => `<option value="${i + 1}">${m}</option>`).join("");
  document.getElementById("periodo").innerHTML = `<option value="ano">Ano inteiro</option>${opMeses}`;
  const mm = document.getElementById("mes-meta");
  mm.innerHTML = opMeses;
  // abre no último mês fechado (o mês atual ainda está em andamento)
  const ultima = itens.reduce((u, x) => (x.data > u ? x.data : u), "");
  mm.value = String(Number(ultima.slice(8, 10)) >= 28 ? mes({ data: ultima }) : Math.max(1, mes({ data: ultima }) - 1));
  const form = document.getElementById("novo");
  form.vendedor.innerHTML = VENDEDORES.map((v) => `<option>${v.nome}</option>`).join("");
  form.canal.innerHTML = CANAIS.map((c) => `<option>${c}</option>`).join("");
  form.codigo.innerHTML = PRODUTOS.map((p) => `<option value="${p.codigo}">${p.nome} · ${brl(p.preco)}</option>`).join("");
  document.getElementById("clientes").innerHTML = CLIENTES.map((c) => `<option value="${c}">`).join("");
  form.data.value = hojeISO();

  document.querySelectorAll(".abas button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll(".abas button, .aba").forEach((e) => e.classList.remove("ativa"));
    b.classList.add("ativa");
    document.getElementById(b.dataset.aba).classList.add("ativa");
  }));
  document.getElementById("periodo").addEventListener("change", desenharPainel);
  mm.addEventListener("change", desenharMetas);
  document.getElementById("busca").addEventListener("input", desenharTabela);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const n = Math.max(0, ...itens.map((x) => Number(x.pedido.slice(3)))) + 1;
    itens.push({
      pedido: `PV-${String(n).padStart(4, "0")}`, data: f.get("data"), cliente: f.get("cliente").trim(),
      vendedor: f.get("vendedor"), canal: f.get("canal"), codigo: f.get("codigo"),
      qtd: Number(f.get("qtd")), desconto: Number(f.get("desconto")) / 100, status: "Em separação",
    });
    salvar(); desenharTudo();
    form.cliente.value = ""; form.qtd.value = 1; form.desconto.value = 0;
  });

  document.getElementById("reset").addEventListener("click", () => {
    localStorage.removeItem(CHAVE); itens = carregar(); desenharTudo();
  });
  document.getElementById("csv").addEventListener("click", () => {
    const cab = "Pedido;Data;Cliente;Vendedor;Canal;Produto;Qtd;Desconto;Total;Status";
    const corpo = itens.map((x) => [x.pedido, dataBR(x.data), x.cliente, x.vendedor, x.canal, prod[x.codigo].nome,
      x.qtd, pct(x.desconto), total(x).toFixed(2).replace(".", ","), x.status].join(";"));
    const blob = new Blob(["\ufeff" + [cab, ...corpo].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "vendas.csv" });
    a.click(); URL.revokeObjectURL(a.href);
  });

  desenharTudo();
}
iniciar();
