"use strict";
/* ===== UI: shell, helpers, Resumo e Transações ===== */
const $ = s => document.querySelector(s);
const v = id => { const e = document.getElementById(id); return e ? e.value.trim() : ""; };
let page = "resumo", month = todayISO().slice(0, 7);
const TABS = [["resumo", "◈", "Resumo"], ["transacoes", "⇄", "Transações"], ["bancos", "⬢", "Bancos"], ["cartoes", "▭", "Cartões"], ["investimentos", "◉", "Investimentos"], ["objetivos", "✦", "Objetivos"], ["categorias", "❖", "Categorias"], ["recorrentes", "↻", "Recorrentes"], ["simulador", "∿", "Simulador"], ["relatorios", "▥", "Relatórios"], ["calendario", "▦", "Calendário"], ["contas", "⌁", "Contas"], ["patrimonio", "◬", "Patrimônio"], ["dividas", "▼", "Dívidas"], ["projetos", "⚑", "Projetos"]];
const VIEWS = {};

const opts = (arr, sel, ph) => (ph != null ? `<option value="">${esc(ph)}</option>` : "") + arr.map(([k, l]) => `<option value="${esc(k)}"${k === sel ? " selected" : ""}>${esc(l)}</option>`).join("");
const bankOpts = (sel, ph) => opts(S.banks.map(b => [b.id, b.nome]), sel, ph);
const cardOpts = (sel, ph) => opts(S.cards.map(c => [c.id, c.nome]), sel, ph);
const catOpts = (tipo, sel, ph) => opts(S.cats.filter(c => c.tipo === tipo).map(c => [c.id, c.nome]), sel, ph);
const subOpts = (catId, sel) => opts(S.subs.filter(s => s.catId === catId).map(s => [s.id, s.nome]), sel, "Sem subcategoria");
const colorOpts = sel => `<div class="swatches">${COLORS.map(c => `<label><input type="radio" name="f_color" value="${c}"${c === sel ? " checked" : ""}><i style="background:${c}"></i></label>`).join("")}<input type="color" id="f_colorc" value="${sel}" title="Outra cor"></div>`;
const colorVal = () => { const r = document.querySelector('input[name="f_color"]:checked'); return r ? r.value : v("f_colorc") || COLORS[0]; };
const fld = (l, h, cls = "") => `<label class="fld ${cls}"><span>${l}</span>${h}</label>`;
const empty = t => `<div class="empty">${t}</div>`;
const bar = (p, c) => `<div class="bar"><i style="width:${Math.min(100, Math.max(0, p))}%;background:${c}"></i></div>`;

function openModal(html) { $("#modalBox").innerHTML = html; $("#modal").classList.remove("hidden"); }
function closeModal() { $("#modal").classList.add("hidden"); $("#modalBox").innerHTML = ""; }
function showErr(m) { const e = $("#err"); if (e) { e.textContent = m; e.scrollIntoView({ block: "nearest" }); } else alert(m); return false; }
function toast(m, act) {
  const t = $("#toast"); t.textContent = m;
  if (act) { const b = document.createElement("button"); b.className = "tact"; b.textContent = act.label; b.onclick = () => { t.classList.remove("on"); act.fn(); }; t.appendChild(b); }
  t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), act ? 7000 : 2800);
}
const withUndo = (label, msg) => { toast(msg || label, { label: "Desfazer", fn: undoLast }); };
function confirmBox(msg, onYes, label = "Excluir") { window._yes = () => { closeModal(); onYes(); }; openModal(`<h3>Confirmar</h3><p>${msg}</p><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button class="danger" onclick="_yes()">${label}</button></div>`); }
function info(title, msg) { openModal(`<h3>${title}</h3><p>${msg}</p><div class="row end"><button onclick="closeModal()">Entendi</button></div>`); }

async function shareBlob(name, blob, mime) {
  const C = window.Capacitor, P = C && C.Plugins;
  if (C && C.isNativePlatform && C.isNativePlatform() && P && P.Filesystem && P.Share) {
    try {
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
      const w = await P.Filesystem.writeFile({ path: name, data, directory: "CACHE" });
      await P.Share.share({ title: name, url: w.uri, dialogTitle: "Salvar / compartilhar" });
    } catch (e) { if (!/cancel/i.test(String(e && e.message))) toast("Não foi possível exportar o arquivo."); }
    return;
  }
  const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}

/* ---------- shell ---------- */
function go(p) { page = p; render(); window.scrollTo(0, 0); }
function chMonth(n) { month = n === 0 ? todayISO().slice(0, 7) : shiftYM(month, n); render(); }
function toggleHide() { S.settings.hide = !S.settings.hide; save(); render(); }
function render() {
  $("#tabs").innerHTML = TABS.map(([k, i, l]) => `<a class="${k === page || ((page === "extrato" || page === "fatura") && k === (page === "fatura" || EX.kind === "card" ? "cartoes" : "bancos")) ? "on" : ""}" onclick="go('${k}')"><b>${i}</b> ${l}</a>`).join("");
  $("#mlabel").textContent = ymLabel(month);
  $("#eyeBtn").textContent = S.settings.hide ? "🙈" : "👁";
  $("#main").innerHTML = VIEWS[page]();
  if (page === "transacoes") renderTxList();
  const fs = $("#main .fbar .sel"); if (fs && fs.scrollIntoView) fs.scrollIntoView({ inline: "center", block: "nearest" });
  const t = $("#tabs .on"); if (t && t.scrollIntoView) t.scrollIntoView({ inline: "center", block: "nearest" });
}

