"use strict";
/* ===== Relatórios por período livre, CSV e PDF (gerador de PDF próprio, sem dependências) ===== */
const brl = c => (c < 0 ? "-" : "") + "R$ " + (Math.abs(c) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function rangeData(from, to) {
  const txs = S.tx.filter(t => t.data >= from && t.data <= to).sort((a, b) => a.data.localeCompare(b.data));
  const byCat = {}, bySub = {}, months = [];
  for (let m = from.slice(0, 7); m <= to.slice(0, 7) && months.length < 120; m = shiftYM(m, 1)) months.push({ m, in: 0, out: 0 });
  txs.forEach(t => {
    const mo = months.find(x => x.m === t.data.slice(0, 7));
    if (t.tipo === "entrada") { if (mo) mo.in += t.valor; return; }
    if (mo) mo.out += t.valor;
    const k = t.catId && cat(t.catId) ? t.catId : ""; byCat[k] = (byCat[k] || 0) + t.valor;
    if (t.subId && sub(t.subId)) bySub[t.subId] = (bySub[t.subId] || 0) + t.valor;
  });
  const inc = sum(months, x => x.in), out = sum(months, x => x.out);
  return { from, to, txs, byCat, bySub, months, inc, out, res: inc - out };
}
const rangeTitle = (from, to) => from.slice(0, 7) === to.slice(0, 7) && from.endsWith("-01") && to === lastDay(to.slice(0, 7)) ? ymLabel(from.slice(0, 7)) : fmtDate(from) + " a " + fmtDate(to);

function reportLines(rd) {
  const L = [], pad = (s, n) => String(s).slice(0, n).padEnd(n), rp = (s, n) => String(s).padStart(n);
  L.push("#NOVA FIN - RELATORIO FINANCEIRO", "Periodo: " + rangeTitle(rd.from, rd.to), "Gerado em " + fmtDate(todayISO()), "");
  L.push("#RESUMO", "Entradas  " + rp(brl(rd.inc), 16), "Saidas    " + rp(brl(rd.out), 16), "Resultado " + rp(brl(rd.res), 16), "Saldo total hoje " + brl(totalBalance()), "");
  if (rd.months.length > 1) { L.push("#POR MES", pad("Mes", 18) + rp("Entradas", 16) + rp("Saidas", 16) + rp("Resultado", 16)); rd.months.forEach(x => L.push(pad(ymLabel(x.m), 18) + rp(brl(x.in), 16) + rp(brl(x.out), 16) + rp(brl(x.in - x.out), 16))); L.push(""); }
  L.push("#GASTOS POR CATEGORIA", pad("Categoria", 32) + rp("Valor", 16) + rp("%", 8));
  Object.entries(rd.byCat).sort((a, b) => b[1] - a[1]).forEach(([id, val]) => L.push(pad(catName(id), 32) + rp(brl(val), 16) + rp(rd.out ? (val / rd.out * 100).toFixed(1) + "%" : "-", 8)));
  L.push("", "#MAIORES SUBCATEGORIAS", pad("Subcategoria", 32) + rp("Valor", 16));
  Object.entries(rd.bySub).sort((a, b) => b[1] - a[1]).slice(0, 10).forEach(([id, val]) => L.push(pad(sub(id).nome + " (" + catName(sub(id).catId) + ")", 32) + rp(brl(val), 16)));
  const bm = rd.from.slice(0, 7) === rd.to.slice(0, 7) ? rd.from.slice(0, 7) : "";
  if (bm && S.cats.some(c => S.budgets[c.id])) { L.push("", "#ORCAMENTOS", pad("Categoria", 26) + rp("Teto", 14) + rp("Gasto", 14) + rp("Uso", 8)); S.cats.filter(c => S.budgets[c.id]).forEach(c => { const b = budgetInfo(c.id, bm); L.push(pad(c.nome, 26) + rp(brl(b.teto), 14) + rp(brl(b.used), 14) + rp(b.p.toFixed(0) + "%", 8)); }); }
  L.push("", "#TRANSACOES (" + rd.txs.length + ")", pad("Data", 11) + pad("Descricao", 30) + pad("Categoria", 20) + rp("Valor", 16));
  rd.txs.forEach(t => L.push(pad(fmtDate(t.data), 11) + pad(t.desc + (t.parcelas > 1 ? " " + t.parcela + "/" + t.parcelas : ""), 30) + pad(catName(t.catId), 20) + rp((t.tipo === "entrada" ? "+" : "-") + brl(t.valor).replace("-", ""), 16)));
  return L;
}
function reportCSV(rd) {
  const L = [csvLine(["RELATÓRIO", rangeTitle(rd.from, rd.to)]), "", csvLine(["RESUMO"]), csvLine(["Entradas", dec(rd.inc)]), csvLine(["Saídas", dec(rd.out)]), csvLine(["Resultado", dec(rd.res)]), "", csvLine(["POR MÊS", "Entradas", "Saídas", "Resultado"])];
  rd.months.forEach(x => L.push(csvLine([ymLabel(x.m), dec(x.in), dec(x.out), dec(x.in - x.out)])));
  L.push("", csvLine(["CATEGORIAS (SAÍDAS)", "Valor"])); Object.entries(rd.byCat).sort((a, b) => b[1] - a[1]).forEach(([id, val]) => L.push(csvLine([catName(id), dec(val)])));
  L.push("", csvLine(["TRANSAÇÕES"]), csvLine(["Data", "Tipo", "Descrição", "Valor", "Banco", "Forma", "Cartão", "Categoria", "Subcategoria", "Parcela", "Tags", "Observação"]));
  rd.txs.forEach(t => L.push(csvLine([fmtDate(t.data), t.tipo === "entrada" ? "Entrada" : "Saída", t.desc, dec(t.valor), (bank(txBank(t)) || {}).nome || "", METHODS[t.forma] || "", (card(t.cartaoId) || {}).nome || "", catName(t.catId), (sub(t.subId) || {}).nome || "", t.parcelas > 1 ? t.parcela + "/" + t.parcelas : "", (t.tags || []).join(" "), t.obs])));
  return "\ufeff" + L.join("\r\n");
}

// PDF mínimo (A4, Courier). Linhas iniciadas por "#" saem em negrito.
function makePDF(lines) {
  const W = 595, H = 842, M = 40, FS = 9, LH = 12, MAXC = 94, perPage = Math.floor((H - 2 * M) / LH);
  const wrapped = []; lines.forEach(l => { const b = l[0] === "#", s = b ? l.slice(1) : l; if (!s) return wrapped.push(["", false]); for (let i = 0; i < s.length; i += MAXC) wrapped.push([s.slice(i, i + MAXC), b]); });
  const esc = s => String(s).replace(/[–—]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x20-\xFF]/g, "?").replace(/[\\()]/g, m => "\\" + m).replace(/[\x80-\xFF]/g, c => "\\" + c.charCodeAt(0).toString(8).padStart(3, "0"));
  const pages = []; for (let i = 0; i < wrapped.length; i += perPage) pages.push(wrapped.slice(i, i + perPage));
  if (!pages.length) pages.push([]);
  const objs = [null, "<< /Type /Catalog /Pages 2 0 R >>", null, "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>"];
  const kids = [];
  pages.forEach((pg, i) => {
    const pid = objs.length, cid = pid + 1; kids.push(pid + " 0 R");
    let s = "BT " + LH + " TL " + M + " " + (H - M - FS) + " Td\n", bold = null;
    pg.forEach(([t, b]) => { if (b !== bold) { s += "/F" + (b ? 2 : 1) + " " + FS + " Tf\n"; bold = b; } s += "(" + esc(t) + ") Tj T*\n"; });
    s += "ET";
    objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + H + "] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents " + cid + " 0 R >>");
    objs.push("<< /Length " + s.length + " >>\nstream\n" + s + "\nendstream");
  });
  objs[2] = "<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + pages.length + " >>";
  let out = "%PDF-1.4\n"; const off = [];
  for (let i = 1; i < objs.length; i++) { off[i] = out.length; out += i + " 0 obj\n" + objs[i] + "\nendobj\n"; }
  const xr = out.length; out += "xref\n0 " + objs.length + "\n0000000000 65535 f \n" + off.slice(1).map(o => String(o).padStart(10, "0") + " 00000 n \n").join("") + "trailer\n<< /Size " + objs.length + " /Root 1 0 R >>\nstartxref\n" + xr + "\n%%EOF";
  const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
  return new Blob([bytes], { type: "application/pdf" });
}

