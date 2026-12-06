"use strict";
/* ===== UI: demais abas, privacidade e inicialização ===== */

/* ---------- BANCOS ---------- */
VIEWS.bancos = function () {
  return `<h2>Bancos</h2><div class="row wrap"><button onclick="bankForm()">+ Novo banco</button><button class="alt" onclick="transferForm()">⇄ Transferir entre bancos</button></div>
  ${S.banks.map(b => `<section class="card"><div class="li"><span><i class="dot lg" style="background:${b.cor}"></i><b>${esc(b.nome)}</b><br><small class="mu">Saldo inicial ${money(b.saldoInicial)}</small></span><b class="num ${bankBalance(b) >= 0 ? "" : "neg"}">${money(bankBalance(b))}</b></div><div class="row end wrap"><button onclick="openExtrato('bank','${b.id}')">▤ Extrato</button><button class="ghost" onclick="bankForm('${b.id}')">✎ Editar</button><button class="ghost" onclick="delBank('${b.id}')">🗑 Excluir</button></div></section>`).join("") || empty("Nenhum banco cadastrado. Crie o primeiro para começar.")}`;
};
function bankForm(id) {
  const b = id ? bank(id) : { nome: "", cor: COLORS[0], saldoInicial: 0 };
  openModal(`<h3>${id ? "Editar" : "Novo"} banco</h3><div class="form">${fld("Nome", `<input id="f_nome" value="${esc(b.nome)}" maxlength="40">`, "full")}${fld("Saldo inicial (R$)", `<input id="f_saldo" inputmode="decimal" value="${centsToInput(b.saldoInicial)}">`)}${fld("Cor", colorOpts(b.cor), "full")}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveBank('${id || ""}')">Salvar</button></div>`);
}
function saveBank(id) {
  const nome = v("f_nome"), saldo = v("f_saldo") === "" ? 0 : parseMoney(v("f_saldo"));
  if (!nome) return showErr("Informe o nome do banco."); if (isNaN(saldo)) return showErr("Saldo inicial inválido.");
  if (id) Object.assign(bank(id), { nome, saldoInicial: saldo, cor: colorVal() }); else S.banks.push({ id: uid(), nome, cor: colorVal(), saldoInicial: saldo });
  save(); closeModal(); render();
}
function delBank(id) {
  const cs = S.cards.filter(c => c.bancoId === id).length, ts = S.tx.filter(t => t.bancoId === id || txBank(t) === id).length, rs = S.rules.filter(r => r.bancoId === id).length, tf = S.transfers.filter(x => x.de === id || x.para === id).length + S.payments.filter(x => x.bancoId === id).length;
  if (cs || ts || rs || tf) return info("Não é possível excluir", `Este banco tem ${[cs && cs + " cartão(ões)", ts && ts + " transação(ões)", rs && rs + " regra(s) recorrente(s)", tf && tf + " transferência(s)/pagamento(s) de fatura"].filter(Boolean).join(", ")} vinculado(s). Remova ou mova esses itens antes de excluir o banco.`);
  confirmBox(`Excluir o banco <b>${esc(bank(id).nome)}</b>?`, () => { S.banks = S.banks.filter(b => b.id !== id); save(); render(); });
}

/* ---------- CARTÕES ---------- */
VIEWS.cartoes = function () {
  const m = month;
  return `<h2>Cartões</h2><div class="row"><button onclick="cardForm()">+ Novo cartão</button></div>
  ${S.cards.map(c => { const used = cardUsed(c), p = cardPct(c), av = cardAvail(c), b = bank(c.bancoId), iv = invFor(c, m), st = invStatus(iv); return `<section class="card" style="border-color:${c.cor}55"><div class="li"><span><i class="dot lg" style="background:${c.cor}"></i><b>${esc(c.nome)}</b> <small class="mu">${esc(c.bandeira)} · ${esc(b ? b.nome : "—")}</small><br><small class="mu">Fecha dia ${c.fechamento} · vence dia ${c.vencimento}${c.debitoAuto ? " · débito automático" : ""}</small></span><b class="num">${money(c.limite)}</b></div>
  ${bar(p, p >= 100 ? "#f87171" : p >= 80 ? "#fbbf24" : c.cor)}
  <div class="stats"><div><small>Fatura de ${ymLabel(m)}</small><b>${money(iv.total)}</b><em class="tag ${st[1]}">${st[0]}</em></div><div><small>Parcelas futuras</small><b>${money(cardFuture(c, m))}</b></div><div><small>Limite usado</small><b>${pct(p, 1)}</b></div><div><small>Limite disponível</small><b class="${av < 0 ? "neg" : "pos"}">${money(av)}</b></div></div>
  <small class="mu">Limite usado = ${money(used)} em faturas ainda não pagas (inclui parcelas futuras).</small>
  <div class="row end wrap"><button onclick="openFatura('${c.id}')">🧾 Fatura</button><button onclick="openExtrato('card','${c.id}')">▤ Extrato</button><button class="ghost" onclick="cardForm('${c.id}')">✎ Editar</button><button class="ghost" onclick="delCard('${c.id}')">🗑 Excluir</button></div></section>`; }).join("") || empty("Nenhum cartão cadastrado.")}`;
};
function cardForm(id) {
  if (!S.banks.length) return info("Cadastre um banco", "Todo cartão precisa estar vinculado a um banco. Crie um banco primeiro.");
  const c = id ? card(id) : { nome: "", bancoId: S.banks[0].id, bandeira: "Visa", limite: "", fechamento: 5, vencimento: 12, cor: COLORS[2] };
  openModal(`<h3>${id ? "Editar" : "Novo"} cartão</h3><div class="form">${fld("Nome", `<input id="f_nome" value="${esc(c.nome)}" maxlength="40">`, "full")}${fld("Banco", `<select id="f_banco">${bankOpts(c.bancoId)}</select>`)}${fld("Bandeira", `<select id="f_band">${opts(BRANDS.map(x => [x, x]), c.bandeira)}</select>`)}${fld("Limite máximo (R$)", `<input id="f_lim" inputmode="decimal" value="${c.limite === "" ? "" : centsToInput(c.limite)}">`)}${fld("Dia de fechamento", `<input id="f_fech" type="number" min="1" max="31" value="${c.fechamento}">`)}${fld("Dia de vencimento", `<input id="f_venc" type="number" min="1" max="31" value="${c.vencimento}">`)}${fld("Faturas em aberto a partir de", `<input id="f_desde" type="month" value="${c.desde || todayISO().slice(0, 7)}">`, "full")}${fld("Cor", colorOpts(c.cor), "full")}<label class="chk full"><input type="checkbox" id="f_deb"${c.debitoAuto ? " checked" : ""}> Débito automático: pagar a fatura no vencimento, saindo do banco do cartão</label></div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveCard('${id || ""}')">Salvar</button></div>`);
}
function saveCard(id) {
  const lim = parseMoney(v("f_lim")), f = parseInt(v("f_fech"), 10), d = parseInt(v("f_venc"), 10);
  if (!v("f_nome")) return showErr("Informe o nome do cartão."); if (!bank(v("f_banco"))) return showErr("Selecione o banco.");
  if (!(lim > 0)) return showErr("Informe um limite maior que zero."); if (!(f >= 1 && f <= 31 && d >= 1 && d <= 31)) return showErr("Dias de fechamento e vencimento devem estar entre 1 e 31.");
  const o = { nome: v("f_nome"), bancoId: v("f_banco"), bandeira: v("f_band"), limite: lim, fechamento: f, vencimento: d, cor: colorVal(), debitoAuto: $("#f_deb").checked, desde: v("f_desde") || todayISO().slice(0, 7) };
  const was = id && card(id).debitoAuto; o.debitoDesde = o.debitoAuto ? (was ? card(id).debitoDesde : todayISO()) : "";
  if (id) Object.assign(card(id), o); else S.cards.push({ id: uid(), ...o });
  runAutoDebit(); save(); closeModal(); render();
}
function delCard(id) {
  const ts = S.tx.filter(t => t.cartaoId === id).length, rs = S.rules.filter(r => r.cartaoId === id).length;
  if (ts || rs) return info("Não é possível excluir", `Este cartão tem ${[ts && ts + " transação(ões)", rs && rs + " regra(s) recorrente(s)"].filter(Boolean).join(" e ")} vinculada(s).`);
  confirmBox(`Excluir o cartão <b>${esc(card(id).nome)}</b>?`, () => { S.cards = S.cards.filter(c => c.id !== id); S.payments = S.payments.filter(x => x.cartaoId !== id); save(); render(); });
}

/* ---------- FATURA DO CARTÃO ---------- */
let FT = { cardId: "" };
function openFatura(cid) { FT.cardId = cid; go("fatura"); }
// Erro de saldo se tirar `valor` do banco na data (e hoje) deixaria a conta negativa.
function spendError(bancoId, valor, data) {
  const b = bank(bancoId), low = Math.min(bankBalance(b, data), bankBalance(b, todayISO()));
  return low < valor ? `Saldo insuficiente em ${b.nome}: ${money(Math.max(0, low))} disponível. Transfira dinheiro para esse banco antes.` : "";
}
function invChart(c) {
  const cur = todayISO().slice(0, 7), all = invoices().filter(x => x.c.id === c.id).map(x => x.venc.slice(0, 7)).sort();
  let a = shiftYM(cur, -5), z = shiftYM(cur, 6);
  if (all.length) { if (all[0] < a) a = all[0]; if (all[all.length - 1] > z) z = all[all.length - 1]; }
  const ms = []; for (let m = a; m <= z; m = shiftYM(m, 1)) ms.push(m);
  const items = ms.map(m => ({ m, i: invFor(c, m) })), mx = Math.max(1, ...items.map(x => x.i.total));
  return `<div class="fbar">${items.map(({ m, i }) => {
    const col = i.total > 0 && i.rest === 0 ? "#34d399" : m === cur ? "#0ea5e9" : m < cur ? "#fbbf24" : "#64748b", h = Math.max(i.total ? 4 : 2, Math.round(i.total / mx * 110));
    return `<div class="fb${m === month ? " sel" : ""}" onclick="month='${m}';render()"><small>${i.total ? moneyShort(i.total) : "—"}</small><i style="height:${h}px;background:${col}"></i><span>${MONTHS[+m.slice(5) - 1].slice(0, 3).toLowerCase()}/${m.slice(2, 4)}</span></div>`;
  }).join("")}</div><div class="fleg"><span><i style="background:#34d399"></i>Paga</span><span><i style="background:#0ea5e9"></i>Atual</span><span><i style="background:#fbbf24"></i>Anterior em aberto</span><span><i style="background:#64748b"></i>Futura</span></div>`;
}
VIEWS.fatura = function () {
  const c = card(FT.cardId); if (!c) { page = "cartoes"; return VIEWS.cartoes(); }
  const i = invFor(c, month), [st, cls] = invStatus(i), txs = [...i.txs].sort((a, b) => b.data.localeCompare(a.data));
  return `<h2>Fatura — ${esc(c.nome)}</h2><div class="row wrap"><button class="ghost" onclick="go('cartoes')">← Voltar</button><button class="ghost" onclick="openExtrato('card','${c.id}')">▤ Extrato do cartão</button></div>
  <section class="card">${invChart(c)}<small class="mu">Deslize para os lados e toque em um mês (ou use as setas do topo) para ver a fatura.</small></section>
  <section class="card" style="border-color:${c.cor}55"><div class="li"><span><b>Vence em ${fmtDate(i.venc)}</b> <em class="tag ${cls}">${st}</em><br><small class="mu">Fecha em ${fmtDate(closeDateOf(c, month))} · ${esc((bank(c.bancoId) || {}).nome || "")}</small></span><b class="num">${money(i.total)}</b></div>
  <div class="stats"><div><small>Total da fatura</small><b>${money(i.total)}</b></div><div><small>Pago</small><b class="pos">${money(i.paid)}</b></div><div><small>Falta pagar</small><b class="${i.rest ? "neg" : ""}">${money(i.rest)}</b></div></div>
  <div class="row wrap">${i.rest > 0 ? `<button onclick="payForm('${c.id}','${i.venc}')">Pagar fatura</button>` : ""}<button class="ghost" onclick="toggleAuto('${c.id}')">Débito automático: ${c.debitoAuto ? "ATIVO — desativar" : "desativado — ativar"}</button></div>
  ${c.debitoAuto ? `<small class="mu">No vencimento o que faltar da fatura é debitado do banco ${esc((bank(c.bancoId) || {}).nome || "")}.</small>` : ""}
  <h4>Conferir com a fatura do banco</h4>${reconcile(c, i)}
  ${i.pays.length ? `<h4>Pagamentos</h4>${i.pays.map(payRow).join("")}` : ""}</section>
  <section class="card"><h3>Compras desta fatura (${txs.length})</h3>${txs.map(txRow).join("") || empty("Nenhuma compra nesta fatura.")}</section>`;
};
function toggleAuto(cid) {
  const c = card(cid);
  if (c.debitoAuto) { c.debitoAuto = false; c.debitoDesde = ""; save(); render(); return toast("Débito automático desativado."); }
  confirmBox(`Ativar débito automático em <b>${esc(c.nome)}</b>? No vencimento de cada fatura (a partir de hoje) o valor que faltar será debitado do banco ${esc((bank(c.bancoId) || {}).nome)}.`, () => { c.debitoAuto = true; c.debitoDesde = todayISO(); runAutoDebit(); save(); render(); toast("Débito automático ativado."); }, "Ativar");
}
function payForm(cid, venc) {
  const c = card(cid), i = invoices().find(x => x.c.id === cid && x.venc === venc);
  openModal(`<h3>Pagar fatura — ${esc(c.nome)}</h3><p class="mu">Vence em ${fmtDate(venc)}. Falta pagar ${money(i.rest)}.</p><div class="form">${fld("Valor (R$)", `<input id="f_valor" inputmode="decimal" value="${centsToInput(i.rest)}">`)}${fld("Data do pagamento", `<input id="f_data" type="date" value="${todayISO()}">`)}${fld("Pagar com o banco", `<select id="f_banco">${bankOpts(c.bancoId)}</select>`, "full")}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="savePay('${cid}','${venc}')">Pagar</button></div>`);
}
function savePay(cid, venc) {
  const i = invoices().find(x => x.c.id === cid && x.venc === venc), valor = parseMoney(v("f_valor")), data = v("f_data"), bancoId = v("f_banco");
  if (!(valor > 0)) return showErr("Informe um valor maior que zero."); if (valor > i.rest) return showErr("O valor é maior do que falta pagar na fatura (" + money(i.rest) + ").");
  if (!validDate(data)) return showErr("Informe uma data válida."); if (!bank(bancoId)) return showErr("Selecione o banco.");
  const e = spendError(bancoId, valor, data); if (e) return showErr(e);
  S.payments.push({ id: uid(), cartaoId: cid, venc, valor, data, bancoId, auto: false }); save(); closeModal(); toast("Pagamento registrado."); render();
}
function delPay(id) { confirmBox("Excluir este pagamento de fatura? O valor volta para o banco e a fatura fica em aberto.", () => { S.payments = S.payments.filter(x => x.id !== id); save(); render(); }); }
const payRow = p => { const c = card(p.cartaoId), b = bank(p.bancoId); return `<div class="tx"><i class="dot" style="background:${c ? c.cor : "#94a3b8"}"></i><div class="tm"><b>Pagamento de fatura — ${esc(c ? c.nome : "cartão")}</b><small>${esc(b ? b.nome : "")} · pago em ${fmtDate(p.data)} · vencimento ${fmtDate(p.venc)}${p.auto ? " · débito automático" : ""}</small></div><div class="ta neg">−${money(p.valor)}</div><div class="acts"><button class="ic" title="Excluir" onclick="delPay('${p.id}')">🗑</button></div></div>`; };

