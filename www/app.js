"use strict";
const KEY = "novafin.v1";
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const PAL = [["#00e5ff", "#2979ff"], ["#c026ff", "#ff3d71"], ["#00ffa3", "#00b8d4"], ["#ffb300", "#ff3d71"], ["#7c4dff", "#00e5ff"], ["#ff6ec7", "#7c4dff"]];
const COLORS = ["#00e5ff", "#c026ff", "#00ffa3", "#ffb300", "#ff3d71", "#7c4dff", "#2979ff", "#ff6ec7", "#9be564", "#ff8a65"];
const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const METHODS = { pix: "PIX", debit: "Débito", credit: "Crédito", loan: "Empréstimo" };

function seed() {
  const c = [];
  const add = (name, type, subs) => { const id = uid(); c.push({ id, name, type, parentId: null }); subs.forEach(s => c.push({ id: uid(), name: s, type, parentId: id })); };
  add("Salário", "in", ["Mensal", "13º", "Bônus"]);
  add("Extras", "in", ["Freelance", "Vendas"]);
  add("Moradia", "out", ["Aluguel", "Luz", "Água", "Internet"]);
  add("Alimentação", "out", ["Mercado", "Restaurante", "Delivery"]);
  add("Transporte", "out", ["Combustível", "App", "Manutenção"]);
  add("Lazer", "out", ["Streaming", "Viagem", "Jogos"]);
  add("Saúde", "out", ["Farmácia", "Consulta"]);
  return { banks: [], cards: [], cats: c, tx: [], invs: [], goals: [] };
}
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { S = seed(); }
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
const money = v => (v < 0 ? "-" : "") + "R$ " + Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = v => { const n = parseFloat(String(v).replace(",", ".")); return isFinite(n) ? n : 0; };
const ym = d => d.slice(0, 7);
const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const curYM = () => todayStr().slice(0, 7);
const addMonths = (dateStr, n) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  const t = y * 12 + (m - 1) + n, ny = Math.floor(t / 12), nm = t % 12;
  const last = new Date(ny, nm + 1, 0).getDate();
  return ny + "-" + String(nm + 1).padStart(2, "0") + "-" + String(Math.min(d, last)).padStart(2, "0");
};
const shiftYM = (s, n) => addMonths(s + "-01", n).slice(0, 7);
const ymLabel = s => MONTHS[+s.slice(5) - 1] + " " + s.slice(0, 4);
const fmtDate = d => d.split("-").reverse().join("/");
const bank = id => S.banks.find(b => b.id === id);
const card = id => S.cards.find(c => c.id === id);
const cat = id => S.cats.find(c => c.id === id);
const real = t => t.method !== "invest"; // aportes em investimento não entram em gastos/receitas

function bankBalance(b) {
  const td = todayStr();
  return S.tx.filter(t => t.bankId === b.id && t.date <= td).reduce((a, t) => a + (t.type === "in" ? t.value : -t.value), num(b.initial));
}
function cardUsed(c) { const m = curYM(); return S.tx.filter(t => t.cardId === c.id && t.method === "credit" && ym(t.date) >= m).reduce((a, t) => a + t.value, 0); }
function invBalance(i) { return (i.moves || []).reduce((a, m) => a + (m.kind === "dep" ? m.value : -m.value), 0); }

let page = "resumo", month = curYM();

/* ---------- UI helpers ---------- */
function openModal(html) { $("#modalBox").innerHTML = html; $("#modal").classList.remove("hidden"); }
function closeModal() { $("#modal").classList.add("hidden"); }
$("#modal").addEventListener("mousedown", e => { if (e.target.id === "modal") closeModal(); });
const opts = (arr, sel, ph) => (ph ? `<option value="">${ph}</option>` : "") + arr.map(([v, l]) => `<option value="${esc(v)}" ${v === sel ? "selected" : ""}>${esc(l)}</option>`).join("");
const empty = t => `<div class="empty">${t}</div>`;

