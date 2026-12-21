const APP_NAME = "DonasiKita";
const SESSION_COOKIE = "dk_session";
const STATE_COOKIE = "dk_oauth_state";
const VERIFIER_COOKIE = "dk_oauth_verifier";

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const money = (v) => "Rp" + new Intl.NumberFormat("id-ID").format(Number(v || 0));
const headersBase = {
  "x-content-type-options":"nosniff", "x-frame-options":"DENY",
  "referrer-policy":"strict-origin-when-cross-origin",
  "permissions-policy":"camera=(), microphone=(), geolocation=()",
  "x-robots-tag":"noindex, nofollow",
  "content-security-policy":"default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
};
const css = [
"@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@500;600;700;800&display=swap');",
":root{--g:#477d31;--g2:#2f6122;--mint:#eff6e9;--ink:#253323;--muted:#738071;--line:#e5ecdf;--bg:#f8faf6}",
"*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px 'DM Sans',sans-serif;line-height:1.55}a{color:inherit;text-decoration:none}button,input,textarea{font:inherit}",
".wrap{max-width:1120px;margin:auto;padding:0 22px}.nav{height:72px;display:flex;align-items:center;justify-content:space-between}.brand{font:800 21px Manrope,sans-serif;color:var(--g2);display:flex;align-items:center;gap:10px}.mark{display:grid;place-items:center;background:var(--g);color:white;width:36px;height:36px;border-radius:12px}.links{display:flex;align-items:center;gap:18px;font-size:13px;color:#63715e}.pill{background:white;border:1px solid var(--line);padding:9px 15px;border-radius:99px;color:var(--g2);font-weight:700;cursor:pointer}",
".hero{border-radius:28px;background:linear-gradient(120deg,#376a27,#60943e);color:white;padding:57px 6%;display:flex;justify-content:space-between;align-items:center;gap:20px;overflow:hidden;margin-top:18px}.eyebrow{font-size:10px;letter-spacing:1.6px;font-weight:800;color:#8dbb68}.hero h1{font:800 clamp(36px,5vw,56px)/1.12 Manrope,sans-serif;letter-spacing:-2px;margin:13px 0}.hero h1 span{color:#d8efb8}.hero p{max-width:500px;color:#e5efdf}.actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:24px}.art{width:230px;height:210px;border-radius:50%;background:#d8ecb5;display:grid;place-items:center;color:#477d31;font-size:80px;flex:none;box-shadow:0 0 0 20px #ffffff12,0 0 0 42px #ffffff0a}",
".btn{display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:99px;padding:12px 19px;background:var(--g);color:white;font-weight:800;cursor:pointer}.btn.light{background:white;color:var(--g2)}.btn:disabled{opacity:.5;cursor:not-allowed}",
".section{padding:48px 0}.section h2,.page-title{font:800 28px Manrope,sans-serif;margin:7px 0}.muted{color:var(--muted);font-size:13px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.card,.panel{background:white;border:1px solid var(--line);border-radius:19px;overflow:hidden}.card-body{padding:18px}.cover{height:160px;background:linear-gradient(135deg,#e9f3df,#cfe5bb);display:grid;place-items:center;color:var(--g);font:800 24px Manrope,sans-serif}.label{font-size:9px;color:var(--g);font-weight:800;letter-spacing:1.2px}.card h3{font:800 16px Manrope,sans-serif;margin:7px 0}.progress{height:7px;background:#edf2e9;border-radius:20px;overflow:hidden;margin:12px 0}.progress span{display:block;height:100%;background:#79ae50}.stats{display:flex;justify-content:space-between;color:var(--muted);font-size:11px;margin-bottom:14px}.empty{background:white;border:1px dashed #dbe6d2;text-align:center;padding:36px 20px;border-radius:20px}.empty strong{font:800 18px Manrope}",
".panel{padding:24px}.panel h2{font:800 19px Manrope;margin:0 0 15px}.balance{background:linear-gradient(115deg,#376a27,#60943e);color:white;border-radius:22px;padding:27px;display:flex;justify-content:space-between;align-items:center;gap:15px}.balance small{color:#d7e9c9;letter-spacing:1.2px;font-weight:800}.balance strong{display:block;font:800 32px Manrope;margin-top:5px}.form{display:grid;gap:12px}.form label{font-size:12px;font-weight:700}.form input:not([type=checkbox]),.form textarea,.form select{width:100%;border:1px solid #dce7d5;background:#fcfdfb;padding:12px;border-radius:11px;margin-top:5px;outline:none}.row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 0;border-bottom:1px solid var(--line);font-size:13px}.positive{color:var(--g);font-weight:800}.negative{color:#a33d3d;font-weight:800}.notice{padding:15px 17px;background:#fff7df;color:#785b16;border-radius:13px;font-size:13px}.auth{max-width:440px;margin:55px auto;padding:32px;text-align:center}.auth h1{font:800 27px Manrope}.footer{padding:25px 0;margin-top:50px;border-top:1px solid var(--line);color:var(--muted);font-size:12px}.error{padding:13px 16px;background:#fff0f0;color:#933;border-radius:12px;margin:16px 0;font-size:13px}",
"@media(max-width:760px){.hero{padding:35px 25px}.art{display:none}.grid{grid-template-columns:1fr 1fr}.nav{height:65px}.links{gap:8px;font-size:11px}.wrap{padding:0 16px}.section{padding:34px 0}.balance{flex-direction:column;align-items:flex-start}.balance .btn{width:100%}}@media(max-width:430px){.grid{grid-template-columns:1fr}.hero h1{font-size:37px}.links .optional{display:none}}"
].join("");

