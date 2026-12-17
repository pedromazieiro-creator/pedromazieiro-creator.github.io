// Controle Financeiro — demonstração. Mesma lógica da planilha, em JavaScript puro.
const CHAVE = "controle-financeiro-demo";
const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = (iso) => iso.split("-").reverse().join("/");
const hojeISO = () => new Date().toISOString().slice(0, 10);
const catInfo = Object.fromEntries(CATEGORIAS.map((c) => [c.nome, c]));

let lancs = carregar();

function carregar() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (Array.isArray(salvo)) return salvo;
  } catch (_) { /* usa o exemplo */ }
  return LANCAMENTOS_EXEMPLO.map((l, i) => ({ id: i + 1, ...l }));
}
function salvar() { localStorage.setItem(CHAVE, JSON.stringify(lancs)); }

const tipo = (l) => catInfo[l.categoria]?.tipo ?? "Saída";
const grupo = (l) => catInfo[l.categoria]?.grupo ?? "Despesa fixa";
const mes = (l) => Number(l.data.slice(5, 7));
const atrasado = (l) => l.status === "Pendente" && l.vencimento < hojeISO();
const soma = (lista) => lista.reduce((s, l) => s + l.valor, 0);

function noPeriodo() {
  const p = document.getElementById("periodo").value;
  return p === "ano" ? lancs : lancs.filter((l) => mes(l) === Number(p));
}

// ---------- Painel ----------
function desenharPainel() {
  const lista = noPeriodo();
  const pagos = lista.filter((l) => l.status === "Pago");
  const ent = soma(pagos.filter((l) => tipo(l) === "Entrada"));
  const sai = soma(pagos.filter((l) => tipo(l) === "Saída"));
  const saldoCaixa = lancs.filter((l) => l.status === "Pago")
    .reduce((s, l) => s + (tipo(l) === "Entrada" ? l.valor : -l.valor), 0);
  const receber = lancs.filter((l) => l.status === "Pendente" && tipo(l) === "Entrada");
  const pagar = lancs.filter((l) => l.status === "Pendente" && tipo(l) === "Saída");
  const atrasados = lancs.filter(atrasado).length;
  const margem = ent ? (ent - sai) / ent : 0;

  const kpis = [
    ["Saldo em caixa hoje", brl(saldoCaixa), "tudo que já foi pago"],
    ["Entradas no período", brl(ent), ""],
    ["Saídas no período", brl(sai), ""],
    ["Resultado do período", brl(ent - sai), `margem de ${(margem * 100).toFixed(1)}%`],
    ["A receber", brl(soma(receber)), `${receber.length} lançamentos`],
    ["A pagar", brl(soma(pagar)), `${pagar.length} lançamentos`, true],
    ["Contas atrasadas", String(atrasados), atrasados ? "veja a aba A pagar / receber" : "nenhuma", atrasados > 0],
  ];
  document.getElementById("kpis").innerHTML = kpis.map(([t, v, s, alerta]) =>
    `<div class="kpi${alerta ? " alerta" : ""}"><p>${t}</p><strong>${v}</strong><small>${s}</small></div>`).join("");

  desenharGrafico();

  const porCat = {};
  pagos.filter((l) => tipo(l) === "Saída").forEach((l) => { porCat[l.categoria] = (porCat[l.categoria] || 0) + l.valor; });
  const ordem = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
  const max = ordem[0]?.[1] || 1;
  document.getElementById("categorias").innerHTML = ordem.length
    ? ordem.map(([c, v]) => `<div class="cat"><span>${c}</span><div class="barra-h" style="width:${(v / max) * 100}%"></div><span>${brl(v)}</span></div>`).join("")
    : `<p class="vazio">Sem saídas pagas no período.</p>`;
}