function go(p) { page = p; document.body.classList.remove("open"); render(); window.scrollTo(0, 0); }
document.querySelectorAll("#sidebar a").forEach(a => a.onclick = () => go(a.dataset.p));
$("#menuBtn").onclick = () => document.body.classList.toggle("open");
$("#overlay").onclick = () => document.body.classList.remove("open");

function render() {
  document.querySelectorAll("#sidebar a").forEach(a => a.classList.toggle("on", a.dataset.p === page));
  const main = $("#main");
  main.innerHTML = ({ resumo: vResumo, transacoes: vTrans, categorias: vCats, bancos: vBancos, cartoes: vCartoes, investimentos: vInv, objetivos: vObj })[page]();
  const after = { resumo: drawResumo }[page]; if (after) after();
  save();
}
const monthNav = () => `<div class="mnav"><button class="ghost" onclick="chMonth(-1)">◀</button><b>${ymLabel(month)}</b><button class="ghost" onclick="chMonth(1)">▶</button></div>`;
window.chMonth = n => { month = shiftYM(month, n); render(); };

/* ---------- Charts ---------- */
function setup(cv, h) {
  const dpr = window.devicePixelRatio || 1, w = cv.parentElement.clientWidth - 32;
  cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + "px";
  const g = cv.getContext("2d"); g.scale(dpr, dpr); return { g, w, h };
}
function barChart(cv, labels, a, b) {
  const { g, w, h } = setup(cv, 220), pad = 28, max = Math.max(1, ...a, ...b), bw = (w - pad) / labels.length;
  g.font = "11px sans-serif"; g.textAlign = "center";
  for (let i = 0; i < 4; i++) { const y = 10 + (h - 40) * i / 3; g.strokeStyle = "#ffffff14"; g.beginPath(); g.moveTo(pad, y); g.lineTo(w, y); g.stroke(); }
  labels.forEach((l, i) => {
    const x = pad + i * bw + bw * .15, ww = bw * .32, base = h - 25;
    [[a[i], "#00ffa3"], [b[i], "#ff3d71"]].forEach(([v, c], k) => {
      const bh = (base - 10) * v / max, xx = x + k * (ww + 3);
      g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 10; g.fillRect(xx, base - bh, ww, bh); g.shadowBlur = 0;
    });
    g.fillStyle = "#7d8db3"; g.fillText(l, x + ww, h - 8);
  });
}
function donut(cv, parts) {
  const { g, w, h } = setup(cv, 200), r = Math.min(w, h) / 2 - 10, cx = w / 2, cy = h / 2, tot = parts.reduce((s, p) => s + p.v, 0);
  if (!tot) { g.fillStyle = "#7d8db3"; g.textAlign = "center"; g.fillText("Sem dados", cx, cy); return; }
  let st = -Math.PI / 2;
  parts.forEach(p => { const an = p.v / tot * Math.PI * 2; g.beginPath(); g.arc(cx, cy, r, st, st + an); g.arc(cx, cy, r * .62, st + an, st, true); g.closePath(); g.fillStyle = p.c; g.shadowColor = p.c; g.shadowBlur = 8; g.fill(); g.shadowBlur = 0; st += an; });
  g.fillStyle = "#d7e6ff"; g.textAlign = "center"; g.font = "bold 13px monospace"; g.fillText(money(tot), cx, cy + 4);
}
function lineChart(cv, labels, vals) {
  const { g, w, h } = setup(cv, 200), pad = 10, mn = Math.min(0, ...vals), mx = Math.max(1, ...vals), n = vals.length;
  const X = i => pad + (w - 2 * pad) * (n === 1 ? .5 : i / (n - 1)), Y = v => 10 + (h - 40) * (1 - (v - mn) / (mx - mn || 1));
  g.strokeStyle = "#ffffff22"; g.beginPath(); g.moveTo(pad, Y(0)); g.lineTo(w - pad, Y(0)); g.stroke();
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, "#00e5ff"); gr.addColorStop(1, "#c026ff");
  g.strokeStyle = gr; g.lineWidth = 3; g.shadowColor = "#00e5ff"; g.shadowBlur = 10; g.beginPath();
  vals.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.stroke(); g.shadowBlur = 0;
  g.fillStyle = "#7d8db3"; g.font = "11px sans-serif"; g.textAlign = "center";
  labels.forEach((l, i) => { g.fillText(l, X(i), h - 8); g.beginPath(); g.fillStyle = "#00e5ff"; g.arc(X(i), Y(vals[i]), 3.5, 0, 7); g.fill(); g.fillStyle = "#7d8db3"; });
}

