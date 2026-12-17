// Controle de RH — demonstração. Mesmas regras da planilha, em JavaScript puro.
const CHAVE = "controle-rh-demo";
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const num1 = (v) => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = (iso) => (iso ? iso.split("-").reverse().join("/") : "-");
const hoje = () => new Date().toISOString().slice(0, 10);
const custoMensal = (s) => s * (1 + ENCARGOS.fgts + ENCARGOS.prov13 + ENCARGOS.provFerias);

let ferias = carregar();

function carregar() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (Array.isArray(salvo)) return salvo;
  } catch (_) { /* usa o exemplo */ }
  return FERIAS.map((x) => ({ ...x }));
}
function salvar() { localStorage.setItem(CHAVE, JSON.stringify(ferias)); }

// ---------- Regras (iguais às fórmulas da planilha) ----------
function mesesEntre(a, b) { // equivalente a DATEDIF(a, b, "m")
  const [ya, ma, da] = a.split("-").map(Number), [yb, mb, db] = b.split("-").map(Number);
  return (yb - ya) * 12 + (mb - ma) - (db < da ? 1 : 0);
}
function somaMeses(iso, n) { // equivalente a EDATE
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + n, 1));
  const ult = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
  dt.setUTCDate(Math.min(d, ult));
  return dt.toISOString().slice(0, 10);
}
const menosUmDia = (iso) => new Date(Date.parse(iso) - 864e5).toISOString().slice(0, 10);
const diasAte = (iso) => Math.round((Date.parse(iso) - Date.parse(hoje())) / 864e5);

function situacao(f) {
  const fim = f.desligamento || hoje();
  const meses = mesesEntre(f.admissao, fim);
  const periodos = Math.floor(meses / 12);
  const tirados = ferias.filter((x) => x.matricula === f.matricula).reduce((s, x) => s + x.dias, 0);
  const saldo = periodos * 30 - tirados;
  const horas = HORAS.filter((h) => h.matricula === f.matricula).reduce((s, h) => s + h.horas, 0);
  let prazo = null, status = "Em dia";
  if (f.desligamento) status = "-";
  else if (saldo > 0) {
    prazo = menosUmDia(somaMeses(f.admissao, 12 * (Math.floor(tirados / 30) + 2)));
    status = prazo < hoje() ? "Vencida" : diasAte(prazo) <= 90 ? "Programar já" : "A programar";
  }
  return { anos: meses / 12, periodos, tirados, saldo, prazo, status, horas };
}
const classe = (s) => ({ "Vencida": "vencida", "Programar já": "programar", "A programar": "aprogramar", "Em dia": "emdia" })[s] || "";
const ativos = () => FUNCIONARIOS.filter((f) => !f.desligamento);