function setCookie(name, value, age, httpOnly = true) {
  return name + "=" + encodeURIComponent(value) + "; Path=/; Max-Age=" + age + "; Secure; SameSite=Lax" + (httpOnly ? "; HttpOnly" : "");
}
function clearCookie(name) { return name + "=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax"; }
function getCookie(request, name) {
  for (const part of (request.headers.get("cookie") || "").split(";")) {
    const i = part.indexOf("=");
    if (i >= 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return "";
}
function randomHex(bytes = 32) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, "0")).join("");
}
function b64url(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function html(body, status = 200, extraHeaders = []) {
  const headers = new Headers({ "content-type":"text/html; charset=utf-8", "cache-control":"no-store", ...headersBase });
  for (const [k, v] of extraHeaders) headers.append(k, v);
  return new Response(body, { status, headers });
}
function json(data, status = 200, extraHeaders = []) {
  const headers = new Headers({ "content-type":"application/json; charset=utf-8", "cache-control":"no-store", ...headersBase });
  for (const [k, v] of extraHeaders) headers.append(k, v);
  return new Response(JSON.stringify(data), { status, headers });
}
function redirect(url, extraHeaders = []) {
  const headers = new Headers({ location:url, "cache-control":"no-store", ...headersBase });
  for (const [k, v] of extraHeaders) headers.append(k, v);
  return new Response(null, { status:303, headers });
}
function layout(title, content, user = null) {
  const account = user
    ? '<a class="optional" href="/wallet">Saldo</a><a class="pill" href="/wallet">' + esc(user.display_name) + '</a><form method="post" action="/logout"><input type="hidden" name="csrf" value="' + esc(user.csrf_token) + '"><button class="pill" type="submit">Keluar</button></form>'
    : '<a class="pill" href="/login">Masuk Google</a>';
  return '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#477d31"><title>' +
    esc(title) + ' | DonasiKita</title><meta name="description" content="Salurkan kebaikan dengan mudah dan transparan bersama DonasiKita."><style>' + css +
    '</style></head><body><header class="wrap nav"><a class="brand" href="/"><span class="mark">D</span>DonasiKita</a><nav class="links"><a href="/">Beranda</a><a class="optional" href="/#kampanye">Kampanye</a>' + account +
    '</nav></header><main class="wrap">' + content + '</main><footer class="wrap footer">DonasiKita · Kebaikan yang tercatat dan transparan.</footer></body></html>';
}
function pageError(title, message, status = 400) {
  return html(layout(title, '<section class="empty section"><strong>' + esc(title) + '</strong><p class="muted">' + esc(message) + '</p><a class="btn" href="/">Kembali ke beranda</a></section>'), status);
}
function requireDB(env) { if (!env.DB) throw new HttpError(503, "Database D1 belum tersedia. Aplikasi sedang menunggu kuota database Cloudflare."); }

async function currentSession(request, env) {
  if (!env.DB) return null;
  const raw = getCookie(request, SESSION_COOKIE);
  if (!raw) return null;
  const hash = await sha256(raw);
  const result = await env.DB.prepare(
    "SELECT s.token_hash,s.csrf_token,u.id,u.email,u.display_name,u.picture_url,u.role,u.status " +
    "FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>CURRENT_TIMESTAMP LIMIT 1"
  ).bind(hash).first();
  if (!result || result.status !== "active") return null;
  return result;
}
async function requireUser(request, env) {
  const user = await currentSession(request, env);
  if (!user) throw new HttpError(401, "Silakan masuk menggunakan Google terlebih dahulu.");
  return user;
}
async function verifyCsrf(request, user) {
  const form = await request.clone().formData();
  const token = String(form.get("csrf") || "");
  if (!safeEqual(token, user.csrf_token)) throw new HttpError(419, "Token keamanan tidak valid. Muat ulang halaman.");
}
async function formData(request) { return await request.formData(); }

async function googleStart(request, env) {
  requireDB(env);
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) throw new HttpError(503, "Google OAuth belum dikonfigurasi.");
  const state = randomHex(32);
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(64)));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = b64url(new Uint8Array(digest));
  const callback = new URL("/auth/google/callback", request.url).toString();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id:env.GOOGLE_CLIENT_ID, redirect_uri:callback, response_type:"code", scope:"openid email profile",
    state, code_challenge:challenge, code_challenge_method:"S256", prompt:"select_account"
  }).toString();
  return redirect(url.toString(), [["set-cookie",setCookie(STATE_COOKIE,state,600)],["set-cookie",setCookie(VERIFIER_COOKIE,verifier,600)]]);
}
async function googleCallback(request, env) {
  requireDB(env);
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) throw new HttpError(503, "Google OAuth belum dikonfigurasi.");
  const url = new URL(request.url);
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  const expected = getCookie(request, STATE_COOKIE);
  const verifier = getCookie(request, VERIFIER_COOKIE);
  const cleared = [["set-cookie",clearCookie(STATE_COOKIE)],["set-cookie",clearCookie(VERIFIER_COOKIE)]];
  if (!code || !state || !expected || !verifier || !safeEqual(state, expected)) throw new HttpError(400, "Validasi state login Google gagal.");
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method:"POST", headers:{"content-type":"application/x-www-form-urlencoded","accept":"application/json"},
    body:new URLSearchParams({code,client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:new URL("/auth/google/callback",request.url).toString(),grant_type:"authorization_code",code_verifier:verifier})
  });
  if (!tokenRes.ok) throw new HttpError(401, "Google menolak proses login.");
  const tokens = await tokenRes.json();
  if (!tokens.access_token) throw new HttpError(401, "Token akses Google tidak tersedia.");
  const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo",{headers:{authorization:"Bearer "+tokens.access_token,accept:"application/json"}});
  if (!profileRes.ok) throw new HttpError(401, "Profil Google tidak dapat diverifikasi.");
  const profile = await profileRes.json();
  const email = String(profile.email || "").trim().toLowerCase();
  if (!profile.sub || !email || profile.email_verified !== true) throw new HttpError(401, "Email Google belum terverifikasi.");
  const owner = String(env.OWNER_EMAIL || "").trim().toLowerCase();
  const role = owner && email === owner ? "owner" : "member";
  const uid = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO users(id,google_sub,email,display_name,picture_url,role,status) VALUES(?,?,?,?,?,?,'active') " +
    "ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email,display_name=excluded.display_name,picture_url=excluded.picture_url,role=CASE WHEN ?='owner' THEN 'owner' ELSE users.role END,updated_at=CURRENT_TIMESTAMP"
  ).bind(uid,profile.sub,email,profile.name || email,profile.picture || null,role,role).run();
  const user = await env.DB.prepare("SELECT id,role,status FROM users WHERE google_sub=?").bind(profile.sub).first();
  if (!user || user.status !== "active") throw new HttpError(403, "Akun tidak aktif.");
  await env.DB.prepare("INSERT OR IGNORE INTO wallets(user_id,balance) VALUES(?,0)").bind(user.id).run();
  const token = randomHex(32);
  const csrf = randomHex(32);
  await env.DB.prepare("INSERT INTO sessions(token_hash,user_id,csrf_token,expires_at) VALUES(?,?,?,datetime('now','+30 days'))")
    .bind(await sha256(token),user.id,csrf).run();
  return redirect("/",[...cleared,["set-cookie",setCookie(SESSION_COOKIE,token,2592000)]]);
}

