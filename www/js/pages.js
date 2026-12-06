"use strict";
/* ===== UI: demais abas, privacidade e inicialização ===== */

/* ---------- BANCOS ---------- */
VIEWS.bancos = function () {
  return `<h2>Bancos</h2><div class="row"><button onclick="bankForm()">+ Novo banco</button></div>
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
  const cs = S.cards.filter(c => c.bancoId === id).length, ts = S.tx.filter(t => t.bancoId === id || txBank(t) === id).length, rs = S.rules.filter(r => r.bancoId === id).length;
  if (cs || ts || rs) return info("Não é possível excluir", `Este banco tem ${[cs && cs + " cartão(ões)", ts && ts + " transação(ões)", rs && rs + " regra(s) recorrente(s)"].filter(Boolean).join(", ")} vinculado(s). Remova ou mova esses itens antes de excluir o banco.`);
  confirmBox(`Excluir o banco <b>${esc(bank(id).nome)}</b>?`, () => { S.banks = S.banks.filter(b => b.id !== id); save(); render(); });
}

/* ---------- CARTÕES ---------- */
VIEWS.cartoes = function () {
  const m = month;
  return `<h2>Cartões</h2><div class="row"><button onclick="cardForm()">+ Novo cartão</button></div>
  ${S.cards.map(c => { const used = cardUsed(c), p = cardPct(c), av = cardAvail(c), b = bank(c.bancoId); return `<section class="card" style="border-color:${c.cor}55"><div class="li"><span><i class="dot lg" style="background:${c.cor}"></i><b>${esc(c.nome)}</b> <small class="mu">${esc(c.bandeira)} · ${esc(b ? b.nome : "—")}</small><br><small class="mu">Fecha dia ${c.fechamento} · vence dia ${c.vencimento}</small></span><b class="num">${money(c.limite)}</b></div>
  ${bar(p, p >= 100 ? "#f87171" : p >= 80 ? "#fbbf24" : c.cor)}
  <div class="stats"><div><small>Fatura de ${ymLabel(m)}</small><b>${money(invoiceTotal(c, m))}</b></div><div><small>Parcelas futuras</small><b>${money(cardFuture(c, m))}</b></div><div><small>Limite usado</small><b>${pct(p, 1)}</b></div><div><small>Limite disponível</small><b class="${av < 0 ? "neg" : "pos"}">${money(av)}</b></div></div>
  <small class="mu">Limite usado = ${money(used)} em faturas ainda não pagas (inclui parcelas futuras).</small>
  <div class="row end wrap"><button onclick="openExtrato('card','${c.id}')">▤ Extrato</button><button class="ghost" onclick="cardForm('${c.id}')">✎ Editar</button><button class="ghost" onclick="delCard('${c.id}')">🗑 Excluir</button></div></section>`; }).join("") || empty("Nenhum cartão cadastrado.")}`;
};
function cardForm(id) {
  if (!S.banks.length) return info("Cadastre um banco", "Todo cartão precisa estar vinculado a um banco. Crie um banco primeiro.");
  const c = id ? card(id) : { nome: "", bancoId: S.banks[0].id, bandeira: "Visa", limite: "", fechamento: 5, vencimento: 12, cor: COLORS[2] };
  openModal(`<h3>${id ? "Editar" : "Novo"} cartão</h3><div class="form">${fld("Nome", `<input id="f_nome" value="${esc(c.nome)}" maxlength="40">`, "full")}${fld("Banco", `<select id="f_banco">${bankOpts(c.bancoId)}</select>`)}${fld("Bandeira", `<select id="f_band">${opts(BRANDS.map(x => [x, x]), c.bandeira)}</select>`)}${fld("Limite máximo (R$)", `<input id="f_lim" inputmode="decimal" value="${c.limite === "" ? "" : centsToInput(c.limite)}">`)}${fld("Dia de fechamento", `<input id="f_fech" type="number" min="1" max="31" value="${c.fechamento}">`)}${fld("Dia de vencimento", `<input id="f_venc" type="number" min="1" max="31" value="${c.vencimento}">`)}${fld("Cor", colorOpts(c.cor), "full")}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveCard('${id || ""}')">Salvar</button></div>`);
}
function saveCard(id) {
  const lim = parseMoney(v("f_lim")), f = parseInt(v("f_fech"), 10), d = parseInt(v("f_venc"), 10);
  if (!v("f_nome")) return showErr("Informe o nome do cartão."); if (!bank(v("f_banco"))) return showErr("Selecione o banco.");
  if (!(lim > 0)) return showErr("Informe um limite maior que zero."); if (!(f >= 1 && f <= 31 && d >= 1 && d <= 31)) return showErr("Dias de fechamento e vencimento devem estar entre 1 e 31.");
  const o = { nome: v("f_nome"), bancoId: v("f_banco"), bandeira: v("f_band"), limite: lim, fechamento: f, vencimento: d, cor: colorVal() };
  if (id) Object.assign(card(id), o); else S.cards.push({ id: uid(), ...o });
  save(); closeModal(); render();
}
function delCard(id) {
  const ts = S.tx.filter(t => t.cartaoId === id).length, rs = S.rules.filter(r => r.cartaoId === id).length;
  if (ts || rs) return info("Não é possível excluir", `Este cartão tem ${[ts && ts + " transação(ões)", rs && rs + " regra(s) recorrente(s)"].filter(Boolean).join(" e ")} vinculada(s).`);
  confirmBox(`Excluir o cartão <b>${esc(card(id).nome)}</b>?`, () => { S.cards = S.cards.filter(c => c.id !== id); save(); render(); });
}