// ---------- Painel ----------
function desenharPainel() {
  const at = ativos();
  const sit = at.map((f) => ({ f, ...situacao(f) }));
  const ano = hoje().slice(0, 4);
  const inicioAno = `${ano}-01-01`;
  const deslAno = FUNCIONARIOS.filter((f) => f.desligamento && f.desligamento >= inicioAno).length;
  const quadroInicio = FUNCIONARIOS.filter((f) => f.admissao < inicioAno && (!f.desligamento || f.desligamento >= inicioAno)).length;
  const turnover = deslAno / ((quadroInicio + at.length) / 2);
  const folha = at.reduce((s, f) => s + custoMensal(f.salario), 0);
  const venc = sit.filter((x) => x.status === "Vencida").length;
  const prog = sit.filter((x) => x.status === "Programar já").length;
  const kpis = [
    ["Funcionários ativos", String(at.length), `${deslAno} desligamentos no ano`],
    ["Custo mensal da folha", brl(folha), "com encargos e provisões"],
    ["Turnover no ano", `${num1(turnover * 100)}%`, "desligados / quadro médio"],
    ["Tempo médio de casa", `${num1(sit.reduce((s, x) => s + x.anos, 0) / at.length)} anos`, "funcionários ativos"],
    ["Férias vencidas", String(venc), venc ? "risco de pagamento em dobro" : "nenhuma", venc > 0],
    ["Férias a programar", String(prog), "prazo nos próximos 90 dias", prog > 0],
    ["Banco de horas", `${sit.reduce((s, x) => s + x.horas, 0)} h`, "saldo da equipe ativa"],
  ];
  document.getElementById("kpis").innerHTML = kpis.map(([t, v, s, alerta]) =>
    `<div class="kpi${alerta ? " alerta" : ""}"><p>${t}</p><strong>${v}</strong><small>${s}</small></div>`).join("");

  const alertas = sit.filter((x) => ["Vencida", "Programar já", "A programar"].includes(x.status))
    .sort((a, b) => a.prazo.localeCompare(b.prazo)).slice(0, 8);
  document.getElementById("alertas").innerHTML = alertas.map((x) =>
    `<div class="item"><div>${x.f.nome}<small>${x.f.cargo} · ${x.saldo} dias de saldo</small></div>
     <div style="text-align:right"><span class="sit ${classe(x.status)}">${x.status}</span><small>prazo ${dataBR(x.prazo)}</small></div></div>`).join("")
    || `<p class="vazio">Nenhuma pendência de férias.</p>`;

  const porSetor = {};
  at.forEach((f) => { porSetor[f.setor] = (porSetor[f.setor] || 0) + 1; });
  const ordem = Object.entries(porSetor).sort((a, b) => b[1] - a[1]);
  document.getElementById("setores").innerHTML = ordem.map(([s, n]) =>
    `<div class="cat"><span>${s}</span><div class="barra-h" style="width:${(n / ordem[0][1]) * 100}%;background:var(--acento)"></div><span>${n} pessoa${n > 1 ? "s" : ""}</span></div>`).join("");

  const mes = Number(hoje().slice(5, 7));
  const aniv = at.filter((f) => Number(f.nascimento.slice(5, 7)) === mes)
    .sort((a, b) => a.nascimento.slice(8).localeCompare(b.nascimento.slice(8)));
  document.getElementById("aniversarios").innerHTML = aniv.length
    ? aniv.map((f) => `<div class="item"><span>${f.nome}</span><small>dia ${f.nascimento.slice(8)}</small></div>`).join("")
    : `<p class="vazio">Ninguém faz aniversário em ${MESES[mes - 1]}.</p>`;
}

// ---------- Equipe ----------
function desenharEquipe() {
  const setor = document.getElementById("filtro-setor").value;
  const desl = document.getElementById("mostrar-desl").checked;
  const lista = FUNCIONARIOS.filter((f) => (!setor || f.setor === setor) && (desl || !f.desligamento));
  document.getElementById("tabela").innerHTML = `<thead><tr><th>Nome</th><th>Cargo</th><th>Setor</th><th>Admissão</th><th class="num">Tempo de casa</th><th class="num">Salário</th><th class="num">Saldo férias</th><th>Prazo</th><th>Situação</th><th class="num">Banco de horas</th></tr></thead><tbody>` +
    lista.map((f) => {
      const s = situacao(f);
      return `<tr class="${f.desligamento ? "desligado" : ""}"><td>${f.nome}</td><td>${f.cargo}</td><td>${f.setor}</td><td>${dataBR(f.admissao)}</td>
        <td class="num">${num1(s.anos)} anos</td><td class="num">${brl(f.salario)}</td><td class="num">${f.desligamento ? "-" : `${s.saldo} dias`}</td>
        <td>${dataBR(s.prazo)}</td><td>${f.desligamento ? `Desligado em ${dataBR(f.desligamento)}` : `<span class="sit ${classe(s.status)}">${s.status}</span>`}</td>
        <td class="num ${s.horas < 0 ? "neg" : ""}">${s.horas > 0 ? "+" : ""}${s.horas} h</td></tr>`;
    }).join("") + "</tbody>";
}