async function donate(request, env, user) {
  requireDB(env);
  await verifyCsrf(request,user);
  const form = await formData(request);
  const slug = String(form.get("campaign_slug") || "").trim();
  const amount = Number(form.get("amount"));
  const message = String(form.get("message") || "").trim().slice(0,1000);
  const anonymous = form.get("anonymous") === "1" ? 1 : 0;
  if (!slug || !Number.isSafeInteger(amount) || amount < 1000 || amount > 100000000) throw new HttpError(400,"Nominal donasi harus Rp1.000 sampai Rp100.000.000.");
  const id = crypto.randomUUID(), ledgerId = crypto.randomUUID(), key = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO donations(id,campaign_id,user_id,amount,donor_name,is_anonymous,message,source,status,idempotency_key) " +
        "SELECT ?,c.id,?,?,?,?,?,'WALLET','PENDING',? FROM campaigns c JOIN wallets w ON w.user_id=? " +
        "WHERE c.slug=? AND c.status='ACTIVE' AND w.balance>=? ON CONFLICT(idempotency_key) DO NOTHING"
      ).bind(id,user.id,amount,user.display_name,anonymous,message,key,user.id,slug,amount),
      env.DB.prepare(
        "INSERT INTO wallet_ledger(id,user_id,direction,amount,balance_before,balance_after,entry_type,reference_type,reference_id,idempotency_key,note) " +
        "SELECT ?,w.user_id,'DEBIT',?,w.balance,w.balance-?,'DONATION','DONATION',?,?,? FROM wallets w " +
        "JOIN donations d ON d.user_id=w.user_id WHERE w.user_id=? AND d.idempotency_key=? AND d.status='PENDING' " +
        "ON CONFLICT(idempotency_key) DO NOTHING"
      ).bind(ledgerId,amount,amount,id,key,"Donasi kampanye "+slug,user.id,key),
      env.DB.prepare("UPDATE donations SET status='CONFIRMED' WHERE idempotency_key=? AND status='PENDING' AND EXISTS(SELECT 1 FROM wallet_ledger WHERE idempotency_key=?)").bind(key,key),
      env.DB.prepare(
        "UPDATE campaigns SET collected_amount=collected_amount+(SELECT amount FROM donations WHERE idempotency_key=?),updated_at=CURRENT_TIMESTAMP " +
        "WHERE id=(SELECT campaign_id FROM donations WHERE idempotency_key=?) AND EXISTS(SELECT 1 FROM donations WHERE idempotency_key=? AND status='CONFIRMED' AND accounted_at IS NULL)"
      ).bind(key,key,key),
      env.DB.prepare("UPDATE donations SET accounted_at=CURRENT_TIMESTAMP WHERE idempotency_key=? AND status='CONFIRMED' AND accounted_at IS NULL").bind(key)
    ]);
  } catch (error) {
    if (String(error?.message || "").includes("INSUFFICIENT_BALANCE")) throw new HttpError(409,"Saldo tidak mencukupi. Silakan top up.");
    throw error;
  }
  const donation = await env.DB.prepare("SELECT id,status FROM donations WHERE idempotency_key=?").bind(key).first();
  if (!donation || donation.status !== "CONFIRMED") throw new HttpError(409,"Kampanye tidak aktif atau saldo tidak mencukupi.");
  return redirect("/wallet",[["set-cookie","dk_flash="+encodeURIComponent("Donasi berhasil dicatat. Terima kasih.")+"; Path=/; Max-Age=30; Secure; SameSite=Lax"]]);
}

