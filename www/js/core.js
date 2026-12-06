"use strict";
/* ===== NOVA FIN — núcleo: dados, utilitários e cálculos. Valores sempre em centavos (inteiros). ===== */
const KEY = "novafin.v2", OLD_KEY = "novafin.v1";
const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const METHODS = { pix: "Pix", debito: "Débito", dinheiro: "Dinheiro", transferencia: "Transferência", emprestimo: "Empréstimo", credito: "Cartão de crédito" };
const BRANDS = ["Visa", "Mastercard", "Elo", "American Express", "Hipercard", "Outra"];
const COLORS = ["#22d3ee", "#60a5fa", "#a78bfa", "#e879f9", "#f472b6", "#f87171", "#fb923c", "#fbbf24", "#a3e635", "#34d399", "#2dd4bf", "#94a3b8"];

const SEED = [
  ["Automóvel", "saida", "#60a5fa", ["Combustível", "Pneus", "Manutenção", "Estética", "Limpeza", "Documento", "Multa", "Seguro", "IPVA", "Estacionamento", "Pedágio"]],
  ["Casa", "saida", "#fbbf24", ["Aluguel", "Financiamento", "Água", "Luz", "Internet", "Condomínio", "Gás", "Manutenção", "Móveis e decoração", "Limpeza", "Seguro residencial"]],
  ["Marketplace", "saida", "#f472b6", ["Shopee", "Mercado Livre", "TikTok Shop", "Temu", "Amazon", "AliExpress", "Shein"]],
  ["Alimentação", "saida", "#f87171", ["Supermercado", "Restaurante", "Delivery", "Padaria", "Café e lanche", "Feira"]],
  ["Transporte", "saida", "#2dd4bf", ["Ônibus e metrô", "Aplicativo de transporte", "Táxi", "Passagem", "Estacionamento"]],
  ["Saúde", "saida", "#34d399", ["Farmácia", "Médico", "Dentista", "Exames", "Plano de saúde", "Terapia"]],
  ["Lazer", "saida", "#a78bfa", ["Cinema", "Streaming", "Jogos", "Viagem", "Shows e eventos", "Livros e revistas"]],
  ["Educação", "saida", "#22d3ee", ["Curso", "Mensalidade", "Livros e material", "Idiomas"]],
  ["Vestuário", "saida", "#e879f9", ["Roupas", "Calçados", "Acessórios"]],
  ["Beleza e cuidado pessoal", "saida", "#fb7185", ["Cabelo e barba", "Cosméticos", "Manicure e pedicure", "Perfume"]],
  ["Pets", "saida", "#a3e635", ["Ração", "Veterinário", "Banho e tosa", "Brinquedos e acessórios"]],
  ["Assinaturas", "saida", "#818cf8", ["Streaming de vídeo", "Streaming de música", "Jogos", "Aplicativos", "Clube e academia"]],
  ["Impostos e taxas", "saida", "#94a3b8", ["IPTU", "IPVA", "Taxas bancárias", "Multas"]],
  ["Dívidas e empréstimos", "saida", "#fb923c", ["Empréstimo", "Cartão de crédito", "Financiamento", "Parcela"]],
  ["Salário", "entrada", "#34d399", ["Salário", "13º", "Férias", "Bônus"]],
  ["Trabalho extra", "entrada", "#2dd4bf", ["Freelance", "Vendas", "Comissão", "Gorjeta"]],
  ["Investimentos", "entrada", "#a78bfa", ["Rendimentos", "Dividendos", "Juros", "Resgate"]],
  ["Outros recebimentos", "entrada", "#22d3ee", ["Reembolso", "Presente", "Venda de usados", "Restituição"]],
];
const pad2 = n => String(n).padStart(2, "0");
function seedCats() {
  const cats = [], subs = [];
  SEED.forEach(([nome, tipo, cor, ss], i) => {
    const id = "c" + pad2(i + 1);
    cats.push({ id, nome, tipo, cor });
    ss.forEach((s, j) => subs.push({ id: id + "s" + pad2(j + 1), catId: id, nome: s }));
  });
  return { cats, subs };
}
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/* ---------- datas ---------- */
const todayISO = () => { const d = new Date(); return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); };
const daysIn = (y, m) => new Date(y, m, 0).getDate(); // m: 1-12
const isoOf = (y, m, d) => y + "-" + pad2(m) + "-" + pad2(d);
const addMonths = (iso, n) => {
  const [y, m, d] = iso.split("-").map(Number), t = y * 12 + (m - 1) + n, ny = Math.floor(t / 12), nm = t % 12 + 1;
  return isoOf(ny, nm, Math.min(d, daysIn(ny, nm)));
};
const addDays = (iso, n) => { const [y, m, d] = iso.split("-").map(Number), t = new Date(y, m - 1, d + n); return isoOf(t.getFullYear(), t.getMonth() + 1, t.getDate()); };
const diffDays = (a, b) => { const p = s => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((p(b) - p(a)) / 864e5); };
const shiftYM = (s, n) => addMonths(s + "-01", n).slice(0, 7);
const ymLabel = s => MONTHS[+s.slice(5) - 1] + " " + s.slice(0, 4);
const ymShort = s => MONTHS[+s.slice(5) - 1].slice(0, 3);
const lastDay = ymS => isoOf(+ymS.slice(0, 4), +ymS.slice(5), daysIn(+ymS.slice(0, 4), +ymS.slice(5)));
const fmtDate = d => d ? d.split("-").reverse().join("/") : "";
const validDate = s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s || "")) return false; const [y, m, d] = s.split("-").map(Number); return y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= daysIn(y, m); };
const parseBRDate = s => { s = String(s).trim(); let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); const iso = m ? isoOf(m[3], pad2(m[2]), pad2(m[1])) : s; return validDate(iso) ? iso : ""; };