/* ---------- RESUMO ---------- */
function weeklyCard() {
  const w = S.weeklies[0], next = nextMondays(1)[0];
  const nx = new Date(next.getTime() - 3 * 36e5), nd = pad2(nx.getUTCDate()) + "/" + pad2(nx.getUTCMonth() + 1);
  return `<section class="card"><h3>Resumo semanal</h3><p class="mu">Próximo: ${DOWS[S.settings.weekly.dow]} ${nd}, ~${S.settings.weekly.hora} (Brasília). Chega como notificação.</p>${w ? `<div class="wk"><small>Gerado para a semana de ${fmtDate(w.key)}</small>${w.lines.map(l => `<div>${esc(l)}</div>`).join("")}</div>` : ""}<button class="ghost" onclick="showWeekly()">Ver resumo agora</button></section>`;
}
function showWeekly() { openModal(`<h3>Resumo semanal</h3><div class="wk">${weeklySummary().map(l => `<div>${esc(l)}</div>`).join("")}</div><div class="row end"><button onclick="closeModal()">Fechar</button></div>`); }
function delta(cur, prev) { const d = cur - prev, p = varPct(cur, prev); return `${sgn(d)} (${p == null ? "—" : (p > 0 ? "+" : "") + pct(p, 1)})`; }
VIEWS.resumo = function () {
  const inc = monthIn(month), out = monthOut(month), al = alerts(month), cmp = compare(month), fc = forecast();
  const labels = [], bal = [], res = [];
  for (let i = 5; i >= 0; i--) { const m = shiftYM(month, -i); labels.push(ymShort(m)); bal.push(totalBalance(lastDay(m))); res.push(monthIn(m) - monthOut(m)); }
  const sc = Object.entries(spendByCat(month)).sort((a, b) => b[1] - a[1]).map(([id, val]) => ({ n: catName(id), c: catColor(id), v: val }));
  const budgets = S.cats.filter(c => S.budgets[c.id]).map(c => ({ c, b: budgetInfo(c.id, month) }));
  const goals = S.goals.map(g => ({ g, i: goalInfo(g) }));
  const ins = insights(month);
  return `<h2>Resumo</h2>
  ${al.length ? `<div class="alerts">${al.map(a => `<div class="alert ${a.t}">${a.x}</div>`).join("")}</div>` : ""}
  <div class="kpis">
    <div class="kpi"><small>Saldo total</small><b class="num">${money(totalBalance())}</b></div>
    <div class="kpi"><small>Entradas do mês</small><b class="num pos">${money(inc)}</b></div>
    <div class="kpi"><small>Saídas do mês</small><b class="num neg">${money(out)}</b></div>
    <div class="kpi"><small>Resultado do mês</small><b class="num ${inc - out >= 0 ? "pos" : "neg"}">${money(inc - out)}</b></div>
  </div>
  <div class="grid2">
    <section class="card"><h3>Evolução do saldo — 6 meses</h3>${areaChart(labels, bal)}</section>
    <section class="card"><h3>Saldo mensal (entradas − saídas)</h3>${barChart(labels, res)}</section>
  </div>
  <section class="card"><h3>Gastos por categoria — ${ymLabel(month)}</h3>${donutChart(sc)}</section>
  ${budgets.length || S.budgetTotal ? `<section class="card"><h3>Orçamentos</h3>${totalBudgetRow(month)}${budgets.map(({ c, b }) => budgetRow(c, b)).join("")}</section>` : ""}
  ${receivablesCard()}
  <section class="card"><h3>Comparativo — ${ymLabel(month)} × ${ymLabel(cmp.p)}</h3>
    <div class="list"><div class="li cmp"><span>Entradas</span><span>${money(cmp.in[0])} <small class="mu">vs ${money(cmp.in[1])}</small></span><b>${delta(cmp.in[0], cmp.in[1])}</b></div>
    <div class="li cmp"><span>Saídas</span><span>${money(cmp.out[0])} <small class="mu">vs ${money(cmp.out[1])}</small></span><b>${delta(cmp.out[0], cmp.out[1])}</b></div>
    <div class="li cmp"><span>Resultado</span><span>${money(cmp.in[0] - cmp.out[0])} <small class="mu">vs ${money(cmp.in[1] - cmp.out[1])}</small></span><b>${delta(cmp.in[0] - cmp.out[0], cmp.in[1] - cmp.out[1])}</b></div></div>
    <h4>Maiores mudanças por categoria</h4>
    ${cmp.rows.filter(r => r.delta).slice(0, 5).map(r => `<div class="li cmp"><span><i class="dot" style="background:${catColor(r.id)}"></i>${esc(catName(r.id))}</span><span>${money(r.cur)} <small class="mu">vs ${money(r.prev)}</small></span><b class="${r.delta > 0 ? "neg" : "pos"}">${delta(r.cur, r.prev)}</b></div>`).join("") || empty("Sem variações para comparar.")}
  </section>
  <section class="card"><h3>Previsão do fim do mês (${ymLabel(fc.eom.slice(0, 7))})</h3>
    <div class="list"><div class="li"><span>Saldo atual</span><b>${money(fc.atual)}</b></div>
    <div class="li"><span>+ Entradas previstas</span><b class="pos">${money(fc.entradas)}</b></div>
    <div class="li"><span>− Saídas previstas</span><b class="neg">${money(fc.saidas)}</b></div>
    <div class="li"><span>− Faturas e parcelas de cartão a vencer</span><b class="neg">${money(fc.parcelas)}</b></div>
    <div class="li tot"><span>= Saldo previsto em ${fmtDate(fc.eom)}</span><b class="num ${fc.previsto >= 0 ? "pos" : "neg"}">${money(fc.previsto)}</b></div></div></section>
  ${goals.length ? `<section class="card"><h3>Projeção dos objetivos</h3>${goals.map(({ g, i }) => `<div class="li col"><span><b>${esc(g.nome)}</b> — ${pct(i.pct)} · faltam ${money(i.remaining)}</span>${bar(i.pct, g.cor)}<small class="mu">${goalProj(i)}</small></div>`).join("")}</section>` : ""}
  <section class="card"><h3>Insights automáticos</h3>${ins.length ? ins.map(x => `<div class="ins">${x}</div>`).join("") : empty("Lance transações para ver insights.")}</section>
  ${weeklyCard()}`;
};
function goalProj(i) {
  const p = [];
  if (i.reached) return "Meta atingida!";
  p.push(i.etaDays == null ? "Sem aportes no ritmo atual — sem projeção." : `No ritmo atual (${money(i.weekly)}/semana): ${durText(i.etaDays)}, conclusão em ${fmtDate(i.eta)}.`);
  if (i.late) p.push("Prazo vencido."); else if (i.needWeek != null) p.push(`Para o prazo: ${money(i.needWeek)}/semana.`);
  return p.join(" ");
}
function budgetRow(c, b) {
  const tag = b.state === "over" ? `<em class="tag bad">estourado</em>` : b.state === "near" ? `<em class="tag warn">perto de estourar</em>` : "";
  return `<div class="li col"><span><i class="dot" style="background:${c.cor}"></i>${esc(c.nome)} ${tag}<b class="r">${money(b.used)} / ${money(b.teto)} · ${pct(b.p)}</b></span>${b.carry ? `<small class="mu">inclui ${money(b.carry)} de sobra do mês anterior</small>` : ""}${bar(b.p, b.state === "over" ? "#f87171" : b.state === "near" ? "#fbbf24" : c.cor)}</div>`;
}