async function home(request, env, user) {
  let campaigns = [];
  let dbMessage = "";
  if (!env.DB) dbMessage = "Database aplikasi belum tersedia. Fondasi aplikasi sedang disiapkan.";
  else {
    const rows = await env.DB.prepare("SELECT slug,title,summary,target_amount,collected_amount,category FROM campaigns WHERE status='ACTIVE' ORDER BY created_at DESC LIMIT 30").all();
    campaigns = rows.results || [];
  }
  const cards = campaigns.length ? '<div class="grid">' + campaigns.map(c => {
    const pct = c.target_amount > 0 ? Math.min(100,Math.round(c.collected_amount/c.target_amount*100)) : 0;
    return '<article class="card"><div class="cover">DonasiKita</div><div class="card-body"><span class="label">'+esc(c.category)+'</span><h3>'+esc(c.title)+'</h3><p class="muted">'+esc(c.summary)+'</p><div class="progress"><span style="width:'+pct+'%"></span></div><div class="stats"><strong>'+money(c.collected_amount)+'</strong><span>Target '+money(c.target_amount)+'</span></div><a class="btn" href="/campaign/'+encodeURIComponent(c.slug)+'">Lihat kampanye</a></div></article>';
  }).join("") + "</div>" : '<div class="empty"><strong>Belum ada kampanye aktif</strong><p class="muted">Kampanye akan tampil setelah diverifikasi pengelola.</p></div>';
  const content = '<section class="hero"><div><span class="eyebrow">KEBAIKAN DIMULAI DARI KITA</span><h1>Ulurkan bantuan.<br><span>Hadirkan harapan.</span></h1><p>Temukan kampanye terpercaya dan salurkan bantuan dengan proses yang jelas, mudah, dan tercatat.</p><div class="actions"><a class="btn light" href="#kampanye">Jelajahi kampanye</a><a href="/login">Mulai berdonasi ↗</a></div></div><div class="art">♥</div></section><section class="section" id="kampanye"><span class="eyebrow">PILIH KEPEDULIANMU</span><h2>Kampanye pilihan</h2>' + (dbMessage ? '<div class="notice">'+esc(dbMessage)+'</div>' : '') + cards + '</section>';
  return html(layout("Bantu Sesama",content,user));
}

