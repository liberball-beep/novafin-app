"use strict";
/* ===== Gráficos SVG (sem dependências externas) ===== */
function areaChart(labels, vals, color = "#22d3ee") {
  const W = 360, H = 190, pl = 44, pr = 10, pt = 12, pb = 24, n = vals.length;
  const mn = Math.min(0, ...vals), mx = Math.max(1, ...vals), rng = mx - mn || 1;
  const X = i => pl + (W - pl - pr) * (n === 1 ? .5 : i / (n - 1)), Y = v => pt + (H - pt - pb) * (1 - (v - mn) / rng);
  const pts = vals.map((v, i) => [X(i), Y(v)]), line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  const area = line + ` L${X(n - 1).toFixed(1)} ${Y(mn).toFixed(1)} L${X(0).toFixed(1)} ${Y(mn).toFixed(1)}Z`;
  const grid = [0, 1, 2, 3].map(k => { const v = mn + rng * k / 3, y = Y(v); return `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" class="gl"/><text x="${pl - 5}" y="${y + 3}" text-anchor="end" class="gt">${moneyShort(Math.round(v))}</text>`; }).join("");
  const lab = labels.map((l, i) => `<text x="${X(i)}" y="${H - 7}" text-anchor="middle" class="gt">${l}</text>`).join("");
  const dots = pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${color}"/>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="chart"><defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".45"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>${grid}<path d="${area}" fill="url(#ag)"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" style="filter:drop-shadow(0 0 4px ${color})"/>${dots}${lab}</svg>`;
}
function barChart(labels, vals) {
  const W = 360, H = 190, pl = 44, pr = 10, pt = 12, pb = 24, n = vals.length;
  const mn = Math.min(0, ...vals), mx = Math.max(1, ...vals), rng = mx - mn || 1;
  const Y = v => pt + (H - pt - pb) * (1 - (v - mn) / rng), bw = (W - pl - pr) / n;
  const grid = [0, 1, 2, 3].map(k => { const v = mn + rng * k / 3, y = Y(v); return `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" class="gl"/><text x="${pl - 5}" y="${y + 3}" text-anchor="end" class="gt">${moneyShort(Math.round(v))}</text>`; }).join("");
  const bars = vals.map((v, i) => { const x = pl + i * bw + bw * .2, y0 = Y(0), y1 = Y(v), c = v >= 0 ? "#34d399" : "#f87171"; return `<rect x="${x}" y="${Math.min(y0, y1)}" width="${bw * .6}" height="${Math.max(1, Math.abs(y1 - y0))}" rx="3" fill="${c}" opacity=".9"/><text x="${x + bw * .3}" y="${H - 7}" text-anchor="middle" class="gt">${labels[i]}</text>`; }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="chart">${grid}${bars}</svg>`;
}
function donutChart(parts) {
  const tot = sum(parts, p => p.v);
  if (!tot) return `<div class="empty">Sem saídas neste mês.</div>`;
  const R = 70, r = 46, cx = 90, cy = 90; let a0 = -Math.PI / 2, paths = "";
  parts.forEach(p => {
    const an = p.v / tot * Math.PI * 2, a1 = a0 + Math.min(an, Math.PI * 2 - 1e-4), big = an > Math.PI ? 1 : 0;
    const P = (rad, a) => (cx + rad * Math.cos(a)).toFixed(2) + " " + (cy + rad * Math.sin(a)).toFixed(2);
    paths += `<path d="M${P(R, a0)} A${R} ${R} 0 ${big} 1 ${P(R, a1)} L${P(r, a1)} A${r} ${r} 0 ${big} 0 ${P(r, a0)}Z" fill="${p.c}"/>`;
    a0 += an;
  });
  const legend = parts.map(p => `<div class="lg"><i style="background:${p.c}"></i><span>${esc(p.n)}</span><b>${pct(p.v / tot * 100)}</b></div>`).join("");
  return `<div class="donut"><svg viewBox="0 0 180 180"><g style="filter:drop-shadow(0 0 3px #22d3ee55)">${paths}</g><text x="90" y="86" text-anchor="middle" class="gt">Total</text><text x="90" y="102" text-anchor="middle" class="dn">${moneyShort(tot)}</text></svg><div class="legend">${legend}</div></div>`;
}