/* ---------- TRANSAÇÕES ---------- */
const F = { q: "", bank: "", card: "", from: "", to: "", tag: "", conf: "" };
const allTags = () => [...new Set(S.tx.flatMap(t => t.tags || []))].sort();
let txTab = "saida";
function txFiltered() {
  const q = F.q.toLowerCase(), custom = F.from || F.to;
  return S.tx.filter(t => t.tipo === txTab && (custom ? (!F.from || t.data >= F.from) && (!F.to || t.data <= F.to) : (F.card && t.forma === "credito" && t.cartaoId === F.card && card(F.card) ? invoiceDue(card(F.card), t.data).slice(0, 7) : t.data.slice(0, 7)) === month) && (!q || t.desc.toLowerCase().includes(q) || (t.tags || []).some(g => g.toLowerCase().includes(q.replace(/^#/, "")))) && (!F.tag || (t.tags || []).includes(F.tag)) && (!F.bank || txBank(t) === F.bank) && (!F.card || t.cartaoId === F.card) && (!F.conf || (F.conf === "sim") === !!t.conf)).sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id));
}
function txRow(t) {
  const c = cat(t.catId), s = sub(t.subId), b = bank(txBank(t)), cd = card(t.cartaoId);
  const meta = [c ? c.nome + (s ? " › " + s.nome : "") : "Sem categoria", b && b.nome, t.tipo === "saida" && (METHODS[t.forma] || ""), cd && cd.nome, t.parcelas > 1 && `parcela ${t.parcela}/${t.parcelas}`, fmtDate(t.data)].filter(Boolean).join(" · "), tg = (t.tags || []).map(g => "#" + g).join(" ");
  return `<div class="tx">${SEL.on ? `<input type="checkbox" class="sel" ${SEL.ids.has(t.id) ? "checked" : ""} onchange="selTog('${t.id}',this.checked)">` : ""}<i class="dot" style="background:${catColor(t.catId)}"></i><div class="tm"><b>${esc(t.desc)}</b><small>${esc(meta)}</small>${tg ? `<small class="tg">${esc(tg)}</small>` : ""}${t.dividido ? `<small class="mu">👥 ${esc(t.dividido.nome)} deve ${money(t.dividido.valor)}${t.dividido.pago ? " — recebido" : ""}</small>` : ""}${t.obs ? `<small class="mu">${esc(t.obs)}</small>` : ""}</div><div class="ta ${t.tipo === "entrada" ? "pos" : "neg"}">${t.tipo === "entrada" ? "+" : "−"}${money(t.valor)}${t.fx ? `<small class="mu">${esc(fxFmt(t.fx))}</small>` : ""}</div><div class="acts">${(t.anexos || []).length ? `<button class="ic" title="Anexos" onclick="openAnexo('${t.id}')">📎${t.anexos.length > 1 ? t.anexos.length : ""}</button>` : ""}<button class="ic ${t.conf ? "okc" : ""}" title="${t.conf ? "Conferido" : "Marcar como conferido"}" onclick="toggleConf('${t.id}')">${t.conf ? "✔" : "○"}</button><button class="ic" title="Editar" onclick="editTx('${t.id}')">✎</button><button class="ic" title="Duplicar" onclick="dupTx('${t.id}')">⧉</button><button class="ic" title="Excluir" onclick="delTx('${t.id}')">🗑</button></div></div>`;
}
function renderTxList() {
  const l = txFiltered(), el = $("#txList"); if (!el) return;
  el.innerHTML = selBar(l) + `<div class="li tot"><span>${l.length} ${l.length === 1 ? "lançamento" : "lançamentos"}</span><b class="${txTab === "entrada" ? "pos" : "neg"}">${money(sum(l, t => t.valor))}</b></div>` + (l.map(txRow).join("") || empty("Nenhum lançamento encontrado."));
}
VIEWS.transacoes = function () {
  return `<h2>Transações</h2>
  <div class="row wrap"><button onclick="txForm('entrada')">+ Entrada</button><button onclick="txForm('saida')">+ Saída</button><button class="alt" onclick="quickForm()">⚡ Lançamento rápido</button><button class="alt" onclick="pasteForm()">📋 Colar SMS/notificação</button><button class="ghost" onclick="toggleSel()">${SEL.on ? "✕ Cancelar seleção" : "☑ Selecionar"}</button><button class="ghost" onclick="importForm()">Importar CSV</button><button class="ghost" onclick="exportMonth()">Exportar relatório CSV</button></div>
  <div class="seg"><button class="${txTab === "entrada" ? "on" : ""}" onclick="setTab('entrada')">Entradas</button><button class="${txTab === "saida" ? "on" : ""}" onclick="setTab('saida')">Saídas</button></div>
  <section class="card"><div class="filters">
    <input id="q" placeholder="Buscar por descrição" value="${esc(F.q)}" oninput="F.q=this.value;renderTxList()">
    <select onchange="F.bank=this.value;renderTxList()">${bankOpts(F.bank, "Todos os bancos")}</select>
    <select onchange="F.card=this.value;renderTxList()">${cardOpts(F.card, "Todos os cartões")}</select>
    <select onchange="F.conf=this.value;renderTxList()">${opts([["sim", "Conferidas"], ["nao", "Não conferidas"]], F.conf, "Todas (conferência)")}</select>
    <select onchange="F.tag=this.value;renderTxList()">${opts(allTags().map(g => [g, "#" + g]), F.tag, "Todas as tags")}</select>
    <label class="fld"><span>De</span><input type="date" value="${F.from}" onchange="F.from=this.value;renderTxList()"></label>
    <label class="fld"><span>Até</span><input type="date" value="${F.to}" onchange="F.to=this.value;renderTxList()"></label>
    <button class="ghost" onclick="F.q=F.bank=F.card=F.from=F.to=F.tag=F.conf='';render()">Limpar</button>
  </div><p class="mu">${F.from || F.to ? "Período personalizado ativo (ignora o mês selecionado)." : "Mostrando " + ymLabel(month) + "."}</p><div id="txList"></div></section>`;
};
function setTab(t) { txTab = t; render(); }

/* formulário de transação */
function txForm(tipo, p = {}, editId = null) {
  if (!S.banks.length) return info("Cadastre um banco", "Para lançar transações, crie primeiro ao menos um banco na aba Bancos.");
  const cur = Object.assign({ valor: "", data: todayISO(), bancoId: S.banks[0].id, forma: "pix", cartaoId: "", parcelas: 1, catId: "", subId: "", desc: "", obs: "" }, p);
  const out = tipo === "saida", parcel = editId && cur.parcelas > 1;
  openModal(`<h3>${editId ? "Editar" : "Nova"} ${out ? "saída" : "entrada"}</h3>
  <div class="form">
  ${parcel ? "" : fld("Moeda", `<select id="f_moeda" onchange="fxChange()">${opts([["BRL", "Real (R$)"], ...Object.entries(FX)], (cur.fx || {}).moeda || "BRL")}</select>`)}${parcel ? "" : fld("Cotação (R$ por 1 unidade)", `<input id="f_cot" inputmode="decimal" value="${cur.fx ? String(cur.fx.taxa).replace(".", ",") : ""}" oninput="fxChange()">`, "wfx")}
  ${fld(parcel ? "Valor desta parcela (R$)" : out ? "Valor (R$) — total, se parcelado" : "Valor (R$)", `<input id="f_valor" inputmode="decimal" placeholder="0,00" value="${cur.valor === "" ? "" : centsToInput(cur.fx ? cur.fx.valor : cur.valor)}">`)}
  ${fld(out && !parcel ? "Data da compra" : "Data", `<input id="f_data" type="date" value="${cur.data}">`)}
  ${fld("Banco", `<select id="f_banco">${bankOpts(cur.bancoId)}</select>`)}
  ${out ? fld("Forma", `<select id="f_forma" onchange="fmChange()">${opts(Object.entries(METHODS), cur.forma)}</select>`) : ""}
  ${out ? fld("Cartão", `<select id="f_cartao" onchange="fmChange()">${cardOpts(cur.cartaoId, "Selecione o cartão")}</select>`, "wc") : ""}
  ${out ? fld("Parcelas (1 a 36)", parcel ? `<input id="f_parc" value="${cur.parcela}/${cur.parcelas}" disabled>` : `<input id="f_parc" type="number" min="1" max="36" value="${cur.parcelas}">`, "wc") : ""}
  ${out && !editId ? `<div class="full wc" id="f_prev"></div>` : ""}
  ${fld("Categoria", `<select id="f_cat" onchange="$('#f_sub').innerHTML=subOpts(this.value,'')">${catOpts(tipo, cur.catId, "Sem categoria")}</select>`)}
  ${fld("Subcategoria", `<select id="f_sub">${subOpts(cur.catId, cur.subId)}</select>`)}
  ${fld("Descrição", `<input id="f_desc" value="${esc(cur.desc)}" maxlength="80" onblur="suggestCat('${tipo}')">`, "full")}
  ${out && !(cur.parcelas > 1) ? fld("Dividido com (nome)", `<input id="f_dnome" value="${esc((cur.dividido || {}).nome || "")}" maxlength="40" placeholder="opcional">`) + fld("Valor da parte dele(a) (R$)", `<input id="f_dval" inputmode="decimal" value="${cur.dividido ? centsToInput(cur.dividido.valor) : ""}">`) : ""}
  ${fld("Observação", `<input id="f_obs" value="${esc(cur.obs)}" maxlength="200">`, "full")}
  ${fld("Tags (separe por vírgula)", `<input id="f_tags" value="${esc((cur.tags || []).join(", "))}" maxlength="80" placeholder="viagem, presente">`, "full")}
  ${parcel ? `<div class="full row wrap"><button type="button" class="ghost" onclick="shiftSeries('${editId}',-1)">◀ Adiantar série 1 mês</button><button type="button" class="ghost" onclick="shiftSeries('${editId}',1)">Atrasar série 1 mês ▶</button></div>` : ""}
  ${parcel ? fld("Aplicar alterações em", `<select id="f_scope">${opts([["one", "Só esta parcela"], ["all", "Todas as parcelas da série"]], "one")}</select>`, "full") : ""}
  ${fld("Anexos (fotos ou PDFs do comprovante)", `<input id="f_file" type="file" multiple accept="image/*,application/pdf">${(cur.anexos || []).map((a, i) => `<label class="chk"><input type="checkbox" class="f_rm" value="${i}"> Remover: ${esc(a.nome)}</label>`).join("")}`, "full")}
  </div><div id="err" class="err"></div>
  <div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveTx('${tipo}','${editId || ""}')">Salvar</button></div>`);
  if (out) fmChange();
  fxChange();
  if (out && !editId) { const m = $("#modalBox"); m.oninput = m.onchange = updPrev; updPrev(); }
  window._dupOk = false; window._anexoKeep = cur.anexos || [];
}
function fmChange() {
  const cr = v("f_forma") === "credito";
  document.querySelectorAll(".wc").forEach(e => e.style.display = cr ? "" : "none");
  const b = $("#f_banco"), c = card(v("f_cartao"));
  if (cr && c) { b.value = c.bancoId; b.disabled = true; } else b.disabled = false;
  updPrev();
}
function fxChange() {
  const m = $("#f_moeda"); if (!m) return; const fx = m.value !== "BRL";
  document.querySelectorAll("#modalBox .wfx").forEach(e => e.style.display = fx ? "" : "none");
  if (fx && !v("f_cot") && S.fx[m.value]) $("#f_cot").value = String(S.fx[m.value]).replace(".", ",");
}
function updPrev() {
  const el = $("#f_prev"); if (!el) return;
  const valor = parseMoney(v("f_valor")), n = parseInt(v("f_parc"), 10), data = v("f_data");
  if (v("f_forma") !== "credito" || !(valor > 0) || !(n > 1 && n <= 36) || !validDate(data)) { el.innerHTML = ""; return; }
  const base = Math.floor(valor / n), rest = valor - base * n, cd = card(v("f_cartao"));
  el.innerHTML = `<div class="prev"><b>Prévia das parcelas</b>${Array.from({ length: n }, (_, i) => `<div class="li"><span>${i + 1}/${n} · ${cd ? fmtDate(invoiceDue(cd, addMonths(data, i))) : "compra " + fmtDate(addMonths(data, i))}</span><b>${money(base + (i ? 0 : rest))}</b></div>`).join("")}</div>`;
}
function suggestCat(tipo) {
  if (!$("#f_cat") || v("f_cat") || !v("f_desc")) return;
  const g = guessFields(v("f_desc"), tipo); if (!g.catId) return;
  $("#f_cat").value = g.catId; $("#f_sub").innerHTML = subOpts(g.catId, g.subId || ""); toast("Categoria sugerida: " + catName(g.catId));
}
function shiftSeries(id, n) {
  const t = S.tx.find(x => x.id === id); if (!t) return;
  snapshot("mover série"); S.tx.filter(x => x.grupo === t.grupo).forEach(x => { x.data = addMonths(x.data, n); });
  save(); closeModal(); render(); withUndo("", "Série movida " + (n > 0 ? "+1" : "−1") + " mês.");
}
async function procFile(file) {
  if (file.size > 12e6) throw new Error("Arquivo muito grande (máx. 12 MB).");
  if (!/^image\//.test(file.type) || file.size < 400e3) return file;
  const bm = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bm.width, bm.height)), cv = document.createElement("canvas");
  cv.width = Math.round(bm.width * k); cv.height = Math.round(bm.height * k); cv.getContext("2d").drawImage(bm, 0, 0, cv.width, cv.height);
  return await new Promise(ok => cv.toBlob(b => ok(b || file), "image/jpeg", .82));
}
function gcFile(id) { if (id && !S.tx.some(t => (t.anexos || []).some(a => a.id === id))) Files.del(id).catch(() => { }); }
async function saveTx(tipo, editId) {
  const out = tipo === "saida", forma = out ? v("f_forma") : "", cardId = forma === "credito" ? v("f_cartao") : "";
  let valor = parseMoney(v("f_valor")), fxo = null; const data = v("f_data"), cd = card(cardId), bancoId = cd ? cd.bancoId : v("f_banco");
  const parcelas = forma === "credito" ? parseInt(v("f_parc"), 10) : 1, old = editId ? S.tx.find(t => t.id === editId) : null;
  if (!(valor > 0)) return showErr("Informe um valor maior que zero.");
  const moeda = $("#f_moeda") ? v("f_moeda") : "BRL";
  if (moeda !== "BRL") {
    const taxa = parseFloat(v("f_cot").replace(",", ".")); if (!(taxa > 0)) return showErr("Informe a cotação da moeda.");
    if (parcelas > 1) return showErr("Compras em moeda estrangeira não podem ser parceladas.");
    fxo = { moeda, valor, taxa }; valor = Math.round(valor * taxa); S.fx[moeda] = taxa; if (!(valor > 0)) return showErr("Valor convertido é zero.");
  }
  if (!validDate(data)) return showErr("Informe uma data válida.");
  if (forma === "credito" && !cardId) return showErr("Selecione o cartão para compras no crédito.");
  if (!bancoId || !bank(bancoId)) return showErr("Selecione o banco.");
  const parcelled = old && old.parcelas > 1;
  if (!parcelled && !(parcelas >= 1 && parcelas <= 36)) return showErr("Parcelas devem estar entre 1 e 36.");
  if (!v("f_desc")) return showErr("Informe a descrição.");
  const dn = out && $("#f_dnome") ? v("f_dnome") : "", dv = out && $("#f_dval") ? parseMoney(v("f_dval")) : 0;
  if (dn && !(dv > 0 && dv <= valor)) return showErr("Informe a parte dele(a): maior que zero e até o valor total.");
  if (!old && !window._dupOk) {
    const dup = findDup({ tipo, valor: parcelas > 1 ? NaN : valor, data, desc: v("f_desc") });
    if (dup) { const e = $("#err"); e.innerHTML = `Já existe um lançamento igual (${esc(dup.desc)}, ${money(dup.valor)}, ${fmtDate(dup.data)}). <button type="button" class="ghost" onclick="window._dupOk=true;saveTx('${tipo}','')">Lançar mesmo assim</button>`; return; }
  }
  const oldIds = (window._anexoKeep || []).map(a => a.id), rm = [...document.querySelectorAll(".f_rm:checked")].map(e => +e.value);
  const anexos = (window._anexoKeep || []).filter((a, i) => !rm.includes(i));
  for (const f of $("#f_file").files) { try { const b = await procFile(f), id = uid(); await Files.put(id, b); anexos.push({ id, nome: f.name, tipo: b.type || f.type }); } catch (e) { return showErr(e.message || "Falha ao anexar arquivo."); } }
  const tags = [...new Set(v("f_tags").split(",").map(s => s.trim().replace(/^#/, "")).filter(Boolean))];
  const form = { tipo, desc: v("f_desc"), valor, data, bancoId, catId: v("f_cat"), subId: v("f_sub"), forma, cartaoId: cardId, parcelas: parcelled ? old.parcelas : parcelas, obs: v("f_obs"), tags, anexos, fx: fxo, conf: !!(old && !parcelled && old.conf), dividido: dn ? { nome: dn, valor: dv, pago: !!(old && old.dividido && old.dividido.nome === dn && old.dividido.pago), dataPago: (old && old.dividido && old.dividido.dataPago) || "" } : null };
  if (old) snapshot("editar");
  if (old && parcelled) {
    const all = v("f_scope") === "all", grp = all ? S.tx.filter(x => x.grupo === old.grupo) : [old];
    grp.forEach(x => {
      const own = { parcela: x.parcela, grupo: x.grupo, conf: x.conf, fx: null };
      Object.assign(x, form, own);
      if (all) x.data = addMonths(data, x.parcela - old.parcela);
    });
  } else if (old) S.tx.splice(S.tx.indexOf(old), 1, ...buildTx(form, old.id));
  else S.tx.push(...buildTx(form));
  oldIds.forEach(gcFile);
  save(); closeModal(); if (old) withUndo("", "Transação atualizada."); else toast("Transação salva."); render();
}
const editTx = id => { const t = S.tx.find(x => x.id === id); txForm(t.tipo, t, id); };
function dupTx(id) {
  const t = S.tx.find(x => x.id === id), grp = t.parcelas > 1 ? S.tx.filter(x => x.grupo === t.grupo) : [t];
  txForm(t.tipo, { ...t, valor: sum(grp, x => x.valor), parcelas: t.parcelas, anexos: [], data: grp.length > 1 ? grp.reduce((a, x) => x.data < a ? x.data : a, t.data) : t.data });
}
function delTx(id) {
  const t = S.tx.find(x => x.id === id);
  if (t.parcelas > 1) return openModal(`<h3>Excluir parcela</h3><p>${esc(t.desc)} — parcela ${t.parcela}/${t.parcelas}</p><div class="col gap"><button class="danger" onclick="doDel('${id}',0)">Só esta parcela</button><button class="danger" onclick="doDel('${id}',1)">A série toda (${S.tx.filter(x => x.grupo === t.grupo).length} parcelas)</button><button class="ghost" onclick="closeModal()">Cancelar</button></div>`);
  confirmBox(`Excluir <b>${esc(t.desc)}</b> (${money(t.valor)})?`, () => doDel(id, 0));
}
function doDel(id, all) {
  const t = S.tx.find(x => x.id === id), fids = (t.anexos || []).map(a => a.id); snapshot("excluir");
  S.tx = S.tx.filter(x => all ? x.grupo !== t.grupo : x.id !== id);
  save(); closeModal(); render(); withUndo("", "Excluído.");
}
async function openAnexo(id) {
  const t = S.tx.find(x => x.id === id), list = t.anexos || [];
  if (list.length > 1) return openModal(`<h3>Anexos</h3><div class="col gap">${list.map((a, i) => `<button class="ghost" onclick="showAnexo('${id}',${i})">📎 ${esc(a.nome)}</button>`).join("")}</div><div class="row end"><button onclick="closeModal()">Fechar</button></div>`);
  showAnexo(id, 0);
}
async function showAnexo(id, i) {
  const a = S.tx.find(x => x.id === id).anexos[i], blob = await Files.get(a.id).catch(() => null);
  if (!blob) return toast("Anexo não encontrado neste aparelho.");
  if (/^image\//.test(a.tipo)) { const u = URL.createObjectURL(blob); openModal(`<h3>${esc(a.nome)}</h3><img class="pv" src="${u}"><div class="row end"><button class="ghost" id="shbtn">Salvar / compartilhar</button><button onclick="closeModal()">Fechar</button></div>`); $("#shbtn").onclick = () => shareBlob(a.nome, blob, a.tipo); }
  else shareBlob(a.nome, blob, a.tipo);
}

/* lançamento rápido */
function quickForm() {
  if (!S.banks.length) return info("Cadastre um banco", "Crie primeiro ao menos um banco na aba Bancos.");
  openModal(`<h3>⚡ Lançamento rápido</h3><div class="form">
  ${fld("Valor (R$)", `<input id="q_valor" inputmode="decimal" placeholder="0,00" autofocus>`)}
  ${fld("Descrição", `<input id="q_desc" maxlength="80">`)}
  ${fld("Categoria", `<select id="q_cat">${catOpts("saida", "", "Sem categoria")}</select>`)}
  ${fld("Banco", `<select id="q_banco">${bankOpts(localStorage.getItem("novafin.lastBank") || S.banks[0].id)}</select>`)}
  </div><p class="mu">Saída em Pix, com a data de hoje.</p><div id="err" class="err"></div>
  <div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="saveQuick()">Lançar</button></div>`);
}
function saveQuick() {
  const valor = parseMoney(v("q_valor")), banco = v("q_banco");
  if (!(valor > 0)) return showErr("Informe um valor maior que zero.");
  if (!bank(banco)) return showErr("Selecione o banco.");
  if (!v("q_desc")) return showErr("Informe a descrição.");
  localStorage.setItem("novafin.lastBank", banco);
  S.tx.push(...buildTx({ tipo: "saida", desc: v("q_desc"), valor, data: todayISO(), bancoId: banco, catId: v("q_cat"), subId: "", forma: "pix", cartaoId: "", parcelas: 1, obs: "", tags: [], anexos: [] }));
  save(); closeModal(); toast("Despesa lançada."); render();
}

/* importar / exportar */
function importForm() {
  if (!S.banks.length) return info("Cadastre um banco", "Crie primeiro ao menos um banco na aba Bancos.");
  window._imp = [];
  openModal(`<h3>Importar extrato / fatura CSV</h3><p class="mu">Aceita <code>data;descricao;valor;tipo</code> e também CSVs de bancos/faturas (separador ; ou , — colunas Data, Descrição/Lançamento, Valor). Valores negativos viram saídas. "Parcela 3 de 12" na descrição é reconhecida.</p>
  <div class="form">${fld("Arquivo CSV", `<input type="file" id="i_file" accept=".csv,text/csv,text/plain" onchange="impPreview(this)">`, "full")}
  ${fld("Banco das transações", `<select id="i_banco">${bankOpts("")}</select>`)}
  ${fld("Forma das saídas", `<select id="i_forma" onchange="impFm()">${opts(Object.entries(METHODS), "pix")}</select>`)}
  ${fld("Cartão (fatura)", `<select id="i_cartao">${cardOpts("", "Selecione o cartão")}</select>`, "wc")}
  <label class="chk full wc"><input type="checkbox" id="i_fut" checked> Gerar parcelas futuras das compras parceladas</label>
  <label class="chk full"><input type="checkbox" id="i_dup" checked> Ignorar linhas que já existem (mesma data, valor e descrição)</label></div>
  <div id="i_prev"></div><div id="err" class="err"></div>
  <div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button id="i_ok" onclick="impConfirm()" disabled>Importar</button></div>`);
  impFm();
}
function impFm() { const cr = v("i_forma") === "credito"; document.querySelectorAll("#modalBox .wc").forEach(e => e.style.display = cr ? "" : "none"); }
function impPreview(inp) {
  const f = inp.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    const rows = parseStatement(String(r.result)), ok = rows.filter(x => !x.err); window._imp = ok;
    const nd = ok.filter(x => S.tx.some(t => sameTx(t, x))).length;
    $("#i_prev").innerHTML = `<p><b>${ok.length}</b> linhas válidas · <b class="${rows.length - ok.length ? "neg" : ""}">${rows.length - ok.length}</b> com erro · <b>${nd}</b> possível(is) duplicada(s)</p><div class="pvl">${rows.slice(0, 12).map(x => `<div class="li ${x.err ? "bad" : ""}"><span>${fmtDate(x.data) || "?"} · ${esc(x.desc)}${x.par ? ` <em class="tag">${x.par.n}/${x.par.de}</em>` : ""}</span><b class="${x.tipo === "entrada" ? "pos" : "neg"}">${x.err ? esc(x.err) : (x.tipo === "entrada" ? "+" : "−") + money(x.valor)}</b></div>`).join("")}${rows.length > 12 ? `<small class="mu">… e mais ${rows.length - 12} linhas</small>` : ""}</div>`;
    $("#i_ok").disabled = !ok.length; $("#i_ok").textContent = ok.length ? `Importar ${ok.length} linhas` : "Importar";
  };
  r.readAsText(f, "utf-8");
}
function impConfirm() {
  const forma = v("i_forma"), cr = forma === "credito", cd = cr ? card(v("i_cartao")) : null, bancoId = cd ? cd.bancoId : v("i_banco");
  if (cr && !cd) return showErr("Selecione o cartão da fatura."); if (!bank(bancoId)) return showErr("Selecione o banco.");
  snapshot("importar"); let n = 0, skip = 0;
  window._imp.forEach(x => {
    if ($("#i_dup").checked && S.tx.some(t => sameTx(t, x))) { skip++; return; }
    const saida = x.tipo === "saida", credit = cr && saida, base = { id: uid(), tipo: x.tipo, desc: x.desc, valor: x.valor, data: x.data, bancoId, catId: "", subId: "", forma: saida ? forma : "", cartaoId: credit ? cd.id : "", parcelas: 1, parcela: 1, obs: "Importado de CSV", tags: [], anexos: [], grupo: "" };
    const g = guessFields(x.desc, x.tipo); if (g.catId) { base.catId = g.catId; base.subId = g.subId || ""; }
    if (credit && x.par) {
      const grupo = uid(), last = $("#i_fut").checked ? x.par.de : x.par.n;
      for (let k = x.par.n; k <= last; k++) { S.tx.push({ ...base, id: uid(), data: addMonths(x.data, k - x.par.n), parcelas: x.par.de, parcela: k, grupo }); n++; }
    } else { S.tx.push(base); n++; }
  });
  save(); closeModal(); render(); withUndo("", n + " transações importadas" + (skip ? " (" + skip + " duplicadas ignoradas)" : "") + ".");
}
function exportMonth() { shareBlob(`novafin-${month}.csv`, new Blob([monthReportCSV(month)], { type: "text/csv;charset=utf-8" }), "text/csv"); }

/* lançamento a partir de texto (SMS, notificação ou "compartilhar" do Android) — sempre confirma antes de lançar */
function pasteForm(text = "") {
  if (!S.banks.length) return info("Cadastre um banco", "Crie primeiro ao menos um banco na aba Bancos.");
  openModal(`<h3>📋 Lançar a partir de texto</h3><p class="mu">Cole o texto do SMS ou da notificação do banco. Você confere o resumo e pode editar antes de lançar.</p><textarea id="ps_txt" rows="5" placeholder="Ex.: Compra aprovada no IFOOD R$ 45,90 em 06/12">${esc(text)}</textarea><div id="err" class="err"></div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="pasteGo()">Analisar</button></div>`);
}
function pasteGo() {
  const p = parseShared(v("ps_txt"));
  if (!(p.valor > 0)) return showErr("Não encontrei um valor (R$) no texto.");
  let cd = p.forma === "credito" ? (card(p.cartaoId) || S.cards[0]) : null;
  if (p.forma === "credito" && !cd) p.forma = "pix";
  p.cartaoId = cd ? cd.id : ""; p.bancoId = cd ? cd.bancoId : (bank(p.bancoId) ? p.bancoId : localStorage.getItem("novafin.lastBank") || S.banks[0].id);
  if (!bank(p.bancoId)) p.bancoId = S.banks[0].id;
  window._pp = p;
  const ln = [["Tipo", p.tipo === "entrada" ? "Entrada" : "Saída"], ["Valor", money(p.valor) + (p.parcelas > 1 ? ` em ${p.parcelas}x` : "")], ["Data", fmtDate(p.data)], ["Descrição", p.desc], ["Banco", (bank(p.bancoId) || {}).nome], p.tipo === "saida" && ["Forma", METHODS[p.forma] + (cd ? " — " + cd.nome : "")], ["Categoria", catName(p.catId) + (sub(p.subId) ? " › " + sub(p.subId).nome : "")]].filter(Boolean);
  openModal(`<h3>Confirmar lançamento</h3><p class="mu">Confira os dados lidos do texto. Nada foi lançado ainda.</p><div class="wk">${ln.map(([k, x]) => `<div><small class="mu">${k}</small> <b>${esc(x)}</b></div>`).join("")}</div><div class="row end wrap"><button class="ghost" onclick="closeModal()">Cancelar</button><button class="ghost" onclick="pasteEdit()">✎ Editar antes</button><button onclick="pasteSave()">Lançar</button></div>`);
}
function pasteEdit() { const p = window._pp; closeModal(); txForm(p.tipo, { ...p, parcelas: p.parcelas }); }
function pasteSave() {
  const p = window._pp; S.tx.push(...buildTx({ ...p, obs: "Lançado a partir de texto", tags: [], anexos: [] }));
  save(); closeModal(); toast("Transação lançada."); render();
}

/* ações vindas do Android (compartilhar texto, atalhos e widget) */
let pendingNative = null;
function checkNative() {
  if (!window.NovaNative) return;
  let j; try { j = window.NovaNative.consume(); } catch (e) { return; }
  if (!j) return;
  pendingNative = JSON.parse(j); runNative();
}
function runNative() {
  if (!pendingNative || (typeof locked !== "undefined" && locked)) return;
  const a = pendingNative; pendingNative = null;
  if (!S.banks.length) return info("Cadastre um banco", "Crie primeiro ao menos um banco na aba Bancos.");
  if (a.text) { pasteForm(a.text); pasteGo(); }
  else if (a.action === "quick") quickForm();
  else if (a.action === "entrada") txForm("entrada");
  else if (a.action === "saida") txForm("saida");
  else if (a.action === "paste") pasteForm("");
}
function applyTheme() {
  document.body.classList.toggle("light", S.settings.theme === "light");
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = S.settings.theme === "light" ? "#f1f5fb" : "#05070f";
}

/* seleção em massa */
const SEL = { on: false, ids: new Set() };
function toggleSel() { SEL.on = !SEL.on; SEL.ids.clear(); render(); }
function selTog(id, on) { on ? SEL.ids.add(id) : SEL.ids.delete(id); renderTxList(); }
function selAll() { txFiltered().forEach(t => SEL.ids.add(t.id)); renderTxList(); }
function selBar(l) {
  if (!SEL.on) return "";
  const n = SEL.ids.size;
  return `<div class="row wrap selbar"><b>${n} selecionada(s)</b><button class="ghost" onclick="selAll()">Todas (${l.length})</button><button class="ghost" ${n ? "" : "disabled"} onclick="bulkCat()">Categoria</button><button class="ghost" ${n ? "" : "disabled"} onclick="bulkTag()">+ Tag</button><button class="ghost" ${n ? "" : "disabled"} onclick="bulkConf()">✔ Conferir</button><button class="danger" ${n ? "" : "disabled"} onclick="bulkDel()">Excluir</button></div>`;
}
const selTx = () => S.tx.filter(t => SEL.ids.has(t.id));
function bulkCat() {
  openModal(`<h3>Alterar categoria de ${SEL.ids.size} lançamento(s)</h3><div class="form">${fld("Categoria", `<select id="b_cat" onchange="$('#b_sub').innerHTML=subOpts(this.value,'')">${catOpts(txTab, "", "Sem categoria")}</select>`)}${fld("Subcategoria", `<select id="b_sub">${subOpts("", "")}</select>`)}</div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="bulkCatGo()">Aplicar</button></div>`);
}
function bulkCatGo() { snapshot("categoria em massa"); selTx().forEach(t => { t.catId = v("b_cat"); t.subId = v("b_sub"); }); const n = SEL.ids.size; SEL.on = false; SEL.ids.clear(); save(); closeModal(); render(); withUndo("", n + " lançamentos atualizados."); }
function bulkTag() {
  openModal(`<h3>Adicionar tag</h3><div class="form">${fld("Tag", `<input id="b_tag" maxlength="30" placeholder="viagem">`, "full")}</div><div class="row end"><button class="ghost" onclick="closeModal()">Cancelar</button><button onclick="bulkTagGo()">Aplicar</button></div>`);
}
function bulkTagGo() { const g = v("b_tag").replace(/^#/, "").trim(); if (!g) return; snapshot("tag em massa"); selTx().forEach(t => { t.tags = [...new Set([...(t.tags || []), g])]; }); SEL.on = false; SEL.ids.clear(); save(); closeModal(); render(); withUndo("", "Tag adicionada."); }
function bulkDel() {
  confirmBox(`Excluir ${SEL.ids.size} lançamento(s) selecionado(s)? (parcelas são excluídas individualmente)`, () => { snapshot("excluir em massa"); const ids = SEL.ids; S.tx = S.tx.filter(t => !ids.has(t.id)); SEL.on = false; SEL.ids.clear(); save(); render(); withUndo("", "Lançamentos excluídos."); });
}

/* busca global */
function searchForm() {
  openModal(`<h3>🔍 Busca global</h3><input id="g_q" placeholder="Transação, banco, cartão, categoria, tag, objetivo…" oninput="doSearch(this.value)" autofocus><div id="g_res" class="pvl"></div><div class="row end"><button onclick="closeModal()">Fechar</button></div>`);
}
function doSearch(q) {
  const d = plain(q).trim(), el = $("#g_res"); if (d.length < 2) { el.innerHTML = ""; return; }
  const m = x => plain(x).includes(d), out = [];
  S.tx.filter(t => m(t.desc) || m(t.obs) || (t.tags || []).some(m)).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 15).forEach(t => out.push(`<button class="li ghost" onclick="gotoTx('${t.id}')"><span>${fmtDate(t.data)} · ${esc(t.desc)}</span><b class="${t.tipo === "entrada" ? "pos" : "neg"}">${money(t.valor)}</b></button>`));
  S.banks.filter(b => m(b.nome)).forEach(b => out.push(`<button class="li ghost" onclick="closeModal();openExtrato('bank','${b.id}')"><span>🏦 ${esc(b.nome)}</span><small>extrato</small></button>`));
  S.cards.filter(c => m(c.nome)).forEach(c => out.push(`<button class="li ghost" onclick="closeModal();openExtrato('card','${c.id}')"><span>💳 ${esc(c.nome)}</span><small>extrato</small></button>`));
  S.cats.filter(c => m(c.nome)).forEach(c => out.push(`<button class="li ghost" onclick="closeModal();go('categorias')"><span>🏷 ${esc(c.nome)}</span><small>categoria</small></button>`));
  S.goals.filter(g => m(g.nome)).forEach(g => out.push(`<button class="li ghost" onclick="closeModal();go('objetivos')"><span>🎯 ${esc(g.nome)}</span><small>objetivo</small></button>`));
  el.innerHTML = out.join("") || empty("Nada encontrado.");
}
function gotoTx(id) { const t = S.tx.find(x => x.id === id); if (!t) return; closeModal(); txTab = t.tipo; F.q = t.desc; F.from = F.to = F.bank = F.card = F.tag = ""; month = t.data.slice(0, 7); go("transacoes"); }

function totalBudgetRow(m) {
  const b = totalBudget(m); if (!b) return "";
  return `<div class="li col"><span><b>Orçamento total do mês</b> — ${pct(b.p)} · ${money(b.used)} de ${money(b.teto)} ${b.state === "over" ? `<em class="tag bad">estourado</em>` : b.state === "near" ? `<em class="tag warn">perto de estourar</em>` : ""}</span>${bar(b.p, b.state === "over" ? "#f87171" : "#22d3ee")}</div>`;
}
function receivablesCard() {
  const l = S.tx.filter(t => t.dividido && !t.dividido.pago); if (!l.length) return "";
  const by = {}; l.forEach(t => { (by[t.dividido.nome] = by[t.dividido.nome] || []).push(t); });
  return `<section class="card"><h3>👥 A receber</h3>${Object.entries(by).map(([n, a]) => `<h4>${esc(n)} — ${money(sum(a, t => t.dividido.valor))}</h4>${a.map(t => `<div class="li"><span>${esc(t.desc)} <small class="mu">${fmtDate(t.data)}</small></span><span><b>${money(t.dividido.valor)}</b> <button class="ghost" onclick="recvForm('${t.id}')">Recebido</button></span></div>`).join("")}`).join("")}</section>`;
}
function recvForm(id) {
  const t = S.tx.find(x => x.id === id); if (!t) return;
  openModal(`<h3>Marcar como recebido</h3><p>${esc(t.dividido.nome)} pagou ${money(t.dividido.valor)} de <b>${esc(t.desc)}</b>.</p><div class="col gap"><button onclick="recvGo('${id}',1)">Marcar e lançar entrada no banco ${esc((bank(txBank(t)) || {}).nome || "")}</button><button class="ghost" onclick="recvGo('${id}',0)">Só marcar como recebido</button><button class="ghost" onclick="closeModal()">Cancelar</button></div>`);
}
function recvGo(id, lanca) {
  const t = S.tx.find(x => x.id === id); snapshot("recebido"); t.dividido.pago = true; t.dividido.dataPago = todayISO();
  if (lanca) {
    const c = S.cats.find(x => x.tipo === "entrada" && x.nome === "Outros recebimentos"), sb = c && S.subs.find(x => x.catId === c.id && x.nome === "Reembolso");
    S.tx.push({ id: uid(), tipo: "entrada", desc: "Reembolso " + t.dividido.nome + " — " + t.desc, valor: t.dividido.valor, data: todayISO(), bancoId: txBank(t), catId: c ? c.id : "", subId: sb ? sb.id : "", forma: "", cartaoId: "", parcelas: 1, parcela: 1, obs: "", tags: [], anexos: [], grupo: "" });
  }
  save(); closeModal(); render(); withUndo("", "Marcado como recebido.");
}

function toggleConf(id) { const t = S.tx.find(x => x.id === id); if (!t) return; t.conf = !t.conf; save(); render(); }
function bulkConf() { snapshot("conferir"); selTx().forEach(t => { t.conf = true; }); SEL.on = false; SEL.ids.clear(); save(); render(); withUndo("", "Lançamentos marcados como conferidos."); }