/* ---------- EXTRATO (cartão / banco) ---------- */
const EX = { kind: "card", id: "", sort: "data", dir: "desc", scope: "all" };
function openExtrato(kind, id) { Object.assign(EX, { kind, id, sort: "data", dir: "desc", scope: "all" }); go("extrato"); }
function exSet(k, val) { EX[k] = val; render(); }
function exList() {
  let l = S.tx.filter(t => EX.kind === "card" ? t.cartaoId === EX.id && t.forma === "credito" : txBank(t) === EX.id);
  if (EX.scope === "month") l = l.filter(t => t.data.slice(0, 7) === month);
  const k = { data: t => t.data, valor: t => t.valor, categoria: t => catName(t.catId).toLowerCase(), parcelas: t => t.parcelas * 100 + t.parcela }[EX.sort], m = EX.dir === "asc" ? 1 : -1;
  return l.sort((a, b) => { const x = k(a), y = k(b); return (x < y ? -1 : x > y ? 1 : a.data.localeCompare(b.data)) * m; });
}
VIEWS.extrato = function () {
  const item = EX.kind === "card" ? card(EX.id) : bank(EX.id);
  if (!item) { page = EX.kind === "card" ? "cartoes" : "bancos"; return VIEWS[page](); }
  const l = exList(), ent = sum(l.filter(t => t.tipo === "entrada"), t => t.valor), sai = sum(l.filter(t => t.tipo === "saida"), t => t.valor);
  return `<h2>Extrato — ${esc(item.nome)}</h2><div class="row wrap"><button class="ghost" onclick="go('${EX.kind === "card" ? "cartoes" : "bancos"}')">← Voltar</button></div>
  <section class="card"><div class="filters">
    <label class="fld"><span>Ordenar por</span><select onchange="exSet('sort',this.value)">${opts([["data", "Data"], ["categoria", "Categoria"], ["valor", "Valor"], ["parcelas", "Parcelas"]], EX.sort)}</select></label>
    <label class="fld"><span>Ordem</span><select onchange="exSet('dir',this.value)">${opts([["desc", "Maior → menor / mais recente"], ["asc", "Menor → maior / mais antigo"]], EX.dir)}</select></label>
    <label class="fld"><span>Período</span><select onchange="exSet('scope',this.value)">${opts([["all", "Tudo"], ["month", "Mês selecionado (" + ymLabel(month) + ")"]], EX.scope)}</select></label>
  </div>
  <div class="li tot"><span>${l.length} ${l.length === 1 ? "lançamento" : "lançamentos"}</span><b>${EX.kind === "card" ? "Total " + money(sai) : "Entradas " + money(ent) + " · Saídas " + money(sai)}</b></div>
  ${l.map(txRow).join("") || empty("Nenhum lançamento.")}</section>`;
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
  return `<h2>Objetivos</h2><div class="row"><button onclick="goalForm()">+ Novo objetivo</button></div>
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
  return `<h2>Categorias</h2><div class="row"><button onclick="catForm()">+ Nova categoria</button></div>${sec("saida", "Saídas")}${sec("entrada", "Entradas")}`;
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
  openModal(`<h3>Orçamento — ${esc(cat(id).nome)}</h3><div class="form">${fld("Teto mensal (R$)", `<input id="f_teto" inputmode="decimal" value="${S.budgets[id] ? centsToInput(S.budgets[id]) : ""}">`, "full")}</div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveBudget('${id}')">Salvar</button></div>`);
}
function saveBudget(id) { const t = parseMoney(v("f_teto")); if (!(t > 0)) return showErr("Informe um teto maior que zero."); S.budgets[id] = t; save(); closeModal(); render(); }
function rmBudget(id) { delete S.budgets[id]; save(); render(); }