/* ---------- TRANSFERÊNCIA ENTRE BANCOS ---------- */
function transferForm(id) {
  if (S.banks.length < 2) return info("Dois bancos necessários", "Cadastre ao menos dois bancos para transferir entre eles.");
  const x = id ? S.transfers.find(t => t.id === id) : { de: S.banks[0].id, para: S.banks[1].id, valor: "", data: todayISO(), obs: "" };
  openModal(`<h3>${id ? "Editar" : "Nova"} transferência</h3><div class="form">${fld("De", `<select id="f_de">${bankOpts(x.de)}</select>`)}${fld("Para", `<select id="f_para">${bankOpts(x.para)}</select>`)}${fld("Valor (R$)", `<input id="f_valor" inputmode="decimal" placeholder="0,00" value="${x.valor === "" ? "" : centsToInput(x.valor)}">`)}${fld("Data", `<input id="f_data" type="date" value="${x.data}">`)}${fld("Observação", `<input id="f_obs" maxlength="120" value="${esc(x.obs)}">`, "full")}</div><p class="mu">Transferências não contam como entrada nem saída: só movem o saldo entre os bancos.</p><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveTransfer('${id || ""}')">Salvar</button></div>`);
}
function saveTransfer(id) {
  const de = v("f_de"), para = v("f_para"), valor = parseMoney(v("f_valor")), data = v("f_data"), obs = v("f_obs");
  if (!bank(de) || !bank(para)) return showErr("Selecione os bancos."); if (de === para) return showErr("Escolha bancos diferentes na origem e no destino.");
  if (!(valor > 0)) return showErr("Informe um valor maior que zero."); if (!validDate(data)) return showErr("Informe uma data válida.");
  const prev = S.transfers.slice();
  S.transfers = S.transfers.filter(t => t.id !== id);
  const e = spendError(de, valor, data); if (e) { S.transfers = prev; return showErr(e); }
  const rec = { id: id || uid(), de, para, valor, data, obs }; S.transfers.push(rec);
  save(); closeModal(); toast("Transferência salva."); render();
}
function delTransfer(id) {
  const x = S.transfers.find(t => t.id === id), rest = S.transfers.filter(t => t.id !== id);
  const prev = S.transfers; S.transfers = rest; const neg = [x.para].filter(b => Math.min(bankBalance(bank(b), x.data), bankBalance(bank(b), todayISO())) < 0).map(b => bank(b).nome); S.transfers = prev;
  if (neg.length) return info("Não é possível excluir", `Excluir esta transferência deixaria o saldo de ${esc(neg.join(", "))} negativo. Ajuste os lançamentos posteriores primeiro.`);
  confirmBox(`Excluir a transferência de <b>${money(x.valor)}</b> (${esc(bank(x.de).nome)} → ${esc(bank(x.para).nome)})?`, () => { S.transfers = S.transfers.filter(t => t.id !== id); save(); render(); });
}
const trRow = (x, bid) => { const out = x.de === bid; return `<div class="tx"><i class="dot" style="background:var(--cy)"></i><div class="tm"><b>Transferência ${esc(bank(x.de).nome)} → ${esc(bank(x.para).nome)}</b><small>${fmtDate(x.data)}</small>${x.obs ? `<small class="mu">${esc(x.obs)}</small>` : ""}</div><div class="ta ${out ? "neg" : "pos"}">${out ? "−" : "+"}${money(x.valor)}</div><div class="acts"><button class="ic" title="Editar" onclick="transferForm('${x.id}')">✎</button><button class="ic" title="Excluir" onclick="delTransfer('${x.id}')">🗑</button></div></div>`; };
const pendRow = i => { const past = i.venc < todayISO(); return `<div class="tx"><i class="dot" style="background:${i.c.cor}"></i><div class="tm"><b>Fatura ${esc(i.c.nome)} (${past ? "venceu" : "vence"} ${fmtDate(i.venc)})</b><small>${past ? "Já vencida — considerada paga (debitada do saldo no vencimento)" : "Prevista — será debitada do saldo no vencimento"}</small></div><div class="ta neg">−${money(i.rest)}</div>${past ? "" : `<div class="acts"><button class="ic" title="Registrar pagamento" onclick="payForm('${i.c.id}','${i.venc}')">✔</button></div>`}</div>`; };

/* ---------- EXTRATO (cartão / banco) ---------- */
const EX = { kind: "card", id: "", sort: "data", dir: "desc", scope: "all" };
function openExtrato(kind, id) { Object.assign(EX, { kind, id, sort: "data", dir: "desc", scope: "all" }); go("extrato"); }
function exSet(k, val) { EX[k] = val; render(); }
// Itens do extrato: { data, valor (com sinal), cat, parc, html }
function exItems() {
  const tx = t => ({ data: t.data, valor: t.tipo === "entrada" ? t.valor : -t.valor, cat: catName(t.catId).toLowerCase(), parc: t.parcelas * 100 + t.parcela, html: txRow(t) });
  if (EX.kind === "card") { const c = card(EX.id); return S.tx.filter(t => t.cartaoId === EX.id && t.forma === "credito").map(t => ({ ...tx(t), ym: invoiceDue(c, t.data).slice(0, 7) })).concat(S.payments.filter(p => p.cartaoId === EX.id).map(p => ({ data: p.data, ym: (p.venc || p.data).slice(0, 7), valor: p.valor, cat: "pagamento de fatura", parc: 0, html: payRow(p) }))); }
  return ledger(bank(EX.id)).map(e => e.k === "tx" ? tx(e.t) : e.k === "tr" ? { data: e.x.data, valor: e.v, cat: "transferência", parc: 0, html: trRow(e.x, EX.id) } : e.k === "pay" ? { data: e.p.data, valor: e.v, cat: "pagamento de fatura", parc: 0, html: payRow(e.p) } : { data: e.data, valor: e.v, cat: "fatura de cartão", parc: 0, html: pendRow(e.i) });
}
function exList() {
  let l = exItems();
  if (EX.scope === "month") l = l.filter(t => (t.ym || t.data.slice(0, 7)) === month);
  const k = { data: t => t.data, valor: t => Math.abs(t.valor), categoria: t => t.cat, parcelas: t => t.parc }[EX.sort], m = EX.dir === "asc" ? 1 : -1;
  return l.sort((a, b) => { const x = k(a), y = k(b); return (x < y ? -1 : x > y ? 1 : a.data.localeCompare(b.data)) * m; });
}
VIEWS.extrato = function () {
  const item = EX.kind === "card" ? card(EX.id) : bank(EX.id);
  if (!item) { page = EX.kind === "card" ? "cartoes" : "bancos"; return VIEWS[page](); }
  const l = exList(), pos = sum(l.filter(t => t.valor > 0), t => t.valor), neg = -sum(l.filter(t => t.valor < 0), t => t.valor);
  return `<h2>Extrato — ${esc(item.nome)}</h2><div class="row wrap"><button class="ghost" onclick="go('${EX.kind === "card" ? "cartoes" : "bancos"}')">← Voltar</button>${EX.kind === "card" ? nextPayBtn(item) : ""}</div>
  <section class="card"><div class="filters">
    <label class="fld"><span>Ordenar por</span><select onchange="exSet('sort',this.value)">${opts([["data", "Data"], ["categoria", "Categoria"], ["valor", "Valor"], ["parcelas", "Parcelas"]], EX.sort)}</select></label>
    <label class="fld"><span>Ordem</span><select onchange="exSet('dir',this.value)">${opts([["desc", "Maior → menor / mais recente"], ["asc", "Menor → maior / mais antigo"]], EX.dir)}</select></label>
    <label class="fld"><span>Período</span><select onchange="exSet('scope',this.value)">${opts([["all", "Tudo"], ["month", (EX.kind === "card" ? "Fatura de " : "Mês selecionado — ") + ymLabel(month)]], EX.scope)}</select></label>
  </div>
  <div class="li tot"><span>${l.length} ${l.length === 1 ? "lançamento" : "lançamentos"}</span><b>${EX.kind === "card" ? "Compras " + money(neg) + " · Pagamentos " + money(pos) : "Entradas " + money(pos) + " · Saídas " + money(neg)}</b></div>
  ${l.map(t => t.html).join("") || empty("Nenhum lançamento.")}</section>`;
};