/* ---------- Resumo ---------- */
function monthTx(m) { return S.tx.filter(t => real(t) && ym(t.date) === m); }
const sum = (arr, type) => arr.filter(t => t.type === type).reduce((a, t) => a + t.value, 0);
function vResumo() {
  const mt = monthTx(month), inc = sum(mt, "in"), out = sum(mt, "out");
  const total = S.banks.reduce((a, b) => a + bankBalance(b), 0), saved = S.invs.reduce((a, i) => a + invBalance(i), 0);
  const future = S.tx.filter(t => t.method === "credit" || t.method === "loan").filter(t => ym(t.date) > curYM()).reduce((a, t) => a + t.value, 0);
  return `<h1>Resumo</h1>${monthNav()}
  <div class="grid">
   <div class="card kpi"><h2>Entradas</h2><div class="v pos">${money(inc)}</div></div>
   <div class="card kpi"><h2>Saídas</h2><div class="v neg">${money(out)}</div></div>
   <div class="card kpi"><h2>Saldo do mês</h2><div class="v ${inc - out >= 0 ? "pos" : "neg"}">${money(inc - out)}</div></div>
   <div class="card kpi"><h2>Saldo em bancos</h2><div class="v cy">${money(total)}</div></div>
   <div class="card kpi"><h2>Investido / Poupado</h2><div class="v" style="color:var(--mg)">${money(saved)}</div></div>
   <div class="card kpi"><h2>Parcelas futuras</h2><div class="v neg">${money(future)}</div></div>
  </div>
  <div class="split">
   <div class="card"><h2>Entradas × Saídas (6 meses)</h2><canvas id="c1"></canvas><div class="leg"><span><i class="dot pos" style="background:#00ffa3"></i>Entradas</span><span><i class="dot" style="background:#ff3d71"></i>Saídas</span></div></div>
   <div class="card"><h2>Economia acumulada</h2><canvas id="c3"></canvas></div>
  </div>
  <div class="split">
   <div class="card"><h2>Gastos por categoria</h2><canvas id="c2"></canvas><div class="leg" id="leg2"></div></div>
   <div class="card"><h2>Últimas transações</h2>${mt.length ? mt.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map(txRow).join("") : empty("Nenhuma transação neste mês")}</div>
  </div>`;
}
function drawResumo() {
  const ms = [], a = [], b = [], net = [];
  for (let i = 5; i >= 0; i--) { const m = shiftYM(month, -i), t = monthTx(m); ms.push(MONTHS[+m.slice(5) - 1].slice(0, 3)); a.push(sum(t, "in")); b.push(sum(t, "out")); }
  let acc = 0; a.forEach((v, i) => { acc += v - b[i]; net.push(acc); });
  barChart($("#c1"), ms, a, b); lineChart($("#c3"), ms, net);
  const by = {}; monthTx(month).filter(t => t.type === "out").forEach(t => { const c = cat(t.catId); const k = c ? c.name : "Sem categoria"; by[k] = (by[k] || 0) + t.value; });
  const parts = Object.entries(by).sort((x, y) => y[1] - x[1]).map(([k, v], i) => ({ k, v, c: COLORS[i % COLORS.length] }));
  donut($("#c2"), parts);
  $("#leg2").innerHTML = parts.map(p => `<span><i class="dot" style="background:${p.c};color:${p.c}"></i>${esc(p.k)} · ${money(p.v)}</span>`).join("");
}