// ---------- Férias ----------
function desenharFerias() {
  const nome = Object.fromEntries(FUNCIONARIOS.map((f) => [f.matricula, f.nome]));
  const lista = [...ferias].sort((a, b) => b.inicio.localeCompare(a.inicio)).slice(0, 120);
  document.getElementById("tabela-ferias").innerHTML = `<thead><tr><th>Funcionário</th><th>Início</th><th>Fim</th><th class="num">Dias</th><th>Situação</th></tr></thead><tbody>` +
    lista.map((x) => {
      const fim = new Date(Date.parse(x.inicio) + (x.dias - 1) * 864e5).toISOString().slice(0, 10);
      const st = x.inicio > hoje() ? "Programada" : fim >= hoje() ? "Em gozo" : "Concluída";
      return `<tr><td>${nome[x.matricula]}</td><td>${dataBR(x.inicio)}</td><td>${dataBR(fim)}</td><td class="num">${x.dias}</td><td>${st}</td></tr>`;
    }).join("") + "</tbody>";
}

// ---------- Folha ----------
function desenharFolha() {
  const g = {};
  ativos().forEach((f) => {
    const s = (g[f.setor] ||= { n: 0, sal: 0 });
    s.n++; s.sal += f.salario;
  });
  const linhas = Object.entries(g).sort((a, b) => b[1].sal - a[1].sal);
  const tot = linhas.reduce((t, [, s]) => ({ n: t.n + s.n, sal: t.sal + s.sal }), { n: 0, sal: 0 });
  const linha = (nome, s, total) => `<tr class="${total ? "total" : ""}"><td>${nome}</td><td class="num">${s.n}</td><td class="num">${brl(s.sal)}</td>
    <td class="num">${brl(s.sal * ENCARGOS.fgts)}</td><td class="num">${brl(s.sal * ENCARGOS.prov13)}</td><td class="num">${brl(s.sal * ENCARGOS.provFerias)}</td>
    <td class="num"><strong>${brl(custoMensal(s.sal))}</strong></td><td class="num">${num1((s.sal / tot.sal) * 100)}%</td></tr>`;
  document.getElementById("tabela-folha").className = "dre";
  document.getElementById("tabela-folha").innerHTML = `<thead><tr><th>Setor</th><th class="num">Pessoas</th><th class="num">Salários</th><th class="num">FGTS</th><th class="num">13º</th><th class="num">Férias + 1/3</th><th class="num">Custo total</th><th class="num">% da folha</th></tr></thead><tbody>` +
    linhas.map(([n, s]) => linha(n, s)).join("") + linha("Total", tot, true) + "</tbody>";
}

function desenharTudo() { desenharPainel(); desenharEquipe(); desenharFerias(); desenharFolha(); }

// ---------- Eventos ----------
function iniciar() {
  const setores = [...new Set(FUNCIONARIOS.map((f) => f.setor))].sort();
  document.getElementById("filtro-setor").innerHTML = `<option value="">Todos os setores</option>` + setores.map((s) => `<option>${s}</option>`).join("");
  const form = document.getElementById("nova-ferias");
  form.matricula.innerHTML = ativos().map((f) => `<option value="${f.matricula}">${f.nome} · ${f.cargo}</option>`).join("");
  form.inicio.value = hoje();

  document.querySelectorAll(".abas button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll(".abas button, .aba").forEach((e) => e.classList.remove("ativa"));
    b.classList.add("ativa");
    document.getElementById(b.dataset.aba).classList.add("ativa");
  }));
  document.getElementById("filtro-setor").addEventListener("change", desenharEquipe);
  document.getElementById("mostrar-desl").addEventListener("change", desenharEquipe);

  const aviso = () => {
    const f = FUNCIONARIOS.find((x) => x.matricula === form.matricula.value);
    const s = situacao(f);
    document.getElementById("aviso-ferias").textContent = s.saldo > 0
      ? `${f.nome} tem ${s.saldo} dias de saldo. Situação: ${s.status}, prazo até ${dataBR(s.prazo)}.`
      : `${f.nome} não tem saldo de férias no momento.`;
  };
  form.matricula.addEventListener("change", aviso);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    ferias.push({ matricula: form.matricula.value, inicio: form.inicio.value, dias: Number(form.dias.value) });
    salvar(); desenharTudo(); aviso();
  });
  document.getElementById("reset").addEventListener("click", () => {
    localStorage.removeItem(CHAVE); ferias = carregar(); desenharTudo(); aviso();
  });

  desenharTudo(); aviso();
}
iniciar();