/* ---------- INVESTIMENTOS ---------- */
VIEWS.investimentos = function () {
  return `<h2>Investimentos</h2><p class="mu">Poupanças ficam separadas das contas: o saldo delas não entra no saldo dos bancos.</p>
  <div class="row"><button onclick="invForm()">+ Nova poupança</button></div>
  <div class="kpis"><div class="kpi"><small>Total em poupanças</small><b class="num">${money(sum(S.invs, invBalance))}</b></div></div>
  ${S.invs.map(i => { const g = goal(i.objetivoId); return `<section class="card"><div class="li"><span><b>${esc(i.nome)}</b><br><small class="mu">${g ? "Objetivo: " + esc(g.nome) : "Sem objetivo vinculado"}</small></span><b class="num">${money(invBalance(i))}</b></div><div class="row wrap"><button onclick="moveForm('${i.id}','deposito')">+ Depósito</button><button class="alt" onclick="moveForm('${i.id}','saque')">− Saque</button><button class="ghost" onclick="hist('${i.id}')">Histórico</button><button class="ghost" onclick="invForm('${i.id}')">✎</button><button class="ghost" onclick="delInv('${i.id}')">🗑</button></div></section>`; }).join("") || empty("Nenhuma poupança cadastrada.")}`;
};
function invForm(id) {
  const i = id ? inv(id) : { nome: "", objetivoId: "" };
  openModal(`<h3>${id ? "Editar" : "Nova"} poupança</h3><div class="form">${fld("Nome", `<input id="f_nome" value="${esc(i.nome)}" maxlength="40">`, "full")}${fld("Objetivo vinculado (opcional)", `<select id="f_obj">${opts(S.goals.map(g => [g.id, g.nome]), i.objetivoId, "Nenhum")}</select>`, "full")}${id ? "" : fld("Saldo inicial (opcional, R$)", `<input id="f_saldo" inputmode="decimal" placeholder="0,00">`, "full")}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveInv('${id || ""}')">Salvar</button></div>`);
}
function saveInv(id) {
  if (!v("f_nome")) return showErr("Informe o nome.");
  if (id) Object.assign(inv(id), { nome: v("f_nome"), objetivoId: v("f_obj") });
  else {
    const s = v("f_saldo") === "" ? 0 : parseMoney(v("f_saldo")); if (isNaN(s) || s < 0) return showErr("Saldo inicial inválido.");
    const n = { id: uid(), nome: v("f_nome"), objetivoId: v("f_obj") }; S.invs.push(n);
    if (s > 0) S.moves.push({ id: uid(), invId: n.id, tipo: "deposito", valor: s, data: todayISO() });
  }
  save(); closeModal(); render();
}
function delInv(id) { confirmBox(`Excluir a poupança <b>${esc(inv(id).nome)}</b> e seu histórico?`, () => { S.invs = S.invs.filter(i => i.id !== id); S.moves = S.moves.filter(m => m.invId !== id); save(); render(); }); }
function moveForm(id, tipo) {
  openModal(`<h3>${tipo === "deposito" ? "Depósito" : "Saque"} — ${esc(inv(id).nome)}</h3><div class="form">${fld("Valor (R$)", `<input id="f_valor" inputmode="decimal" placeholder="0,00">`)}${fld("Data", `<input id="f_data" type="date" value="${todayISO()}">`)}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveMove('${id}','${tipo}')">Salvar</button></div>`);
}
function saveMove(id, tipo) {
  const valor = parseMoney(v("f_valor")), data = v("f_data");
  if (!(valor > 0)) return showErr("Informe um valor maior que zero."); if (!validDate(data)) return showErr("Informe uma data válida.");
  if (tipo === "saque" && valor > invBalance(inv(id))) return showErr("Saque maior que o saldo da poupança.");
  S.moves.push({ id: uid(), invId: id, tipo, valor, data }); save(); closeModal(); render();
}
function hist(id) {
  const ms = S.moves.filter(m => m.invId === id).sort((a, b) => b.data.localeCompare(a.data));
  openModal(`<h3>Histórico — ${esc(inv(id).nome)}</h3><div class="pvl">${ms.map(m => `<div class="li"><span>${fmtDate(m.data)} · ${m.tipo === "deposito" ? "Depósito" : "Saque"}</span><b class="${m.tipo === "deposito" ? "pos" : "neg"}">${m.tipo === "deposito" ? "+" : "−"}${money(m.valor)}</b><button class="ic" onclick="delMove('${m.id}')">🗑</button></div>`).join("") || empty("Sem movimentos.")}</div><div class="row end"><button onclick="closeModal()">Fechar</button></div>`);
}
function delMove(mid) {
  const m = S.moves.find(x => x.id === mid), i = inv(m.invId);
  if (m.tipo === "deposito" && invBalance(i) - m.valor < 0) return toast("Excluir deixaria o saldo negativo.");
  S.moves = S.moves.filter(x => x.id !== mid); save(); render(); hist(i.id);
}

/* ---------- OBJETIVOS ---------- */
VIEWS.objetivos = function () {
  return `<h2>Objetivos</h2><div class="row wrap"><button onclick="goalForm()">+ Novo objetivo</button><button class="ghost" onclick="emergForm()">🛟 Reserva de emergência</button></div>
  ${S.goals.map(g => { const i = goalInfo(g); return `<section class="card" style="border-color:${g.cor}55"><div class="li"><span><i class="dot lg" style="background:${g.cor}"></i><b>${esc(g.nome)}</b><br><small class="mu">${g.prazo ? "Prazo: " + fmtDate(g.prazo) : "Sem prazo"}</small></span><b class="num">${pct(i.pct, 1)}</b></div>${bar(i.pct, g.cor)}<div class="stats"><div><small>Guardado</small><b>${money(i.saved)}</b></div><div><small>Alvo</small><b>${money(g.alvo)}</b></div><div><small>Falta</small><b>${money(i.remaining)}</b></div></div><small class="mu">${goalProj(i)}</small><div class="row end"><button class="ghost" onclick="goalForm('${g.id}')">✎ Editar</button><button class="ghost" onclick="delGoal('${g.id}')">🗑 Excluir</button></div></section>`; }).join("") || empty("Nenhum objetivo cadastrado.")}`;
};
function goalForm(id) {
  const g = id ? goal(id) : { nome: "", alvo: "", prazo: "", cor: COLORS[0] };
  openModal(`<h3>${id ? "Editar" : "Novo"} objetivo</h3><div class="form">${fld("Nome", `<input id="f_nome" value="${esc(g.nome)}" maxlength="40">`, "full")}${fld("Valor alvo (R$)", `<input id="f_alvo" inputmode="decimal" value="${g.alvo === "" ? "" : centsToInput(g.alvo)}">`)}${fld("Prazo (opcional)", `<input id="f_prazo" type="date" value="${g.prazo}">`)}${fld("Cor", colorOpts(g.cor), "full")}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveGoal('${id || ""}')">Salvar</button></div>`);
}
function saveGoal(id) {
  const alvo = parseMoney(v("f_alvo")), prazo = v("f_prazo");
  if (!v("f_nome")) return showErr("Informe o nome."); if (!(alvo > 0)) return showErr("Informe um valor alvo maior que zero."); if (prazo && !validDate(prazo)) return showErr("Prazo inválido.");
  const o = { nome: v("f_nome"), alvo, prazo, cor: colorVal() };
  if (id) Object.assign(goal(id), o); else S.goals.push({ id: uid(), ...o });
  save(); closeModal(); render();
}
function delGoal(id) { confirmBox(`Excluir o objetivo <b>${esc(goal(id).nome)}</b>? As poupanças vinculadas são mantidas.`, () => { S.goals = S.goals.filter(g => g.id !== id); S.invs.forEach(i => { if (i.objetivoId === id) i.objetivoId = ""; }); save(); render(); }); }

/* ---------- CATEGORIAS ---------- */
VIEWS.categorias = function () {
  const sec = (tipo, titulo) => `<h3 class="sec">${titulo}</h3>` + S.cats.filter(c => c.tipo === tipo).map(c => {
    const b = tipo === "saida" ? budgetInfo(c.id, month) : null, subs = S.subs.filter(s => s.catId === c.id);
    return `<section class="card cat"><div class="li"><span><i class="dot lg" style="background:${c.cor}"></i><b>${esc(c.nome)}</b> <small class="mu">${subs.length} sub</small></span><span class="acts"><button class="ic" onclick="catForm('${c.id}')">✎</button><button class="ic" onclick="delCat('${c.id}')">🗑</button></span></div>
    ${tipo === "saida" ? (b ? budgetRow(c, b) + `<div class="row wrap"><button class="ghost" onclick="budgetForm('${c.id}')">Alterar teto</button><button class="ghost" onclick="toggleRoll('${c.id}')">Sobra do mês: ${S.budgetRoll[c.id] ? "acumula ✔" : "não acumula"}</button><button class="ghost" onclick="rmBudget('${c.id}')">Remover orçamento</button></div>` : `<div class="row"><button class="ghost" onclick="budgetForm('${c.id}')">Definir teto mensal</button></div>`) : ""}
    <details><summary>Subcategorias</summary><div class="chips">${subs.map(s => `<span class="chip">${esc(s.nome)} <button class="ic" onclick="subForm('${c.id}','${s.id}')">✎</button><button class="ic" onclick="delSub('${s.id}')">×</button></span>`).join("")}</div><button class="ghost" onclick="subForm('${c.id}')">+ Subcategoria</button></details></section>`;
  }).join("");
  return `<h2>Categorias</h2><div class="row wrap"><button onclick="catForm()">+ Nova categoria</button><button class="ghost" onclick="totalBudgetForm()">Orçamento total do mês${S.budgetTotal ? ": " + money(S.budgetTotal) : ""}</button></div>${S.budgetTotal ? `<section class="card">${totalBudgetRow(month)}</section>` : ""}${rulesCard()}${sec("saida", "Saídas")}${sec("entrada", "Entradas")}`;
};
function catForm(id) {
  const c = id ? cat(id) : { nome: "", tipo: "saida", cor: COLORS[0] };
  openModal(`<h3>${id ? "Editar" : "Nova"} categoria</h3><div class="form">${fld("Nome", `<input id="f_nome" value="${esc(c.nome)}" maxlength="40">`, "full")}${id ? "" : fld("Tipo", `<select id="f_tipo">${opts([["saida", "Saída"], ["entrada", "Entrada"]], c.tipo)}</select>`)}${fld("Cor", colorOpts(c.cor), "full")}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveCat('${id || ""}')">Salvar</button></div>`);
}
function saveCat(id) {
  if (!v("f_nome")) return showErr("Informe o nome.");
  if (id) Object.assign(cat(id), { nome: v("f_nome"), cor: colorVal() }); else S.cats.push({ id: uid(), nome: v("f_nome"), tipo: v("f_tipo"), cor: colorVal() });
  save(); closeModal(); render();
}
function delCat(id) {
  confirmBox(`Excluir a categoria <b>${esc(cat(id).nome)}</b> e suas subcategorias? As transações mantêm o valor, mas perdem o vínculo.`, () => {
    const subs = S.subs.filter(s => s.catId === id).map(s => s.id);
    S.tx.forEach(t => { if (t.catId === id) { t.catId = ""; t.subId = ""; } });
    S.rules.forEach(r => { if (r.catId === id) { r.catId = ""; r.subId = ""; } });
    S.subs = S.subs.filter(s => s.catId !== id); delete S.budgets[id]; S.cats = S.cats.filter(c => c.id !== id); save(); render();
  });
}
function subForm(catId, id) {
  const s = id ? sub(id) : { nome: "" };
  openModal(`<h3>${id ? "Renomear" : "Nova"} subcategoria — ${esc(cat(catId).nome)}</h3><div class="form">${fld("Nome", `<input id="f_nome" value="${esc(s.nome)}" maxlength="40">`, "full")}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveSub('${catId}','${id || ""}')">Salvar</button></div>`);
}
function saveSub(catId, id) { if (!v("f_nome")) return showErr("Informe o nome."); if (id) sub(id).nome = v("f_nome"); else S.subs.push({ id: uid(), catId, nome: v("f_nome") }); save(); closeModal(); render(); }
function delSub(id) { confirmBox(`Excluir a subcategoria <b>${esc(sub(id).nome)}</b>? As transações perdem apenas o vínculo com ela.`, () => { S.tx.forEach(t => { if (t.subId === id) t.subId = ""; }); S.rules.forEach(r => { if (r.subId === id) r.subId = ""; }); S.subs = S.subs.filter(s => s.id !== id); save(); render(); }); }
function budgetForm(id) {
  const av = avgSpend(id, month);
  openModal(`<h3>Orçamento — ${esc(cat(id).nome)}</h3><div class="form">${fld("Teto mensal (R$)", `<input id="f_teto" inputmode="decimal" value="${S.budgets[id] ? centsToInput(S.budgets[id]) : ""}">`, "full")}</div>${av ? `<p class="mu">Média dos últimos 3 meses: <b>${money(av)}</b> <button class="ghost" onclick="$('#f_teto').value='${centsToInput(av)}'">Usar</button></p>` : ""}<div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveBudget('${id}')">Salvar</button></div>`);
}
function saveBudget(id) { const t = parseMoney(v("f_teto")); if (!(t > 0)) return showErr("Informe um teto maior que zero."); S.budgets[id] = t; save(); closeModal(); render(); }
function rmBudget(id) { delete S.budgets[id]; save(); render(); }