/* ---------- Transações ---------- */
function txRow(t) {
  const c = cat(t.catId), s = cat(t.subId), b = bank(t.bankId), cd = card(t.cardId);
  const meta = [fmtDate(t.date), b && b.name, cd && cd.name, c && c.name, s && s.name].filter(Boolean).map(esc).join(" · ");
  const inst = t.total > 1 ? ` <span class="badge">${t.n}/${t.total}</span>` : "";
  return `<div class="item"><div class="l"><div class="t">${esc(t.desc || (c ? c.name : "Transação"))} <span class="badge">${METHODS[t.method] || (t.type === "in" ? "Entrada" : "Aporte")}</span>${inst}</div><div class="sm mu t">${meta}</div></div>
  <div class="row fit" style="gap:6px"><b class="${t.type === "in" ? "pos" : "neg"}">${t.type === "in" ? "+" : "-"}${money(t.value).replace("-", "")}</b><button class="x danger" onclick="delTx('${t.id}')">✕</button></div></div>`;
}
function vTrans() {
  const mt = S.tx.filter(t => ym(t.date) === month).sort((a, b) => b.date.localeCompare(a.date));
  const ins = mt.filter(t => t.type === "in"), outs = mt.filter(t => t.type === "out");
  return `<h1>Transações</h1>${monthNav()}
  <div class="split">
   <div class="card"><div class="between"><h2 class="pos">▲ Entradas · ${money(sum(ins.filter(real), "in"))}</h2><button class="x" onclick="txForm('in')">+ Nova</button></div>${ins.length ? ins.map(txRow).join("") : empty("Sem entradas")}</div>
   <div class="card"><div class="between"><h2 class="neg">▼ Saídas · ${money(sum(outs.filter(real), "out"))}</h2><button class="x" onclick="txForm('out')">+ Nova</button></div>${outs.length ? outs.map(txRow).join("") : empty("Sem saídas")}</div>
  </div>`;
}
const catOpts = (type, sel, ph) => opts(S.cats.filter(c => c.type === type && !c.parentId).map(c => [c.id, c.name]), sel, ph);
window.subOpts = (catId, type) => opts(S.cats.filter(c => c.parentId === catId).map(c => [c.id, c.name]), "", "— Subcategoria —");
window.txForm = type => {
  if (!S.banks.length) return alert("Crie um banco primeiro (aba Bancos).");
  openModal(`<h1 class="${type === "in" ? "pos" : "neg"}" style="color:inherit">${type === "in" ? "Nova entrada" : "Nova saída"}</h1>
  <label>Valor (R$)</label><input id="f_v" inputmode="decimal" placeholder="0,00">
  <label>Descrição</label><input id="f_d" placeholder="Opcional">
  <label>Data</label><input id="f_dt" type="date" value="${todayStr()}">
  <label>Banco</label><select id="f_b" onchange="fCardOpts()">${opts(S.banks.map(b => [b.id, b.name]))}</select>
  <label>Categoria</label><select id="f_c" onchange="$('#f_s').innerHTML=subOpts(this.value)">${catOpts(type, "", "— Categoria —")}</select>
  <label>Subcategoria</label><select id="f_s">${subOpts("")}</select>
  ${type === "out" ? `<label>Forma de pagamento</label><select id="f_m" onchange="fMethod()">${opts(Object.entries(METHODS), "pix")}</select>
  <div id="f_card" class="hidden"><label>Cartão</label><select id="f_cd"></select><div class="sm mu" id="f_lim"></div></div>
  <div id="f_par" class="hidden"><label>Parcelas (1 a 36)</label><select id="f_n">${Array.from({ length: 36 }, (_, i) => `<option value="${i + 1}">${i + 1}x</option>`).join("")}</select><div class="sm mu" id="f_pv"></div></div>` : ""}
  <div class="row" style="margin-top:18px"><button class="ghost" onclick="closeModal()">Cancelar</button><button class="pri" onclick="saveTx('${type}')">Salvar</button></div>`);
  if (type === "out") { fCardOpts(); const n = $("#f_n"), v = $("#f_v"); n.onchange = v.oninput = fPrev; }
};
window.fCardOpts = () => { const el = $("#f_cd"); if (!el) return; el.innerHTML = opts(S.cards.filter(c => c.bankId === $("#f_b").value).map(c => [c.id, c.name])); fPrev(); };
window.fMethod = () => { const m = $("#f_m").value; $("#f_card").classList.toggle("hidden", m !== "credit"); $("#f_par").classList.toggle("hidden", m !== "credit" && m !== "loan"); fPrev(); };
function fPrev() {
  const m = $("#f_m").value, v = num($("#f_v").value), n = +$("#f_n").value || 1;
  $("#f_pv").textContent = v && n > 1 ? `${n} parcelas de ${money(v / n)}` : "";
  const c = card($("#f_cd").value);
  $("#f_lim").textContent = m === "credit" && c ? `Limite disponível: ${money(c.limit - cardUsed(c))}` : "";
}
window.saveTx = type => {
  const value = num($("#f_v").value), date = $("#f_dt").value, bankId = $("#f_b").value;
  if (value <= 0) return alert("Informe um valor válido.");
  if (!date) return alert("Informe a data.");
  const base = { type, desc: $("#f_d").value.trim(), bankId, catId: $("#f_c").value, subId: $("#f_s").value };
  let method = type === "in" ? "in" : $("#f_m").value, n = 1, cardId = "";
  if (method === "credit") {
    cardId = $("#f_cd").value; if (!cardId) return alert("Este banco não tem cartão. Crie um na aba Cartões.");
    const c = card(cardId); if (value > c.limit - cardUsed(c) + 0.001) return alert("Valor excede o limite disponível do cartão.");
  }
  if (method === "credit" || method === "loan") n = +$("#f_n").value || 1;
  const gid = uid(), cents = Math.round(value * 100), per = Math.floor(cents / n);
  for (let i = 0; i < n; i++) {
    const v = (i === n - 1 ? cents - per * (n - 1) : per) / 100;
    S.tx.push({ id: uid(), ...base, method, cardId, value: v, date: addMonths(date, i), group: gid, n: i + 1, total: n });
  }
  closeModal(); month = ym(date); render();
};
window.delTx = id => {
  const t = S.tx.find(x => x.id === id); if (!t) return;
  if (t.total > 1 && confirm(`Excluir todas as ${t.total} parcelas desta compra?\nOK = todas · Cancelar = só esta`)) S.tx = S.tx.filter(x => x.group !== t.group);
  else if (confirm("Excluir esta transação?")) S.tx = S.tx.filter(x => x.id !== id);
  render();
};