function desenharGrafico() {
  const ent = Array(12).fill(0), sai = Array(12).fill(0);
  lancs.filter((l) => l.status === "Pago").forEach((l) => {
    (tipo(l) === "Entrada" ? ent : sai)[mes(l) - 1] += l.valor;
  });
  const acum = [];
  ent.reduce((s, e, i) => (acum[i] = s + e - sai[i]), 0);
  const W = 900, H = 280, m = { t: 14, r: 10, b: 26, l: 56 };
  const maxV = Math.max(...ent, ...sai, ...acum) * 1.1 || 1;
  const minV = Math.min(0, ...acum);
  const y = (v) => m.t + (H - m.t - m.b) * (1 - (v - minV) / (maxV - minV));
  const bw = (W - m.l - m.r) / 12;
  const sel = document.getElementById("periodo").value;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de entradas e saídas por mês">`;
  for (let k = 0; k <= 4; k++) {
    const v = minV + ((maxV - minV) * k) / 4;
    svg += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/>`;
    svg += `<text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v / 1000)}k</text>`;
  }
  for (let i = 0; i < 12; i++) {
    const x = m.l + i * bw;
    const op = sel === "ano" || Number(sel) === i + 1 ? 1 : 0.3;
    svg += `<rect x="${x + bw * 0.14}" y="${y(ent[i])}" width="${bw * 0.34}" height="${y(0) - y(ent[i])}" rx="3" fill="var(--acento)" opacity="${op}"><title>${MESES[i]}: entradas ${brl(ent[i])}</title></rect>`;
    svg += `<rect x="${x + bw * 0.52}" y="${y(sai[i])}" width="${bw * 0.34}" height="${y(0) - y(sai[i])}" rx="3" fill="var(--coral)" opacity="${op}"><title>${MESES[i]}: saídas ${brl(sai[i])}</title></rect>`;
    svg += `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${MESES[i]}</text>`;
  }
  const pts = acum.map((v, i) => `${m.l + i * bw + bw / 2},${y(v)}`).join(" ");
  svg += `<polyline points="${pts}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="5 4"/>`;
  document.getElementById("grafico").innerHTML = svg + "</svg>";
}

// ---------- Lançamentos ----------
function desenharTabela() {
  const termo = document.getElementById("busca").value.toLowerCase();
  const lista = lancs.filter((l) => !termo || `${l.descricao} ${l.categoria}`.toLowerCase().includes(termo))
    .sort((a, b) => b.data.localeCompare(a.data));
  const linhas = lista.map((l) => {
    const neg = tipo(l) === "Saída";
    return `<tr class="${atrasado(l) ? "atrasado" : ""}">
      <td>${dataBR(l.data)}</td><td>${l.descricao}</td><td>${l.categoria}</td><td>${l.conta}</td>
      <td class="num ${neg ? "neg" : ""}">${neg ? "-" : ""}${brl(l.valor)}</td><td>${dataBR(l.vencimento)}</td>
      <td><button class="tag ${l.status.toLowerCase()}" data-id="${l.id}" title="Clique para alterar">${l.status}</button></td></tr>`;
  }).join("");
  document.getElementById("tabela").innerHTML =
    `<thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Conta</th><th class="num">Valor</th><th>Vencimento</th><th>Status</th></tr></thead><tbody>${linhas}</tbody>`;
}

// ---------- Contas ----------
function desenharContas() {
  const item = (l) => `<div class="item${atrasado(l) ? " atrasado" : ""}"><div>${l.descricao}
    <small>${atrasado(l) ? "Atrasado desde " : "Vence em "}${dataBR(l.vencimento)} · ${l.categoria}</small></div>
    <strong>${brl(l.valor)}</strong></div>`;
  const pend = lancs.filter((l) => l.status === "Pendente").sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  for (const [id, t] of [["receber", "Entrada"], ["pagar", "Saída"]]) {
    const lista = pend.filter((l) => tipo(l) === t);
    document.getElementById(id).innerHTML = lista.length
      ? lista.map(item).join("") + `<div class="item"><strong>Total</strong><strong>${brl(soma(lista))}</strong></div>`
      : `<p class="vazio">Nada pendente.</p>`;
  }
}