/* ---------- RECORRENTES ---------- */
VIEWS.recorrentes = function () {
  return `<h2>Recorrentes</h2><p class="mu">Aluguel, assinaturas, contas fixas e receitas fixas. A transação é criada sozinha no dia escolhido, uma vez por mês.</p><div class="row"><button onclick="ruleForm()">+ Nova regra</button></div>${subsCard()}
  ${S.rules.map(r => { const c = card(r.cartaoId), b = bank(c ? c.bancoId : r.bancoId); return `<section class="card ${r.ativa ? "" : "paused"}"><div class="li"><span><i class="dot lg" style="background:${catColor(r.catId)}"></i><b>${esc(r.desc)}</b> ${r.ativa ? "" : `<em class="tag warn">pausada</em>`}<br><small class="mu">${r.tipo === "entrada" ? "Entrada" : "Saída"} · dia ${r.dia}${r.reajuste ? " · reajuste " + r.reajuste.pct + "% em " + MONTHS[r.reajuste.mes - 1] : ""} · ${esc(catName(r.catId))}${sub(r.subId) ? " › " + esc(sub(r.subId).nome) : ""} · ${esc(c ? c.nome : b ? b.nome : "—")}</small></span><b class="num ${r.tipo === "entrada" ? "pos" : "neg"}">${money(r.valor)}</b></div><div class="row end wrap"><button class="ghost" onclick="toggleRule('${r.id}')">${r.ativa ? "⏸ Pausar" : "▶ Retomar"}</button><button class="ghost" onclick="ruleForm('${r.id}')">✎ Editar</button><button class="ghost" onclick="delRule('${r.id}')">🗑 Excluir</button></div></section>`; }).join("") || empty("Nenhuma regra recorrente.")}`;
};
function ruleForm(id, tipoSel) {
  if (!S.banks.length) return info("Cadastre um banco", "Crie primeiro ao menos um banco na aba Bancos.");
  const r = id ? S.rules.find(x => x.id === id) : { tipo: "saida", desc: "", valor: "", catId: "", subId: "", bancoId: S.banks[0].id, cartaoId: "", dia: 5 }, tipo = tipoSel || r.tipo;
  openModal(`<h3>${id ? "Editar" : "Nova"} regra recorrente</h3><div class="form">
  ${fld("Tipo", `<select id="f_tipo" onchange="ruleForm('${id || ""}',this.value)">${opts([["saida", "Saída"], ["entrada", "Entrada"]], tipo)}</select>`)}
  ${fld("Valor (R$)", `<input id="f_valor" inputmode="decimal" value="${r.valor === "" ? "" : centsToInput(r.valor)}">`)}
  ${fld("Descrição", `<input id="f_desc" value="${esc(r.desc)}" maxlength="80">`, "full")}
  ${fld("Categoria", `<select id="f_cat" onchange="$('#f_sub').innerHTML=subOpts(this.value,'')">${catOpts(tipo, tipo === r.tipo ? r.catId : "", "Sem categoria")}</select>`)}
  ${fld("Subcategoria", `<select id="f_sub">${subOpts(tipo === r.tipo ? r.catId : "", r.subId)}</select>`)}
  ${fld("Banco", `<select id="f_banco">${bankOpts(r.bancoId)}</select>`)}
  ${tipo === "saida" ? fld("Cartão (opcional)", `<select id="f_cartao" onchange="const c=card(this.value);if(c)$('#f_banco').value=c.bancoId;$('#f_banco').disabled=!!c">${cardOpts(r.cartaoId, "Sem cartão")}</select>`) : ""}
  ${fld("Dia do mês (1–31)", `<input id="f_dia" type="number" min="1" max="31" value="${r.dia}">`)}
  ${fld("Reajuste anual (%) — opcional", `<input id="f_reaj" inputmode="decimal" placeholder="0" value="${r.reajuste ? String(r.reajuste.pct).replace(".", ",") : ""}">`)}
  ${fld("Mês do reajuste", `<select id="f_reajm">${opts(MONTHS.map((n, i) => [String(i + 1), n]), String(r.reajuste ? r.reajuste.mes : 1))}</select>`)}
  </div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveRule('${id || ""}')">Salvar</button></div>`);
  if (tipo === "saida" && r.cartaoId) { $("#f_banco").value = card(r.cartaoId).bancoId; $("#f_banco").disabled = true; }
  window._ruleTipo = tipo;
}
function saveRule(id) {
  const tipo = window._ruleTipo, valor = parseMoney(v("f_valor")), dia = parseInt(v("f_dia"), 10), cd = card(v("f_cartao"));
  if (!(valor > 0)) return showErr("Informe um valor maior que zero."); if (!v("f_desc")) return showErr("Informe a descrição.");
  if (!(dia >= 1 && dia <= 31)) return showErr("Dia deve estar entre 1 e 31.");
  const bancoId = cd ? cd.bancoId : v("f_banco"); if (!bank(bancoId)) return showErr("Selecione o banco.");
  const rp = v("f_reaj") === "" ? 0 : parseFloat(v("f_reaj").replace(",", "."));
  if (isNaN(rp) || rp < 0 || rp > 500) return showErr("Reajuste inválido (use um percentual entre 0 e 500).");
  const o = { tipo, desc: v("f_desc"), valor, catId: v("f_cat"), subId: v("f_sub"), bancoId, cartaoId: cd ? cd.id : "", dia, reajuste: rp > 0 ? { pct: rp, mes: +v("f_reajm") } : null };
  if (id) Object.assign(S.rules.find(r => r.id === id), o); else S.rules.push({ id: uid(), ...o, ativa: true, desde: todayISO().slice(0, 7), gerados: [] });
  runRecurring(); save(); closeModal(); render();
}
function toggleRule(id) { const r = S.rules.find(x => x.id === id); r.ativa = !r.ativa; if (r.ativa) { r.desde = todayISO().slice(0, 7); runRecurring(); } save(); render(); }
function delRule(id) { confirmBox("Excluir esta regra? As transações já geradas serão mantidas.", () => { S.rules = S.rules.filter(r => r.id !== id); save(); render(); }); }

/* ---------- SIMULADOR ---------- */
VIEWS.simulador = function () {
  return `<h2>Simulador</h2>
  <section class="card"><h3>Parcelamento no cartão</h3><div class="form">${fld("Valor total (R$)", `<input id="s_total" inputmode="decimal" placeholder="0,00">`)}${fld("Parcelas (1–36)", `<input id="s_n" type="number" min="1" max="36" value="12">`)}${fld("Cartão", `<select id="s_card">${cardOpts("", "Selecione")}</select>`, "full")}</div><button onclick="simParc()">Simular</button><div id="simP" class="sim"></div></section>
  <section class="card"><h3>Aporte extra em objetivo</h3><div class="form">${fld("Objetivo", `<select id="s_goal">${opts(S.goals.map(g => [g.id, g.nome]), "", "Selecione")}</select>`)}${fld("Valor extra (R$)", `<input id="s_extra" inputmode="decimal" placeholder="0,00">`)}</div><button onclick="simGoal()">Simular</button><div id="simG" class="sim"></div></section>`;
};
function simParc() {
  const total = parseMoney(v("s_total")), n = parseInt(v("s_n"), 10), c = card(v("s_card")), out = $("#simP");
  if (!(total > 0)) return out.innerHTML = `<div class="err">Informe um valor total maior que zero.</div>`;
  if (!(n >= 1 && n <= 36)) return out.innerHTML = `<div class="err">Parcelas devem estar entre 1 e 36.</div>`;
  if (!c) return out.innerHTML = `<div class="err">Selecione um cartão.</div>`;
  const ts = buildTx({ tipo: "saida", desc: "", valor: total, data: todayISO(), bancoId: c.bancoId, catId: "", subId: "", forma: "credito", cartaoId: c.id, parcelas: n, obs: "", anexo: null });
  const byM = {}; ts.forEach(t => { const m = dueOf(t).slice(0, 7); byM[m] = (byM[m] || 0) + t.valor; });
  const rows = Object.keys(byM).sort().map(m => ({ m, nova: byM[m], fat: byM[m] + invoiceTotal(c, m) })), heavy = rows.reduce((a, r) => r.fat > a.fat ? r : a, rows[0]);
  const avail = cardAvail(c), fits = avail >= total, last = ts[ts.length - 1];
  out.innerHTML = `<div class="li"><span>Valor da parcela</span><b>${money(ts[1] ? ts[1].valor : ts[0].valor)}${n > 1 && ts[0].valor !== ts[1].valor ? ` <small class="mu">(1ª: ${money(ts[0].valor)})</small>` : ""}</b></div>
  <div class="li"><span>Última parcela</span><b>${fmtDate(last.data)} <small class="mu">(fatura vence ${fmtDate(dueOf(last))})</small></b></div>
  <div class="li"><span>Mês mais pesado (fatura com a compra)</span><b>${ymLabel(heavy.m)} — ${money(heavy.fat)}</b></div>
  <div class="li"><span>Limite disponível</span><b>${money(avail)}</b></div>
  <div class="alert ${fits ? "good" : "bad"}">${fits ? `Cabe no limite: sobrariam ${money(avail - total)}.` : `Não cabe no limite: faltam ${money(total - avail)}.`}</div>`;
}
function simGoal() {
  const g = goal(v("s_goal")), extra = parseMoney(v("s_extra")), out = $("#simG");
  if (!g) return out.innerHTML = `<div class="err">Selecione um objetivo.</div>`;
  if (!(extra > 0)) return out.innerHTML = `<div class="err">Informe um valor extra maior que zero.</div>`;
  const i = goalInfo(g); if (i.reached) return out.innerHTML = `<div class="alert good">Este objetivo já foi atingido.</div>`;
  const rem = Math.max(0, i.remaining - extra), today = todayISO();
  if (rem === 0) return out.innerHTML = `<div class="alert good">Com ${money(extra)} o objetivo seria concluído hoje${i.etaDays != null ? `, ganhando ${durText(i.etaDays)}` : ""}.</div>`;
  if (i.weekly <= 0) return out.innerHTML = `<div class="li"><span>Faltaria</span><b>${money(rem)}</b></div><div class="alert warn">Sem aportes recentes não há como projetar a data de conclusão.</div>`;
  const nd = Math.ceil(rem / i.weekly * 7);
  out.innerHTML = `<div class="li"><span>Previsão atual</span><b>${fmtDate(i.eta)} (${durText(i.etaDays)})</b></div><div class="li"><span>Nova previsão</span><b>${fmtDate(addDays(today, nd))} (${durText(nd)})</b></div><div class="alert good">Tempo ganho: ${durText(i.etaDays - nd)}.</div>`;
}