/* ---------- Categorias ---------- */
function vCats() {
  const col = (type, title, cl) => `<div class="card"><div class="between"><h2 class="${cl}">${title}</h2><button class="x" onclick="catForm('${type}')">+ Categoria</button></div>
  ${S.cats.filter(c => c.type === type && !c.parentId).map(c => `<div class="item"><div class="l"><b>${esc(c.name)}</b><div class="sm mu">${S.cats.filter(s => s.parentId === c.id).map(s => `${esc(s.name)} <a style="color:var(--rd);cursor:pointer" onclick="delCat('${s.id}')">×</a>`).join(" · ") || "sem subcategorias"}</div></div>
  <div class="row fit" style="gap:6px"><button class="x" onclick="subForm('${c.id}')">+ Sub</button><button class="x danger" onclick="delCat('${c.id}')">✕</button></div></div>`).join("") || empty("Nenhuma categoria")}</div>`;
  return `<h1>Categorias</h1><div class="split">${col("in", "▲ Entradas", "pos")}${col("out", "▼ Saídas", "neg")}</div>`;
}
window.catForm = type => { openModal(`<h1>Nova categoria</h1><label>Nome</label><input id="f_n" autofocus><div class="row" style="margin-top:18px"><button class="ghost" onclick="closeModal()">Cancelar</button><button class="pri" onclick="saveCat('${type}','')">Salvar</button></div>`); };
window.subForm = pid => { openModal(`<h1>Nova subcategoria</h1><label>Nome</label><input id="f_n"><div class="row" style="margin-top:18px"><button class="ghost" onclick="closeModal()">Cancelar</button><button class="pri" onclick="saveCat('${cat(pid).type}','${pid}')">Salvar</button></div>`); };
window.saveCat = (type, parentId) => { const name = $("#f_n").value.trim(); if (!name) return; S.cats.push({ id: uid(), name, type, parentId: parentId || null }); closeModal(); render(); };
window.delCat = id => {
  if (!confirm("Excluir? Transações existentes ficam sem essa categoria.")) return;
  const ids = new Set([id, ...S.cats.filter(c => c.parentId === id).map(c => c.id)]);
  S.cats = S.cats.filter(c => !ids.has(c.id)); S.tx.forEach(t => { if (ids.has(t.catId)) t.catId = ""; if (ids.has(t.subId)) t.subId = ""; }); render();
};

