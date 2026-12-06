"use strict";
/* ===== Sincronização com o Google Drive (pasta oculta do app, escopo drive.appdata) =====
   Usa o fluxo "dispositivo" do Google (sem navegador embutido): o app mostra um código e você o digita em google.com/device. */
const G_SCOPE = "https://www.googleapis.com/auth/drive.appdata", G_FILE = "novafin-data.json";
const form = o => Object.entries(o).map(([k, x]) => encodeURIComponent(k) + "=" + encodeURIComponent(x)).join("&");

const Drive = {
  busy: false, timer: null,
  cfg: () => S.settings.drive,
  connected() { const d = this.cfg(); return !!(d && d.refresh); },
  async post(url, body) {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form(body) });
    let j = {}; try { j = await r.json(); } catch (e) { /* corpo vazio */ }
    return { ok: r.ok, j };
  },
  async token() {
    const d = this.cfg();
    if (d.access && d.exp > Date.now() + 60000) return d.access;
    const { ok, j } = await this.post("https://oauth2.googleapis.com/token", { client_id: d.clientId, client_secret: d.clientSecret, refresh_token: d.refresh, grant_type: "refresh_token" });
    if (!ok) { if (j.error === "invalid_grant") { d.refresh = ""; save(false); throw new Error("A autorização expirou. Conecte o Google Drive novamente."); } throw new Error("Falha ao autenticar no Google (" + (j.error || "erro") + ")."); }
    d.access = j.access_token; d.exp = Date.now() + (j.expires_in || 3600) * 1000; save(false); return d.access;
  },
  async api(tk, url, opt = {}) {
    const r = await fetch(url, { ...opt, headers: { Authorization: "Bearer " + tk, ...(opt.headers || {}) } });
    if (!r.ok) throw new Error("Google Drive respondeu " + r.status + ".");
    return r;
  },
  async find(tk) {
    const r = await this.api(tk, "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id,name)&q=" + encodeURIComponent("name='" + G_FILE + "'"));
    return ((await r.json()).files || [])[0] || null;
  },
  async download(tk, id) { return JSON.parse(await (await this.api(tk, "https://www.googleapis.com/drive/v3/files/" + id + "?alt=media")).text()); },
  payload() { return JSON.stringify({ ...S, settings: { ...S.settings, pin: null, drive: null } }); },
  async upload(tk, id) {
    const body = this.payload();
    if (id) await this.api(tk, "https://www.googleapis.com/upload/drive/v3/files/" + id + "?uploadType=media", { method: "PATCH", headers: { "Content-Type": "application/json" }, body });
    else {
      const b = "novafin" + Date.now();
      await this.api(tk, "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart", { method: "POST", headers: { "Content-Type": "multipart/related; boundary=" + b }, body: `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: G_FILE, parents: ["appDataFolder"] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--` });
    }
    const d = this.cfg(); d.lastLocal = S.updatedAt; d.lastRemote = S.updatedAt; d.lastAt = Date.now(); d.erro = ""; save(false);
  },
  apply(remote) {
    const keep = S.settings; S = normalize({ ...remote, settings: keep });
    const d = this.cfg(); d.lastLocal = S.updatedAt; d.lastRemote = S.updatedAt; d.lastAt = Date.now(); d.erro = "";
    save(false); runRecurring(); applyTheme(); render();
  },
  // Retorna "enviado" | "baixado" | "em dia" | "conflito"
  async sync() {
    if (!this.connected() || this.busy) return "";
    this.busy = true;
    try {
      const tk = await this.token(), f = await this.find(tk), d = this.cfg();
      if (!f) { await this.upload(tk, null); return "enviado"; }
      const remote = await this.download(tk, f.id), rUp = remote.updatedAt || 0, lUp = S.updatedAt || 0;
      const empty = !S.banks.length && !S.tx.length;
      const lCh = !empty && lUp > (d.lastLocal || 0), rCh = rUp > (d.lastRemote || 0);
      if (rCh && lCh && rUp !== lUp) { this.pending = { remote, id: f.id }; return "conflito"; }
      if (rCh && rUp !== lUp) { this.apply(remote); return "baixado"; }
      if (lCh) { await this.upload(tk, f.id); return "enviado"; }
      return "em dia";
    } catch (e) { const d = this.cfg(); if (d) { d.erro = e.message || String(e); save(false); } throw e; }
    finally { this.busy = false; }
  },
  schedule() { clearTimeout(this.timer); if (this.connected() && this.cfg().auto !== false) this.timer = setTimeout(() => this.auto(), 6000); },
  async auto(manual) {
    try { const r = await this.sync(); if (r === "conflito") conflictBox(); else if (manual) toast(r === "em dia" ? "Já está sincronizado." : r === "enviado" ? "Dados enviados ao Drive." : "Dados baixados do Drive."); }
    catch (e) { if (manual) toast(e.message); }
    if (document.getElementById("drv_st")) driveMenu();
  },
};
saveHook = () => Drive.schedule();