/* ---------- RELATÓRIOS ---------- */
const RP = { mode: "month", from: "", to: "", cat: "", card: "", invMonth: "" };
function rpRange() {
  if (RP.mode === "year") return [month.slice(0, 4) + "-01-01", month.slice(0, 4) + "-12-31"];
  if (RP.mode === "custom" && validDate(RP.from) && validDate(RP.to) && RP.from <= RP.to) return [RP.from, RP.to];
  return [month + "-01", lastDay(month)];
}
function rpSet(k, val) { RP[k] = val; if (k === "card") RP.invMonth = ""; if (RP.mode === "custom" && !RP.from) { RP.from = month + "-01"; RP.to = lastDay(month); } render(); }
// Fatura do relatório por fatura: cartão selecionado (ou o primeiro) e mês de vencimento.
// Padrão: a fatura aberta mais próxima (rest > 0, menor vencimento >= hoje); se não houver, a mais recente.
function rpInvoice() {
  const c = card(RP.card) || S.cards[0] || null;
  if (!c) return { c: null, m: "", i: null };
  let m = RP.invMonth;
  if (!m || !/^\d{4}-\d{2}$/.test(m)) {
    const today = todayISO(), all = invoices().filter(x => x.c.id === c.id);
    const open = all.filter(x => x.rest > 0 && x.venc >= today).sort((a, b) => a.venc.localeCompare(b.venc))[0];
    const last = all.sort((a, b) => b.venc.localeCompare(a.venc))[0];
    m = (open || last ? (open || last).venc.slice(0, 7) : today.slice(0, 7));
  }
  return { c, m, i: invFor(c, m) };
}
VIEWS.relatorios = function () {
  if (RP.mode === "fatura") return relatorioFatura();
  const [from, to] = rpRange(), rd = rangeData(from, to), many = rd.months.length > 12;
  const labels = rd.months.map(x => ymShort(x.m) + (many || RP.mode === "custom" ? "/" + x.m.slice(2, 4) : "")), res = rd.months.map(x => x.in - x.out);
  let acc = 0; const cum = res.map(r => (acc += r));
  const sc = Object.entries(rd.byCat).sort((a, b) => b[1] - a[1]).map(([id, val]) => ({ n: catName(id), c: catColor(id), v: val }));
  const subs = Object.entries(rd.bySub).sort((a, b) => b[1] - a[1]).slice(0, 8);
  return `<h2>Relatórios</h2>
  <section class="card"><div class="filters">
    <label class="fld"><span>Período</span><select onchange="rpSet('mode',this.value)">${opts([["month", "Mês selecionado"], ["year", "Ano do mês selecionado"], ["custom", "Período livre"], ["fatura", "Fatura"]], RP.mode)}</select></label>
    ${RP.mode === "custom" ? `<label class="fld"><span>De</span><input type="date" value="${RP.from}" onchange="rpSet('from',this.value)"></label><label class="fld"><span>Até</span><input type="date" value="${RP.to}" onchange="rpSet('to',this.value)"></label>` : ""}
  </div><p class="mu">${esc(rangeTitle(from, to))}${RP.mode === "custom" && !(validDate(RP.from) && validDate(RP.to) && RP.from <= RP.to) ? " — informe datas válidas." : ""}</p>
  <div class="row wrap"><button onclick="exportReport('pdf')">⬇ Exportar PDF</button><button class="ghost" onclick="exportReport('csv')">⬇ Exportar CSV</button><button class="ghost" onclick="exportReport('xls')">⬇ Exportar Excel</button></div></section>
  <div class="kpis"><div class="kpi"><small>Entradas</small><b class="num pos">${money(rd.inc)}</b></div><div class="kpi"><small>Saídas</small><b class="num neg">${money(rd.out)}</b></div><div class="kpi"><small>Resultado</small><b class="num ${rd.res >= 0 ? "pos" : "neg"}">${money(rd.res)}</b></div><div class="kpi"><small>Média mensal de saídas</small><b class="num">${money(Math.round(rd.out / Math.max(1, rd.months.length)))}</b></div></div>
  <div class="grid2"><section class="card"><h3>Resultado por mês</h3>${barChart(labels, res)}</section><section class="card"><h3>Resultado acumulado</h3>${areaChart(labels, cum)}</section></div>
  <section class="card"><h3>Gastos por categoria</h3>${donutChart(sc)}</section>
  <section class="card"><h3>Evolução por categoria</h3><label class="fld"><span>Categoria</span><select onchange="RP.cat=this.value;render()">${catOpts("saida", RP.cat, "Selecione")}</select></label>${RP.cat ? barChart(rd.months.map(x => ymShort(x.m) + (many || RP.mode === "custom" ? "/" + x.m.slice(2, 4) : "")), rd.months.map(x => spendByCat(x.m)[RP.cat] || 0)) : empty("Escolha uma categoria.")}</section>
  <section class="card"><h3>Parcelas e faturas a vencer (12 meses)</h3>${upcomingHtml()}</section>
  <section class="card"><h3>Fluxo de caixa projetado — 30 dias</h3>${cashflowHtml()}</section>
  <section class="card"><h3>Comparativo anual — ${month.slice(0, 4)} × ${+month.slice(0, 4) - 1}</h3>${annualHtml()}</section>
  <section class="card"><h3>Maiores subcategorias</h3>${subs.map(([id, val]) => `<div class="li"><span>${esc(sub(id).nome)} <small class="mu">${esc(catName(sub(id).catId))}</small></span><b>${money(val)}</b></div>`).join("") || empty("Sem dados no período.")}</section>`;
};
/* Relatório por fatura: usa o ciclo de fechamento do cartão (invFor), não o mês civil. */
function relatorioFatura() {
  const { c, m, i } = rpInvoice();
  if (!c) return `<h2>Relatórios</h2>
  <section class="card"><div class="filters">
    <label class="fld"><span>Período</span><select onchange="rpSet('mode',this.value)">${opts([["month", "Mês selecionado"], ["year", "Ano do mês selecionado"], ["custom", "Período livre"], ["fatura", "Fatura"]], RP.mode)}</select></label>
  </div>${empty("Nenhum cartão cadastrado. Cadastre um cartão para ver o relatório por fatura.")}</section>`;
  const [st, cls] = invStatus(i), txs = [...i.txs].sort((a, b) => b.data.localeCompare(a.data));
  const cicloDe = addDays(closeDateOf(c, shiftYM(m, -1)), 1);
  return `<h2>Relatórios</h2>
  <section class="card"><div class="filters">
    <label class="fld"><span>Período</span><select onchange="rpSet('mode',this.value)">${opts([["month", "Mês selecionado"], ["year", "Ano do mês selecionado"], ["custom", "Período livre"], ["fatura", "Fatura"]], RP.mode)}</select></label>
    <label class="fld"><span>Cartão</span><select onchange="rpSet('card',this.value)">${cardOpts(c.id)}</select></label>
    <label class="fld"><span>Vencimento</span><input type="month" value="${m}" onchange="rpSet('invMonth',this.value)"></label>
  </div><p class="mu">Fatura — ${esc(c.nome)} · vence em ${fmtDate(i.venc)} · ciclo de ${fmtDate(cicloDe)} a ${fmtDate(closeDateOf(c, m))}</p>
  <div class="row wrap"><button onclick="exportReport('pdf')">⬇ Exportar PDF</button><button class="ghost" onclick="exportReport('csv')">⬇ Exportar CSV</button></div></section>
  <section class="card" style="border-color:${c.cor}55"><div class="li"><span><b>Fatura — ${esc(c.nome)}</b> <em class="tag ${cls}">${st}</em><br><small class="mu">Ciclo de ${fmtDate(cicloDe)} a ${fmtDate(closeDateOf(c, m))} · vence em ${fmtDate(i.venc)} · ${esc((bank(c.bancoId) || {}).nome || "")}</small></span><b class="num">${money(i.total)}</b></div>
  <div class="stats"><div><small>Total da fatura</small><b>${money(i.total)}</b></div><div><small>Pago</small><b class="pos">${money(i.paid)}</b></div><div><small>Falta pagar</small><b class="${i.rest ? "neg" : ""}">${money(i.rest)}</b></div></div>
  <h4>Conferir com a fatura do banco</h4>${reconcile(c, i)}
  ${i.pays.length ? `<h4>Pagamentos</h4>${i.pays.map(payRow).join("")}` : ""}</section>
  <section class="card"><h3>Compras desta fatura (${txs.length})</h3>${txs.map(txRow).join("") || empty("Nenhuma compra nesta fatura.")}</section>`;
}
function exportReport(kind) {
  if (RP.mode === "fatura") {
    const { c, m } = rpInvoice();
    if (!c) return toast("Cadastre um cartão para exportar a fatura.");
    const d = invoiceReportData(c, m), name = "novafin-fatura-" + c.nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + d.venc;
    if (kind === "pdf") return shareBlob(name + ".pdf", makePDF(invoiceReportLines(d)), "application/pdf");
    return shareBlob(name + ".csv", new Blob([invoiceReportCSV(d)], { type: "text/csv;charset=utf-8" }), "text/csv");
  }
  const [from, to] = rpRange(), rd = rangeData(from, to), name = "novafin-relatorio-" + from + "_" + to;
  if (kind === "xls") return shareBlob(name + ".xls", new Blob(["\ufeff" + xlsHtml(rd)], { type: "application/vnd.ms-excel" }), "application/vnd.ms-excel");
  if (kind === "pdf") shareBlob(name + ".pdf", makePDF(reportLines(rd)), "application/pdf");
  else shareBlob(name + ".csv", new Blob([reportCSV(rd)], { type: "text/csv;charset=utf-8" }), "text/csv");
}

/* ---------- PRIVACIDADE ---------- */
let locked = false, lockFails = 0, lockUntil = 0, hiddenAt = 0, picking = false;
function showLock() {
  locked = true; document.body.classList.add("locked"); $("#main").innerHTML = ""; closeModal();
  $("#lock").innerHTML = `<div class="lockbox"><div class="logo big">NOVA<span>•</span>FIN</div><p>Digite seu PIN</p><input id="lk" type="password" inputmode="numeric" maxlength="8" autocomplete="off" onkeydown="if(event.key==='Enter')tryUnlock()"><div id="lkerr" class="err"></div><button onclick="tryUnlock()">Desbloquear</button>${S.settings.bio && window.NovaNative ? `<button class="ghost" onclick="bioUnlock()">☝ Usar biometria</button>` : ""}</div>`;
  $("#lock").classList.remove("hidden"); setTimeout(() => { const e = $("#lk"); if (e) e.focus(); }, 50);
  if (S.settings.bio && window.NovaNative) setTimeout(bioUnlock, 300);
}
function doUnlock() { locked = false; lockFails = 0; document.body.classList.remove("locked"); $("#lock").classList.add("hidden"); $("#lock").innerHTML = ""; render(); afterUnlock(); }
function bioUnlock() { try { window.NovaNative.biometric(); } catch (e) { /* sem biometria */ } }
// Resposta do Android: só desbloqueia o app; nunca remove nem altera o PIN.
window.__bio = ok => { if (ok && locked && S.settings.bio) doUnlock(); };
async function tryUnlock() {
  const e = $("#lkerr"), pin = $("#lk").value;
  if (Date.now() < lockUntil) { e.textContent = "Muitas tentativas. Aguarde alguns segundos."; return; }
  if (await checkPin(pin)) doUnlock();
  else { e.textContent = "PIN incorreto."; $("#lk").value = ""; if (++lockFails >= 5) { lockUntil = Date.now() + 30000; lockFails = 0; } }
}
function pinMenu() {
  const has = !!S.settings.pin;
  openModal(`<h3>Bloqueio com PIN</h3>${has ? `<p>O app está protegido por PIN.</p><div class="col gap"><button onclick="closeModal();showLock()">Bloquear agora</button><button class="danger" onclick="pinRemoveForm()">Remover PIN</button></div>` : `<p class="mu">Crie um PIN de 4 a 8 dígitos. Ele será pedido ao abrir o app. Não há recuperação: só é possível remover o PIN digitando o PIN correto.</p><div class="form">${fld("Novo PIN", `<input id="p1" type="password" inputmode="numeric" maxlength="8">`)}${fld("Confirmar PIN", `<input id="p2" type="password" inputmode="numeric" maxlength="8">`)}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="pinCreate()">Ativar PIN</button></div>`}`);
}
async function pinCreate() {
  const a = v("p1"), b = v("p2"); if (!/^\d{4,8}$/.test(a)) return showErr("O PIN deve ter de 4 a 8 dígitos numéricos."); if (a !== b) return showErr("Os PINs não coincidem.");
  await setPin(a); closeModal(); toast("PIN ativado.");
}
function pinRemoveForm() { openModal(`<h3>Remover PIN</h3><div class="form">${fld("Digite o PIN atual", `<input id="p1" type="password" inputmode="numeric" maxlength="8">`, "full")}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button class="danger" onclick="pinRemove()">Remover</button></div>`); }
async function pinRemove() {
  if (Date.now() < lockUntil) return showErr("Muitas tentativas. Aguarde alguns segundos.");
  if (!(await checkPin(v("p1")))) { if (++lockFails >= 5) { lockUntil = Date.now() + 30000; lockFails = 0; } return showErr("PIN incorreto."); }
  S.settings.pin = null; S.settings.bio = false; save(); closeModal(); toast("PIN removido.");
}