/* ---------- Bancos ---------- */
function vBancos() {
  return `<h1>Bancos</h1><div class="between" style="margin-bottom:14px"><span class="mu">Contas e saldos</span><button class="pri" onclick="bankForm()">+ Novo banco</button></div>
  <div class="grid">${S.banks.map((b, i) => `<div class="bcard" style="--c1:${b.c1};--c2:${b.c2}"><div class="between"><b>${esc(b.name)}</b><button class="x danger" onclick="delBank('${b.id}')">✕</button></div>
  <div class="big">${money(bankBalance(b))}</div><div class="sm">${S.cards.filter(c => c.bankId === b.id).length} cartão(ões) vinculado(s)</div></div>`).join("") || empty("Nenhum banco criado")}</div>`;
}
window.bankForm = () => openModal(`<h1>Novo banco</h1><label>Nome</label><input id="f_n" placeholder="Ex: Nubank"><label>Saldo inicial (R$)</label><input id="f_i" inputmode="decimal" placeholder="0,00">
  <label>Cor</label><select id="f_col">${PAL.map((p, i) => `<option value="${i}">Tema ${i + 1}</option>`).join("")}</select><div class="row" style="margin-top:18px"><button class="ghost" onclick="closeModal()">Cancelar</button><button class="pri" onclick="saveBank()">Salvar</button></div>`);
window.saveBank = () => { const name = $("#f_n").value.trim(); if (!name) return; const p = PAL[+$("#f_col").value]; S.banks.push({ id: uid(), name, initial: num($("#f_i").value), c1: p[0], c2: p[1] }); closeModal(); render(); };
window.delBank = id => {
  if (!confirm("Excluir banco, seus cartões e transações?")) return;
  const cids = S.cards.filter(c => c.bankId === id).map(c => c.id);
  S.tx = S.tx.filter(t => t.bankId !== id && !cids.includes(t.cardId)); S.cards = S.cards.filter(c => c.bankId !== id);
  S.invs.forEach(i => i.bankId === id && (i.bankId = "")); S.banks = S.banks.filter(b => b.id !== id); render();
};