function conflictBox() {
  const r = Drive.pending && Drive.pending.remote; if (!r) return;
  const cnt = s => `${(s.tx || []).length} transações, ${(s.banks || []).length} bancos`;
  openModal(`<h3>Dados diferentes</h3><p>O Google Drive e este aparelho têm alterações diferentes. Qual versão manter? A outra será substituída.</p><div class="wk"><div><small class="mu">Neste aparelho</small> <b>${cnt(S)}</b></div><div><small class="mu">No Drive</small> <b>${cnt(r)}</b> (salvo em ${new Date(r.updatedAt || 0).toLocaleString("pt-BR")})</div></div><div class="col gap"><button onclick="conflictPick('local')">Manter os deste aparelho</button><button class="ghost" onclick="conflictPick('remote')">Usar os do Drive</button><button class="ghost" onclick="closeModal()">Decidir depois</button></div>`);
}
async function conflictPick(w) {
  const p = Drive.pending; closeModal(); if (!p) return;
  try {
    if (w === "remote") Drive.apply(p.remote);
    else { Drive.busy = true; await Drive.upload(await Drive.token(), p.id); }
    Drive.pending = null; toast("Sincronizado.");
  } catch (e) { toast(e.message); } finally { Drive.busy = false; }
}

function driveMenu() {
  const d = S.settings.drive || {}, on = Drive.connected();
  openModal(`<h3>☁ Google Drive</h3>
  <p class="mu">Guarda uma cópia dos seus dados numa pasta oculta do seu Drive e mantém tudo igual entre aparelhos. Os anexos (fotos/PDFs) não são sincronizados.</p>
  <div id="drv_st" class="wk">${on ? `<div>✔ Conectado${d.lastAt ? " · última sincronização " + new Date(d.lastAt).toLocaleString("pt-BR") : ""}</div>${d.erro ? `<div class="neg">${esc(d.erro)}</div>` : ""}` : `<div>Não conectado.</div>`}</div>
  ${on ? `<div class="col gap"><button onclick="Drive.auto(true)">Sincronizar agora</button><label class="chk"><input type="checkbox" ${d.auto !== false ? "checked" : ""} onchange="S.settings.drive.auto=this.checked;save(false)"> Sincronizar automaticamente ao salvar</label><button class="ghost" onclick="driveOff()">Desconectar</button></div>` : `<div class="form">${fld("Client ID", `<input id="g_id" value="${esc(d.clientId || "")}" autocapitalize="off">`, "full")}${fld("Client Secret", `<input id="g_sec" value="${esc(d.clientSecret || "")}" autocapitalize="off">`, "full")}</div><div id="err" class="err"></div><button onclick="driveConnect()">Conectar</button>
  <details><summary>Como obter o Client ID (1 vez, grátis)</summary><ol class="mu"><li>Acesse console.cloud.google.com e crie um projeto.</li><li>Em "APIs e serviços › Biblioteca", ative a <b>Google Drive API</b>.</li><li>Em "Tela de permissão OAuth", escolha Externo, preencha o nome e seu e-mail e clique em <b>Publicar aplicativo</b> (sem isso a autorização expira em 7 dias).</li><li>Em "Credenciais › Criar credenciais › ID do cliente OAuth", tipo <b>TVs e dispositivos de entrada limitada</b>.</li><li>Copie o Client ID e o Client Secret para cá.</li></ol></details>`}
  <div class="row end"><button class="ghost" onclick="closeModal()">Fechar</button></div>`);
}
function driveOff() { confirmBox("Desconectar do Google Drive? Seus dados no aparelho e no Drive são mantidos.", () => { S.settings.drive = { ...S.settings.drive, refresh: "", access: "", exp: 0, lastLocal: 0, lastRemote: 0 }; save(false); driveMenu(); }, "Desconectar"); }
async function driveConnect() {
  const id = v("g_id"), sec = v("g_sec"); if (!id || !sec) return showErr("Informe o Client ID e o Client Secret.");
  try {
    const { ok, j } = await Drive.post("https://oauth2.googleapis.com/device/code", { client_id: id, scope: G_SCOPE });
    if (!ok) return showErr("Não foi possível iniciar: " + (j.error_description || j.error || "verifique o Client ID") + ".");
    S.settings.drive = { ...S.settings.drive, clientId: id, clientSecret: sec, refresh: "", auto: true }; save(false);
    const stop = { v: false }; window._drvStop = stop;
    openModal(`<h3>Autorizar no Google</h3><p>1. Abra <a href="${esc(j.verification_url)}" target="_blank" rel="noopener"><b>${esc(j.verification_url)}</b></a></p><p>2. Digite o código:</p><div class="wk"><b class="num" style="font-size:22px;letter-spacing:3px">${esc(j.user_code)}</b></div><p class="mu">Escolha sua conta e permita o acesso. Esta tela avança sozinha.</p><div class="row end"><button class="ghost" onclick="_drvStop.v=true;closeModal()">Cancelar</button></div>`);
    let wait = (j.interval || 5) * 1000; const until = Date.now() + (j.expires_in || 1800) * 1000;
    while (!stop.v && Date.now() < until) {
      await new Promise(r => setTimeout(r, wait)); if (stop.v) return;
      const t = await Drive.post("https://oauth2.googleapis.com/token", { client_id: id, client_secret: sec, device_code: j.device_code, grant_type: "urn:ietf:params:oauth:grant-type:device_code" });
      if (t.ok) { const d = S.settings.drive; d.refresh = t.j.refresh_token; d.access = t.j.access_token; d.exp = Date.now() + (t.j.expires_in || 3600) * 1000; d.lastLocal = 0; d.lastRemote = 0; save(false); closeModal(); toast("Conectado ao Google Drive."); await Drive.auto(true); return driveMenu(); }
      if (t.j.error === "slow_down") wait += 5000; else if (t.j.error !== "authorization_pending") { closeModal(); return info("Não autorizado", "O Google respondeu: " + esc(t.j.error_description || t.j.error || "erro") + "."); }
    }
    if (!stop.v) { closeModal(); info("Código expirado", "Tente conectar novamente."); }
  } catch (e) { showErr("Falha de rede: " + (e.message || e)); }
}