async function walletPage(env,user) {
  requireDB(env);
  const [wallet, ledger] = await Promise.all([
    env.DB.prepare("SELECT balance FROM wallets WHERE user_id=?").bind(user.id).first(),
    env.DB.prepare("SELECT direction,amount,note,created_at FROM wallet_ledger WHERE user_id=? ORDER BY created_at DESC LIMIT 50").bind(user.id).all()
  ]);
  const transactions = ledger.results || [];
  const content = '<section class="section"><span class="eyebrow">DOMPET DONATUR</span><h2>Saldo saya</h2><p class="muted">Halo, '+esc(user.display_name)+'. Berikut ringkasan aktivitas saldo Anda.</p><div class="balance"><div><small>SALDO TERSEDIA</small><strong>'+money(wallet?.balance||0)+'</strong></div><a class="btn light" href="/topup">Top up saldo</a></div><div class="section"><span class="eyebrow">AKTIVITAS AKUN</span><h2>Riwayat transaksi</h2>' +
    (transactions.length ? transactions.map(t => '<div class="row"><div><strong>'+esc(t.note)+'</strong><div class="muted">'+esc(t.created_at)+' UTC</div></div><strong class="'+(t.direction==="CREDIT"?"positive":"negative")+'">'+(t.direction==="CREDIT"?"+":"-")+money(t.amount)+'</strong></div>').join("") : '<div class="empty"><strong>Belum ada transaksi</strong><p class="muted">Riwayat saldo dan donasi akan tampil di sini.</p></div>') + '</div></section>';
  return html(layout("Saldo Saya",content,user));
}

async function adminPage(env,user) {
  requireDB(env);
  if (!["admin","owner"].includes(user.role)) throw new HttpError(403,"Akses pengelola diperlukan.");
  const rows = await env.DB.prepare("SELECT title,target_amount,collected_amount,status FROM campaigns ORDER BY created_at DESC LIMIT 100").all();
  const list = (rows.results||[]).map(c=>'<div class="row"><div><strong>'+esc(c.title)+'</strong><div class="muted">'+money(c.collected_amount)+' dari '+money(c.target_amount)+'</div></div><span class="label">'+esc(c.status)+'</span></div>').join("");
  const content = '<section class="section"><span class="eyebrow">PANEL ADMINISTRASI</span><h2>Kelola kampanye</h2><p class="muted">Kampanye baru tersimpan sebagai draft.</p><div class="grid"><section class="panel"><h2>Buat kampanye</h2><form class="form" method="post" action="/admin/campaigns"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><label>Judul<input name="title" maxlength="180" required></label><label>Ringkasan<input name="summary" maxlength="300" required></label><label>Kategori<input name="category" maxlength="80" value="Umum"></label><label>Deskripsi<textarea name="description" rows="5" required></textarea></label><label>Target donasi (Rp)<input name="target_amount" type="number" min="1000" required></label><button class="btn" type="submit">Simpan draft</button></form></section><section class="panel"><h2>Daftar kampanye</h2>'+(list||'<p class="muted">Belum ada kampanye.</p>')+'</section></div></section>';
  return html(layout("Panel Pengelola",content,user));
}