/* ---------- Cartões ---------- */
function vCartoes() {
  return `<h1>Cartões</h1><div class="between" style="margin-bottom:14px"><span class="mu">Cartões de crédito vinculados a bancos</span><button class="pri" onclick="cardForm()">+ Novo cartão</button></div>
  <div class="grid">${S.cards.map(c => { const b = bank(c.bankId), u = cardUsed(c), p = Math.min(100, u / (c.limit || 1) * 100); const faturas = [0, 1, 2].map(i => { const m = shiftYM(curYM(), i); return `<div class="between sm"><span class="mu">${ymLabel(m)}</span><span>${money(S.tx.filter(t => t.cardId === c.id && t.method === "credit" && ym(t.date) === m).reduce((a, t) => a + t.value, 0))}</span></div>`; }).join("");
    return `<div class="card"><div class="between"><b class="cy">▭ ${esc(c.name)}</b><span><button class="x" onclick="cardForm('${c.id}')">Limite</button> <button class="x danger" onclick="delCard('${c.id}')">✕</button></span></div>
    <div class="sm mu">Banco: ${esc(b ? b.name : "-")}</div><div class="between" style="margin-top:10px"><span>Usado ${money(u)}</span><span class="mu">de ${money(c.limit)}</span></div>
    <div class="bar ${p > 80 ? "warn" : ""}"><i style="width:${p}%"></i></div><div class="sm pos" style="margin:6px 0 10px">Disponível ${money(c.limit - u)}</div>${faturas}</div>`; }).join("") || empty("Nenhum cartão criado")}</div>`;
}
window.cardForm = id => {
  const c = id ? card(id) : null;
  if (!c && !S.banks.length) return alert("Crie um banco primeiro.");
  openModal(`<h1>${c ? "Editar limite" : "Novo cartão"}</h1>${c ? "" : `<label>Nome</label><input id="f_n" placeholder="Ex: Visa Platinum"><label>Banco</label><select id="f_b">${opts(S.banks.map(b => [b.id, b.name]))}</select>`}
  <label>Limite máximo (R$)</label><input id="f_l" inputmode="decimal" value="${c ? c.limit : ""}"><div class="row" style="margin-top:18px"><button class="ghost" onclick="closeModal()">Cancelar</button><button class="pri" onclick="saveCard('${id || ""}')">Salvar</button></div>`);
};
window.saveCard = id => {
  const limit = num($("#f_l").value); if (limit <= 0) return alert("Informe o limite.");
  if (id) card(id).limit = limit; else { const name = $("#f_n").value.trim(); if (!name) return; S.cards.push({ id: uid(), name, bankId: $("#f_b").value, limit }); }
  closeModal(); render();
};
window.delCard = id => { if (confirm("Excluir cartão e suas compras?")) { S.tx = S.tx.filter(t => t.cardId !== id); S.cards = S.cards.filter(c => c.id !== id); render(); } };

/* ---------- Investimentos ---------- */
function vInv() {
  return `<h1>Investimentos</h1><div class="between" style="margin-bottom:14px"><span class="mu">Poupanças separadas das contas</span><button class="pri" onclick="invForm()">+ Nova poupança</button></div>
  <div class="grid">${S.invs.map(i => { const g = S.goals.find(x => x.id === i.goalId); return `<div class="card"><div class="between"><b style="color:var(--mg)">◉ ${esc(i.name)}</b><button class="x danger" onclick="delInv('${i.id}')">✕</button></div>
  <div class="kpi"><div class="v cy">${money(invBalance(i))}</div></div><div class="sm mu">${g ? "Objetivo: " + esc(g.name) : "Sem objetivo"}</div>
  <div class="row" style="margin-top:12px"><button onclick="invMove('${i.id}','dep')">Depositar</button><button class="ghost" onclick="invMove('${i.id}','wd')">Resgatar</button></div></div>`; }).join("") || empty("Nenhuma poupança criada")}</div>`;
}
window.invForm = () => openModal(`<h1>Nova poupança</h1><label>Nome</label><input id="f_n" placeholder="Ex: Reserva de emergência"><label>Atrelar a objetivo</label><select id="f_g">${opts(S.goals.map(g => [g.id, g.name]), "", "— Nenhum —")}</select>
  <div class="row" style="margin-top:18px"><button class="ghost" onclick="closeModal()">Cancelar</button><button class="pri" onclick="saveInv()">Salvar</button></div>`);
