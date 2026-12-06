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
  openModal(`<h3>${id ? "Editar" : "Novo"} cartão</h3><div class="form">${fld("Nome", `<input id="f_nome" value="${esc(c.nome)}" maxlength="40">`, "full")}${fld("Banco", `<select id="f_banco">${bankOpts(c.bancoId)}</select>`)}${fld("Bandeira", `<select id="f_band">${opts(BRANDS.map(x => [x, x]), c.bandeira)}</select>`)}${fld("Limite máximo (R$)", `<input id="f_lim" inputmode="decimal" value="${c.limite === "" ? "" : centsToInput(c.limite)}">`)}${fld("Dia de fechamento", `<input id="f_fech" type="number" min="1" max="31" value="${c.fechamento}">`)}${fld("Dia de vencimento", `<input id="f_venc" type="number" min="1" max="31" value="${c.vencimento}">`)}${fld("Cor", colorOpts(c.cor), "full")}<label class="chk full"><input type="checkbox" id="f_deb"${c.debitoAuto ? " checked" : ""}> Débito automático: pagar a fatura no vencimento, saindo do banco do cartão</label></div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveCard('${id || ""}')">Salvar</button></div>`);
}
function saveCard(id) {
  const lim = parseMoney(v("f_lim")), f = parseInt(v("f_fech"), 10), d = parseInt(v("f_venc"), 10);
  if (!v("f_nome")) return showErr("Informe o nome do cartão."); if (!bank(v("f_banco"))) return showErr("Selecione o banco.");
  if (!(lim > 0)) return showErr("Informe um limite maior que zero."); if (!(f >= 1 && f <= 31 && d >= 1 && d <= 31)) return showErr("Dias de fechamento e vencimento devem estar entre 1 e 31.");
  const o = { nome: v("f_nome"), bancoId: v("f_banco"), bandeira: v("f_band"), limite: lim, fechamento: f, vencimento: d, cor: colorVal(), debitoAuto: $("#f_deb").checked };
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
VIEWS.fatura = function () {
  const c = card(FT.cardId); if (!c) { page = "cartoes"; return VIEWS.cartoes(); }
  const i = invFor(c, month), [st, cls] = invStatus(i), txs = [...i.txs].sort((a, b) => b.data.localeCompare(a.data));
  return `<h2>Fatura — ${esc(c.nome)}</h2><div class="row wrap"><button class="ghost" onclick="go('cartoes')">← Voltar</button><button class="ghost" onclick="openExtrato('card','${c.id}')">▤ Extrato do cartão</button></div>
  <p class="mu">Use as setas do topo para trocar o mês de vencimento da fatura.</p>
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
const pendRow = i => `<div class="tx"><i class="dot" style="background:${i.c.cor}"></i><div class="tm"><b>Fatura ${esc(i.c.nome)} (vence ${fmtDate(i.venc)})</b><small>Sem pagamento registrado — debitada do saldo no vencimento</small></div><div class="ta neg">−${money(i.rest)}</div><div class="acts"><button class="ic" title="Registrar pagamento" onclick="payForm('${i.c.id}','${i.venc}')">✔</button></div></div>`;

/* ---------- EXTRATO (cartão / banco) ---------- */
const EX = { kind: "card", id: "", sort: "data", dir: "desc", scope: "all" };
function openExtrato(kind, id) { Object.assign(EX, { kind, id, sort: "data", dir: "desc", scope: "all" }); go("extrato"); }
function exSet(k, val) { EX[k] = val; render(); }
// Itens do extrato: { data, valor (com sinal), cat, parc, html }
function exItems() {
  const tx = t => ({ data: t.data, valor: t.tipo === "entrada" ? t.valor : -t.valor, cat: catName(t.catId).toLowerCase(), parc: t.parcelas * 100 + t.parcela, html: txRow(t) });
  if (EX.kind === "card") return S.tx.filter(t => t.cartaoId === EX.id && t.forma === "credito").map(tx).concat(S.payments.filter(p => p.cartaoId === EX.id).map(p => ({ data: p.data, valor: p.valor, cat: "pagamento de fatura", parc: 0, html: payRow(p) })));
  return ledger(bank(EX.id)).map(e => e.k === "tx" ? tx(e.t) : e.k === "tr" ? { data: e.x.data, valor: e.v, cat: "transferência", parc: 0, html: trRow(e.x, EX.id) } : e.k === "pay" ? { data: e.p.data, valor: e.v, cat: "pagamento de fatura", parc: 0, html: payRow(e.p) } : { data: e.data, valor: e.v, cat: "fatura de cartão", parc: 0, html: pendRow(e.i) });
}
function exList() {
  let l = exItems();
  if (EX.scope === "month") l = l.filter(t => t.data.slice(0, 7) === month);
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
    <label class="fld"><span>Período</span><select onchange="exSet('scope',this.value)">${opts([["all", "Tudo"], ["month", "Mês selecionado (" + ymLabel(month) + ")"]], EX.scope)}</select></label>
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
    ${tipo === "saida" ? (b ? budgetRow(c, b) + `<div class="row"><button class="ghost" onclick="budgetForm('${c.id}')">Alterar teto</button><button class="ghost" onclick="rmBudget('${c.id}')">Remover orçamento</button></div>` : `<div class="row"><button class="ghost" onclick="budgetForm('${c.id}')">Definir teto mensal</button></div>`) : ""}
    <details><summary>Subcategorias</summary><div class="chips">${subs.map(s => `<span class="chip">${esc(s.nome)} <button class="ic" onclick="subForm('${c.id}','${s.id}')">✎</button><button class="ic" onclick="delSub('${s.id}')">×</button></span>`).join("")}</div><button class="ghost" onclick="subForm('${c.id}')">+ Subcategoria</button></details></section>`;
  }).join("");
  return `<h2>Categorias</h2><div class="row wrap"><button onclick="catForm()">+ Nova categoria</button><button class="ghost" onclick="totalBudgetForm()">Orçamento total do mês${S.budgetTotal ? ": " + money(S.budgetTotal) : ""}</button></div>${S.budgetTotal ? `<section class="card">${totalBudgetRow(month)}</section>` : ""}${sec("saida", "Saídas")}${sec("entrada", "Entradas")}`;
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
const RP = { mode: "month", from: "", to: "", cat: "" };
function rpRange() {
  if (RP.mode === "year") return [month.slice(0, 4) + "-01-01", month.slice(0, 4) + "-12-31"];
  if (RP.mode === "custom" && validDate(RP.from) && validDate(RP.to) && RP.from <= RP.to) return [RP.from, RP.to];
  return [month + "-01", lastDay(month)];
}
function rpSet(k, val) { RP[k] = val; if (RP.mode === "custom" && !RP.from) { RP.from = month + "-01"; RP.to = lastDay(month); } render(); }
VIEWS.relatorios = function () {
  const [from, to] = rpRange(), rd = rangeData(from, to), many = rd.months.length > 12;
  const labels = rd.months.map(x => ymShort(x.m) + (many || RP.mode === "custom" ? "/" + x.m.slice(2, 4) : "")), res = rd.months.map(x => x.in - x.out);
  let acc = 0; const cum = res.map(r => (acc += r));
  const sc = Object.entries(rd.byCat).sort((a, b) => b[1] - a[1]).map(([id, val]) => ({ n: catName(id), c: catColor(id), v: val }));
  const subs = Object.entries(rd.bySub).sort((a, b) => b[1] - a[1]).slice(0, 8);
  return `<h2>Relatórios</h2>
  <section class="card"><div class="filters">
    <label class="fld"><span>Período</span><select onchange="rpSet('mode',this.value)">${opts([["month", "Mês selecionado"], ["year", "Ano do mês selecionado"], ["custom", "Período livre"]], RP.mode)}</select></label>
    ${RP.mode === "custom" ? `<label class="fld"><span>De</span><input type="date" value="${RP.from}" onchange="rpSet('from',this.value)"></label><label class="fld"><span>Até</span><input type="date" value="${RP.to}" onchange="rpSet('to',this.value)"></label>` : ""}
  </div><p class="mu">${esc(rangeTitle(from, to))}${RP.mode === "custom" && !(validDate(RP.from) && validDate(RP.to) && RP.from <= RP.to) ? " — informe datas válidas." : ""}</p>
  <div class="row wrap"><button onclick="exportReport('pdf')">⬇ Exportar PDF</button><button class="ghost" onclick="exportReport('csv')">⬇ Exportar CSV</button></div></section>
  <div class="kpis"><div class="kpi"><small>Entradas</small><b class="num pos">${money(rd.inc)}</b></div><div class="kpi"><small>Saídas</small><b class="num neg">${money(rd.out)}</b></div><div class="kpi"><small>Resultado</small><b class="num ${rd.res >= 0 ? "pos" : "neg"}">${money(rd.res)}</b></div><div class="kpi"><small>Média mensal de saídas</small><b class="num">${money(Math.round(rd.out / Math.max(1, rd.months.length)))}</b></div></div>
  <div class="grid2"><section class="card"><h3>Resultado por mês</h3>${barChart(labels, res)}</section><section class="card"><h3>Resultado acumulado</h3>${areaChart(labels, cum)}</section></div>
  <section class="card"><h3>Gastos por categoria</h3>${donutChart(sc)}</section>
  <section class="card"><h3>Evolução por categoria</h3><label class="fld"><span>Categoria</span><select onchange="RP.cat=this.value;render()">${catOpts("saida", RP.cat, "Selecione")}</select></label>${RP.cat ? barChart(rd.months.map(x => ymShort(x.m) + (many || RP.mode === "custom" ? "/" + x.m.slice(2, 4) : "")), rd.months.map(x => spendByCat(x.m)[RP.cat] || 0)) : empty("Escolha uma categoria.")}</section>
  <section class="card"><h3>Parcelas e faturas a vencer (12 meses)</h3>${upcomingHtml()}</section>
  <section class="card"><h3>Maiores subcategorias</h3>${subs.map(([id, val]) => `<div class="li"><span>${esc(sub(id).nome)} <small class="mu">${esc(catName(sub(id).catId))}</small></span><b>${money(val)}</b></div>`).join("") || empty("Sem dados no período.")}</section>`;
};
function exportReport(kind) {
  const [from, to] = rpRange(), rd = rangeData(from, to), name = "novafin-relatorio-" + from + "_" + to;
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

function refreshAuto() { runRecurring(); runAutoDebit(); ensureWeekly(); scheduleDailyReminder(); try { dailyBackup(); } catch (e) { /* opcional */ } }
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
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (S.settings.pin && !locked && !picking && hiddenAt && Date.now() - hiddenAt > 60000) showLock();
    picking = false; refreshAuto(); checkNative(); Drive.auto(); if (!locked && $("#modal").classList.contains("hidden")) render();
  });
}
boot();