async function campaignPage(env, request, user, slug) {
  requireDB(env);
  const c = await env.DB.prepare("SELECT id,slug,title,summary,description,target_amount,collected_amount,category FROM campaigns WHERE slug=? AND status='ACTIVE' LIMIT 1").bind(slug).first();
  if (!c) return pageError("Kampanye tidak tersedia","Kampanye belum aktif atau sudah ditutup.",404);
  const donateForm = user
    ? '<form class="form" method="post" action="/donate"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><input type="hidden" name="campaign_slug" value="'+esc(c.slug)+'"><label>Nominal donasi (Rp)<input name="amount" type="number" min="1000" max="100000000" step="1000" required></label><label>Pesan atau doa (opsional)<textarea name="message" rows="3" maxlength="1000"></textarea></label><label><input type="checkbox" name="anonymous" value="1"> Tampilkan sebagai anonim</label><button class="btn" type="submit">Donasi menggunakan saldo</button></form>'
    : '<a class="btn" href="/login">Masuk untuk berdonasi</a>';
  const pct = Math.min(100,Math.round(c.collected_amount/c.target_amount*100));
  const content = '<section class="section"><span class="eyebrow">'+esc(c.category)+'</span><h2>'+esc(c.title)+'</h2><p class="muted">'+esc(c.summary)+'</p><div class="panel"><div class="cover">DonasiKita</div><div class="section"><strong>'+money(c.collected_amount)+'</strong><p class="muted">terkumpul dari target '+money(c.target_amount)+'</p><div class="progress"><span style="width:'+pct+'%"></span></div><p>'+esc(c.description).replace(/\n/g,"<br>")+'</p>'+donateForm+'</div></div></section>';
  return html(layout(c.title,content,user));
}

async function handlePost(request, env, path, user) {
  if (path === "/logout") {
    requireDB(env);
    const current = await requireUser(request,env);
    await verifyCsrf(request,current);
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(current.token_hash).run();
    return redirect("/",[["set-cookie",clearCookie(SESSION_COOKIE)]]);
  }
  if (path === "/donate") return donate(request,env,user || await requireUser(request,env));
  if (path === "/admin/campaigns") {
    requireDB(env);
    const current = user || await requireUser(request,env);
    if (!["admin","owner"].includes(current.role)) throw new HttpError(403,"Akses pengelola diperlukan.");
    await verifyCsrf(request,current);
    const f=await formData(request);
    const title=String(f.get("title")||"").trim().slice(0,180);
    const summary=String(f.get("summary")||"").trim().slice(0,300);
    const description=String(f.get("description")||"").trim().slice(0,10000);
    const category=String(f.get("category")||"Umum").trim().slice(0,80)||"Umum";
    const target=Number(f.get("target_amount"));
    if(!title||!summary||!description||!Number.isSafeInteger(target)||target<1000)throw new HttpError(400,"Lengkapi data kampanye dan target minimal Rp1.000.");
    const slugBase=title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,120)||"kampanye";
    const slug=slugBase+"-"+crypto.randomUUID().slice(0,8);
    const id=crypto.randomUUID();
    await env.DB.prepare("INSERT INTO campaigns(id,slug,title,summary,description,target_amount,category,status,created_by) VALUES(?,?,?,?,?,?,?,'DRAFT',?)")
      .bind(id,slug,title,summary,description,target,category,current.id).run();
    await env.DB.prepare("INSERT INTO admin_audit_logs(id,actor_user_id,action,target_type,target_id,details_json) VALUES(?,?,'CAMPAIGN_CREATED','campaign',?,?)")
      .bind(crypto.randomUUID(),current.id,id,JSON.stringify({slug,title,status:"DRAFT"})).run();
    return redirect("/admin");
  }
  if (path === "/topup") throw new HttpError(503,"Top up QRIS menunggu integrasi Dipayuk merchant yang sudah diverifikasi.");
  throw new HttpError(404,"Halaman tidak ditemukan.");
}