/* ---------- dinheiro ---------- */
function parseMoney(v) {
  let s = String(v ?? "").replace(/[R$\s]/g, "");
  if (!s) return NaN;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, "");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
  return Math.round(parseFloat(s) * 100);
}
const MASK = "R$ ••••";
function money(c) { if (S.settings.hide) return MASK; return (c < 0 ? "-" : "") + "R$ " + (Math.abs(c) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function moneyShort(c) { if (S.settings.hide) return "••••"; const a = Math.abs(c) / 100, s = a >= 1e6 ? (a / 1e6).toFixed(1) + "M" : a >= 1e3 ? (a / 1e3).toFixed(1) + "k" : a.toFixed(0); return (c < 0 ? "-" : "") + s.replace(".", ","); }
const centsToInput = c => (c / 100).toFixed(2).replace(".", ",");
const pct = (v, d = 0) => v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }) + "%";
const sgn = c => (c > 0 ? "+" : "") + money(c);
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));

/* ---------- estado e persistência ---------- */
let S;
function freshState() {
  return { v: 2, banks: [], cards: [], ...seedCats(), tx: [], budgets: {}, rules: [], invs: [], moves: [], goals: [], weeklies: [], lastWeekly: "", settings: { hide: false, pin: null } };
}
function migrateV1(o) {
  const s = freshState(), c = x => Math.round((+x || 0) * 100);
  const byName = n => s.cats.find(k => k.nome.toLowerCase() === String(n || "").toLowerCase());
  (o.banks || []).forEach(b => s.banks.push({ id: b.id, nome: b.name, cor: b.c1 || COLORS[0], saldoInicial: c(b.initial) }));
  (o.cards || []).forEach(k => s.cards.push({ id: k.id, bancoId: k.bankId, nome: k.name, bandeira: k.brand || "Outra", limite: c(k.limit), fechamento: k.closeDay || 1, vencimento: k.dueDay || 10, cor: COLORS[0] }));
  const oldCat = id => (o.cats || []).find(x => x.id === id);
  (o.tx || []).filter(t => t.method !== "invest").forEach(t => {
    const oc = oldCat(t.catId), osub = oldCat(t.subId), top = oc && (oc.parentId ? oldCat(oc.parentId) : oc);
    const nc = byName(top && top.name), ns = nc && osub && s.subs.find(x => x.catId === nc.id && x.nome.toLowerCase() === osub.name.toLowerCase());
    const method = { pix: "pix", debit: "debito", credit: "credito", loan: "emprestimo" }[t.method] || "pix";
    s.tx.push({ id: t.id, tipo: t.type === "in" ? "entrada" : "saida", desc: t.desc || "", valor: c(t.value), data: t.date, bancoId: t.bankId, catId: nc ? nc.id : "", subId: ns ? ns.id : "", forma: t.type === "in" ? "" : method, cartaoId: t.cardId || "", parcelas: t.total || 1, parcela: t.n || 1, obs: t.note || "", anexo: null, grupo: t.group || t.id });
  });
  (o.invs || []).forEach(i => { s.invs.push({ id: i.id, nome: i.name, objetivoId: i.goalId || "" }); (i.moves || []).forEach(m => s.moves.push({ id: uid(), invId: i.id, tipo: m.kind === "dep" ? "deposito" : "saque", valor: c(m.value), data: m.date || todayISO() })); });
  (o.goals || []).forEach(g => s.goals.push({ id: g.id, nome: g.name, alvo: c(g.target), prazo: g.deadline || "", cor: COLORS[0] }));
  return s;
}
function load() {
  try { const r = JSON.parse(localStorage.getItem(KEY)); if (r && r.v === 2) return r; } catch (e) { /* segue para migração */ }
  try { const o = JSON.parse(localStorage.getItem(OLD_KEY)); if (o && Array.isArray(o.tx)) { const s = migrateV1(o); localStorage.setItem(KEY, JSON.stringify(s)); return s; } } catch (e) { /* ignora */ }
  return freshState();
}
S = load();
{ const f = freshState(); Object.keys(f).forEach(k => { if (S[k] === undefined) S[k] = f[k]; }); S.settings = { ...f.settings, ...S.settings }; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { alert("Não foi possível salvar: armazenamento cheio."); } };