// ---------- DRE ----------
function desenharDRE() {
  const g = (nome) => soma(lancs.filter((l) => grupo(l) === nome));
  const rec = g("Receita"), imp = g("Impostos"), cv = g("Custo variável"), df = g("Despesa fixa"), inv = g("Investimento");
  const linhas = [
    ["Receita bruta", rec], ["(-) Impostos", -imp], ["Receita líquida", rec - imp, 1],
    ["(-) Custos variáveis", -cv], ["Margem de contribuição", rec - imp - cv, 1],
    ["(-) Despesas fixas", -df], ["Resultado operacional", rec - imp - cv - df, 1],
    ["(-) Investimentos", -inv], ["Resultado final", rec - imp - cv - df - inv, 1],
  ];
  document.getElementById("tabela-dre").innerHTML = `<thead><tr><th>Linha</th><th class="num">Valor</th><th class="num">% da receita</th></tr></thead><tbody>` +
    linhas.map(([n, v, tot]) => `<tr class="${tot ? "total" : ""}"><td>${n}</td><td class="num">${brl(v)}</td><td class="num">${rec ? ((v / rec) * 100).toFixed(1) : "0.0"}%</td></tr>`).join("") + "</tbody>";
  const mc = rec ? (rec - imp - cv) / rec : 0;
  document.getElementById("equilibrio").textContent = mc > 0
    ? `Ponto de equilíbrio: ${brl(df / 12 / mc)} de receita por mês pagam todas as despesas fixas.`
    : "";
}

function desenharTudo() { desenharPainel(); desenharTabela(); desenharContas(); desenharDRE(); }

// ---------- Eventos ----------
function iniciar() {
  const per = document.getElementById("periodo");
  per.innerHTML = `<option value="ano">Ano inteiro</option>` + MESES.map((m, i) => `<option value="${i + 1}">${m}</option>`).join("");
  const form = document.getElementById("novo");
  form.categoria.innerHTML = CATEGORIAS.map((c) => `<option>${c.nome}</option>`).join("");
  form.conta.innerHTML = CONTAS.map((c) => `<option>${c}</option>`).join("");
  form.data.value = hojeISO();

  document.querySelectorAll(".abas button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll(".abas button, .aba").forEach((e) => e.classList.remove("ativa"));
    b.classList.add("ativa");
    document.getElementById(b.dataset.aba).classList.add("ativa");
  }));
  per.addEventListener("change", desenharPainel);
  document.getElementById("busca").addEventListener("input", desenharTabela);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(form);
    lancs.push({
      id: Math.max(0, ...lancs.map((l) => l.id)) + 1,
      data: f.get("data"), descricao: f.get("descricao").trim(), categoria: f.get("categoria"),
      conta: f.get("conta"), valor: Number(f.get("valor")), vencimento: f.get("vencimento") || f.get("data"),
      status: f.get("status"), tipo: catInfo[f.get("categoria")].tipo,
    });
    salvar(); desenharTudo();
    form.descricao.value = ""; form.valor.value = "";
  });

  document.getElementById("tabela").addEventListener("click", (e) => {
    const id = Number(e.target.dataset.id);
    const l = lancs.find((x) => x.id === id);
    if (!l) return;
    l.status = l.status === "Pago" ? "Pendente" : "Pago";
    salvar(); desenharTudo();
  });

  document.getElementById("reset").addEventListener("click", () => {
    localStorage.removeItem(CHAVE); lancs = carregar(); desenharTudo();
  });

  document.getElementById("csv").addEventListener("click", () => {
    const cab = "Data;Descrição;Categoria;Tipo;Conta;Valor;Vencimento;Status";
    const corpo = lancs.map((l) => [dataBR(l.data), l.descricao, l.categoria, tipo(l), l.conta,
      l.valor.toFixed(2).replace(".", ","), dataBR(l.vencimento), l.status].join(";"));
    const blob = new Blob(["\ufeff" + [cab, ...corpo].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "lancamentos.csv" });
    a.click(); URL.revokeObjectURL(a.href);
  });

  desenharTudo();
}
iniciar();