async function apiRoute(request, env, path) {
  if (path === "/api/health" && request.method === "GET") {
    return json({ok:true,app:APP_NAME,databaseConfigured:!!env.DB,googleOAuthConfigured:!!(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET),dipayukEnabled:env.DIPAYUK_ENABLED==="true"});
  }
  if (path === "/api/campaigns" && request.method === "GET") {
    requireDB(env);
    const data=await env.DB.prepare("SELECT slug,title,summary,target_amount,collected_amount,category FROM campaigns WHERE status='ACTIVE' ORDER BY created_at DESC LIMIT 30").all();
    return json({campaigns:data.results||[]});
  }
  if(path==="/webhooks/dipayuk"&&request.method==="POST")return json({ok:false,error:"Webhook Dipayuk belum diaktifkan sebelum signature merchant diverifikasi."},503);
  return json({error:"Endpoint tidak ditemukan."},404);
}

async function route(request,env) {
  const url=new URL(request.url), path=url.pathname.replace(/\/+$/,"")||"/";
  if(path.startsWith("/api/")||path==="/webhooks/dipayuk")return apiRoute(request,env,path);
  if(path==="/auth/google"&&request.method==="GET")return googleStart(request,env);
  if(path==="/auth/google/callback"&&request.method==="GET")return googleCallback(request,env);
  const user=await currentSession(request,env);
  if(path==="/"&&request.method==="GET")return home(request,env,user);
  if(path==="/login"&&request.method==="GET"){
    const configured=!!(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET);
    const content='<section class="panel auth"><div class="mark" style="margin:0 auto 20px">D</div><span class="eyebrow">SELAMAT DATANG</span><h1>Masuk ke DonasiKita</h1><p class="muted">Gunakan akun Google untuk mengelola saldo, donasi, dan riwayat aktivitas.</p>'+(configured?'<a class="btn" href="/auth/google">Lanjutkan dengan Google</a>':'<div class="notice">Login Google belum dikonfigurasi. Fitur ini akan aktif setelah Google OAuth disetel.</div>')+'</section>';
    return html(layout("Masuk",content,user));
  }
  if(path==="/wallet"&&request.method==="GET"){
    if(!user) return redirect("/login");
    return walletPage(env,user);
  }
  if(path==="/topup"&&request.method==="GET"){
    if(!user)return redirect("/login");
    return html(layout("Top Up Saldo",'<section class="section"><span class="eyebrow">DOMPET DONASIKITA</span><h2>Top up saldo</h2><div class="panel"><div class="notice">Integrasi Dipayuk belum diaktifkan. Endpoint invoice, autentikasi merchant, format respons, dan aturan signature webhook harus diverifikasi terlebih dahulu.</div><form method="post" action="/topup" class="form"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><label>Nominal top up (Rp)<input type="number" name="amount" min="10000" step="1000" required></label><button class="btn" type="submit" disabled>Top up QRIS (belum aktif)</button></form></div><p><a href="/wallet">← Kembali ke saldo</a></p></section>',user));
  }
  if(path==="/admin"&&request.method==="GET"){
    if(!user)return redirect("/login");
    return adminPage(env,user);
  }
  if(path.startsWith("/campaign/")&&request.method==="GET")return campaignPage(env,request,user,decodeURIComponent(path.slice(10)));
  if(path==="/favicon.ico")return new Response(null,{status:204,headers:headersBase});
  if(request.method==="POST")return handlePost(request,env,path,user);
  return pageError("Halaman tidak ditemukan","Alamat yang Anda buka tidak tersedia.",404);
}

export default {
  async fetch(request,env,ctx) {
    try { return await route(request,env); }
    catch(error) {
      const status=error instanceof HttpError?error.status:500;
      const message=error instanceof HttpError?error.message:"Terjadi kesalahan pada server.";
      if(!(error instanceof HttpError))console.error("DonasiKita error",{path:new URL(request.url).pathname,message:String(error?.message||error)});
      if(new URL(request.url).pathname.startsWith("/api/")||new URL(request.url).pathname.startsWith("/webhooks/"))return json({error:message},status);
      return pageError(status===404?"Tidak ditemukan":"Permintaan belum dapat diproses",message,status);
    }
  }
};
