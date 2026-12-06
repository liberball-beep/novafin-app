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
const defaultSettings = () => ({ hide: false, pin: null, bio: false, theme: "dark", hideOnOpen: false, alertas: { dias: 5, limite: 80, orcamento: 80 }, weekly: { dow: 1, hora: "09:49" }, daily: { on: false, hora: "20:00" }, drive: null });
function freshState() {
  return { v: 2, updatedAt: 0, banks: [], cards: [], ...seedCats(), tx: [], transfers: [], payments: [], budgets: {}, rules: [], invs: [], moves: [], goals: [], weeklies: [], lastWeekly: "", budgetTotal: 0, conc: {}, budgetRoll: {}, catRules: [], bills: [], assets: [], debts: [], tagGoals: [], nwHist: {}, fx: {}, settings: defaultSettings() };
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
// Completa campos novos e migra dados antigos (usado ao carregar, importar backup e sincronizar).
function normalize(s) {
  const f = freshState(); Object.keys(f).forEach(k => { if (s[k] === undefined) s[k] = f[k]; });
  const d = defaultSettings(); s.settings = { ...d, ...s.settings, alertas: { ...d.alertas, ...(s.settings || {}).alertas }, weekly: { ...d.weekly, ...(s.settings || {}).weekly }, daily: { ...d.daily, ...(s.settings || {}).daily } };
  s.tx.forEach(t => { if (!t.anexos) t.anexos = t.anexo ? [t.anexo] : []; delete t.anexo; if (!t.tags) t.tags = []; });
  s.cards.forEach(c => { if (c.debitoAuto === undefined) c.debitoAuto = false; if (!c.desde) c.desde = todayISO().slice(0, 7); });
  return s;
}
S = normalize(load());
let saveHook = null;
const save = (stamp = true) => { if (stamp) S.updatedAt = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { alert("Não foi possível salvar: armazenamento cheio."); } if (stamp && saveHook) saveHook(); };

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
const signed = t => t.tipo === "entrada" ? t.valor : -t.valor;
const dueDateOf = (c, m) => isoOf(+m.slice(0, 4), +m.slice(5), Math.min(c.vencimento, daysIn(+m.slice(0, 4), +m.slice(5))));
// Fechamento da fatura que vence no mês m.
const closeDateOf = (c, m) => { const cm = c.vencimento <= c.fechamento ? shiftYM(m, -1) : m; return isoOf(+cm.slice(0, 4), +cm.slice(5), Math.min(c.fechamento, daysIn(+cm.slice(0, 4), +cm.slice(5)))); };
// Todas as faturas (compras no crédito agrupadas por cartão e vencimento) com o que já foi pago.
function invoices() {
  const map = {}, mk = (c, venc) => map[c.id + "|" + venc] || (map[c.id + "|" + venc] = { c, venc, total: 0, paid: 0, rest: 0, txs: [], pays: [] });
  S.tx.forEach(t => { const c = txCard(t); if (c) { const i = mk(c, invoiceDue(c, t.data)); i.total += t.valor; i.txs.push(t); } });
  S.payments.forEach(p => { const c = card(p.cartaoId); if (c) { const i = mk(c, p.venc); i.paid += p.valor; i.pays.push(p); } });
  return Object.values(map).map(i => (i.rest = i.venc.slice(0, 7) < (i.c.desde || "") ? 0 : Math.max(0, i.total - i.paid), i));
}
const invFor = (c, m) => invoices().find(i => i.c.id === c.id && i.venc.slice(0, 7) === m) || { c, venc: dueDateOf(c, m), total: 0, paid: 0, rest: 0, txs: [], pays: [] };
// Lançamentos que mexem no saldo do banco: o crédito só sai do banco pelo pagamento da fatura (ou, sem pagamento, no vencimento).
function ledger(b) {
  const L = [];
  S.tx.forEach(t => { if (t.bancoId === b.id && !txCard(t)) L.push({ k: "tx", id: t.id, data: t.data, v: signed(t), t }); });
  S.transfers.forEach(x => { if (x.de === b.id) L.push({ k: "tr", id: x.id, data: x.data, v: -x.valor, x }); if (x.para === b.id) L.push({ k: "tr", id: x.id, data: x.data, v: x.valor, x }); });
  S.payments.forEach(p => { if (p.bancoId === b.id) L.push({ k: "pay", id: p.id, data: p.data, v: -p.valor, p }); });
  invoices().forEach(i => { if (i.c.bancoId === b.id && i.rest > 0) L.push({ k: "fat", id: i.c.id + "|" + i.venc, data: i.venc, v: -i.rest, unpaid: true, i }); });
  return L;
}
const inLedger = (e, asOf) => e.unpaid ? e.data < asOf : e.data <= asOf;
function bankBalance(b, asOf = todayISO()) { return b.saldoInicial + sum(ledger(b).filter(e => inLedger(e, asOf)), e => e.v); }
const totalBalance = (asOf = todayISO()) => sum(S.banks, b => bankBalance(b, asOf));
const invoiceTx = (c, m) => invFor(c, m).txs;
const invoiceTotal = (c, m) => invFor(c, m).total;
const cardFuture = (c, m) => sum(invoices().filter(i => i.c.id === c.id && i.venc.slice(0, 7) > m), i => i.rest);
const cardUsed = (c, asOf = todayISO()) => sum(invoices().filter(i => i.c.id === c.id && i.venc >= asOf), i => i.rest);
const cardAvail = c => c.limite - cardUsed(c);
const cardPct = c => c.limite > 0 ? cardUsed(c) / c.limite * 100 : 0;
function invStatus(i, today = todayISO()) {
  if (i.total > 0 && i.rest === 0) return ["Paga", "good"];
  if (i.paid > 0) return ["Parcialmente paga", "warn"];
  if (today <= closeDateOf(i.c, i.venc.slice(0, 7))) return ["Aberta", ""];
  return today < i.venc ? ["Fechada", "warn"] : today === i.venc ? ["Vence hoje", "warn"] : ["Vencida", "bad"];
}
// Débito automático: no vencimento, paga o que falta da fatura (somente faturas vencendo a partir de quando foi ativado).
function runAutoDebit() {
  const today = todayISO(); let n = 0;
  invoices().forEach(i => {
    if (!i.c.debitoAuto || i.rest <= 0 || i.venc > today || i.venc < (i.c.debitoDesde || today)) return;
    S.payments.push({ id: uid(), cartaoId: i.c.id, venc: i.venc, valor: i.rest, data: i.venc, bancoId: i.c.bancoId, auto: true }); n++;
  });
  if (n) save();
  return n;
}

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
function budgetCarry(catId, m, d = 0) {
  const since = S.budgetRoll[catId], t = S.budgets[catId], pm = shiftYM(m, -1);
  if (!since || !t || pm < since || d >= 12) return 0;
  return Math.max(0, t + budgetCarry(catId, pm, d + 1) - (spendByCat(pm)[catId] || 0));
}
function budgetInfo(catId, m) {
  const base = S.budgets[catId]; if (!base) return null;
  const carry = budgetCarry(catId, m), teto = base + carry;
  const used = spendByCat(m)[catId] || 0, p = used / teto * 100;
  return { teto, base, carry, used, p, state: p >= 100 ? "over" : p >= S.settings.alertas.orcamento ? "near" : "ok" };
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
  return { id: uid(), tipo: r.tipo, desc: r.desc, valor: r.valor, data: date, bancoId: cd ? cd.bancoId : r.bancoId, catId: r.catId || "", subId: r.subId || "", forma: r.tipo === "entrada" ? "" : cd ? "credito" : "pix", cartaoId: cd ? cd.id : "", parcelas: 1, parcela: 1, obs: "Recorrente", tags: [], anexos: [], grupo: "", regraId: r.id };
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
      if (r.reajuste && r.reajuste.pct && +m.slice(5) === r.reajuste.mes && m !== r.desde && r.reajAplic !== m.slice(0, 4)) { r.valor = Math.round(r.valor * (1 + r.reajuste.pct / 100)); r.reajAplic = m.slice(0, 4); }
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
  const pr = pendingRuleTx(m), pend = S.tx.concat(pr), dueIn = t => { const d = dueOf(t); return d && d >= today && d <= eom; };
  const entradas = sum(pend.filter(t => t.tipo === "entrada" && t.data > today && t.data <= eom), t => t.valor);
  const saidas = sum(pend.filter(t => t.tipo === "saida" && !txCard(t) && t.data > today && t.data <= eom), t => t.valor);
  const parcelas = sum(invoices().filter(i => i.venc >= today && i.venc <= eom), i => i.rest) + sum(pr.filter(t => t.tipo === "saida" && dueIn(t)), t => t.valor);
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
  const a = [], today = todayISO(), cfg = S.settings.alertas;
  invoices().forEach(i => { const k = diffDays(today, i.venc); if (i.rest > 0 && k >= 0 && k <= cfg.dias) a.push({ t: "warn", x: `Fatura do <b>${esc(i.c.nome)}</b> vence ${k === 0 ? "hoje" : k === 1 ? "amanhã" : "em " + k + " dias"} (${fmtDate(i.venc)}): ${money(i.rest)}${i.c.debitoAuto ? " — débito automático ativo" : ""}.` }); });
  S.cards.forEach(c => { if (c.limite > 0 && cardPct(c) >= cfg.limite) a.push({ t: cardPct(c) >= 100 ? "bad" : "warn", x: `Cartão <b>${esc(c.nome)}</b> com ${pct(cardPct(c))} do limite usado.` }); });
  S.banks.forEach(b => { const s = bankBalance(b); if (s < 0) a.push({ t: "bad", x: `Saldo negativo em <b>${esc(b.nome)}</b>: ${money(s)}.` }); });
  S.cats.forEach(c => { const b = budgetInfo(c.id, m); if (b && b.state !== "ok") a.push({ t: b.state === "over" ? "bad" : "warn", x: `Orçamento de <b>${esc(c.nome)}</b> ${b.state === "over" ? "estourado" : "perto de estourar"}: ${pct(b.p)} (${money(b.used)} de ${money(b.teto)}).` }); });
  S.bills.filter(b => !b.pago && b.tipo === "saida").forEach(b => { const k = diffDays(today, b.venc); if (k < 0) a.push({ t: "bad", x: `Conta <b>${esc(b.desc)}</b> vencida em ${fmtDate(b.venc)}: ${money(b.valor)}.` }); else if (k <= cfg.dias) a.push({ t: "warn", x: `Conta <b>${esc(b.desc)}</b> vence ${k === 0 ? "hoje" : k === 1 ? "amanhã" : "em " + k + " dias"}: ${money(b.valor)}.` }); });
  S.tagGoals.forEach(g => { const u = tagSpent(g.tag), p = u / g.teto * 100; if (p >= cfg.orcamento) a.push({ t: p >= 100 ? "bad" : "warn", x: `Projeto <b>#${esc(g.tag)}</b> ${p >= 100 ? "estourado" : "perto do limite"}: ${money(u)} de ${money(g.teto)}.` }); });
  const bt = totalBudget(m); if (bt && bt.state !== "ok") a.push({ t: bt.state === "over" ? "bad" : "warn", x: `Orçamento total do mês ${bt.state === "over" ? "estourado" : "perto de estourar"}: ${pct(bt.p)} (${money(bt.used)} de ${money(bt.teto)}).` });
  S.goals.forEach(g => { if (goalInfo(g).reached) a.push({ t: "good", x: `Meta <b>${esc(g.nome)}</b> atingida! 🎉` }); });
  return a;
}

/* ---------- transações: criação, parcelas ---------- */
function buildTx(f, id) {
  const n = Math.max(1, Math.min(36, f.parcelas || 1)), out = [], grupo = n > 1 ? uid() : "";
  const base = Math.floor(f.valor / n), rest = f.valor - base * n;
  for (let i = 0; i < n; i++) out.push({ id: i === 0 && id ? id : uid(), tipo: f.tipo, desc: f.desc, valor: base + (i === 0 ? rest : 0), data: addMonths(f.data, i), bancoId: f.bancoId, catId: f.catId, subId: f.subId, forma: f.forma, cartaoId: f.cartaoId, parcelas: n, parcela: i + 1, obs: f.obs, tags: f.tags || [], anexos: f.anexos || [], grupo, dividido: f.dividido || null, fx: f.fx || null, conf: !!f.conf });
  return out;
}

/* ---------- lançamento a partir de texto (SMS, notificação, compartilhar) ---------- */
const GUESS = [[/ifood|rappi|delivery/, "Delivery"], [/uber|99 ?app|99pop|taxi|cabify/, "Aplicativo de transporte"], [/posto|shell|ipiranga|petrobras|combust/, "Combustível"], [/farm|drog|raia|pacheco/, "Farmácia"], [/mercado livre|mercadolivre/, "Mercado Livre"], [/mercado|super|atacad|assai|carrefour|extra/, "Supermercado"], [/netflix|disney|prime video|hbo|max\b/, "Streaming de vídeo"], [/spotify|deezer|apple music/, "Streaming de música"], [/padaria|panificadora/, "Padaria"], [/restaur|lanchon|pizza|burger|sushi/, "Restaurante"], [/shopee/, "Shopee"], [/amazon/, "Amazon"], [/shein/, "Shein"], [/temu/, "Temu"], [/aliexpress/, "AliExpress"], [/pedagio|sem parar|conectcar/, "Pedágio"], [/estacion/, "Estacionamento"]];
const plain = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function guessFields(desc, tipo) {
  const d = plain(desc); if (!d) return {};
  const rl = (S.catRules || []).find(x => x.tipo === tipo && plain(x.contem) && d.includes(plain(x.contem)) && cat(x.catId)); if (rl) return { catId: rl.catId, subId: rl.subId || "" };
  const same = S.tx.filter(t => t.tipo === tipo && t.catId);
  let prev = [...same].reverse().find(t => plain(t.desc) === d);
  if (prev) return { catId: prev.catId, subId: prev.subId, bancoId: prev.bancoId, forma: prev.forma, cartaoId: prev.cartaoId };
  for (const [re, name] of GUESS) if (re.test(d)) { const s = S.subs.find(x => x.nome === name && (cat(x.catId) || {}).tipo === tipo); if (s) return { catId: s.catId, subId: s.id }; }
  if (d.length >= 4) {
    const m = {}; same.forEach(t => { const p = plain(t.desc); if (p.length >= 4 && (p.includes(d) || d.includes(p))) { const k = t.catId + "|" + t.subId; m[k] = (m[k] || 0) + 1; } });
    const best = Object.entries(m).sort((a, b) => b[1] - a[1])[0];
    if (best) { const [catId, subId] = best[0].split("|"); return { catId, subId }; }
  }
  return {};
}
function parseShared(text) {
  const raw = String(text || "").replace(/\s+/g, " ").trim(), low = plain(raw);
  const mv = raw.match(/R\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:,\d{1,2})?)/i) || raw.match(/(\d{1,3}(?:\.\d{3})*,\d{2})/);
  const valor = mv ? parseMoney(mv[1]) : NaN;
  let data = todayISO(); const md = raw.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (md) { let y = md[3] ? +md[3] : +todayISO().slice(0, 4); if (y < 100) y += 2000; const iso = isoOf(y, pad2(md[2]), pad2(md[1])); if (validDate(iso)) data = iso; }
  const tipo = /(recebeu|recebido|recebi|deposito|credito em conta|salario|estorno|reembolso|transferencia recebida)/.test(low) ? "entrada" : "saida";
  const mp = low.match(/(\d{1,2}) ?x\b/) || low.match(/em (\d{1,2}) parcelas?/), parcelas = mp && +mp[1] >= 2 && +mp[1] <= 36 ? +mp[1] : 1;
  const credito = tipo === "saida" && (parcelas > 1 || /(cartao|credito)/.test(low)) && !/debito/.test(low);
  const forma = tipo === "entrada" ? "" : credito ? "credito" : /pix/.test(low) ? "pix" : /debito/.test(low) ? "debito" : "pix";
  const stop = "(?=\\s+(?:R\\$|no valor|valor|em \\d|às|as \\d|\\d{1,2}\\/|\\d{1,2} ?x\\b)|[.,;]|$)";
  let m = raw.match(new RegExp("compra[^.]*?\\b(?:no|na|em|de)\\s+(?!R\\$|\\d|cart[aã]o|cr[eé]dito|d[eé]bito)([^.,;]+?)" + stop, "i")) || raw.match(new RegExp("\\b(?:para|de|em)\\s+([A-ZÀ-Ú0-9][\\wÀ-ú*&'. -]{2,40}?)" + stop));
  let desc = m ? m[1].trim() : raw.replace(/R\$\s*[\d.,]+/gi, "").replace(/\d{1,2}\/\d{1,2}(\/\d{2,4})?/g, "").trim().slice(0, 40);
  return { tipo, valor, data, desc: desc || "Lançamento", forma, parcelas, ...guessFields(desc, tipo) };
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
function parseCSV(text, delim) {
  const rows = []; let row = [], cur = "", q = false;
  text = text.replace(/^\ufeff/, "");
  if (!delim) { const h = text.split(/\r?\n/)[0] || ""; delim = (h.match(/;/g) || []).length >= (h.match(/,/g) || []).length ? ";" : ","; }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); if (row.some(x => x.trim())) rows.push(row); row = []; cur = ""; }
    else cur += ch;
  }
  row.push(cur); if (row.some(x => x.trim())) rows.push(row);
  return rows;
}
function parseStatement(text) {
  let rows = parseCSV(text), col = { data: 0, desc: 1, valor: 2, tipo: 3 }, head = false;
  if (rows.length) {
    const h = rows[0].map(x => plain(x).trim());
    if (h.some(x => /^data/.test(x))) {
      head = true;
      const f = re => h.findIndex(x => re.test(x));
      col = { data: f(/^data/), desc: f(/descri|lancamento|estabelec|historico|titulo/), valor: f(/^valor/), tipo: f(/^tipo|natureza|d\/c/) };
      if (col.desc < 0) col.desc = h.findIndex((x, i) => i !== col.data && i !== col.valor && i !== col.tipo);
      if (col.valor < 0) col.valor = f(/valor|montante/);
    }
  }
  if (head) rows = rows.slice(1);
  return rows.map((r, i) => {
    const data = parseBRDate(r[col.data] || "") || isoDate(r[col.data]), desc = (r[col.desc] || "").trim(), raw = String(r[col.valor] || "").replace(/R\$|\s/g, "");
    let valor = /,/.test(raw) ? parseMoney(raw) : parseFloat(raw) * 100;
    if (!isNaN(valor) && !/,/.test(raw)) valor = Math.round(valor);
    const tp = col.tipo >= 0 ? plain(r[col.tipo]).trim() : "";
    let tipo = ["entrada", "e", "receita", "credito", "c"].includes(tp) ? "entrada" : ["saida", "s", "despesa", "debito", "d"].includes(tp) ? "saida" : "";
    if (!tipo && !isNaN(valor)) tipo = valor < 0 ? "saida" : (col.tipo < 0 ? "saida" : "");
    let err = "";
    if (!data) err = "data inválida"; else if (!desc) err = "sem descrição"; else if (isNaN(valor)) err = "valor inválido"; else if (!tipo) err = "tipo inválido";
    if (!err) { valor = Math.abs(valor); if (!valor) err = "valor zero"; }
    const mp = desc.match(/parcela\s+(\d{1,2})\s*(?:de|\/)\s*(\d{1,2})/i) || desc.match(/\b(\d{1,2})\/(\d{1,2})\b/);
    const par = mp && +mp[2] >= 2 && +mp[2] <= 36 && +mp[1] >= 1 && +mp[1] <= +mp[2] ? { n: +mp[1], de: +mp[2] } : null;
    return { line: i + 1 + (head ? 1 : 0), data, desc, valor, tipo, err, par };
  });
}
const isoDate = s => { const m = String(s || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})/); return m && validDate(m[0]) ? m[0] : ""; };