window.saveInv = () => { const name = $("#f_n").value.trim(); if (!name) return; S.invs.push({ id: uid(), name, goalId: $("#f_g").value, moves: [] }); closeModal(); render(); };
window.invMove = (id, kind) => {
  if (!S.banks.length) return alert("Crie um banco primeiro.");
  openModal(`<h1>${kind === "dep" ? "Depositar" : "Resgatar"}</h1><label>Valor (R$)</label><input id="f_v" inputmode="decimal"><label>${kind === "dep" ? "Sai do banco" : "Vai para o banco"}</label><select id="f_b">${opts(S.banks.map(b => [b.id, b.name]))}</select>
  <div class="row" style="margin-top:18px"><button class="ghost" onclick="closeModal()">Cancelar</button><button class="pri" onclick="saveMove('${id}','${kind}')">Confirmar</button></div>`);
};
window.saveMove = (id, kind) => {
  const v = num($("#f_v").value), i = S.invs.find(x => x.id === id), bankId = $("#f_b").value;
  if (v <= 0) return; if (kind === "wd" && v > invBalance(i) + 0.001) return alert("Saldo insuficiente na poupança.");
  const date = todayStr(); i.moves.push({ id: uid(), kind, value: v, date });
  S.tx.push({ id: uid(), type: kind === "dep" ? "out" : "in", method: "invest", desc: (kind === "dep" ? "Aporte: " : "Resgate: ") + i.name, bankId, catId: "", subId: "", cardId: "", value: v, date, n: 1, total: 1, group: uid() });
  closeModal(); render();
};
window.delInv = id => { if (confirm("Excluir poupança? O saldo investido não volta automaticamente para as contas.")) { S.invs = S.invs.filter(i => i.id !== id); render(); } };

/* ---------- Objetivos ---------- */
function vObj() {
  return `<h1>Objetivos</h1><div class="between" style="margin-bottom:14px"><span class="mu">Metas financeiras</span><button class="pri" onclick="goalForm()">+ Novo objetivo</button></div>
  <div class="grid">${S.goals.map(g => { const invs = S.invs.filter(i => i.goalId === g.id), cur = invs.reduce((a, i) => a + invBalance(i), 0), p = Math.min(100, cur / (g.target || 1) * 100);
    let extra = ""; if (g.deadline) { const md = Math.max(1, (+g.deadline.slice(0, 4) - +curYM().slice(0, 4)) * 12 + (+g.deadline.slice(5, 7) - +curYM().slice(5))); extra = `<div class="sm mu">Prazo ${fmtDate(g.deadline)} · guardar ${money(Math.max(0, g.target - cur) / md)}/mês</div>`; }
    return `<div class="card"><div class="between"><b style="color:var(--mg)">✦ ${esc(g.name)}</b><button class="x danger" onclick="delGoal('${g.id}')">✕</button></div>
    <div class="between" style="margin-top:10px"><span class="cy">${money(cur)}</span><span class="mu">${money(g.target)}</span></div><div class="bar"><i style="width:${p}%"></i></div>
    <div class="sm" style="margin:6px 0">${p.toFixed(0)}% · ${invs.length} poupança(s)</div>${extra}</div>`; }).join("") || empty("Nenhum objetivo criado")}</div>`;
}
window.goalForm = () => openModal(`<h1>Novo objetivo</h1><label>Nome</label><input id="f_n" placeholder="Ex: Viagem"><label>Valor alvo (R$)</label><input id="f_t" inputmode="decimal"><label>Prazo (opcional)</label><input id="f_dl" type="date">
  <div class="row" style="margin-top:18px"><button class="ghost" onclick="closeModal()">Cancelar</button><button class="pri" onclick="saveGoal()">Salvar</button></div>`);
window.saveGoal = () => { const name = $("#f_n").value.trim(), target = num($("#f_t").value); if (!name || target <= 0) return alert("Informe nome e valor alvo."); S.goals.push({ id: uid(), name, target, deadline: $("#f_dl").value }); closeModal(); render(); };
window.delGoal = id => { if (confirm("Excluir objetivo?")) { S.goals = S.goals.filter(g => g.id !== id); S.invs.forEach(i => i.goalId === id && (i.goalId = "")); render(); } };

/* ---------- Backup ---------- */
$("#exportBtn").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: "application/json" })); a.download = "novafin-backup.json"; a.click(); };
$("#importBtn").onclick = () => $("#fileIn").click();
$("#fileIn").onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const d = JSON.parse(t); if (!d.banks || !d.tx) throw 0; S = d; render(); } catch (x) { alert("Arquivo inválido."); } }); };
window.addEventListener("resize", () => page === "resumo" && drawResumo());
Object.assign(window, { closeModal, $ });
render();