const bank = id => S.banks.find(b => b.id === id);
const card = id => S.cards.find(c => c.id === id);
const cat = id => S.cats.find(c => c.id === id);
const sub = id => S.subs.find(c => c.id === id);
const goal = id => S.goals.find(g => g.id === id);
const inv = id => S.invs.find(i => i.id === id);
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);

/* ---------- anexos (IndexedDB, fora do localStorage) ---------- */
const Files = {
  db: null,
  open() { return this.db || (this.db = new Promise((ok, no) => { const r = indexedDB.open("novafin-files", 1); r.onupgradeneeded = () => r.result.createObjectStore("f"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })); },
  async tx(mode, fn) { const db = await this.open(); return new Promise((ok, no) => { const t = db.transaction("f", mode), q = fn(t.objectStore("f")); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }); },
  put(id, blob) { return this.tx("readwrite", s => s.put(blob, id)); },
  get(id) { return this.tx("readonly", s => s.get(id)); },
  del(id) { return this.tx("readwrite", s => s.delete(id)); },
};

/* ---------- cartão: fatura, limite ---------- */
// Compra até o dia de fechamento (inclusive) entra na fatura do ciclo; depois, no próximo.
function invoiceDue(c, iso) {
  const [y, m, d] = iso.split("-").map(Number);
  let idx = y * 12 + m - 1;
  if (d > c.fechamento) idx++;
  if (c.vencimento <= c.fechamento) idx++;
  const ny = Math.floor(idx / 12), nm = idx % 12 + 1;
  return isoOf(ny, nm, Math.min(c.vencimento, daysIn(ny, nm)));
}
const txCard = t => t.forma === "credito" && t.cartaoId ? card(t.cartaoId) : null;
const txBank = t => { const c = txCard(t); return c ? c.bancoId : t.bancoId; };
const dueOf = t => { const c = txCard(t); return c ? invoiceDue(c, t.data) : null; };
// Lançado no saldo do banco: à vista na data; crédito somente depois do vencimento da fatura.
function settled(t, asOf) { const d = dueOf(t); return d ? d < asOf : t.data <= asOf; }
const signed = t => t.tipo === "entrada" ? t.valor : -t.valor;
function bankBalance(b, asOf = todayISO()) { return b.saldoInicial + sum(S.tx.filter(t => txBank(t) === b.id && settled(t, asOf)), signed); }
const totalBalance = (asOf = todayISO()) => sum(S.banks, b => bankBalance(b, asOf));
const invoiceTx = (c, m) => S.tx.filter(t => t.cartaoId === c.id && t.forma === "credito" && dueOf(t).slice(0, 7) === m);
const invoiceTotal = (c, m) => sum(invoiceTx(c, m), t => t.valor);
const cardFuture = (c, m) => sum(S.tx.filter(t => t.cartaoId === c.id && t.forma === "credito" && dueOf(t).slice(0, 7) > m), t => t.valor);
const cardUsed = (c, asOf = todayISO()) => sum(S.tx.filter(t => t.cartaoId === c.id && t.forma === "credito" && !(dueOf(t) < asOf)), t => t.valor);
const cardAvail = c => c.limite - cardUsed(c);
const cardPct = c => c.limite > 0 ? cardUsed(c) / c.limite * 100 : 0;

/* ---------- mês ---------- */
const monthTx = m => S.tx.filter(t => t.data.slice(0, 7) === m);
const monthIn = m => sum(monthTx(m).filter(t => t.tipo === "entrada"), t => t.valor);
const monthOut = m => sum(monthTx(m).filter(t => t.tipo === "saida"), t => t.valor);
function spendByCat(m) {
  const r = {};
  monthTx(m).filter(t => t.tipo === "saida").forEach(t => { const k = t.catId && cat(t.catId) ? t.catId : ""; r[k] = (r[k] || 0) + t.valor; });
  return r;
}
function spendBySub(m) {
  const r = {};
  monthTx(m).filter(t => t.tipo === "saida" && t.subId && sub(t.subId)).forEach(t => { r[t.subId] = (r[t.subId] || 0) + t.valor; });
  return r;
}
const catName = id => (cat(id) || { nome: "Sem categoria" }).nome;
const catColor = id => (cat(id) || { cor: "#94a3b8" }).cor;

/* ---------- orçamento ---------- */
function budgetInfo(catId, m) {
  const teto = S.budgets[catId]; if (!teto) return null;
  const used = spendByCat(m)[catId] || 0, p = used / teto * 100;
  return { teto, used, p, state: p >= 100 ? "over" : p >= 80 ? "near" : "ok" };
}

/* ---------- poupança / objetivos ---------- */
const invBalance = i => sum(S.moves.filter(m => m.invId === i.id), m => m.tipo === "deposito" ? m.valor : -m.valor);
const goalSaved = g => sum(S.invs.filter(i => i.objetivoId === g.id), invBalance);
function goalInfo(g) {
  const saved = goalSaved(g), remaining = Math.max(0, g.alvo - saved), today = todayISO();
  const mv = S.moves.filter(m => { const i = inv(m.invId); return i && i.objetivoId === g.id; });
  let weekly = 0;
  if (mv.length) {
    const first = mv.reduce((a, m) => m.data < a ? m.data : a, mv[0].data), start = first > addDays(today, -84) ? first : addDays(today, -84);
    const weeks = Math.max(1, diffDays(start, today) / 7);
    weekly = sum(mv.filter(m => m.data >= start && m.data <= today), m => m.tipo === "deposito" ? m.valor : -m.valor) / weeks;
  }
  const reached = saved >= g.alvo;
  const etaDays = reached ? 0 : weekly > 0 ? Math.ceil(remaining / weekly * 7) : null;
  let needWeek = null, late = false;
  if (g.prazo && !reached) { const dl = diffDays(today, g.prazo); if (dl <= 0) late = true; else needWeek = Math.ceil(remaining / Math.max(1, dl / 7)); }
  return { saved, remaining, pct: g.alvo > 0 ? Math.min(100, saved / g.alvo * 100) : 0, weekly: Math.round(weekly), reached, etaDays, eta: etaDays == null ? null : addDays(today, etaDays), needWeek, late };
}
function durText(days) {
  if (days <= 0) return "agora";
  if (days < 60) return days + (days === 1 ? " dia" : " dias");
  const m = days / 30.4; return (m < 24 ? m.toFixed(1).replace(".", ",") + " meses" : (m / 12).toFixed(1).replace(".", ",") + " anos");
}

/* ---------- recorrentes ---------- */
const ruleDate = (r, m) => isoOf(+m.slice(0, 4), +m.slice(5), Math.min(r.dia, daysIn(+m.slice(0, 4), +m.slice(5))));
function ruleTx(r, date) {
  const cd = r.cartaoId && card(r.cartaoId);
  return { id: uid(), tipo: r.tipo, desc: r.desc, valor: r.valor, data: date, bancoId: cd ? cd.bancoId : r.bancoId, catId: r.catId || "", subId: r.subId || "", forma: r.tipo === "entrada" ? "" : cd ? "credito" : "pix", cartaoId: cd ? cd.id : "", parcelas: 1, parcela: 1, obs: "Recorrente", anexo: null, grupo: "", regraId: r.id };
}
// Idempotente: cada regra gera no máximo uma transação por mês (controlado por r.gerados).
function runRecurring() {
  const today = todayISO(), cur = today.slice(0, 7); let n = 0;
  S.rules.forEach(r => {
    if (!r.ativa) return;
    r.gerados = r.gerados || [];
    for (let m = r.desde; m <= cur; m = shiftYM(m, 1)) {
      const d = ruleDate(r, m);
      if (d > today || r.gerados.includes(m)) continue;
      r.gerados.push(m);
      if (!r.bancoId && !r.cartaoId) continue;
      S.tx.push(ruleTx(r, d)); n++;
    }
  });
  if (n) save();
  return n;
}
function pendingRuleTx(m) {
  const today = todayISO();
  return S.rules.filter(r => r.ativa && !(r.gerados || []).includes(m) && m >= r.desde && ruleDate(r, m) > today).map(r => ruleTx(r, ruleDate(r, m)));
}

/* ---------- previsão do fim do mês ---------- */
function forecast() {
  const today = todayISO(), m = today.slice(0, 7), eom = lastDay(m);
  const pend = S.tx.concat(pendingRuleTx(m)), dueIn = t => { const d = dueOf(t); return d && d >= today && d <= eom; };
  const entradas = sum(pend.filter(t => t.tipo === "entrada" && t.data > today && t.data <= eom), t => t.valor);
  const saidas = sum(pend.filter(t => t.tipo === "saida" && t.forma !== "credito" && t.data > today && t.data <= eom), t => t.valor);
  const parcelas = sum(pend.filter(t => t.tipo === "saida" && t.forma === "credito" && dueIn(t)), t => t.valor);
  const atual = totalBalance(today);
  return { atual, entradas, saidas, parcelas, previsto: atual + entradas - saidas - parcelas, eom };
}

/* ---------- comparativo e insights ---------- */
function compare(m) {
  const p = shiftYM(m, -1), cur = spendByCat(m), prev = spendByCat(p), ids = new Set([...Object.keys(cur), ...Object.keys(prev)]);
  const rows = [...ids].map(id => ({ id, cur: cur[id] || 0, prev: prev[id] || 0, delta: (cur[id] || 0) - (prev[id] || 0) })).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  return { p, in: [monthIn(m), monthIn(p)], out: [monthOut(m), monthOut(p)], rows };
}
const varPct = (cur, prev) => prev ? (cur - prev) / Math.abs(prev) * 100 : null;
function insights(m) {
  const p = shiftYM(m, -1), out = [], cur = spendByCat(m), prev = spendByCat(p), total = monthOut(m);
  const catUp = Object.keys(cur).filter(id => id && cur[id] > (prev[id] || 0)).map(id => ({ id, d: cur[id] - (prev[id] || 0), p: varPct(cur[id], prev[id] || 0) })).sort((a, b) => b.d - a.d);
  const sc = spendBySub(m), sp = spendBySub(p);
  const subUp = Object.keys(sc).filter(id => sc[id] > (sp[id] || 0)).map(id => ({ id, d: sc[id] - (sp[id] || 0), p: varPct(sc[id], sp[id] || 0) })).sort((a, b) => b.d - a.d);
  catUp.slice(0, 3).forEach(x => out.push(`Alta em <b>${esc(catName(x.id))}</b>: ${sgn(x.d)}${x.p == null ? " (novo gasto)" : " (+" + pct(x.p) + ")"} vs. mês anterior.`));
  subUp.slice(0, 3).forEach(x => { const s = sub(x.id); out.push(`Alta em <b>${esc(s.nome)}</b> (${esc(catName(s.catId))}): ${sgn(x.d)}${x.p == null ? " (novo gasto)" : " (+" + pct(x.p) + ")"}.`); });
  const ranked = Object.entries(cur).sort((a, b) => b[1] - a[1]);
  if (total > 0 && ranked.length) {
    const top3 = sum(ranked.slice(0, 3), x => x[1]);
    out.push(`Concentração: <b>${esc(catName(ranked[0][0]))}</b> representa ${pct(ranked[0][1] / total * 100)} das saídas; as 3 maiores categorias somam ${pct(top3 / total * 100)}.`);
  }
  const today = todayISO(), days = today.slice(0, 7) === m ? +today.slice(8) : today.slice(0, 7) > m ? daysIn(+m.slice(0, 4), +m.slice(5)) : 0;
  if (days > 0) out.push(`Gasto diário médio no mês: <b>${money(Math.round(total / days))}</b> (${days} ${days === 1 ? "dia" : "dias"}).`);
  const saving = sum(catUp.slice(0, 3), x => x.d);
  if (saving > 0) out.push(`Potencial de economia: <b>${money(saving)}</b> se as 3 maiores altas voltassem ao nível do mês anterior.`);
  return out;
}

/* ---------- alertas ---------- */
function alerts(m) {
  const a = [], today = todayISO();
  S.cards.forEach(c => {
    const inv = S.tx.filter(t => t.cartaoId === c.id && t.forma === "credito");
    const byDue = {}; inv.forEach(t => { const d = dueOf(t); byDue[d] = (byDue[d] || 0) + t.valor; });
    Object.keys(byDue).forEach(d => { const k = diffDays(today, d); if (k >= 0 && k <= 5 && byDue[d] > 0) a.push({ t: "warn", x: `Fatura do <b>${esc(c.nome)}</b> vence ${k === 0 ? "hoje" : k === 1 ? "amanhã" : "em " + k + " dias"} (${fmtDate(d)}): ${money(byDue[d])}.` }); });
    if (c.limite > 0 && cardPct(c) >= 80) a.push({ t: cardPct(c) >= 100 ? "bad" : "warn", x: `Cartão <b>${esc(c.nome)}</b> com ${pct(cardPct(c))} do limite usado.` });
  });
  S.cats.forEach(c => { const b = budgetInfo(c.id, m); if (b && b.state !== "ok") a.push({ t: b.state === "over" ? "bad" : "warn", x: `Orçamento de <b>${esc(c.nome)}</b> ${b.state === "over" ? "estourado" : "perto de estourar"}: ${pct(b.p)} (${money(b.used)} de ${money(b.teto)}).` }); });
  S.goals.forEach(g => { if (goalInfo(g).reached) a.push({ t: "good", x: `Meta <b>${esc(g.nome)}</b> atingida! 🎉` }); });
  return a;
}

/* ---------- transações: criação, parcelas ---------- */
function buildTx(f, id) {
  const n = Math.max(1, Math.min(36, f.parcelas || 1)), out = [], grupo = n > 1 ? uid() : "";
  const base = Math.floor(f.valor / n), rest = f.valor - base * n;
  const p0 = Math.max(1, Math.min(n, f.parcelaIni || 1));
  for (let i = p0 - 1; i < n; i++) out.push({ id: i === p0 - 1 && id ? id : uid(), tipo: f.tipo, desc: f.desc, valor: base + (i === p0 - 1 ? rest : 0), data: addMonths(f.data, i - (p0 - 1)), bancoId: f.bancoId, catId: f.catId, subId: f.subId, forma: f.forma, cartaoId: f.cartaoId, parcelas: n, parcela: i + 1, obs: f.obs, anexo: f.anexo, grupo });
  return out;
}

/* ---------- CSV ---------- */
const csvCell = v => { v = String(v ?? ""); return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
const csvLine = a => a.map(csvCell).join(";");
const dec = c => (c / 100).toFixed(2).replace(".", ",");
function monthReportCSV(m) {
  const L = [], cmpIn = monthIn(m), cmpOut = monthOut(m);
  L.push(csvLine(["RELATÓRIO MENSAL", ymLabel(m)])); L.push("");
  L.push(csvLine(["RESUMO"])); L.push(csvLine(["Entradas", dec(cmpIn)])); L.push(csvLine(["Saídas", dec(cmpOut)])); L.push(csvLine(["Resultado", dec(cmpIn - cmpOut)])); L.push(csvLine(["Saldo total (hoje)", dec(totalBalance())])); L.push("");
  L.push(csvLine(["CATEGORIAS (SAÍDAS)", "Valor"])); const sc = spendByCat(m);
  Object.entries(sc).sort((a, b) => b[1] - a[1]).forEach(([id, v]) => L.push(csvLine([catName(id), dec(v)]))); L.push("");
  L.push(csvLine(["ORÇAMENTOS", "Teto", "Gasto", "Uso %"]));
  S.cats.filter(c => S.budgets[c.id]).forEach(c => { const b = budgetInfo(c.id, m); L.push(csvLine([c.nome, dec(b.teto), dec(b.used), b.p.toFixed(1).replace(".", ",")])); }); L.push("");
  L.push(csvLine(["TRANSAÇÕES"])); L.push(csvLine(["Data", "Tipo", "Descrição", "Valor", "Banco", "Forma", "Cartão", "Categoria", "Subcategoria", "Parcela", "Observação"]));
  monthTx(m).sort((a, b) => a.data.localeCompare(b.data)).forEach(t => L.push(csvLine([fmtDate(t.data), t.tipo === "entrada" ? "Entrada" : "Saída", t.desc, dec(t.valor), (bank(txBank(t)) || {}).nome || "", METHODS[t.forma] || "", (card(t.cartaoId) || {}).nome || "", catName(t.catId), (sub(t.subId) || {}).nome || "", t.parcelas > 1 ? t.parcela + "/" + t.parcelas : "", t.obs])));
  return "\ufeff" + L.join("\r\n");
}
function parseCSV(text) {
  const rows = []; let row = [], cur = "", q = false;
  text = text.replace(/^\ufeff/, "");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ";") { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); if (row.some(x => x.trim())) rows.push(row); row = []; cur = ""; }
    else cur += ch;
  }
  row.push(cur); if (row.some(x => x.trim())) rows.push(row);
  return rows;
}
function parseStatement(text) {
  let rows = parseCSV(text);
  if (rows.length && /^data$/i.test(rows[0][0].trim())) rows = rows.slice(1);
  return rows.map((r, i) => {
    const data = parseBRDate(r[0] || ""), desc = (r[1] || "").trim(); let valor = parseMoney(r[2]);
    const tp = (r[3] || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    let tipo = ["entrada", "e", "receita", "credito", "c"].includes(tp) ? "entrada" : ["saida", "s", "despesa", "debito", "d"].includes(tp) ? "saida" : "";
    let err = "";
    if (!data) err = "data inválida"; else if (!desc) err = "sem descrição"; else if (isNaN(valor)) err = "valor inválido"; else if (!tipo) err = "tipo inválido";
    if (!err) { valor = Math.abs(valor); if (!valor) err = "valor zero"; }
    return { line: i + 1, data, desc, valor, tipo, err };
  });
}

/* ---------- resumo semanal (segunda ~09:49, America/Sao_Paulo = UTC-3) ---------- */
function lastMondayKey(now = new Date()) {
  const b = new Date(now.getTime() - 3 * 36e5); // relógio de Brasília lido via getUTC*
  let d = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate()));
  d = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 864e5);
  const before = b.getUTCDay() === 1 && (b.getUTCHours() * 60 + b.getUTCMinutes()) < 9 * 60 + 49;
  if (before) d = new Date(d.getTime() - 7 * 864e5);
  return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
}
function nextMondays(n, now = new Date()) {
  const out = [], key = lastMondayKey(now);
  for (let i = 1; out.length < n; i++) { const [y, m, d] = addDays(key, 7 * i).split("-").map(Number), at = new Date(Date.UTC(y, m - 1, d, 12, 49)); if (at > now) out.push(at); }
  return out;
}
function weeklySummary() {
  const m = todayISO().slice(0, 7), L = [];
  L.push(`${ymLabel(m)}: entradas ${money(monthIn(m))}, saídas ${money(monthOut(m))}, resultado ${money(monthIn(m) - monthOut(m))}.`);
  L.push(`Saldo total: ${money(totalBalance())}.`);
  S.banks.forEach(b => L.push(`• ${b.nome}: ${money(bankBalance(b))}`));
  const al = alerts(m); if (al.length) al.forEach(a => L.push("⚠ " + a.x.replace(/<[^>]+>/g, ""))); else L.push("Sem alertas de fatura, orçamento ou metas.");
  S.goals.forEach(g => { const i = goalInfo(g); L.push(`Objetivo ${g.nome}: ${pct(i.pct)} (${money(i.saved)} de ${money(g.alvo)})`); });
  return L;
}
function ensureWeekly() {
  const key = lastMondayKey();
  if (S.lastWeekly >= key) return;
  S.weeklies.unshift({ key, lines: weeklySummary(), at: new Date().toISOString() });
  S.weeklies = S.weeklies.slice(0, 8); S.lastWeekly = key; save();
}
async function scheduleWeeklyNotifications() {
  const LN = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
  if (!LN) return;
  try {
    let p = await LN.checkPermissions(); if (p.display !== "granted") p = await LN.requestPermissions();
    if (p.display !== "granted") return;
    const ids = [9001, 9002, 9003, 9004];
    await LN.cancel({ notifications: ids.map(id => ({ id })) });
    const body = weeklySummary().filter(l => !l.startsWith("•")).join("\n");
    await LN.schedule({ notifications: nextMondays(4).map((at, i) => ({ id: ids[i], title: "NOVA FIN — Resumo semanal", body: i === 0 ? body : "Abra o NOVA FIN para ver seu resumo semanal atualizado.", schedule: { at, allowWhileIdle: true } })) });
  } catch (e) { /* notificações são opcionais */ }
}

/* ---------- PIN ---------- */
async function hashPin(pin, salt) {
  const data = new TextEncoder().encode(salt + ":" + pin);
  if (window.crypto && crypto.subtle) { const h = await crypto.subtle.digest("SHA-256", data); return [...new Uint8Array(h)].map(b => pad2(b.toString(16))).join(""); }
  let h = 5381; for (const b of data) h = ((h << 5) + h + b) >>> 0; return "x" + h;
}
async function setPin(pin) { const salt = uid() + uid(); S.settings.pin = { salt, hash: await hashPin(pin, salt) }; save(); }
async function checkPin(pin) { const p = S.settings.pin; return !!p && (await hashPin(pin, p.salt)) === p.hash; }