/* ---------- duplicidade, desfazer, backups locais, cálculos extras ---------- */
const sameTx = (a, b) => a.tipo === b.tipo && a.valor === b.valor && a.data === b.data && plain(a.desc) === plain(b.desc);
const findDup = (t, skipId) => S.tx.find(x => x.id !== skipId && sameTx(x, t));
let _undo = null;
function snapshot(label) { _undo = { label, data: JSON.stringify(S, (k, v) => k === "settings" ? undefined : v), at: Date.now() }; }
function undoLast() {
  if (!_undo) return; const o = JSON.parse(_undo.data), st = S.settings; _undo = null;
  Object.keys(o).forEach(k => { S[k] = o[k]; }); S.settings = st; save(); render();
}
function totalBudget(m) {
  const teto = S.budgetTotal || 0; if (!teto) return null;
  const used = monthOut(m), p = used / teto * 100, lim = S.settings.alertas.orcamento;
  return { teto, used, p, state: p >= 100 ? "over" : p >= lim ? "near" : "ok" };
}
function avgSpend(catId, m, n = 3) { let t = 0; for (let i = 1; i <= n; i++) t += spendByCat(shiftYM(m, -i))[catId] || 0; return Math.round(t / n); }
function avgOut(m, n = 3) { let t = 0; for (let i = 1; i <= n; i++) t += monthOut(shiftYM(m, -i)); return Math.round(t / n); }
function upcomingInstallments(m, n = 12) {
  const out = []; for (let i = 0; i < n; i++) out.push({ m: shiftYM(m, i), total: 0, byCard: {} });
  invoices().forEach(inv => { const k = out.find(o => o.m === inv.venc.slice(0, 7)); if (k && inv.rest > 0) { k.total += inv.rest; k.byCard[inv.c.id] = (k.byCard[inv.c.id] || 0) + inv.rest; } });
  return out;
}
const tagSpent = tag => sum(S.tx.filter(t => t.tipo === "saida" && (t.tags || []).includes(tag)), t => t.valor);
/* contas a pagar/receber */
function billPay(id, data, bancoId) {
  const b = S.bills.find(x => x.id === id); if (!b || b.pago) return;
  const c = cat(b.catId), tx = buildTx({ tipo: b.tipo, desc: b.desc, valor: b.valor, data, bancoId, catId: b.catId, subId: b.subId, forma: b.tipo === "saida" ? "pix" : "", cartaoId: "", parcelas: 1, obs: "Conta " + (b.tipo === "saida" ? "paga" : "recebida"), tags: [], anexos: [] });
  S.tx.push(...tx); b.pago = true; b.dataPago = data; b.txId = tx[0].id;
}
/* patrimônio e dívidas */
function netWorth() {
  const banks = totalBalance(), invs = sum(S.invs, invBalance), assets = sum(S.assets, a => a.valor), debts = sum(S.debts, d => debtInfo(d).saldo);
  const eom = lastDay(todayISO().slice(0, 7)), cards = sum(invoices().filter(i => i.rest > 0 && i.venc <= eom), i => i.rest);
  return { banks, invs, assets, debts, cards, total: banks + invs + assets - debts - cards };
}
function recordNetWorth() { const m = todayISO().slice(0, 7), t = netWorth().total; if (S.nwHist[m] !== t) { S.nwHist[m] = t; save(false); } }
function debtPmt(d) { const i = d.taxa / 100; return i ? Math.round(d.principal * i / (1 - Math.pow(1 + i, -d.parcelas))) : Math.round(d.principal / d.parcelas); }
function debtSchedule(d) {
  const i = d.taxa / 100, pm = debtPmt(d), out = []; let bal = d.principal;
  for (let k = 1; k <= d.parcelas; k++) {
    const j = Math.round(bal * i), last = k === d.parcelas, am = last ? bal : pm - j, pay = last ? bal + j : pm;
    bal -= am; out.push({ k, data: addMonths(d.inicio, k - 1), pay, juros: j, am, saldo: bal });
  }
  return out;
}
function debtInfo(d) {
  const sc = debtSchedule(d), pagas = Math.min(d.pagas || 0, d.parcelas), saldo = pagas ? sc[pagas - 1].saldo : d.principal;
  return { sc, pagas, saldo, pmt: debtPmt(d), restante: sum(sc.slice(pagas), x => x.pay) };
}
// Quitação parcial: paga "extra" agora e mantém a parcela, reduzindo o prazo.
function debtEarly(d, extra) {
  const info = debtInfo(d), i = d.taxa / 100; let bal = info.saldo - extra, total = extra, n = 0;
  if (bal <= 0) return { n: 0, total: info.saldo, eco: info.restante - info.saldo };
  if (i && bal * i >= info.pmt) return null;
  while (bal > 0 && n < 600) { const j = Math.round(bal * i), pay = Math.min(info.pmt, bal + j); bal = bal + j - pay; total += pay; n++; }
  return { n, total, eco: info.restante - total };
}
/* fluxo de caixa projetado por dia */
function cashflow(n = 30) {
  const today = todayISO(), ev = {}, add = (d, v) => { if (d < today) d = today; ev[d] = (ev[d] || 0) + v; };
  S.bills.filter(b => !b.pago).forEach(b => add(b.venc, b.tipo === "entrada" ? b.valor : -b.valor));
  const m0 = today.slice(0, 7), end = addDays(today, n);
  S.rules.filter(r => r.ativa && !r.cartaoId).forEach(r => [m0, shiftYM(m0, 1)].forEach(m => { const d = ruleDate(r, m); if (m >= r.desde && d > today && !(r.gerados || []).includes(m)) add(d, r.tipo === "entrada" ? r.valor : -r.valor); }));
  invoices().filter(i => i.rest > 0).forEach(i => add(i.venc, -i.rest));
  let bal = totalBalance(), min = bal; const out = [];
  for (let k = 0; k <= n; k++) { const d = addDays(today, k); bal += ev[d] || 0; min = Math.min(min, bal); out.push({ d, saldo: bal, mov: ev[d] || 0 }); }
  return { days: out, min, end };
}
const FX = { USD: "Dólar (US$)", EUR: "Euro (€)", GBP: "Libra (£)", ARS: "Peso argentino", CLP: "Peso chileno", PYG: "Guarani" };
const fxFmt = x => x && x.moeda ? `${x.moeda} ${centsToInput(x.valor)}` : "";
const BK = "novafin.bk.";
function localBackups() { const k = []; for (let i = 0; i < localStorage.length; i++) { const x = localStorage.key(i); if (x && x.startsWith(BK)) k.push(x.slice(BK.length)); } return k.sort().reverse(); }
function dailyBackup() {
  const d = todayISO(); if (localStorage.getItem(BK + d)) return;
  const data = JSON.stringify(S, (k, v) => k === "settings" ? { ...S.settings, pin: null, drive: null } : v);
  const put = () => localStorage.setItem(BK + d, data);
  try { put(); } catch (e) { localBackups().slice(2).forEach(x => localStorage.removeItem(BK + x)); try { put(); } catch (e2) { return; } }
  localBackups().slice(7).forEach(x => localStorage.removeItem(BK + x));
}
function restoreLocalBackup(d) {
  const raw = localStorage.getItem(BK + d); if (!raw) return; snapshot("restaurar backup");
  const o = normalize(JSON.parse(raw)), st = S.settings; Object.keys(o).forEach(k => { S[k] = o[k]; }); S.settings = st; save(); render();
}