/* ---------- RECORRENTES ---------- */
VIEWS.recorrentes = function () {
  return `<h2>Recorrentes</h2><p class="mu">Aluguel, assinaturas, contas fixas e receitas fixas. A transação é criada sozinha no dia escolhido, uma vez por mês.</p><div class="row"><button onclick="ruleForm()">+ Nova regra</button></div>
  ${S.rules.map(r => { const c = card(r.cartaoId), b = bank(c ? c.bancoId : r.bancoId); return `<section class="card ${r.ativa ? "" : "paused"}"><div class="li"><span><i class="dot lg" style="background:${catColor(r.catId)}"></i><b>${esc(r.desc)}</b> ${r.ativa ? "" : `<em class="tag warn">pausada</em>`}<br><small class="mu">${r.tipo === "entrada" ? "Entrada" : "Saída"} · dia ${r.dia} · ${esc(catName(r.catId))}${sub(r.subId) ? " › " + esc(sub(r.subId).nome) : ""} · ${esc(c ? c.nome : b ? b.nome : "—")}</small></span><b class="num ${r.tipo === "entrada" ? "pos" : "neg"}">${money(r.valor)}</b></div><div class="row end wrap"><button class="ghost" onclick="toggleRule('${r.id}')">${r.ativa ? "⏸ Pausar" : "▶ Retomar"}</button><button class="ghost" onclick="ruleForm('${r.id}')">✎ Editar</button><button class="ghost" onclick="delRule('${r.id}')">🗑 Excluir</button></div></section>`; }).join("") || empty("Nenhuma regra recorrente.")}`;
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
  </div><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveRule('${id || ""}')">Salvar</button></div>`);
  if (tipo === "saida" && r.cartaoId) { $("#f_banco").value = card(r.cartaoId).bancoId; $("#f_banco").disabled = true; }
  window._ruleTipo = tipo;
}
function saveRule(id) {
  const tipo = window._ruleTipo, valor = parseMoney(v("f_valor")), dia = parseInt(v("f_dia"), 10), cd = card(v("f_cartao"));
  if (!(valor > 0)) return showErr("Informe um valor maior que zero."); if (!v("f_desc")) return showErr("Informe a descrição.");
  if (!(dia >= 1 && dia <= 31)) return showErr("Dia deve estar entre 1 e 31.");
  const bancoId = cd ? cd.bancoId : v("f_banco"); if (!bank(bancoId)) return showErr("Selecione o banco.");
  const o = { tipo, desc: v("f_desc"), valor, catId: v("f_cat"), subId: v("f_sub"), bancoId, cartaoId: cd ? cd.id : "", dia };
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

/* ---------- PRIVACIDADE ---------- */
let locked = false, lockFails = 0, lockUntil = 0, hiddenAt = 0, picking = false;
function showLock() {
  locked = true; document.body.classList.add("locked"); $("#main").innerHTML = ""; closeModal();
  $("#lock").innerHTML = `<div class="lockbox"><div class="logo big">NOVA<span>•</span>FIN</div><p>Digite seu PIN</p><input id="lk" type="password" inputmode="numeric" maxlength="8" autocomplete="off" onkeydown="if(event.key==='Enter')tryUnlock()"><div id="lkerr" class="err"></div><button onclick="tryUnlock()">Desbloquear</button></div>`;
  $("#lock").classList.remove("hidden"); setTimeout(() => { const e = $("#lk"); if (e) e.focus(); }, 50);
}
async function tryUnlock() {
  const e = $("#lkerr"), pin = $("#lk").value;
  if (Date.now() < lockUntil) { e.textContent = "Muitas tentativas. Aguarde alguns segundos."; return; }
  if (await checkPin(pin)) { locked = false; lockFails = 0; document.body.classList.remove("locked"); $("#lock").classList.add("hidden"); $("#lock").innerHTML = ""; render(); }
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
  S.settings.pin = null; save(); closeModal(); toast("PIN removido.");
}

/* ---------- DADOS (backup) ---------- */
function dataMenu() {
  openModal(`<h3>Dados</h3><p class="mu">Backup em JSON (sem os anexos). Importar substitui os dados atuais; o PIN e a preferência de ocultar valores são mantidos.</p><div class="col gap"><button onclick="backupExport()">Exportar backup</button><label class="btn ghost">Importar backup<input type="file" accept=".json,application/json" class="hidden" onchange="backupImport(this)"></label><button class="ghost" onclick="closeModal()">Fechar</button></div>`);
}
function backupExport() { const d = { ...S, settings: { ...S.settings, pin: null } }; shareBlob("novafin-backup-" + todayISO() + ".json", new Blob([JSON.stringify(d)], { type: "application/json" }), "application/json"); }
function backupImport(inp) {
  const f = inp.files[0]; if (!f) return; const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result); if (!d || d.v !== 2 || !Array.isArray(d.tx) || !Array.isArray(d.banks)) throw 0;
      confirmBox("Substituir todos os dados atuais pelo backup?", () => { d.settings = { ...S.settings }; S = d; const f = freshState(); Object.keys(f).forEach(k => { if (S[k] === undefined) S[k] = f[k]; }); save(); runRecurring(); render(); toast("Backup importado."); }, "Substituir");
    } catch (e) { toast("Arquivo de backup inválido."); }
  };
  r.readAsText(f);
}

/* ---------- INICIALIZAÇÃO ---------- */
function refreshAuto() { runRecurring(); ensureWeekly(); }
function boot() {
  $("#mprev").onclick = () => chMonth(-1); $("#mnext").onclick = () => chMonth(1); $("#mlabel").onclick = () => chMonth(0);
  $("#eyeBtn").onclick = toggleHide; $("#lockBtn").onclick = pinMenu; $("#dataBtn").onclick = dataMenu;
  $("#modal").addEventListener("mousedown", e => { if (e.target.id === "modal") closeModal(); });
  document.addEventListener("click", e => { if (e.target && e.target.type === "file") picking = true; }, true);
  refreshAuto(); scheduleWeeklyNotifications();
  if (S.settings.pin) showLock(); else render();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (S.settings.pin && !locked && !picking && hiddenAt && Date.now() - hiddenAt > 60000) showLock();
    picking = false; refreshAuto(); if (!locked && $("#modal").classList.contains("hidden")) render();
  });
}
boot();