/* ---------- AJUSTES ---------- */
function dataMenu() {
  const s = S.settings, al = s.alertas, w = s.weekly, dr = Drive.connected();
  openModal(`<h3>⚙ Ajustes</h3>
  <div class="col gap">
  <h4>Aparência e privacidade</h4>
  <div class="form">${fld("Tema", `<select id="s_theme">${opts([["dark", "Escuro (sci-fi)"], ["light", "Claro"]], s.theme)}</select>`)}
  <label class="chk full"><input id="s_hoo" type="checkbox" ${s.hideOnOpen ? "checked" : ""}> Ocultar valores ao abrir o app</label>
  ${window.NovaNative ? `<label class="chk full"><input id="s_bio" type="checkbox" ${s.bio ? "checked" : ""}> Desbloquear com biometria (exige PIN ativo)</label>` : ""}</div>
  <h4>Alertas</h4>
  <div class="form">${fld("Fatura vence em até (dias)", `<input id="s_dias" type="number" min="0" max="30" value="${al.dias}">`)}${fld("Limite do cartão a partir de (%)", `<input id="s_lim" type="number" min="1" max="100" value="${al.limite}">`)}${fld("Orçamento perto de estourar (%)", `<input id="s_orc" type="number" min="1" max="99" value="${al.orcamento}">`)}
  ${fld("Resumo semanal — dia", `<select id="s_dow">${opts(DOWS.map((n, i) => [String(i), n]), String(w.dow))}</select>`)}${fld("Horário (Brasília)", `<input id="s_hora" type="time" value="${w.hora}">`)}</div>
  <h4>Lembrete diário</h4>
  <div class="form"><label class="chk full"><input id="s_dly" type="checkbox" ${s.daily.on ? "checked" : ""}> Lembrar de lançar os gastos do dia</label>${fld("Horário", `<input id="s_dlyh" type="time" value="${s.daily.hora}">`)}</div>
  <div id="err" class="err"></div><button onclick="saveSettings()">Salvar ajustes</button>
  <h4>Dados</h4>
  <p class="mu">Backup em JSON (sem anexos nem PIN). Importar substitui os dados atuais.</p>
  <button class="ghost" onclick="driveMenu()">☁ Google Drive ${dr ? "(conectado)" : ""}</button>
  <button class="ghost" onclick="backupsMenu()">🗂 Backups automáticos (${localBackups().length})</button><button class="ghost" onclick="backupExport()">Exportar backup</button><label class="btn ghost">Importar backup<input type="file" accept=".json,application/json" class="hidden" onchange="backupImport(this)"></label>
  <button class="ghost" onclick="closeModal()">Fechar</button></div>`);
}
function saveSettings() {
  const n = (id, lo, hi) => { const x = parseInt(v(id), 10); return isNaN(x) || x < lo || x > hi ? null : x; };
  const dias = n("s_dias", 0, 30), lim = n("s_lim", 1, 100), orc = n("s_orc", 1, 99), hora = v("s_hora");
  if (dias == null || lim == null || orc == null) return showErr("Confira os valores dos alertas.");
  if (!/^\d{2}:\d{2}$/.test(hora)) return showErr("Informe um horário válido.");
  const s = S.settings, bio = $("#s_bio") ? $("#s_bio").checked : s.bio;
  if (bio && !s.pin) return showErr("Crie um PIN antes de ativar a biometria.");
  s.theme = v("s_theme"); s.hideOnOpen = $("#s_hoo").checked; s.bio = bio;
  s.alertas = { dias, limite: lim, orcamento: orc }; s.weekly = { dow: +v("s_dow"), hora };
  s.daily = { on: $("#s_dly").checked, hora: /^\d{2}:\d{2}$/.test(v("s_dlyh")) ? v("s_dlyh") : "20:00" };
  save(); applyTheme(); closeModal(); scheduleWeeklyNotifications(); scheduleInvoiceNotifications(); scheduleDailyReminder(); render(); toast("Ajustes salvos.");
}
function backupExport() { const d = { ...S, settings: { ...S.settings, pin: null } }; shareBlob("novafin-backup-" + todayISO() + ".json", new Blob([JSON.stringify(d)], { type: "application/json" }), "application/json"); }
function backupImport(inp) {
  const f = inp.files[0]; if (!f) return; const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result); if (!d || d.v !== 2 || !Array.isArray(d.tx) || !Array.isArray(d.banks)) throw 0;
      confirmBox("Substituir todos os dados atuais pelo backup?", () => { d.settings = { ...S.settings }; S = normalize({ ...freshState(), ...d }); save(); runRecurring(); render(); toast("Backup importado."); }, "Substituir");
    } catch (e) { toast("Arquivo de backup inválido."); }
  };
  r.readAsText(f);
}

/* ---------- INICIALIZAÇÃO ---------- */
function nextPayBtn(c) {
  const i = invoices().filter(x => x.c.id === c.id && x.rest > 0).sort((a, b) => a.venc.localeCompare(b.venc))[0];
  return i ? `<button onclick="payForm('${c.id}','${i.venc}')">Pagar fatura de ${fmtDate(i.venc)} (${money(i.rest)})</button>` : "";
}
function reconcile(c, i) {
  const k = c.id + "|" + i.venc, bk = S.conc[k], diff = bk == null ? null : bk - i.total;
  return `<div class="row wrap"><input id="c_val" inputmode="decimal" placeholder="Total da fatura no banco (R$)" value="${bk == null ? "" : centsToInput(bk)}"><button class="ghost" onclick="concSave('${k}')">Conferir</button></div>
  ${diff == null ? "" : diff === 0 ? `<p class="pos">✔ Fatura confere com o banco.</p>` : `<p class="neg">Diferença de ${money(Math.abs(diff))}: o banco mostra ${diff > 0 ? "mais" : "menos"} do que o lançado (${money(i.total)}).</p>`}`;
}
function concSave(k) { const x = v("c_val"); if (x === "") delete S.conc[k]; else { const c = parseMoney(x); if (!(c >= 0)) return toast("Valor inválido."); S.conc[k] = c; } save(); render(); }
function totalBudgetForm() {
  openModal(`<h3>Orçamento total do mês</h3><div class="form">${fld("Teto de saídas do mês (R$)", `<input id="f_teto" inputmode="decimal" value="${S.budgetTotal ? centsToInput(S.budgetTotal) : ""}">`, "full")}</div><p class="mu">Média de saídas dos últimos 3 meses: <b>${money(avgOut(month))}</b></p><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button>${S.budgetTotal ? `<button class="ghost" onclick="saveTotalBudget(true)">Remover</button>` : ""}<button onclick="saveTotalBudget()">Salvar</button></div>`);
}
function saveTotalBudget(rm) { const t = rm ? 0 : parseMoney(v("f_teto")); if (!rm && !(t > 0)) return showErr("Informe um teto maior que zero."); S.budgetTotal = t; save(); closeModal(); render(); }
function emergForm() {
  const av = avgOut(month);
  openModal(`<h3>🛟 Reserva de emergência</h3><p class="mu">Cria um objetivo com N meses do seu gasto médio mensal (últimos 3 meses: <b>${money(av)}</b>).</p><div class="form">${fld("Meses de cobertura", `<select id="e_n">${opts([["3", "3 meses"], ["6", "6 meses"], ["9", "9 meses"], ["12", "12 meses"]], "6")}</select>`, "full")}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="emergGo()">Criar objetivo</button></div>`);
}
function emergGo() {
  const n = +v("e_n"), alvo = avgOut(month) * n; if (!(alvo > 0)) return showErr("Sem histórico de saídas nos últimos 3 meses para calcular.");
  S.goals.push({ id: uid(), nome: `Reserva de emergência (${n} meses)`, alvo, prazo: "", cor: "#34d399" }); save(); closeModal(); render(); toast("Objetivo criado.");
}
function subsCard() {
  const a = S.rules.filter(r => r.ativa && r.tipo === "saida"); if (!a.length) return "";
  const mo = sum(a, r => r.valor), rj = a.filter(r => r.reajuste && r.reajuste.pct);
  return `<section class="card"><h3>Assinaturas e contas fixas</h3><div class="stats"><div><small>Por mês</small><b>${money(mo)}</b></div><div><small>Por ano</small><b>${money(mo * 12)}</b></div><div><small>Regras ativas</small><b>${a.length}</b></div></div>${rj.length ? `<h4>Reajustes previstos</h4>${rj.map(r => `<div class="li"><span>${esc(r.desc)}</span><span>${MONTHS[r.reajuste.mes - 1]} · +${r.reajuste.pct}%</span></div>`).join("")}` : ""}</section>`;
}
function upcomingHtml() {
  const u = upcomingInstallments(month), mx = Math.max(1, ...u.map(x => x.total));
  if (!u.some(x => x.total)) return empty("Nenhuma fatura ou parcela futura.");
  return u.map(x => `<div class="li col"><span><b>${ymLabel(x.m)}</b> — ${money(x.total)}${Object.keys(x.byCard).length ? ` <small class="mu">${Object.entries(x.byCard).map(([id, t]) => esc((card(id) || {}).nome || "") + " " + money(t)).join(" · ")}</small>` : ""}</span>${bar(x.total / mx * 100, "#22d3ee")}</div>`).join("");
}
function backupsMenu() {
  const l = localBackups();
  openModal(`<h3>🗂 Backups automáticos</h3><p class="mu">O app guarda uma cópia por dia neste aparelho (últimos 7 dias, sem PIN nem anexos). Restaurar substitui os dados atuais — dá para desfazer logo em seguida.</p><div class="pvl">${l.map(d => `<div class="li"><span>${fmtDate(d)}</span><button class="ghost" onclick="confirmBox('Restaurar o backup de ${fmtDate(d)}?', () => { restoreLocalBackup('${d}'); withUndo('', 'Backup restaurado.'); }, 'Restaurar')">Restaurar</button></div>`).join("") || empty("Nenhum backup ainda.")}</div><div class="row end"><button onclick="closeModal()">Fechar</button></div>`);
}

/* ---------- CALENDÁRIO ---------- */
let CAL = { day: "" };
VIEWS.calendario = function () {
  const [y, mo] = month.split("-").map(Number), n = daysIn(y, mo), first = new Date(y, mo - 1, 1).getDay(), today = todayISO();
  const ev = {}; const add = (d, e) => (ev[d] = ev[d] || []).push(e);
  monthTx(month).forEach(t => add(t.data, { k: t.tipo === "entrada" ? "in" : "out", x: `${t.tipo === "entrada" ? "+" : "−"}${money(t.valor)} ${esc(t.desc)}` }));
  S.rules.filter(r => r.ativa && !(r.gerados || []).includes(month) && r.desde <= month).forEach(r => add(ruleDate(r, month), { k: "rec", x: `↻ ${r.tipo === "entrada" ? "+" : "−"}${money(r.valor)} ${esc(r.desc)} (prevista)` }));
  invoices().filter(i => i.venc.slice(0, 7) === month).forEach(i => add(i.venc, { k: "inv", x: `💳 Fatura ${esc(i.c.nome)} vence: ${money(i.rest > 0 ? i.rest : i.total)}${i.rest > 0 ? "" : " (paga)"}` }));
  S.bills.filter(b => !b.pago && b.venc.slice(0, 7) === month).forEach(b => add(b.venc, { k: "inv", x: `🧾 ${b.tipo === "saida" ? "Pagar" : "Receber"} ${money(b.valor)} — ${esc(b.desc)}` }));
  const cells = []; for (let i = 0; i < first; i++) cells.push(`<div class="cd empty"></div>`);
  for (let d = 1; d <= n; d++) {
    const iso = isoOf(y, mo, d), e = ev[iso] || [], kinds = [...new Set(e.map(x => x.k))];
    cells.push(`<button class="cd ${iso === today ? "today" : ""} ${CAL.day === iso ? "sel" : ""}" onclick="CAL.day='${iso}';render()"><b>${d}</b><span>${kinds.map(k => `<i class="cdot ${k}"></i>`).join("")}</span></button>`);
  }
  const sel = CAL.day && CAL.day.slice(0, 7) === month ? CAL.day : "";
  return `<h2>Calendário</h2><section class="card"><div class="cal">${["D", "S", "T", "Q", "Q", "S", "S"].map(d => `<div class="ch">${d}</div>`).join("")}${cells.join("")}</div>
  <p class="mu"><i class="cdot in"></i> entrada <i class="cdot out"></i> saída <i class="cdot rec"></i> recorrente prevista <i class="cdot inv"></i> vencimento de fatura</p></section>
  ${sel ? `<section class="card"><h3>${fmtDate(sel)}</h3>${(ev[sel] || []).map(e => `<div class="li"><span>${e.x}</span></div>`).join("") || empty("Nada neste dia.")}</section>` : ""}`;
};

function refreshAuto() { runRecurring(); runAutoDebit(); ensureWeekly(); scheduleDailyReminder(); try { recordNetWorth(); updateWidget(); dailyBackup(); } catch (e) { /* opcional */ } }
function afterUnlock() { runNative(); }
function boot() {
  $("#mprev").onclick = () => chMonth(-1); $("#mnext").onclick = () => chMonth(1); $("#mlabel").onclick = () => chMonth(0);
  $("#eyeBtn").onclick = toggleHide; $("#lockBtn").onclick = pinMenu; $("#dataBtn").onclick = dataMenu;
  $("#modal").addEventListener("mousedown", e => { if (e.target.id === "modal") closeModal(); });
  document.addEventListener("click", e => { if (e.target && e.target.type === "file") picking = true; }, true);
  applyTheme(); if (S.settings.hideOnOpen) S.settings.hide = true;
  refreshAuto(); scheduleWeeklyNotifications(); scheduleInvoiceNotifications();
  if (S.settings.pin) showLock(); else render();
  checkNative(); Drive.auto();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { hiddenAt = Date.now(); updateWidget(); return; }
    if (S.settings.pin && !locked && !picking && hiddenAt && Date.now() - hiddenAt > 60000) showLock();
    picking = false; refreshAuto(); checkNative(); Drive.auto(); if (!locked && $("#modal").classList.contains("hidden")) render();
  });
}
boot();