/* ---------- resumo semanal (padrão: segunda ~09:49, America/Sao_Paulo = UTC-3) ---------- */
const DOWS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const wkCfg = () => { const w = S.settings.weekly, [h, m] = (w.hora || "09:49").split(":").map(Number); return { dow: w.dow, h: h || 0, m: m || 0 }; };
// Data (AAAA-MM-DD, relógio de Brasília) do último disparo semanal já ocorrido.
function lastMondayKey(now = new Date()) {
  const { dow, h, m } = wkCfg(), b = new Date(now.getTime() - 3 * 36e5); // relógio de Brasília lido via getUTC*
  let d = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate()));
  d = new Date(d.getTime() - ((d.getUTCDay() - dow + 7) % 7) * 864e5);
  const before = b.getUTCDay() === dow && (b.getUTCHours() * 60 + b.getUTCMinutes()) < h * 60 + m;
  if (before) d = new Date(d.getTime() - 7 * 864e5);
  return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
}
function nextMondays(n, now = new Date()) {
  const { h, m } = wkCfg(), out = [], key = lastMondayKey(now);
  for (let i = 1; out.length < n; i++) { const [y, mo, d] = addDays(key, 7 * i).split("-").map(Number), at = new Date(Date.UTC(y, mo - 1, d, h + 3, m)); if (at > now) out.push(at); }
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

async function scheduleInvoiceNotifications() {
  const LN = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
  if (!LN) return;
  try {
    const p = await LN.checkPermissions(); if (p.display !== "granted") return;
    const pend = await LN.getPending(); const old = (pend.notifications || []).filter(n => n.id >= 10000);
    if (old.length) await LN.cancel({ notifications: old.map(n => ({ id: n.id })) });
    const today = todayISO(), dias = S.settings.alertas.dias, list = [];
    invoices().filter(i => i.rest > 0 && i.venc >= today && diffDays(today, i.venc) <= 40).forEach((i, k) => {
      [[addDays(i.venc, -dias), `vence em ${dias} dias`], [i.venc, "vence hoje"]].forEach(([d, txt], j) => {
        const at = new Date(d + "T09:00:00"); if (at <= new Date()) return;
        list.push({ id: 10000 + k * 2 + j, title: "NOVA FIN — Fatura", body: `Fatura do ${i.c.nome} ${txt}: ${money(i.rest)}${i.c.debitoAuto ? " (débito automático)" : ""}.`, schedule: { at, allowWhileIdle: true } });
      });
    });
    if (list.length) await LN.schedule({ notifications: list });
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

async function scheduleDailyReminder() {
  const LN = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
  if (!LN) return;
  try {
    const ids = Array.from({ length: 7 }, (_, i) => 9100 + i);
    await LN.cancel({ notifications: ids.map(id => ({ id })) });
    const c = S.settings.daily; if (!c || !c.on) return;
    let p = await LN.checkPermissions(); if (p.display !== "granted") p = await LN.requestPermissions();
    if (p.display !== "granted") return;
    const [h, m] = (c.hora || "20:00").split(":").map(Number), list = [];
    for (let i = 0; i < 7; i++) { const at = new Date(); at.setDate(at.getDate() + i); at.setHours(h || 0, m || 0, 0, 0); if (at > new Date()) list.push({ id: ids[i], title: "NOVA FIN", body: "Já lançou seus gastos de hoje?", schedule: { at, allowWhileIdle: true } }); }
    if (list.length) await LN.schedule({ notifications: list });
  } catch (e) { /* opcional */ }
}