// Relatório por fatura: usa o ciclo de fechamento do cartão (invoiceDue/invFor),
// não o mês civil. d = { c, m, venc, fechamento, cicloDe, status, total, paid, rest, txs }.
function invoiceReportData(c, m) {
  const i = invFor(c, m), [st] = invStatus(i);
  const txs = [...i.txs].sort((a, b) => a.data.localeCompare(b.data));
  return { c, m, venc: i.venc, fechamento: closeDateOf(c, m), cicloDe: addDays(closeDateOf(c, shiftYM(m, -1)), 1), status: st, total: i.total, paid: i.paid, rest: i.rest, txs };
}
function invoiceReportCSV(d) {
  const L = [csvLine(["FATURA — " + d.c.nome.toUpperCase(), "Vencimento " + fmtDate(d.venc)]), "", csvLine(["Ciclo", fmtDate(d.cicloDe) + " a " + fmtDate(d.fechamento)]), csvLine(["Status", d.status]), "", csvLine(["RESUMO"]), csvLine(["Total da fatura", dec(d.total)]), csvLine(["Pago", dec(d.paid)]), csvLine(["Falta pagar", dec(d.rest)]), "", csvLine(["COMPRAS (" + d.txs.length + ")"]), csvLine(["Data", "Descrição", "Parcela", "Categoria", "Subcategoria", "Valor"])];
  d.txs.forEach(t => L.push(csvLine([fmtDate(t.data), t.desc, t.parcelas > 1 ? t.parcela + "/" + t.parcelas : "", catName(t.catId), (sub(t.subId) || {}).nome || "", dec(t.valor)])));
  return "\ufeff" + L.join("\r\n");
}
function invoiceReportLines(d) {
  const L = [], pad = (s, n) => String(s).slice(0, n).padEnd(n), rp = (s, n) => String(s).padStart(n);
  L.push("#NOVA FIN - FATURA " + d.c.nome.toUpperCase(), "Vencimento: " + fmtDate(d.venc) + "   Fechamento: " + fmtDate(d.fechamento), "Ciclo: " + fmtDate(d.cicloDe) + " a " + fmtDate(d.fechamento) + "   Status: " + d.status, "");
  L.push("#RESUMO", "Total da fatura  " + rp(brl(d.total), 16), "Pago             " + rp(brl(d.paid), 16), "Falta pagar      " + rp(brl(d.rest), 16), "");
  L.push("#COMPRAS (" + d.txs.length + ")", pad("Data", 11) + pad("Descrição", 30) + pad("Parcela", 9) + pad("Categoria", 20) + rp("Valor", 16));
  d.txs.forEach(t => L.push(pad(fmtDate(t.data), 11) + pad(t.desc, 30) + pad(t.parcelas > 1 ? t.parcela + "/" + t.parcelas : "", 9) + pad(catName(t.catId), 20) + rp("-" + brl(t.valor), 16)));
  return L;
}