function toggleRoll(id) { if (S.budgetRoll[id]) delete S.budgetRoll[id]; else S.budgetRoll[id] = month; save(); render(); }
/* regras de categorização */
function rulesCard() {
  return `<section class="card"><h3>Regras de categorização</h3><p class="mu">Se a descrição contiver o texto, a categoria é preenchida sozinha (ao lançar, colar SMS ou importar CSV).</p>
  ${S.catRules.map(x => `<div class="li"><span>“${esc(x.contem)}” → <b>${esc(catName(x.catId))}</b>${sub(x.subId) ? " › " + esc(sub(x.subId).nome) : ""} <small class="mu">${x.tipo === "entrada" ? "entrada" : "saída"}</small></span><button class="ic" onclick="delCatRule('${x.id}')">🗑</button></div>`).join("")}
  <div class="row wrap"><button class="ghost" onclick="catRuleForm()">+ Nova regra</button>${S.catRules.length ? `<button class="ghost" onclick="applyCatRules()">Aplicar às sem categoria</button>` : ""}</div></section>`;
}
function catRuleForm() {
  openModal(`<h3>Nova regra de categorização</h3><div class="form">${fld("Descrição contém", `<input id="r_txt" maxlength="40" placeholder="ex.: uber">`, "full")}${fld("Tipo", `<select id="r_tipo" onchange="$('#f_cat').innerHTML=catOpts(this.value,'','Selecione');$('#f_sub').innerHTML=subOpts('','')">${opts([["saida", "Saída"], ["entrada", "Entrada"]], "saida")}</select>`)}${fld("Categoria", `<select id="f_cat" onchange="$('#f_sub').innerHTML=subOpts(this.value,'')">${catOpts("saida", "", "Selecione")}</select>`)}${fld("Subcategoria", `<select id="f_sub">${subOpts("", "")}</select>`)}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveCatRule()">Salvar</button></div>`);
}
function saveCatRule() {
  const txt = v("r_txt").trim(); if (txt.length < 2) return showErr("Informe ao menos 2 letras."); if (!cat(v("f_cat"))) return showErr("Selecione a categoria.");
  S.catRules.push({ id: uid(), contem: txt, tipo: v("r_tipo"), catId: v("f_cat"), subId: v("f_sub") }); save(); closeModal(); render();
}
function delCatRule(id) { S.catRules = S.catRules.filter(x => x.id !== id); save(); render(); }
function applyCatRules() {
  snapshot("regras"); let n = 0;
  S.tx.filter(t => !cat(t.catId)).forEach(t => { const d = plain(t.desc), x = S.catRules.find(r => r.tipo === t.tipo && plain(r.contem) && d.includes(plain(r.contem)) && cat(r.catId)); if (x) { t.catId = x.catId; t.subId = x.subId || ""; n++; } });
  save(); render(); withUndo("", n + " lançamento(s) categorizado(s).");
}

/* ---------- CONTAS A PAGAR / RECEBER ---------- */
VIEWS.contas = function () {
  const today = todayISO(), open = S.bills.filter(b => !b.pago).sort((a, b) => a.venc.localeCompare(b.venc)), done = S.bills.filter(b => b.pago).sort((a, b) => (b.dataPago || "").localeCompare(a.dataPago || "")).slice(0, 10);
  const row = b => { const k = diffDays(today, b.venc), st = b.pago ? `<em class="tag good">${b.tipo === "saida" ? "paga" : "recebida"}</em>` : k < 0 ? `<em class="tag bad">vencida</em>` : k <= 5 ? `<em class="tag warn">${k === 0 ? "hoje" : "em " + k + " d"}</em>` : "";
    return `<div class="li"><span><b>${esc(b.desc)}</b> ${st}<br><small class="mu">${b.tipo === "saida" ? "A pagar" : "A receber"} · ${fmtDate(b.venc)} · ${esc((bank(b.bancoId) || {}).nome || "")}</small></span><span><b class="${b.tipo === "saida" ? "neg" : "pos"}">${money(b.valor)}</b>${b.pago ? "" : ` <button class="ghost" onclick="billPayForm('${b.id}')">${b.tipo === "saida" ? "Pagar" : "Receber"}</button><button class="ic" onclick="billForm('${b.id}')">✎</button>`}<button class="ic" onclick="delBill('${b.id}')">🗑</button></span></div>`; };
  const tot = t => sum(open.filter(b => b.tipo === t), b => b.valor);
  return `<h2>Contas a pagar e receber</h2><div class="row"><button onclick="billForm()">+ Nova conta</button></div>
  <div class="kpis"><div class="kpi"><small>A pagar</small><b class="num neg">${money(tot("saida"))}</b></div><div class="kpi"><small>A receber</small><b class="num pos">${money(tot("entrada"))}</b></div></div>
  <section class="card"><h3>Pendentes</h3>${open.map(row).join("") || empty("Nenhuma conta pendente.")}</section>
  ${done.length ? `<section class="card"><h3>Últimas quitadas</h3>${done.map(row).join("")}</section>` : ""}`;
};
function billForm(id) {
  if (!S.banks.length) return info("Cadastre um banco", "Crie primeiro ao menos um banco na aba Bancos.");
  const b = id ? S.bills.find(x => x.id === id) : { desc: "", valor: "", venc: todayISO(), tipo: "saida", bancoId: S.banks[0].id, catId: "", subId: "" };
  openModal(`<h3>${id ? "Editar" : "Nova"} conta</h3><div class="form">${fld("Tipo", `<select id="b_tipo" onchange="$('#f_cat').innerHTML=catOpts(this.value,'','Sem categoria');$('#f_sub').innerHTML=subOpts('','')">${opts([["saida", "A pagar"], ["entrada", "A receber"]], b.tipo)}</select>`)}${fld("Valor (R$)", `<input id="b_val" inputmode="decimal" value="${b.valor === "" ? "" : centsToInput(b.valor)}">`)}${fld("Vencimento", `<input id="b_venc" type="date" value="${b.venc}">`)}${fld("Banco", `<select id="b_banco">${bankOpts(b.bancoId)}</select>`)}${fld("Categoria", `<select id="f_cat" onchange="$('#f_sub').innerHTML=subOpts(this.value,'')">${catOpts(b.tipo, b.catId, "Sem categoria")}</select>`)}${fld("Subcategoria", `<select id="f_sub">${subOpts(b.catId, b.subId)}</select>`)}${fld("Descrição", `<input id="b_desc" maxlength="80" value="${esc(b.desc)}">`, "full")}${id ? "" : fld("Repetir (meses, 1 a 36)", `<input id="b_rep" type="number" min="1" max="36" value="1">`)}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveBill('${id || ""}')">Salvar</button></div>`);
}
function saveBill(id) {
  const valor = parseMoney(v("b_val")), venc = v("b_venc"), rep = id ? 1 : parseInt(v("b_rep"), 10);
  if (!(valor > 0)) return showErr("Informe um valor maior que zero."); if (!validDate(venc)) return showErr("Informe um vencimento válido."); if (!v("b_desc")) return showErr("Informe a descrição.");
  if (!bank(v("b_banco"))) return showErr("Selecione o banco."); if (!(rep >= 1 && rep <= 36)) return showErr("Repetição deve estar entre 1 e 36.");
  const o = { tipo: v("b_tipo"), valor, desc: v("b_desc"), bancoId: v("b_banco"), catId: v("f_cat"), subId: v("f_sub") };
  if (id) Object.assign(S.bills.find(x => x.id === id), o, { venc });
  else for (let k = 0; k < rep; k++) S.bills.push({ id: uid(), ...o, venc: addMonths(venc, k), desc: rep > 1 ? `${o.desc} (${k + 1}/${rep})` : o.desc, pago: false });
  save(); closeModal(); render();
}
function delBill(id) { confirmBox("Excluir esta conta? Se ela já foi paga, a transação gerada é mantida.", () => { snapshot("conta"); S.bills = S.bills.filter(b => b.id !== id); save(); render(); withUndo("", "Conta excluída."); }); }
function billPayForm(id) {
  const b = S.bills.find(x => x.id === id), out = b.tipo === "saida";
  openModal(`<h3>${out ? "Pagar" : "Receber"} — ${esc(b.desc)}</h3><p>${money(b.valor)}</p><div class="form">${fld("Data", `<input id="p_data" type="date" value="${todayISO()}">`)}${fld("Banco", `<select id="p_banco">${bankOpts(b.bancoId)}</select>`)}</div><p class="mu">Será lançada uma ${out ? "saída" : "entrada"} no banco escolhido.</p><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="billPayGo('${id}')">Confirmar</button></div>`);
}
function billPayGo(id) {
  const b = S.bills.find(x => x.id === id), data = v("p_data"), bk = v("p_banco");
  if (!validDate(data)) return showErr("Data inválida."); if (!bank(bk)) return showErr("Selecione o banco.");
  if (b.tipo === "saida") { const e = spendError(bk, b.valor, data); if (e) return showErr(e); }
  snapshot("conta"); billPay(id, data, bk); save(); closeModal(); render(); withUndo("", b.tipo === "saida" ? "Conta paga." : "Conta recebida.");
}

/* ---------- PATRIMÔNIO ---------- */
VIEWS.patrimonio = function () {
  const n = netWorth(), keys = Object.keys(S.nwHist).sort().slice(-12);
  return `<h2>Patrimônio líquido</h2><div class="kpis"><div class="kpi"><small>Patrimônio líquido</small><b class="num ${n.total >= 0 ? "pos" : "neg"}">${money(n.total)}</b></div></div>
  <section class="card"><h3>Composição</h3><div class="list"><div class="li"><span>Saldo dos bancos</span><b>${money(n.banks)}</b></div><div class="li"><span>+ Investimentos / poupanças</span><b class="pos">${money(n.invs)}</b></div><div class="li"><span>+ Bens</span><b class="pos">${money(n.assets)}</b></div><div class="li"><span>− Dívidas (saldo devedor)</span><b class="neg">${money(n.debts)}</b></div><div class="li"><span>− Faturas de cartão em aberto (até o fim do mês)</span><b class="neg">${money(n.cards)}</b></div><div class="li tot"><span>= Patrimônio líquido</span><b class="num">${money(n.total)}</b></div></div></section>
  <section class="card"><h3>Evolução (registrada mês a mês)</h3>${keys.length >= 2 ? areaChart(keys.map(ymShort), keys.map(k => S.nwHist[k]), "#a78bfa") : empty("A evolução aparece conforme os meses passam — o app registra o patrimônio de cada mês ao ser aberto.")}</section>
  <section class="card"><h3>Bens (imóvel, veículo, etc.)</h3><div class="row"><button class="ghost" onclick="assetForm()">+ Novo bem</button></div>${S.assets.map(a => `<div class="li"><span><b>${esc(a.nome)}</b></span><span><b>${money(a.valor)}</b> <button class="ic" onclick="assetForm('${a.id}')">✎</button><button class="ic" onclick="delAsset('${a.id}')">🗑</button></span></div>`).join("")}</section>`;
};
function assetForm(id) {
  const a = id ? S.assets.find(x => x.id === id) : { nome: "", valor: "" };
  openModal(`<h3>${id ? "Editar" : "Novo"} bem</h3><div class="form">${fld("Nome", `<input id="a_nome" maxlength="40" value="${esc(a.nome)}">`, "full")}${fld("Valor atual (R$)", `<input id="a_val" inputmode="decimal" value="${a.valor === "" ? "" : centsToInput(a.valor)}">`, "full")}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveAsset('${id || ""}')">Salvar</button></div>`);
}
function saveAsset(id) {
  const valor = parseMoney(v("a_val")); if (!v("a_nome")) return showErr("Informe o nome."); if (!(valor > 0)) return showErr("Informe um valor maior que zero.");
  if (id) Object.assign(S.assets.find(x => x.id === id), { nome: v("a_nome"), valor }); else S.assets.push({ id: uid(), nome: v("a_nome"), valor });
  recordNetWorth(); save(); closeModal(); render();
}
function delAsset(id) { confirmBox("Excluir este bem?", () => { S.assets = S.assets.filter(a => a.id !== id); recordNetWorth(); save(); render(); }); }

/* ---------- DÍVIDAS ---------- */
VIEWS.dividas = function () {
  return `<h2>Dívidas e financiamentos</h2><p class="mu">Tabela Price (parcelas fixas). Use a taxa de juros mensal do contrato.</p><div class="row"><button onclick="debtForm()">+ Nova dívida</button></div>
  ${S.debts.map(d => { const i = debtInfo(d), pc = i.pagas / d.parcelas * 100; return `<section class="card"><div class="li"><span><b>${esc(d.nome)}</b><br><small class="mu">${d.parcelas}x de ${money(i.pmt)} · ${String(d.taxa).replace(".", ",")}% ao mês</small></span><b class="num">${money(i.saldo)}</b></div>${bar(pc, "#fb923c")}
  <div class="stats"><div><small>Parcelas pagas</small><b>${i.pagas}/${d.parcelas}</b></div><div><small>Falta pagar (com juros)</small><b>${money(i.restante)}</b></div><div><small>Próxima</small><b>${i.pagas < d.parcelas ? fmtDate(i.sc[i.pagas].data) : "quitada"}</b></div></div>
  <div class="row wrap">${i.pagas < d.parcelas ? `<button onclick="debtPayForm('${d.id}')">Pagar parcela ${i.pagas + 1}</button><button class="alt" onclick="debtSim('${d.id}')">Simular quitação</button>` : ""}<button class="ghost" onclick="debtTable('${d.id}')">Tabela</button><button class="ic" onclick="debtForm('${d.id}')">✎</button><button class="ic" onclick="delDebt('${d.id}')">🗑</button></div></section>`; }).join("") || empty("Nenhuma dívida cadastrada.")}`;
};
function debtForm(id) {
  const d = id ? S.debts.find(x => x.id === id) : { nome: "", principal: "", taxa: "", parcelas: "", inicio: todayISO(), pagas: 0, bancoId: "" };
  openModal(`<h3>${id ? "Editar" : "Nova"} dívida</h3><div class="form">${fld("Nome", `<input id="d_nome" maxlength="40" value="${esc(d.nome)}">`, "full")}${fld("Valor financiado (R$)", `<input id="d_val" inputmode="decimal" value="${d.principal === "" ? "" : centsToInput(d.principal)}">`)}${fld("Juros ao mês (%)", `<input id="d_tx" inputmode="decimal" value="${d.taxa === "" ? "" : String(d.taxa).replace(".", ",")}">`)}${fld("Nº de parcelas", `<input id="d_n" type="number" min="1" max="480" value="${d.parcelas}">`)}${fld("1ª parcela em", `<input id="d_ini" type="date" value="${d.inicio}">`)}${fld("Já pagas", `<input id="d_pg" type="number" min="0" value="${d.pagas}">`)}${fld("Banco que paga (opcional)", `<select id="d_banco">${bankOpts(d.bancoId, "Só marcar como paga")}</select>`)}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveDebt('${id || ""}')">Salvar</button></div>`);
}
function saveDebt(id) {
  const principal = parseMoney(v("d_val")), taxa = v("d_tx") === "" ? 0 : parseFloat(v("d_tx").replace(",", ".")), n = parseInt(v("d_n"), 10), pagas = parseInt(v("d_pg"), 10) || 0;
  if (!v("d_nome")) return showErr("Informe o nome."); if (!(principal > 0)) return showErr("Informe o valor financiado."); if (isNaN(taxa) || taxa < 0 || taxa > 50) return showErr("Juros inválidos (0 a 50% ao mês).");
  if (!(n >= 1 && n <= 480)) return showErr("Parcelas devem estar entre 1 e 480."); if (!validDate(v("d_ini"))) return showErr("Data da 1ª parcela inválida."); if (pagas < 0 || pagas > n) return showErr("Parcelas pagas inválidas.");
  const o = { nome: v("d_nome"), principal, taxa, parcelas: n, inicio: v("d_ini"), pagas, bancoId: v("d_banco") };
  if (id) Object.assign(S.debts.find(x => x.id === id), o); else S.debts.push({ id: uid(), ...o });
  recordNetWorth(); save(); closeModal(); render();
}
function delDebt(id) { confirmBox("Excluir esta dívida? Lançamentos já feitos são mantidos.", () => { S.debts = S.debts.filter(d => d.id !== id); recordNetWorth(); save(); render(); }); }
function debtTable(id) {
  const d = S.debts.find(x => x.id === id), i = debtInfo(d);
  openModal(`<h3>${esc(d.nome)} — tabela</h3><div class="pvl" style="max-height:60vh">${i.sc.map(x => `<div class="li ${x.k <= i.pagas ? "paid" : ""}"><span>${x.k}/${d.parcelas} · ${fmtDate(x.data)}<br><small class="mu">juros ${money(x.juros)} · amort. ${money(x.am)}</small></span><span><b>${money(x.pay)}</b><br><small class="mu">saldo ${money(x.saldo)}</small></span></div>`).join("")}</div><div class="row end"><button onclick="closeModal()">Fechar</button></div>`);
}
function debtPayForm(id) {
  const d = S.debts.find(x => x.id === id), i = debtInfo(d), p = i.sc[i.pagas];
  confirmBox(`Pagar a parcela <b>${p.k}/${d.parcelas}</b> de ${money(p.pay)}?${bank(d.bancoId) ? ` Será lançada como saída no banco <b>${esc(bank(d.bancoId).nome)}</b>.` : " Será apenas marcada como paga."}`, () => {
    if (bank(d.bancoId)) { const e = spendError(d.bancoId, p.pay, todayISO()); if (e) return info("Saldo insuficiente", esc(e)); }
    snapshot("dívida"); d.pagas++;
    if (bank(d.bancoId)) { const c = S.cats.find(x => x.nome === "Dívidas e empréstimos"), sb = c && S.subs.find(x => x.catId === c.id && x.nome === "Parcela"); S.tx.push(...buildTx({ tipo: "saida", desc: `${d.nome} — parcela ${p.k}/${d.parcelas}`, valor: p.pay, data: todayISO(), bancoId: d.bancoId, catId: c ? c.id : "", subId: sb ? sb.id : "", forma: "transferencia", cartaoId: "", parcelas: 1, obs: "", tags: [], anexos: [] })); }
    recordNetWorth(); save(); render(); withUndo("", "Parcela paga.");
  }, "Pagar");
}
function debtSim(id) {
  const d = S.debts.find(x => x.id === id), i = debtInfo(d);
  openModal(`<h3>Simular quitação — ${esc(d.nome)}</h3><p class="mu">Saldo devedor: <b>${money(i.saldo)}</b>. Pagando um valor extra agora, a parcela continua a mesma e o prazo diminui.</p><div class="form">${fld("Valor extra (R$)", `<input id="s_ex" inputmode="decimal" oninput="debtSimGo('${id}')" placeholder="0,00">`, "full")}</div><div id="s_res"></div><div class="row end"><button onclick="closeModal()">Fechar</button></div>`);
}
function debtSimGo(id) {
  const d = S.debts.find(x => x.id === id), i = debtInfo(d), ex = parseMoney(v("s_ex")), el = $("#s_res");
  if (!(ex > 0)) { el.innerHTML = ""; return; }
  const r = debtEarly(d, Math.min(ex, i.saldo));
  el.innerHTML = !r ? `<p class="neg">Esse valor não cobre os juros do período.</p>` : r.n === 0 ? `<p class="pos">Quita a dívida por completo. Economia de juros: <b>${money(r.eco)}</b>.</p>` : `<div class="list"><div class="li"><span>Parcelas restantes</span><b>${i.sc.length - i.pagas} → ${r.n}</b></div><div class="li"><span>Total a pagar (com o extra)</span><b>${money(r.total)}</b></div><div class="li tot"><span>Economia de juros</span><b class="${r.eco >= 0 ? "pos" : "neg"}">${money(r.eco)}</b></div></div>`;
}

/* ---------- PROJETOS (metas de gasto por tag) ---------- */
VIEWS.projetos = function () {
  const goals = S.tagGoals, others = allTags().filter(g => !goals.some(x => x.tag === g));
  return `<h2>Projetos</h2><p class="mu">Acompanhe os gastos de uma tag (ex.: viagem, reforma) contra um limite. Use as tags nos lançamentos.</p><div class="row"><button onclick="tagGoalForm()">+ Novo projeto</button></div>
  ${goals.map(g => { const u = tagSpent(g.tag), p = u / g.teto * 100, ts = S.tx.filter(t => t.tipo === "saida" && (t.tags || []).includes(g.tag)).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 5); return `<section class="card"><div class="li"><span><b>#${esc(g.tag)}</b> ${p >= 100 ? `<em class="tag bad">estourado</em>` : p >= S.settings.alertas.orcamento ? `<em class="tag warn">perto do limite</em>` : ""}<br><small class="mu">${money(u)} de ${money(g.teto)} · restam ${money(Math.max(0, g.teto - u))}</small></span><b class="num">${pct(p)}</b></div>${bar(p, p >= 100 ? "#f87171" : "#22d3ee")}${ts.map(t => `<div class="li"><span>${fmtDate(t.data)} · ${esc(t.desc)}</span><b class="neg">${money(t.valor)}</b></div>`).join("")}<div class="row"><button class="ic" onclick="tagGoalForm('${g.id}')">✎</button><button class="ic" onclick="delTagGoal('${g.id}')">🗑</button></div></section>`; }).join("")}
  ${others.length ? `<section class="card"><h3>Outras tags</h3>${others.map(g => `<div class="li"><span>#${esc(g)}</span><b>${money(tagSpent(g))}</b></div>`).join("")}</section>` : ""}`;
};
function tagGoalForm(id) {
  const g = id ? S.tagGoals.find(x => x.id === id) : { tag: "", teto: "" };
  openModal(`<h3>${id ? "Editar" : "Novo"} projeto</h3><div class="form">${fld("Tag", `<input id="t_tag" list="t_list" maxlength="30" value="${esc(g.tag)}" placeholder="viagem"><datalist id="t_list">${allTags().map(t => `<option value="${esc(t)}">`).join("")}</datalist>`, "full")}${fld("Limite de gastos (R$)", `<input id="t_teto" inputmode="decimal" value="${g.teto === "" ? "" : centsToInput(g.teto)}">`, "full")}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveTagGoal('${id || ""}')">Salvar</button></div>`);
}
function saveTagGoal(id) {
  const tag = v("t_tag").replace(/^#/, "").trim(), teto = parseMoney(v("t_teto"));
  if (!tag) return showErr("Informe a tag."); if (!(teto > 0)) return showErr("Informe um limite maior que zero."); if (S.tagGoals.some(x => x.tag === tag && x.id !== id)) return showErr("Já existe um projeto com essa tag.");
  if (id) Object.assign(S.tagGoals.find(x => x.id === id), { tag, teto }); else S.tagGoals.push({ id: uid(), tag, teto });
  save(); closeModal(); render();
}
function delTagGoal(id) { S.tagGoals = S.tagGoals.filter(x => x.id !== id); save(); render(); }

/* widget de saldo (Android) */
function updateWidget() {
  try {
    if (!window.NovaNative || !window.NovaNative.setWidget) return;
    const hid = S.settings.hide || S.settings.pin, nx = invoices().filter(i => i.rest > 0 && i.venc >= todayISO()).sort((a, b) => a.venc.localeCompare(b.venc))[0];
    window.NovaNative.setWidget(hid ? "R$ ••••" : brl(totalBalance()), nx ? `Fatura ${nx.c.nome} · ${fmtDate(nx.venc).slice(0, 5)} · ${hid ? "••••" : brl(nx.rest)}` : "Sem faturas a vencer");
  } catch (e) { /* opcional */ }
}

function cashflowHtml() {
  const c = cashflow(30), labs = c.days.map((x, i) => i % 6 === 0 ? fmtDate(x.d).slice(0, 5) : "");
  const first = c.days.find(x => x.saldo < 0);
  return `${areaChart(labs, c.days.map(x => x.saldo), "#22d3ee")}<p class="mu">Considera contas a pagar/receber, recorrentes previstas e faturas a vencer. Menor saldo no período: <b class="${c.min < 0 ? "neg" : "pos"}">${money(c.min)}</b>${first ? ` — fica negativo em ${fmtDate(first.d)}.` : "."}</p>`;
}
function annualHtml() {
  const y = +month.slice(0, 4); let a = 0, b = 0;
  const rows = Array.from({ length: 12 }, (_, i) => { const m1 = y + "-" + pad2(i + 1), m0 = (y - 1) + "-" + pad2(i + 1), o1 = monthOut(m1), o0 = monthOut(m0); a += o1; b += o0; return `<div class="li cmp"><span>${MONTHS[i]}</span><span>${money(o1)} <small class="mu">vs ${money(o0)}</small></span><b class="${o1 > o0 ? "neg" : "pos"}">${o0 || o1 ? delta(o1, o0) : "—"}</b></div>`; });
  return `<p class="mu">Saídas por mês.</p>${rows.join("")}<div class="li cmp tot"><span>Total</span><span>${money(a)} <small class="mu">vs ${money(b)}</small></span><b class="${a > b ? "neg" : "pos"}">${a || b ? delta(a, b) : "—"}</b></div>`;
}
function xlsHtml(rd) {
  const e = x => String(x == null ? "" : x).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const rows = rd.txs.map(t => `<tr><td>${fmtDate(t.data)}</td><td>${t.tipo === "entrada" ? "Entrada" : "Saída"}</td><td>${e(t.desc)}</td><td>${e(catName(t.catId))}</td><td>${e((sub(t.subId) || {}).nome)}</td><td>${e((bank(txBank(t)) || {}).nome)}</td><td>${e(METHODS[t.forma] || "")}</td><td>${t.parcelas > 1 ? t.parcela + "/" + t.parcelas : ""}</td><td>${(t.valor / 100).toFixed(2).replace(".", ",")}</td></tr>`).join("");
  return `<html><head><meta charset="utf-8"></head><body><table border="1"><tr><th>Data</th><th>Tipo</th><th>Descrição</th><th>Categoria</th><th>Subcategoria</th><th>Banco</th><th>Forma</th><th>Parcela</th><th>Valor (R$)</th></tr>${rows}</table></body></html>`;
}
