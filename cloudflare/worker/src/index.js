const APP_NAME = "DonasiKita";
const SESSION_COOKIE = "dk_session";
const STATE_COOKIE = "dk_oauth_state";
const VERIFIER_COOKIE = "dk_oauth_verifier";
const JWT_KEY_STORAGE_KEY = "donasikita-rs256-key-v1";
const JWT_KEY_ID = "donasikita-key-20261221";

export class JwtSigningKeyStore {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.initialized = ctx.blockConcurrencyWhile(async () => {
      let pair = await ctx.storage.get(JWT_KEY_STORAGE_KEY);
      if (!pair?.privateJwk || !pair?.publicJwk) {
        const generated = await crypto.subtle.generateKey(
          {
            name:"RSASSA-PKCS1-v1_5",
            modulusLength:2048,
            publicExponent:new Uint8Array([1,0,1]),
            hash:"SHA-256"
          },
          true,
          ["sign","verify"]
        );
        const privateJwk = await crypto.subtle.exportKey("jwk", generated.privateKey);
        const publicJwk = await crypto.subtle.exportKey("jwk", generated.publicKey);
        Object.assign(privateJwk, { kid:JWT_KEY_ID, alg:"RS256", use:"sig", key_ops:["sign"] });
        Object.assign(publicJwk, { kid:JWT_KEY_ID, alg:"RS256", use:"sig", key_ops:["verify"] });
        pair = { privateJwk, publicJwk, createdAt:new Date().toISOString() };
        await ctx.storage.put(JWT_KEY_STORAGE_KEY, pair);
      }
      this.signingKey = await crypto.subtle.importKey(
        "jwk",
        pair.privateJwk,
        { name:"RSASSA-PKCS1-v1_5", hash:"SHA-256" },
        false,
        ["sign"]
      );
      this.publicJwk = {
        kty:"RSA",
        use:"sig",
        alg:"RS256",
        kid:JWT_KEY_ID,
        n:pair.publicJwk.n,
        e:pair.publicJwk.e
      };
    });
  }

  async fetch(request) {
    await this.initialized;
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/jwks") {
      return Response.json(
        { keys:[this.publicJwk] },
        { headers:{ "cache-control":"public, max-age=300", "x-content-type-options":"nosniff" } }
      );
    }
    if (request.method === "POST" && url.pathname === "/sign") {
      const claims = await request.json().catch(() => null);
      const now = Math.floor(Date.now() / 1000);
      if (
        !claims ||
        claims.iss !== "donasikita-worker" ||
        claims.sub !== "donasikita-worker" ||
        claims.role !== "donasikita_service" ||
        !Number.isSafeInteger(claims.iat) ||
        !Number.isSafeInteger(claims.exp) ||
        claims.exp <= now ||
        claims.exp > now + 300 ||
        claims.iat > now + 30
      ) {
        return Response.json({ error:"Invalid signing claims." }, { status:400 });
      }
      const header = encodeJwtPart({ alg:"RS256", typ:"JWT", kid:JWT_KEY_ID });
      const payload = encodeJwtPart(claims);
      const unsigned = header + "." + payload;
      const signature = await crypto.subtle.sign(
        "RSASSA-PKCS1-v1_5",
        this.signingKey,
        new TextEncoder().encode(unsigned)
      );
      return Response.json({ token:unsigned + "." + b64url(new Uint8Array(signature)) });
    }
    return new Response("Not found", { status:404 });
  }
}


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
".section{padding:48px 0}.section h2,.page-title{font:800 28px Manrope,sans-serif;margin:7px 0}.muted{color:var(--muted);font-size:13px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.card,.panel{background:white;border:1px solid var(--line);border-radius:19px;overflow:hidden}.card-body{padding:18px}.cover{height:160px;background:linear-gradient(135deg,#e9f3df,#cfe5bb);display:grid;place-items:center;color:var(--g);font:800 24px Manrope,sans-serif}.label{font-size:9px;color:var(--g);font-weight:800;letter-spacing:1.2px}.simulation-tag{display:inline-flex;align-items:center;background:#fff0cd;color:#805900;border:1px solid #f0d48f;border-radius:99px;padding:5px 9px;font-size:9px;font-weight:800;letter-spacing:1px;margin:0 7px 7px 0}.simulation-notice{border:1px solid #f0d48f;background:#fff9e9;color:#765300}.card h3{font:800 16px Manrope,sans-serif;margin:7px 0}.progress{height:7px;background:#edf2e9;border-radius:20px;overflow:hidden;margin:12px 0}.progress span{display:block;height:100%;background:#79ae50}.stats{display:flex;justify-content:space-between;color:var(--muted);font-size:11px;margin-bottom:14px}.empty{background:white;border:1px dashed #dbe6d2;text-align:center;padding:36px 20px;border-radius:20px}.empty strong{font:800 18px Manrope}",
".panel{padding:24px}.panel h2{font:800 19px Manrope;margin:0 0 15px}.campaign-row{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:15px 0;border-bottom:1px solid var(--line)}.campaign-meta{min-width:0}.row-actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.inline-form{display:flex;gap:6px;align-items:center}.inline-form input{width:150px;min-width:0;border:1px solid var(--line);border-radius:10px;padding:8px;font-size:11px}.row-actions .pill{font-size:11px;padding:7px 10px}.balance{background:linear-gradient(115deg,#376a27,#60943e);color:white;border-radius:22px;padding:27px;display:flex;justify-content:space-between;align-items:center;gap:15px}.balance small{color:#d7e9c9;letter-spacing:1.2px;font-weight:800}.balance strong{display:block;font:800 32px Manrope;margin-top:5px}.form{display:grid;gap:12px}.form label{font-size:12px;font-weight:700}.form input:not([type=checkbox]),.form textarea,.form select{width:100%;border:1px solid #dce7d5;background:#fcfdfb;padding:12px;border-radius:11px;margin-top:5px;outline:none}.row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 0;border-bottom:1px solid var(--line);font-size:13px}.positive{color:var(--g);font-weight:800}.negative{color:#a33d3d;font-weight:800}.notice{padding:15px 17px;background:#fff7df;color:#785b16;border-radius:13px;font-size:13px}.auth{max-width:440px;margin:55px auto;padding:32px;text-align:center}.auth h1{font:800 27px Manrope}.footer{padding:25px 0;margin-top:50px;border-top:1px solid var(--line);color:var(--muted);font-size:12px}.error{padding:13px 16px;background:#fff0f0;color:#933;border-radius:12px;margin:16px 0;font-size:13px}",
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
    ? (user.role === "admin" ? '<a class="pill" href="/admin">Panel Admin</a>' : '') + '<a class="optional" href="/wallet">Saldo</a><a class="pill" href="/wallet">' + esc(user.display_name) + '</a><form method="post" action="/logout"><input type="hidden" name="csrf" value="' + esc(user.csrf_token) + '"><button class="pill" type="submit">Keluar</button></form>'
    : '<a class="pill" href="/login">Masuk Google</a>';
  return '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#477d31"><title>' +
    esc(title) + ' | DonasiKita</title><meta name="description" content="Salurkan kebaikan dengan mudah dan transparan bersama DonasiKita."><style>' + css +
    '</style></head><body><header class="wrap nav"><a class="brand" href="/"><span class="mark">D</span>DonasiKita</a><nav class="links"><a href="/">Beranda</a><a class="optional" href="/#kampanye">Kampanye</a><a href="/bantuan">Bantuan</a><a href="/donasi-barang">Donasi barang</a>' + account +
    '</nav></header><main class="wrap">' + content + '</main><footer class="wrap footer">DonasiKita · Kebaikan yang tercatat dan transparan.</footer></body></html>';
}
function pageError(title, message, status = 400) {
  return html(layout(title, '<section class="empty section"><strong>' + esc(title) + '</strong><p class="muted">' + esc(message) + '</p><a class="btn" href="/">Kembali ke beranda</a></section>'), status);
}
function requireDB(env) {
  if (!env.NEON_DATA_API_URL || !env.JWT_KEY_STORE) {
    throw new HttpError(503, "Layanan database belum dikonfigurasi.");
  }
}
function encodeJwtPart(value) {
  return b64url(new TextEncoder().encode(JSON.stringify(value)));
}
function jwtKeyStore(env) {
  if (!env.JWT_KEY_STORE) throw new HttpError(503, "Layanan penandatangan belum dikonfigurasi.");
  return env.JWT_KEY_STORE.get(env.JWT_KEY_STORE.idFromName("donasikita-signing"));
}
async function dataApiJwt(env) {
  requireDB(env);
  const now = Math.floor(Date.now() / 1000);
  const response = await jwtKeyStore(env).fetch("https://jwt-key-store/sign", {
    method:"POST",
    headers:{ "content-type":"application/json" },
    body:JSON.stringify({
      iss:"donasikita-worker",
      sub:"donasikita-worker",
      role:"donasikita_service",
      iat:now,
      exp:now + 300
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || typeof data.token !== "string") {
    throw new HttpError(503, "Layanan penandatangan token gagal.");
  }
  return data.token;
}
async function dataApiRequest(env, path, method = "GET", payload = null, prefer = "") {
  requireDB(env);
  const base = env.NEON_DATA_API_URL.replace(/\/+$/, "") + "/";
  const target = new URL(String(path).replace(/^\/+/, ""), base);
  const headers = new Headers({
    "accept":"application/json",
    "authorization":"Bearer " + await dataApiJwt(env)
  });
  const options = { method, headers, redirect:"manual" };
  if (payload !== null) {
    headers.set("content-type","application/json");
    options.body = JSON.stringify(payload);
  }
  if (prefer) headers.set("prefer", prefer);
  const response = await fetch(target, options);
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = { message:raw.slice(0,200) }; }
  if (!response.ok) {
    const message = data?.message || data?.hint || data?.details || "Layanan database gagal diproses.";
    console.error("DonasiKita Data API", { status:response.status, code:data?.code || "UNKNOWN", message:String(message).slice(0,180) });
    throw new HttpError(response.status, String(message).slice(0,240));
  }
  return data;
}
async function loadDatabaseSession(env, tokenHash) {
  const q = new URLSearchParams({
    select:"token_hash,csrf_token,user_id,expires_at",
    token_hash:"eq." + String(tokenHash || ""),
    expires_at:"gt." + new Date().toISOString(),
    limit:"1"
  });
  const sessions = await dataApiRequest(env, "sessions?" + q.toString());
  if (!sessions?.length) return null;
  const session = sessions[0];
  const uq = new URLSearchParams({
    select:"id,email,display_name,picture_url,role,status",
    id:"eq." + session.user_id,
    limit:"1"
  });
  const users = await dataApiRequest(env, "users?" + uq.toString());
  const user = users?.[0];
  if (!user || user.status !== "active") return null;
  return { ...user, token_hash:session.token_hash, csrf_token:session.csrf_token };
}
async function neonRequest(env, path, payload = null, method = "POST") {
  if (method === "GET" && path === "/health") {
    await dataApiRequest(env, "campaigns?select=id&limit=1");
    return { ok:true, database:"neon-postgresql" };
  }
  if (method === "GET" && path === "/public/campaigns") {
    const q = new URLSearchParams({
      select:"slug,title,summary,target_amount,collected_amount,category,is_simulation",
      status:"eq.ACTIVE", order:"created_at.desc", limit:"30"
    });
    return { campaigns:await dataApiRequest(env, "campaigns?" + q.toString()) || [] };
  }

  if (method === "GET" && path === "/public/help-requests") {
    const q=new URLSearchParams({select:"id,title,request_type,category,description,quantity,location,target_amount,status,requester_name,votes_count,comments_count,created_at",order:"created_at.desc",limit:"50"});
    return {requests:await dataApiRequest(env,"public_help_requests?"+q.toString())||[]};
  }
  if (method === "GET" && path.startsWith("/public/help-requests/") && path.endsWith("/comments")) {
    const id=path.slice("/public/help-requests/".length,-"/comments".length);
    if(!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(400,"ID permintaan tidak valid.");
    const q=new URLSearchParams({select:"id,body,created_at,users(display_name)",request_id:"eq."+id,is_hidden:"eq.false",order:"created_at.asc",limit:"100"});
    return {comments:await dataApiRequest(env,"help_request_comments?"+q.toString())||[]};
  }
  if (method === "GET" && path.startsWith("/public/help-requests/")) {
    const id=path.slice("/public/help-requests/".length);
    if(!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(400,"ID permintaan tidak valid.");
    const q=new URLSearchParams({select:"id,title,request_type,category,description,quantity,location,target_amount,status,requester_name,votes_count,comments_count,created_at",id:"eq."+id,limit:"1"});
    const rows=await dataApiRequest(env,"public_help_requests?"+q.toString());
    return {request:rows?.[0]||null};
  }
  if (method === "GET" && path === "/public/goods-donations") {
    const q=new URLSearchParams({select:"id,title,category,quantity,description,location,status,created_at,donor_name",order:"created_at.desc",limit:"50"});
    return {donations:await dataApiRequest(env,"public_goods_donations?"+q.toString())||[]};
  }
  if (method === "GET" && path.startsWith("/public/campaigns/") && (path.endsWith("/updates") || path.endsWith("/donors"))) {
    const rest=path.slice("/public/campaigns/".length);
    const kind=path.endsWith("/updates")?"updates":"donors";
    const slug=decodeURIComponent(rest.slice(0,rest.lastIndexOf("/")));
    const cq=new URLSearchParams({select:"id,is_simulation",slug:"eq."+slug,status:"eq.ACTIVE",limit:"1"});
    const rows=await dataApiRequest(env,"campaigns?"+cq.toString());
    const campaign=rows?.[0];
    if(!campaign||campaign.is_simulation) return kind==="updates"?{updates:[]}:{donors:[]};
    if(kind==="updates"){
      const q=new URLSearchParams({select:"id,title,body,created_at,author_name",campaign_id:"eq."+campaign.id,order:"created_at.desc",limit:"50"});
      return {updates:await dataApiRequest(env,"public_campaign_updates?"+q.toString())||[]};
    }
    const q=new URLSearchParams({select:"id,amount,donor_name,is_anonymous,message,created_at",campaign_id:"eq."+campaign.id,status:"eq.CONFIRMED",order:"created_at.desc",limit:"50"});
    return {donors:await dataApiRequest(env,"donations?"+q.toString())||[]};
  }
  if (method === "GET" && path.startsWith("/public/campaigns/")) {
    const slug = decodeURIComponent(path.slice("/public/campaigns/".length));
    const q = new URLSearchParams({
      select:"id,slug,title,summary,description,target_amount,collected_amount,category,is_simulation",
      slug:"eq." + slug, status:"eq.ACTIVE", limit:"1"
    });
    const rows = await dataApiRequest(env, "campaigns?" + q.toString());
    return { campaign:rows?.[0] || null };
  }
  if (path === "/internal/auth/google-sync") {
    const profile = payload?.profile || {};
    if (profile.email_verified !== true) throw new HttpError(401,"Email Google belum terverifikasi.");
    const rows = await dataApiRequest(env,"rpc/auth_google_sync","POST",{
      p_google_sub:String(profile.sub || ""),
      p_email:String(profile.email || "").toLowerCase(),
      p_display_name:String(profile.name || profile.email || ""),
      p_picture_url:profile.picture || null,
      p_is_admin:payload?.isAdmin === true,
      p_token_hash:String(payload?.tokenHash || ""),
      p_csrf_token:String(payload?.csrfToken || "")
    });
    return { user:rows?.[0] || null };
  }
  if (path === "/internal/sessions/resolve") {
    return { user:await loadDatabaseSession(env,payload?.tokenHash) };
  }
  if (path === "/internal/sessions/revoke") {
    const q = new URLSearchParams({ token_hash:"eq." + String(payload?.tokenHash || "") });
    await dataApiRequest(env,"sessions?" + q.toString(),"DELETE");
    return { revoked:true };
  }
  if (path === "/internal/wallet") {
    const user = await loadDatabaseSession(env,payload?.sessionHash);
    if (!user) throw new HttpError(401,"Sesi tidak valid.");
    const walletQ = new URLSearchParams({ select:"balance",user_id:"eq."+user.id,limit:"1" });
    const ledgerQ = new URLSearchParams({
      select:"direction,amount,note,created_at", user_id:"eq."+user.id,
      order:"created_at.desc", limit:"50"
    });
    const [wallets,transactions] = await Promise.all([
      dataApiRequest(env,"wallets?"+walletQ.toString()),
      dataApiRequest(env,"wallet_ledger?"+ledgerQ.toString())
    ]);
    return { balance:wallets?.[0]?.balance ?? 0, transactions:transactions || [] };
  }
  if (path === "/internal/admin/campaigns/list") {
    const user = await loadDatabaseSession(env,payload?.sessionHash);
    if (!user || user.role !== "admin") throw new HttpError(user ? 403 : 401,"Akses pengelola diperlukan.");
    const q = new URLSearchParams({ select:"id,slug,title,summary,target_amount,collected_amount,status,rejection_reason,is_simulation",order:"created_at.desc",limit:"100" });
    return { campaigns:await dataApiRequest(env,"campaigns?"+q.toString()) || [] };
  }
  if (path === "/internal/admin/campaigns/create") {
    const user = await loadDatabaseSession(env,payload?.sessionHash);
    if (!user || user.role !== "admin") throw new HttpError(user ? 403 : 401,"Akses pengelola diperlukan.");
    const rows = await dataApiRequest(env,"rpc/create_campaign_draft","POST",{
      p_user_id:user.id, p_title:String(payload.title || ""),
      p_summary:String(payload.summary || ""), p_description:String(payload.description || ""),
      p_category:String(payload.category || "Umum"), p_target_amount:Number(payload.targetAmount)
    });
    return rows?.[0] || {};
  }
  if (path === "/internal/admin/campaigns/status") {
    const user = await loadDatabaseSession(env,payload?.sessionHash);
    if (!user || user.role !== "admin") throw new HttpError(user ? 403 : 401,"Akses pengelola diperlukan.");
    const campaignId = String(payload?.campaignId || "");
    const action = String(payload?.action || "").toLowerCase();
    const allowedActions = ["submit","approve","reject","pause","resume","close"];
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(campaignId)) {
      throw new HttpError(400,"ID kampanye tidak valid.");
    }
    if (!allowedActions.includes(action)) throw new HttpError(400,"Aksi kampanye tidak valid.");
    const reason = String(payload?.reason || "").trim().slice(0,1000);
    try {
      const rows = await dataApiRequest(env,"rpc/transition_campaign","POST",{
        p_user_id:user.id, p_campaign_id:campaignId, p_action:action, p_reason:reason || null
      });
      return rows?.[0] || {};
    } catch (error) {
      const message = String(error?.message || "");
      if (message.includes("CAMPAIGN_NOT_FOUND")) throw new HttpError(404,"Kampanye tidak ditemukan.");
      if (message.includes("INVALID_CAMPAIGN_TRANSITION")) throw new HttpError(409,"Perubahan status kampanye tidak diizinkan dari status saat ini.");
      if (message.includes("REJECTION_REASON_REQUIRED")) throw new HttpError(400,"Alasan penolakan wajib diisi.");
      throw error;
    }
  }

  if (path === "/internal/help-requests/mine") {
    const user=await loadDatabaseSession(env,payload?.sessionHash); if(!user) throw new HttpError(401,"Sesi tidak valid.");
    const q=new URLSearchParams({select:"id,title,request_type,category,quantity,location,target_amount,status,moderation_reason,created_at,updated_at",user_id:"eq."+user.id,order:"created_at.desc",limit:"100"});
    return {requests:await dataApiRequest(env,"help_requests?"+q.toString())||[]};
  }
  if (path === "/internal/admin/help-requests/list") {
    const user=await loadDatabaseSession(env,payload?.sessionHash); if(!user||user.role!=="admin") throw new HttpError(user?403:401,"Akses pengelola diperlukan.");
    const q=new URLSearchParams({select:"id,title,request_type,category,quantity,location,target_amount,status,moderation_reason,created_at,users(display_name,email)",order:"created_at.desc",limit:"100"});
    return {requests:await dataApiRequest(env,"help_requests?"+q.toString())||[]};
  }
  if (path === "/internal/help-requests/create") {
    const user=await loadDatabaseSession(env,payload?.sessionHash); if(!user) throw new HttpError(401,"Sesi tidak valid.");
    const rows=await dataApiRequest(env,"rpc/create_help_request","POST",{p_user_id:user.id,p_title:String(payload.title||""),p_request_type:String(payload.requestType||""),p_category:String(payload.category||"Umum"),p_description:String(payload.description||""),p_quantity:payload.quantity?String(payload.quantity):null,p_location:String(payload.location||""),p_target_amount:payload.targetAmount==null?null:Number(payload.targetAmount)});
    return rows?.[0]||{};
  }
  if (path === "/internal/help-requests/vote") {
    const user=await loadDatabaseSession(env,payload?.sessionHash); if(!user) throw new HttpError(401,"Sesi tidak valid.");
    const rows=await dataApiRequest(env,"rpc/toggle_help_request_vote","POST",{p_user_id:user.id,p_request_id:String(payload.requestId||"")});
    return rows?.[0]||{};
  }
  if (path === "/internal/help-requests/comment") {
    const user=await loadDatabaseSession(env,payload?.sessionHash); if(!user) throw new HttpError(401,"Sesi tidak valid.");
    const rows=await dataApiRequest(env,"rpc/create_help_request_comment","POST",{p_user_id:user.id,p_request_id:String(payload.requestId||""),p_body:String(payload.body||"")});
    return rows?.[0]||{};
  }

  if (path === "/internal/admin/help-request-comments/list") {
    const user=await loadDatabaseSession(env,payload?.sessionHash);
    if(!user||user.role!=="admin") throw new HttpError(user?403:401,"Akses pengelola diperlukan.");
    const q=new URLSearchParams({select:"id,request_id,body,is_hidden,created_at,users(display_name)",order:"created_at.desc",limit:"100"});
    return {comments:await dataApiRequest(env,"help_request_comments?"+q.toString())||[]};
  }
  if (path === "/internal/admin/help-requests/status") {
    const user=await loadDatabaseSession(env,payload?.sessionHash); if(!user||user.role!=="admin") throw new HttpError(user?403:401,"Akses pengelola diperlukan.");
    const rows=await dataApiRequest(env,"rpc/transition_help_request","POST",{p_admin_user_id:user.id,p_request_id:String(payload.requestId||""),p_action:String(payload.action||""),p_reason:payload.reason||null});
    return rows?.[0]||{};
  }

  if (path === "/internal/admin/help-request-comments/status") {
    const user=await loadDatabaseSession(env,payload?.sessionHash);
    if(!user||user.role!=="admin") throw new HttpError(user?403:401,"Akses pengelola diperlukan.");
    const result=await dataApiRequest(env,"rpc/moderate_help_request_comment","POST",{
      p_admin_user_id:user.id,p_comment_id:String(payload.commentId||""),p_hidden:payload.hidden!==false
    });
    return {hidden:result===true||result?.[0]===true};
  }
  if (path === "/internal/goods-donations/mine") {
    const user=await loadDatabaseSession(env,payload?.sessionHash); if(!user) throw new HttpError(401,"Sesi tidak valid.");
    const q=new URLSearchParams({select:"id,title,category,quantity,location,status,moderation_reason,created_at",user_id:"eq."+user.id,order:"created_at.desc",limit:"100"});
    return {donations:await dataApiRequest(env,"goods_donations?"+q.toString())||[]};
  }
  if (path === "/internal/admin/goods-donations/list") {
    const user=await loadDatabaseSession(env,payload?.sessionHash); if(!user||user.role!=="admin") throw new HttpError(user?403:401,"Akses pengelola diperlukan.");
    const q=new URLSearchParams({select:"id,title,category,quantity,location,status,moderation_reason,created_at,users(display_name,email)",order:"created_at.desc",limit:"100"});
    return {donations:await dataApiRequest(env,"goods_donations?"+q.toString())||[]};
  }
  if (path === "/internal/goods-donations/create") {
    const user=await loadDatabaseSession(env,payload?.sessionHash); if(!user) throw new HttpError(401,"Sesi tidak valid.");
    const rows=await dataApiRequest(env,"rpc/create_goods_donation","POST",{p_user_id:user.id,p_title:String(payload.title||""),p_category:String(payload.category||"Umum"),p_quantity:String(payload.quantity||""),p_description:String(payload.description||""),p_location:String(payload.location||""),p_contact_note:payload.contactNote||null,p_is_anonymous:payload.anonymous===true});
    return rows?.[0]||{};
  }
  if (path === "/internal/admin/goods-donations/status") {
    const user=await loadDatabaseSession(env,payload?.sessionHash); if(!user||user.role!=="admin") throw new HttpError(user?403:401,"Akses pengelola diperlukan.");
    const rows=await dataApiRequest(env,"rpc/transition_goods_donation","POST",{p_admin_user_id:user.id,p_goods_donation_id:String(payload.donationId||""),p_action:String(payload.action||""),p_reason:payload.reason||null});
    return rows?.[0]||{};
  }
  if (path === "/internal/admin/campaign-updates/create") {
    const user=await loadDatabaseSession(env,payload?.sessionHash); if(!user||user.role!=="admin") throw new HttpError(user?403:401,"Akses pengelola diperlukan.");
    const rows=await dataApiRequest(env,"rpc/create_campaign_update","POST",{p_admin_user_id:user.id,p_campaign_id:String(payload.campaignId||""),p_title:String(payload.title||""),p_body:String(payload.body||"")});
    return rows?.[0]||{};
  }
  if (path === "/internal/donations") {
    const user = await loadDatabaseSession(env,payload?.sessionHash);
    if (!user) throw new HttpError(401,"Sesi tidak valid.");
    const amount = Number(payload.amount);
    if (!Number.isSafeInteger(amount) || amount < 1000 || amount > 100000000) throw new HttpError(400,"Nominal donasi tidak valid.");
    try {
      const id = await dataApiRequest(env,"rpc/donate_from_wallet","POST",{
        p_user_id:user.id, p_campaign_slug:String(payload.slug || ""),
        p_amount:amount, p_message:payload.message || null,
        p_anonymous:payload.anonymous === true, p_idempotency_key:String(payload.idempotencyKey || "")
      });
      return { id, status:"CONFIRMED" };
    } catch (error) {
      const message = String(error?.message || "");
      if (message.includes("INSUFFICIENT_BALANCE")) throw new HttpError(409,"Saldo tidak mencukupi. Silakan top up.");
      if (message.includes("CAMPAIGN_NOT_ACTIVE")) throw new HttpError(409,"Kampanye tidak aktif.");
      if (message.includes("SIMULATION_CAMPAIGN")) throw new HttpError(409,"Kampanye simulasi tidak menerima donasi.");
      if (message.includes("INVALID_DONATION_AMOUNT")) throw new HttpError(400,"Nominal donasi tidak valid.");
      throw error;
    }
  }
  throw new HttpError(404,"Endpoint database tidak ditemukan.");
}
async function currentSession(request, env) {
  const raw = getCookie(request, SESSION_COOKIE);
  if (!raw || !env.NEON_DATA_API_URL || !env.JWT_KEY_STORE) return null;
  const tokenHash = await sha256(raw);
  const result = await neonRequest(env, "/internal/sessions/resolve", { tokenHash });
  return result.user || null;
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
  const adminEmail = String(env.ADMIN_EMAIL || "").trim().toLowerCase();
  const isAdmin = !!adminEmail && email === adminEmail;
  const token = randomHex(32);
  const csrf = randomHex(32);
  await neonRequest(env, "/internal/auth/google-sync", {
    profile: { sub:profile.sub, email, name:profile.name || email, picture:profile.picture || null, email_verified:profile.email_verified === true },
    isAdmin,
    tokenHash: await sha256(token),
    csrfToken: csrf
  });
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
  const key = crypto.randomUUID();
  await neonRequest(env, "/internal/donations", {
    sessionHash:user.token_hash, slug, amount, message,
    anonymous:anonymous === 1, idempotencyKey:key
  });
  return redirect("/wallet",[["set-cookie","dk_flash="+encodeURIComponent("Donasi berhasil dicatat. Terima kasih.")+"; Path=/; Max-Age=30; Secure; SameSite=Lax"]]);
}

async function home(request, env, user) {
  let campaigns = [];
  let dbMessage = "";
  if (!env.NEON_DATA_API_URL || !env.JWT_KEY_STORE) dbMessage = "Database aplikasi sedang menunggu konfigurasi koneksi.";
  else {
    const result = await neonRequest(env, "/public/campaigns", null, "GET");
    campaigns = result.campaigns || [];
  }
  const cards = campaigns.length ? '<div class="grid">' + campaigns.map(c => {
    const pct = c.target_amount > 0 ? Math.min(100,Math.round(c.collected_amount/c.target_amount*100)) : 0;
    return '<article class="card"><div class="cover">DonasiKita</div><div class="card-body">'+(c.is_simulation?'<span class="simulation-tag">SIMULASI</span>':'')+'<span class="label">'+esc(c.category)+'</span><h3>'+esc(c.title)+'</h3><p class="muted">'+esc(c.summary)+'</p><div class="progress"><span style="width:'+pct+'%"></span></div><div class="stats"><strong>'+money(c.collected_amount)+'</strong><span>Target '+money(c.target_amount)+'</span></div><a class="btn" href="/campaign/'+encodeURIComponent(c.slug)+'">Lihat kampanye</a></div></article>';
  }).join("") + "</div>" : '<div class="empty"><strong>Belum ada kampanye aktif</strong><p class="muted">Kampanye akan tampil setelah diverifikasi pengelola.</p></div>';
  const content = '<section class="hero"><div><span class="eyebrow">KEBAIKAN DIMULAI DARI KITA</span><h1>Ulurkan bantuan.<br><span>Hadirkan harapan.</span></h1><p>Temukan kampanye terpercaya dan salurkan bantuan dengan proses yang jelas, mudah, dan tercatat.</p><div class="actions"><a class="btn light" href="#kampanye">Jelajahi kampanye</a><a href="/login">Mulai berdonasi ↗</a></div></div><div class="art">♥</div></section><section class="section" id="kampanye"><span class="eyebrow">PILIH KEPEDULIANMU</span><h2>Kampanye pilihan</h2>' + (dbMessage ? '<div class="notice">'+esc(dbMessage)+'</div>' : '') + cards + '</section>';
  return html(layout("Bantu Sesama",content,user));
}


function helpRequestTypeLabel(type) { return ({GOODS:"Kebutuhan barang",FINANCIAL:"Bantuan dana",SERVICE:"Layanan/jasa"})[type]||"Permintaan bantuan"; }
function helpRequestStatusLabel(status) { return ({PENDING_REVIEW:"Menunggu verifikasi",APPROVED:"Disetujui",REJECTED:"Ditolak",FULFILLED:"Terpenuhi",CLOSED:"Ditutup"})[status]||status; }
function goodsDonationStatusLabel(status) { return ({PENDING_REVIEW:"Menunggu verifikasi",AVAILABLE:"Tersedia",ALLOCATED:"Sedang disalurkan",FULFILLED:"Tersalurkan",REJECTED:"Ditolak",CLOSED:"Ditutup"})[status]||status; }
function helpRequestCard(item) {
  const amount=item.request_type==="FINANCIAL"?'<p class="muted">Target: <strong>'+money(item.target_amount)+'</strong></p>':'<p class="muted">Jumlah: '+esc(item.quantity||"-")+'</p>';
  return '<article class="card"><div class="card-body"><span class="label">'+esc(item.category)+' · '+esc(helpRequestTypeLabel(item.request_type))+'</span><h3>'+esc(item.title)+'</h3><p class="muted">'+esc(item.description).slice(0,240)+'</p>'+amount+'<p class="muted">Lokasi: '+esc(item.location)+'</p><div class="stats"><span>♥ '+esc(item.votes_count||0)+' dukungan</span><span>'+esc(item.comments_count||0)+' komentar</span></div><a class="btn" href="/bantuan/'+encodeURIComponent(item.id)+'">Lihat permintaan</a></div></article>';
}
async function helpRequestsPage(env,user) {
  const data=await neonRequest(env,"/public/help-requests",null,"GET"),items=data.requests||[];
  const cards=items.length?'<div class="grid">'+items.map(helpRequestCard).join("")+'</div>':'<div class="empty"><strong>Belum ada permintaan bantuan</strong><p class="muted">Permintaan akan tampil setelah diverifikasi Admin.</p></div>';
  const actions=user?'<div class="actions"><a class="btn" href="/bantuan/ajukan">Ajukan permintaan bantuan</a><a class="pill" href="/akun/permintaan-bantuan">Permintaan saya</a></div>':'<p><a class="btn" href="/login">Masuk untuk mengajukan bantuan</a></p>';
  return html(layout("Permintaan Bantuan",'<section class="section"><span class="eyebrow">GOTONG ROYONG</span><h2>Permintaan bantuan masyarakat</h2><p class="muted">Daftar kebutuhan yang sudah melewati verifikasi Admin.</p>'+actions+cards+'</section>',user));
}
async function helpRequestCreatePage(user) {
  const content='<section class="section"><span class="eyebrow">PENGAJUAN</span><h2>Ajukan permintaan bantuan</h2><p class="muted">Pengajuan akan ditinjau Admin sebelum ditampilkan ke publik.</p><div class="panel"><form class="form" method="post" action="/bantuan/ajukan"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><label>Judul kebutuhan<input name="title" maxlength="180" required></label><label>Jenis bantuan<select name="request_type" required><option value="GOODS">Barang</option><option value="FINANCIAL">Dana</option><option value="SERVICE">Layanan/jasa</option></select></label><label>Kategori<input name="category" maxlength="80" value="Umum" required></label><label>Jumlah barang/jasa<input name="quantity" maxlength="120"></label><label>Target dana (Rp)<input name="target_amount" type="number" min="1000" max="1000000000"></label><label>Lokasi kebutuhan<input name="location" maxlength="180" required></label><label>Penjelasan<textarea name="description" rows="6" maxlength="10000" required></textarea></label><button class="btn" type="submit">Kirim untuk verifikasi</button></form></div></section>';
  return html(layout("Ajukan Bantuan",content,user));
}
async function helpRequestDetailPage(env,user,id) {
  const result=await neonRequest(env,"/public/help-requests/"+encodeURIComponent(id),null,"GET"),item=result.request;
  if(!item)return pageError("Permintaan tidak tersedia","Permintaan ini belum disetujui atau tidak ditemukan.",404);
  const data=await neonRequest(env,"/public/help-requests/"+encodeURIComponent(id)+"/comments",null,"GET"),comments=data.comments||[];
  const commentRows=comments.length?comments.map(c=>'<div class="row"><div><strong>'+esc(c.users?.display_name||"Anggota")+'</strong><p class="muted">'+esc(c.body)+'</p></div></div>').join(""):'<p class="muted">Belum ada komentar.</p>';
  const vote=user?'<form method="post" action="/bantuan/vote"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><input type="hidden" name="request_id" value="'+esc(item.id)+'"><button class="pill" type="submit">♥ Beri dukungan</button></form>':'<a class="pill" href="/login">Masuk untuk mendukung</a>';
  const comment=user?'<form method="post" action="/bantuan/komentar" class="form"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><input type="hidden" name="request_id" value="'+esc(item.id)+'"><label>Tulis komentar<textarea name="body" rows="3" maxlength="1500" required></textarea></label><button class="btn" type="submit">Kirim komentar</button></form>':'<p class="muted">Masuk untuk menulis komentar.</p>';
  const amount=item.request_type==="FINANCIAL"?'<p><strong>Target: '+money(item.target_amount)+'</strong></p>':'<p>Jumlah: '+esc(item.quantity||"-")+'</p>';
  return html(layout(item.title,'<section class="section"><span class="eyebrow">'+esc(item.category)+' · '+esc(helpRequestTypeLabel(item.request_type))+'</span><h2>'+esc(item.title)+'</h2><div class="panel"><p class="muted">Diajukan oleh '+esc(item.requester_name||"Anggota")+'</p>'+amount+'<p>Lokasi: '+esc(item.location)+'</p><p>'+esc(item.description)+'</p><div class="actions">'+vote+'<span class="muted">♥ '+esc(item.votes_count||0)+' dukungan</span></div></div><div class="section"><h2>Komentar</h2>'+commentRows+comment+'</div></section>',user));
}
async function myHelpRequestsPage(env,user) {
  const data=await neonRequest(env,"/internal/help-requests/mine",{sessionHash:user.token_hash});
  const rows=(data.requests||[]).map(item=>'<div class="row"><div><strong>'+esc(item.title)+'</strong><p class="muted">'+esc(helpRequestTypeLabel(item.request_type))+' · '+esc(item.location)+'</p>'+(item.moderation_reason?'<p class="muted">Catatan Admin: '+esc(item.moderation_reason)+'</p>':'')+'</div><strong>'+esc(helpRequestStatusLabel(item.status))+'</strong></div>').join("");
  return html(layout("Permintaan Saya",'<section class="section"><h2>Permintaan bantuan saya</h2><p><a class="btn" href="/bantuan/ajukan">Ajukan baru</a></p>'+(rows||'<div class="empty">Belum ada pengajuan bantuan.</div>')+'</section>',user));
}
function goodsDonationCard(item) { return '<article class="card"><div class="card-body"><span class="label">'+esc(item.category)+'</span><h3>'+esc(item.title)+'</h3><p>'+esc(item.description).slice(0,220)+'</p><p class="muted">Jumlah: '+esc(item.quantity)+' · Lokasi: '+esc(item.location)+'</p><p class="muted">Donatur: '+esc(item.donor_name)+'</p><span class="label">'+esc(goodsDonationStatusLabel(item.status))+'</span></div></article>'; }
async function goodsDonationsPage(env,user) {
  const data=await neonRequest(env,"/public/goods-donations",null,"GET"),items=data.donations||[];
  const cards=items.length?'<div class="grid">'+items.map(goodsDonationCard).join("")+'</div>':'<div class="empty"><strong>Belum ada donasi barang tersedia</strong><p class="muted">Donasi barang akan tampil setelah diverifikasi.</p></div>';
  const cta=user?'<a class="btn" href="/donasi-barang/ajukan">Tawarkan donasi barang</a>':'<a class="btn" href="/login">Masuk untuk berdonasi barang</a>';
  return html(layout("Donasi Barang",'<section class="section"><span class="eyebrow">BERBAGI KEBUTUHAN</span><h2>Donasi barang</h2><p class="muted">Penawaran barang yang sudah diperiksa Admin.</p><div class="actions">'+cta+'</div>'+cards+'</section>',user));
}
async function goodsDonationCreatePage(user) {
  const content='<section class="section"><span class="eyebrow">PENGAJUAN DONASI</span><h2>Tawarkan donasi barang</h2><div class="panel"><form class="form" method="post" action="/donasi-barang/ajukan"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><label>Nama barang<input name="title" maxlength="180" required></label><label>Kategori<input name="category" maxlength="80" value="Umum" required></label><label>Jumlah/kondisi<input name="quantity" maxlength="120" required></label><label>Lokasi barang<input name="location" maxlength="180" required></label><label>Deskripsi<textarea name="description" rows="5" maxlength="10000" required></textarea></label><label>Catatan kontak<input name="contact_note" maxlength="300"></label><label><input type="checkbox" name="anonymous" value="1"> Sembunyikan nama</label><button class="btn" type="submit">Kirim penawaran</button></form></div></section>';
  return html(layout("Tawarkan Donasi Barang",content,user));
}
async function walletPage(env,user) {
  const result = await neonRequest(env, "/internal/wallet", { sessionHash:user.token_hash });
  const transactions = result.transactions || [];
  const content = '<section class="section"><span class="eyebrow">DOMPET DONATUR</span><h2>Saldo saya</h2><p class="muted">Halo, '+esc(user.display_name)+'. Berikut ringkasan aktivitas saldo Anda.</p><div class="balance"><div><small>SALDO TERSEDIA</small><strong>'+money(result.balance||0)+'</strong></div><a class="btn light" href="/topup">Top up saldo</a></div><div class="section"><span class="eyebrow">AKTIVITAS AKUN</span><h2>Riwayat transaksi</h2>' +
    (transactions.length ? transactions.map(t => '<div class="row"><div><strong>'+esc(t.note)+'</strong><div class="muted">'+esc(t.created_at)+' UTC</div></div><strong class="'+(t.direction==="CREDIT"?"positive":"negative")+'">'+(t.direction==="CREDIT"?"+":"-")+money(t.amount)+'</strong></div>').join("") : '<div class="empty"><strong>Belum ada transaksi</strong><p class="muted">Riwayat saldo dan donasi akan tampil di sini.</p></div>') + '</div></section>';
  return html(layout("Saldo Saya",content,user));
}

async function adminPage(env,user) {
  if (user.role !== "admin") throw new HttpError(403,"Akses pengelola diperlukan.");
  const data = await neonRequest(env, "/internal/admin/campaigns/list", { sessionHash:user.token_hash });

  const [helpData,goodsData,commentData]=await Promise.all([
    neonRequest(env,"/internal/admin/help-requests/list",{sessionHash:user.token_hash}),
    neonRequest(env,"/internal/admin/goods-donations/list",{sessionHash:user.token_hash}),
    neonRequest(env,"/internal/admin/help-request-comments/list",{sessionHash:user.token_hash})
  ]);
  const helpRows=(helpData.requests||[]).map(item=>{
    const a=[];
    if(item.status==="PENDING_REVIEW"){
      a.push('<form method="post" action="/admin/permintaan-bantuan/status" class="inline-form"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><input type="hidden" name="request_id" value="'+esc(item.id)+'"><input type="hidden" name="action" value="approve"><button class="pill">Setujui</button></form>');
      a.push('<form method="post" action="/admin/permintaan-bantuan/status" class="inline-form"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><input type="hidden" name="request_id" value="'+esc(item.id)+'"><input type="hidden" name="action" value="reject"><input name="reason" placeholder="Alasan" required><button class="pill">Tolak</button></form>');
    }
    if(item.status==="APPROVED")a.push('<form method="post" action="/admin/permintaan-bantuan/status"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><input type="hidden" name="request_id" value="'+esc(item.id)+'"><input type="hidden" name="action" value="fulfill"><button class="pill">Tandai terpenuhi</button></form>');
    return '<div class="campaign-row"><div><strong>'+esc(item.title)+'</strong><div class="muted">'+esc(item.request_type)+' · '+esc(item.category)+' · '+esc(item.users?.display_name||"Member")+'</div><span class="label">'+esc(helpRequestStatusLabel(item.status))+'</span></div><div class="row-actions">'+a.join("")+'</div></div>';
  }).join("");
  const goodsRows=(goodsData.donations||[]).map(item=>{
    const a=[];
    if(item.status==="PENDING_REVIEW"){
      a.push('<form method="post" action="/admin/donasi-barang/status"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><input type="hidden" name="donation_id" value="'+esc(item.id)+'"><input type="hidden" name="action" value="approve"><button class="pill">Setujui</button></form>');
      a.push('<form method="post" action="/admin/donasi-barang/status"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><input type="hidden" name="donation_id" value="'+esc(item.id)+'"><input type="hidden" name="action" value="reject"><input name="reason" placeholder="Alasan" required><button class="pill">Tolak</button></form>');
    }
    if(item.status==="AVAILABLE")a.push('<form method="post" action="/admin/donasi-barang/status"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><input type="hidden" name="donation_id" value="'+esc(item.id)+'"><input type="hidden" name="action" value="allocate"><button class="pill">Mulai salurkan</button></form>');
    if(item.status==="ALLOCATED")a.push('<form method="post" action="/admin/donasi-barang/status"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><input type="hidden" name="donation_id" value="'+esc(item.id)+'"><input type="hidden" name="action" value="fulfill"><button class="pill">Tandai tersalurkan</button></form>');
    return '<div class="campaign-row"><div><strong>'+esc(item.title)+'</strong><div class="muted">'+esc(item.quantity)+' · '+esc(item.location)+' · '+esc(item.users?.display_name||"Member")+'</div><span class="label">'+esc(goodsDonationStatusLabel(item.status))+'</span></div><div class="row-actions">'+a.join("")+'</div></div>';
  }).join("");

  const commentRows=(commentData.comments||[]).map(item=>{
    const action=item.is_hidden?"restore":"hide",label=item.is_hidden?"Pulihkan":"Sembunyikan";
    return '<div class="campaign-row"><div><strong>'+esc(item.users?.display_name||"Member")+'</strong><p class="muted">'+esc(item.body)+'</p><span class="label">'+(item.is_hidden?"Disembunyikan":"Tampil")+'</span></div><form method="post" action="/admin/komentar-bantuan/status"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><input type="hidden" name="comment_id" value="'+esc(item.id)+'"><input type="hidden" name="action" value="'+action+'"><button class="pill">'+label+'</button></form></div>';
  }).join("");
  const commentSection='<section class="section"><span class="eyebrow">MODERASI KOMUNITAS</span><h2>Komentar bantuan</h2><div class="panel">'+(commentRows||'<p class="muted">Belum ada komentar.</p>')+'</div></section>';
  const helpSection='<section class="section"><span class="eyebrow">MODERASI MASYARAKAT</span><h2>Permintaan bantuan</h2><div class="panel">'+(helpRows||'<p class="muted">Belum ada permintaan bantuan.</p>')+'</div></section>';
  const goodsSection='<section class="section"><span class="eyebrow">DONASI NON-TUNAI</span><h2>Penawaran donasi barang</h2><div class="panel">'+(goodsRows||'<p class="muted">Belum ada penawaran barang.</p>')+'</div></section>';
  const actionForm = (campaign, action, label, extra = "") =>
    '<form class="inline-form" method="post" action="/admin/campaigns/status"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><input type="hidden" name="campaign_id" value="'+esc(campaign.id)+'"><input type="hidden" name="action" value="'+esc(action)+'">'+extra+'<button class="pill" type="submit">'+esc(label)+'</button></form>';
  const list = (data.campaigns||[]).map(c=>{
    const updateForm=!c.is_simulation && ["ACTIVE","PAUSED"].includes(c.status) ? '<details><summary class="pill">Tambah pembaruan cerita</summary><form method="post" action="/admin/campaign-updates" class="form"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><input type="hidden" name="campaign_id" value="'+esc(c.id)+'"><label>Judul update<input name="title" maxlength="180" required></label><label>Isi pembaruan<textarea name="body" rows="4" maxlength="10000" required></textarea></label><button class="pill" type="submit">Terbitkan update</button></form></details>' : '';
    const actions=[];
    if(c.status==="DRAFT") actions.push(actionForm(c,"submit","Ajukan review"));
    if(c.status==="PENDING_REVIEW") {
      actions.push(actionForm(c,"approve","Setujui"));
      actions.push(actionForm(c,"reject","Tolak",'<input name="reason" aria-label="Alasan penolakan" placeholder="Alasan penolakan" maxlength="1000" required>'));
    }
    if(c.status==="ACTIVE") {
      actions.push(actionForm(c,"pause","Jeda"));
      actions.push(actionForm(c,"close","Tutup"));
    }
    if(c.status==="PAUSED") {
      actions.push(actionForm(c,"resume","Aktifkan"));
      actions.push(actionForm(c,"close","Tutup"));
    }
    const rejection=c.rejection_reason?'<div class="muted">Alasan: '+esc(c.rejection_reason)+'</div>':'';
    return '<div class="campaign-row"><div class="campaign-meta"><strong>'+esc(c.title)+'</strong>'+(c.is_simulation?' <span class="simulation-tag">SIMULASI</span>':'')+'<div class="muted">'+money(c.collected_amount)+' dari '+money(c.target_amount)+'</div><span class="label">'+esc(c.status)+'</span>'+rejection+'</div><div class="row-actions">'+actions.join("")+updateForm+'</div></div>';
  }).join("");
  const content = '<section class="section"><span class="eyebrow">PANEL ADMINISTRASI</span><h2>Kelola kampanye</h2><p class="muted">Alur: Draft → Review → Disetujui atau Ditolak. Kampanye aktif dapat dijeda atau ditutup.</p><div class="grid"><section class="panel"><h2>Buat kampanye</h2><form class="form" method="post" action="/admin/campaigns"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><label>Judul<input name="title" maxlength="180" required></label><label>Ringkasan<input name="summary" maxlength="300" required></label><label>Kategori<input name="category" maxlength="80" value="Umum"></label><label>Deskripsi<textarea name="description" rows="5" required></textarea></label><label>Target donasi (Rp)<input name="target_amount" type="number" min="1000" required></label><button class="btn" type="submit">Simpan draft</button></form></section><section class="panel"><h2>Daftar kampanye</h2>'+(list||'<p class="muted">Belum ada kampanye.</p>')+'</section></div></section>';
  return html(layout("Panel Admin",content+helpSection+goodsSection+commentSection,user));
}

async function campaignPage(env, request, user, slug) {
  const result = await neonRequest(env, "/public/campaigns/" + encodeURIComponent(slug), null, "GET");
  const c = result.campaign;
  if (!c) return pageError("Kampanye tidak tersedia","Kampanye belum aktif atau sudah ditutup.",404);
  const donateForm = c.is_simulation
    ? '<div class="notice simulation-notice">Kampanye ini hanya untuk simulasi penilaian. Donasi dinonaktifkan.</div>'
    : user
      ? '<form class="form" method="post" action="/donate"><input type="hidden" name="csrf" value="'+esc(user.csrf_token)+'"><input type="hidden" name="campaign_slug" value="'+esc(c.slug)+'"><label>Nominal donasi (Rp)<input name="amount" type="number" min="1000" max="100000000" step="1000" required></label><label>Pesan atau doa (opsional)<textarea name="message" rows="3" maxlength="1000"></textarea></label><label><input type="checkbox" name="anonymous" value="1"> Tampilkan sebagai anonim</label><button class="btn" type="submit">Donasi menggunakan saldo</button></form>'
      : '<a class="btn" href="/login">Masuk untuk berdonasi</a>';
  const pct = Math.min(100,Math.round(c.collected_amount/c.target_amount*100));
  const content = '<section class="section">'+(c.is_simulation?'<span class="simulation-tag">SIMULASI · DATA CONTOH</span>':'')+'<span class="eyebrow">'+esc(c.category)+'</span><h2>'+esc(c.title)+'</h2><p class="muted">'+esc(c.summary)+'</p><div class="panel"><div class="cover">DonasiKita</div><div class="section"><strong>'+money(c.collected_amount)+'</strong><p class="muted">terkumpul dari target '+money(c.target_amount)+'</p><div class="progress"><span style="width:'+pct+'%"></span></div><p>'+esc(c.description).replace(/\n/g,"<br>")+'</p>'+donateForm+'</div></div></section>';
  return html(layout(c.title,content,user));
}

async function handlePost(request, env, path, user) {
  if (path === "/logout") {
    requireDB(env);
    const current = await requireUser(request,env);
    await verifyCsrf(request,current);
    await neonRequest(env, "/internal/sessions/revoke", { tokenHash:current.token_hash });
    return redirect("/",[["set-cookie",clearCookie(SESSION_COOKIE)]]);
  }
  if (path === "/donate") return donate(request,env,user || await requireUser(request,env));
  if (path === "/admin/campaigns") {
    requireDB(env);
    const current = user || await requireUser(request,env);
    if (current.role !== "admin") throw new HttpError(403,"Akses pengelola diperlukan.");
    await verifyCsrf(request,current);
    const f=await formData(request);
    const title=String(f.get("title")||"").trim().slice(0,180);
    const summary=String(f.get("summary")||"").trim().slice(0,300);
    const description=String(f.get("description")||"").trim().slice(0,10000);
    const category=String(f.get("category")||"Umum").trim().slice(0,80)||"Umum";
    const target=Number(f.get("target_amount"));
    if(!title||!summary||!description||!Number.isSafeInteger(target)||target<1000)throw new HttpError(400,"Lengkapi data kampanye dan target minimal Rp1.000.");
    await neonRequest(env, "/internal/admin/campaigns/create", {
      sessionHash:current.token_hash, title, summary, description, category, targetAmount:target
    });
    return redirect("/admin");
  }
  if (path === "/admin/campaigns/status") {
    requireDB(env);
    const current = user || await requireUser(request,env);
    if (current.role !== "admin") throw new HttpError(403,"Akses pengelola diperlukan.");
    await verifyCsrf(request,current);
    const f=await formData(request);
    const campaignId=String(f.get("campaign_id")||"").trim();
    const action=String(f.get("action")||"").trim().toLowerCase();
    const reason=String(f.get("reason")||"").trim().slice(0,1000);
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(campaignId))throw new HttpError(400,"ID kampanye tidak valid.");
    if(!["submit","approve","reject","pause","resume","close"].includes(action))throw new HttpError(400,"Aksi kampanye tidak valid.");
    if(action==="reject"&&!reason)throw new HttpError(400,"Alasan penolakan wajib diisi.");
    await neonRequest(env,"/internal/admin/campaigns/status",{
      sessionHash:current.token_hash,campaignId,action,reason
    });
    return redirect("/admin",[["set-cookie","dk_flash="+encodeURIComponent("Status kampanye berhasil diperbarui.")+"; Path=/; Max-Age=30; Secure; SameSite=Lax"]]);
  }


  if(path==="/bantuan/ajukan"){
    requireDB(env);const current=user||await requireUser(request,env);await verifyCsrf(request,current);const f=await formData(request);
    const title=String(f.get("title")||"").trim(),type=String(f.get("request_type")||"").trim().toUpperCase(),category=String(f.get("category")||"Umum").trim(),quantity=String(f.get("quantity")||"").trim(),location=String(f.get("location")||"").trim(),description=String(f.get("description")||"").trim(),raw=String(f.get("target_amount")||"").trim(),target=raw===""?null:Number(raw);
    if(!title||!["GOODS","FINANCIAL","SERVICE"].includes(type)||!category||!location||!description||(type==="FINANCIAL"&&(!Number.isSafeInteger(target)||target<1000||target>1000000000))||(type!=="FINANCIAL"&&!quantity))throw new HttpError(400,"Periksa jenis bantuan, jumlah/target, lokasi, dan penjelasan.");
    await neonRequest(env,"/internal/help-requests/create",{sessionHash:current.token_hash,title,requestType:type,category,quantity,location,description,targetAmount:type==="FINANCIAL"?target:null});
    return redirect("/akun/permintaan-bantuan");
  }
  if(path==="/bantuan/vote"||path==="/bantuan/komentar"){
    requireDB(env);const current=user||await requireUser(request,env);await verifyCsrf(request,current);const f=await formData(request),requestId=String(f.get("request_id")||"").trim();
    if(!/^[0-9a-f-]{36}$/i.test(requestId))throw new HttpError(400,"ID permintaan tidak valid.");
    if(path==="/bantuan/vote")await neonRequest(env,"/internal/help-requests/vote",{sessionHash:current.token_hash,requestId});
    else {const body=String(f.get("body")||"").trim();if(!body||body.length>1500)throw new HttpError(400,"Komentar tidak valid.");await neonRequest(env,"/internal/help-requests/comment",{sessionHash:current.token_hash,requestId,body});}
    return redirect("/bantuan/"+encodeURIComponent(requestId));
  }
  if(path==="/donasi-barang/ajukan"){
    requireDB(env);const current=user||await requireUser(request,env);await verifyCsrf(request,current);const f=await formData(request);
    const title=String(f.get("title")||"").trim(),category=String(f.get("category")||"Umum").trim(),quantity=String(f.get("quantity")||"").trim(),description=String(f.get("description")||"").trim(),location=String(f.get("location")||"").trim(),contactNote=String(f.get("contact_note")||"").trim().slice(0,300),anonymous=f.get("anonymous")==="1";
    if(!title||!quantity||!description||!location)throw new HttpError(400,"Lengkapi nama barang, jumlah, lokasi, dan deskripsi.");
    await neonRequest(env,"/internal/goods-donations/create",{sessionHash:current.token_hash,title,category,quantity,description,location,contactNote,anonymous});
    return redirect("/akun/donasi-barang");
  }
  if(path==="/admin/permintaan-bantuan/status"||path==="/admin/donasi-barang/status"){
    requireDB(env);const current=user||await requireUser(request,env);if(current.role!=="admin")throw new HttpError(403,"Akses pengelola diperlukan.");await verifyCsrf(request,current);const f=await formData(request),action=String(f.get("action")||"").trim().toLowerCase(),reason=String(f.get("reason")||"").trim().slice(0,1000);
    if(path==="/admin/permintaan-bantuan/status"){
      const requestId=String(f.get("request_id")||"").trim();if(!/^[0-9a-f-]{36}$/i.test(requestId)||!["approve","reject","fulfill","close"].includes(action))throw new HttpError(400,"Tindakan permintaan tidak valid.");if(action==="reject"&&!reason)throw new HttpError(400,"Alasan penolakan wajib diisi.");
      await neonRequest(env,"/internal/admin/help-requests/status",{sessionHash:current.token_hash,requestId,action,reason});
    }else{
      const donationId=String(f.get("donation_id")||"").trim();if(!/^[0-9a-f-]{36}$/i.test(donationId)||!["approve","reject","allocate","fulfill","close"].includes(action))throw new HttpError(400,"Tindakan donasi barang tidak valid.");if(action==="reject"&&!reason)throw new HttpError(400,"Alasan penolakan wajib diisi.");
      await neonRequest(env,"/internal/admin/goods-donations/status",{sessionHash:current.token_hash,donationId,action,reason});
    }
    return redirect("/admin");
  }

  if(path==="/admin/komentar-bantuan/status"){
    requireDB(env);const current=user||await requireUser(request,env);if(current.role!=="admin")throw new HttpError(403,"Akses pengelola diperlukan.");await verifyCsrf(request,current);
    const f=await formData(request),commentId=String(f.get("comment_id")||"").trim(),action=String(f.get("action")||"");
    if(!/^[0-9a-f-]{36}$/i.test(commentId)||!["hide","restore"].includes(action))throw new HttpError(400,"Tindakan komentar tidak valid.");
    await neonRequest(env,"/internal/admin/help-request-comments/status",{sessionHash:current.token_hash,commentId,hidden:action==="hide"});
    return redirect("/admin");
  }
  if(path==="/admin/campaign-updates"){
    requireDB(env);const current=user||await requireUser(request,env);if(current.role!=="admin")throw new HttpError(403,"Akses pengelola diperlukan.");await verifyCsrf(request,current);const f=await formData(request);
    const campaignId=String(f.get("campaign_id")||"").trim(),title=String(f.get("title")||"").trim(),body=String(f.get("body")||"").trim();
    if(!/^[0-9a-f-]{36}$/i.test(campaignId)||!title||title.length>180||!body||body.length>10000)throw new HttpError(400,"Judul dan isi update kampanye wajib diisi.");
    await neonRequest(env,"/internal/admin/campaign-updates/create",{sessionHash:current.token_hash,campaignId,title,body});
    return redirect("/admin");
  }
  if (path === "/topup") throw new HttpError(503,"Top up QRIS menunggu integrasi Dipayuk merchant yang sudah diverifikasi.");
  throw new HttpError(404,"Halaman tidak ditemukan.");
}

async function apiRoute(request, env, path) {
  if (path === "/api/health" && request.method === "GET") {
    const configured = !!(env.NEON_DATA_API_URL && env.JWT_KEY_STORE);
    if (!configured) return json({ok:false,app:APP_NAME,databaseConfigured:false,googleOAuthConfigured:!!(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET),dipayukEnabled:false},503);
    const health = await neonRequest(env, "/health", null, "GET");
    return json({ok:true,app:APP_NAME,databaseConfigured:true,database:health.database,googleOAuthConfigured:!!(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET),dipayukEnabled:false});
  }
  if (path === "/api/session" && request.method === "GET") {
    const user = await currentSession(request, env);
    return json({
      user:user ? {
        id:user.id, email:user.email, display_name:user.display_name,
        picture_url:user.picture_url, role:user.role
      } : null,
      csrfToken:user?.csrf_token || null
    });
  }
  if (path === "/api/campaigns" && request.method === "GET") {
    return json(await neonRequest(env, "/public/campaigns", null, "GET"));
  }

  if(path==="/api/help-requests"&&request.method==="GET") return json(await neonRequest(env,"/public/help-requests",null,"GET"));
  if(path==="/api/goods-donations"&&request.method==="GET") return json(await neonRequest(env,"/public/goods-donations",null,"GET"));
  if(path.startsWith("/api/campaigns/")&&(path.endsWith("/updates")||path.endsWith("/donors"))&&request.method==="GET"){
    const kind=path.endsWith("/updates")?"updates":"donors";
    const suffix=kind==="updates"?"/updates":"/donors";
    const slug=path.slice("/api/campaigns/".length,-suffix.length);
    return json(await neonRequest(env,"/public/campaigns/"+encodeURIComponent(decodeURIComponent(slug))+suffix,null,"GET"));
  }

  if(path==="/api/help-requests"&&request.method==="GET") return json(await neonRequest(env,"/public/help-requests",null,"GET"));
  if(path==="/api/goods-donations"&&request.method==="GET") return json(await neonRequest(env,"/public/goods-donations",null,"GET"));
  if(path.startsWith("/api/campaigns/")&&(path.endsWith("/updates")||path.endsWith("/donors"))&&request.method==="GET"){
    const kind=path.endsWith("/updates")?"updates":"donors";
    const suffix=kind==="updates"?"/updates":"/donors";
    const slug=path.slice("/api/campaigns/".length,-suffix.length);
    return json(await neonRequest(env,"/public/campaigns/"+encodeURIComponent(decodeURIComponent(slug))+suffix,null,"GET"));
  }
  const campaignMatch = path.match(/^\/api\/campaigns\/([^/]+)$/);
  if (campaignMatch && request.method === "GET") {
    const slug = decodeURIComponent(campaignMatch[1]);
    return json(await neonRequest(env, "/public/campaigns/" + encodeURIComponent(slug), null, "GET"));
  }
  if (path === "/api/wallet" && request.method === "GET") {
    const user = await requireUser(request, env);
    return json(await neonRequest(env, "/internal/wallet", { sessionHash:user.token_hash }));
  }
  const receiptMatch = path.match(/^\/api\/donations\/([0-9a-f-]{36})$/i);
  if (receiptMatch && request.method === "GET") {
    const user = await requireUser(request, env);
    const donationId = receiptMatch[1];
    const q = new URLSearchParams({
      select:"id,status,amount,created_at",
      id:"eq." + donationId,
      user_id:"eq." + user.id,
      limit:"1"
    });
    const rows = await dataApiRequest(env, "donations?" + q.toString());
    const d = rows?.[0];
    return json({ donation:d ? { id:d.id, status:d.status, amount:d.amount, created_at:d.created_at } : null });
  }
  if (path === "/api/donations" && request.method === "POST") {
    const user = await requireUser(request, env);
    const csrf = request.headers.get("x-csrf-token") || "";
    if (!safeEqual(csrf, user.csrf_token)) throw new HttpError(419, "Token keamanan tidak valid. Muat ulang halaman.");
    const payload = await request.json().catch(() => null);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new HttpError(400, "Data donasi tidak valid.");
    const slug = String(payload.slug || "").trim();
    const amount = Number(payload.amount);
    const message = String(payload.message || "").trim().slice(0,1000);
    const anonymous = payload.anonymous === true;
    const idempotencyKey = String(request.headers.get("idempotency-key") || "");
    if (!slug || !Number.isSafeInteger(amount) || amount < 1000 || amount > 100000000) {
      throw new HttpError(400, "Nominal donasi harus Rp1.000 sampai Rp100.000.000.");
    }
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
      throw new HttpError(400, "Kunci transaksi tidak valid. Muat ulang halaman donasi.");
    }
    const result = await neonRequest(env, "/internal/donations", {
      sessionHash:user.token_hash, slug, amount, message, anonymous,
      idempotencyKey
    });
    return json({ id:result.id, status:result.status || "CONFIRMED" }, 201);
  }
  if(path==="/webhooks/dipayuk"&&request.method==="POST")return json({ok:false,error:"Webhook Dipayuk belum diaktifkan sebelum signature merchant diverifikasi."},503);
  return json({error:"Endpoint tidak ditemukan."},404);
}

function staticPageForPath(path) {
  const fixed = {
    "/": "index.html", "/index.html": "index.html",
    "/kategori": "kategori.html", "/kategori.html": "kategori.html",
    "/kategori/kemanusiaan": "kategori_kemanusiaan.html", "/kategori_kemanusiaan.html": "kategori_kemanusiaan.html",
    "/login": "login.html", "/login.html": "login.html", "/before_login.html": "before_login.html",
    "/daftar": "daftar.html", "/daftar.html": "daftar.html",
    "/akun": "akun.html", "/akun.html": "akun.html",
    "/profil": "profile.html", "/profile.html": "profile.html",
    "/profil/edit": "edit_profile.html", "/edit_profile.html": "edit_profile.html",
    "/riwayat": "riwayat.html", "/riwayat.html": "riwayat.html", "/wallet": "riwayat.html",
    "/donasi": "donasi.html", "/donasi.html": "donasi.html",
    "/detail_post.html": "detail_post.html", "/cerita.html": "cerita.html",
    "/konfirmasi-donasi": "konfirmasi_donasi.html", "/konfirmasi_donasi.html": "konfirmasi_donasi.html",
    "/pembayaran": "pembayaran.html", "/pembayaran.html": "pembayaran.html", "/topup": "pembayaran.html",
    "/pembayaran/berhasil": "pembayaran_berhasil.html", "/pembayaran_berhasil.html": "pembayaran_berhasil.html",
    "/donasi/berhasil": "pembayaran_berhasil.html",
    "/faq": "faq.html", "/faq.html": "faq.html", "/faq2.html": "faq2.html",
    "/syarat-ketentuan": "syarat-ketentuan.html", "/syarat-ketentuan.html": "syarat-ketentuan.html", "/syarat-ketentuan2.html": "syarat-ketentuan2.html",
    "/tentang": "tentang-donasikita.html", "/tentang-donasikita.html": "tentang-donasikita.html", "/tentang-donasikita2.html": "tentang-donasikita2.html",
    "/lupa-katasandi": "lupa_katasandi.html", "/lupa_katasandi.html": "lupa_katasandi.html",
    "/ubah-katasandi": "ubah_katasandi.html", "/ubah_katasandi.html": "ubah_katasandi.html", "/ubah_katasandi2.html": "ubah_katasandi2.html"
  };
  if (fixed[path]) return fixed[path];
  if (/^\/campaign\/[^/]+\/cerita$/.test(path)) return "cerita.html";
  if (/^\/campaign\/[^/]+$/.test(path)) return "detail_post.html";
  return null;
}

async function serveStaticAsset(request, env, assetPath) {
  const target = new URL(assetPath, request.url);
  const response = await env.ASSETS.fetch(new Request(target, request));
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(headersBase)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  headers.set("cache-control", "no-store");
  return new Response(response.body, { status:response.status, headers });
}

async function route(request,env) {
  const url=new URL(request.url), path=url.pathname.replace(/\/+$/,"")||"/";
  if(path==="/.well-known/jwks.json"&&request.method==="GET") {
    if (!env.JWT_KEY_STORE) return json({error:"JWKS belum dikonfigurasi."},503);
    const response = await jwtKeyStore(env).fetch("https://jwt-key-store/jwks");
    return new Response(response.body, {
      status:response.status,
      headers:{...headersBase,"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=300"}
    });
  }
  if(path.startsWith("/api/")||path==="/webhooks/dipayuk")return apiRoute(request,env,path);
  if(path==="/auth/google"&&request.method==="GET")return googleStart(request,env);
  if(path==="/auth/google/callback"&&request.method==="GET")return googleCallback(request,env);
  if (request.method === "GET" && env.ASSETS) {
    if (path === "/app.js" || path === "/src/output.css" || path.startsWith("/dist/assets/")) {
      return serveStaticAsset(request, env, path);
    }
    const pageFile = staticPageForPath(path);
    if (pageFile) return serveStaticAsset(request, env, "/" + pageFile);
  }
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

  if(path==="/bantuan"&&request.method==="GET")return helpRequestsPage(env,user);
  if(path==="/bantuan/ajukan"&&request.method==="GET"){if(!user)return redirect("/login");return helpRequestCreatePage(user);}
  if(path==="/akun/permintaan-bantuan"&&request.method==="GET"){if(!user)return redirect("/login");return myHelpRequestsPage(env,user);}
  const helpId=path.startsWith("/bantuan/")?path.slice("/bantuan/".length):"";
  if(/^[0-9a-f-]{36}$/i.test(helpId)&&request.method==="GET")return helpRequestDetailPage(env,user,helpId);
  if(path==="/donasi-barang"&&request.method==="GET")return goodsDonationsPage(env,user);
  if(path==="/donasi-barang/ajukan"&&request.method==="GET"){if(!user)return redirect("/login");return goodsDonationCreatePage(user);}
  if(path==="/akun/donasi-barang"&&request.method==="GET"){
    if(!user)return redirect("/login");
    const own=await neonRequest(env,"/internal/goods-donations/mine",{sessionHash:user.token_hash});
    const rows=(own.donations||[]).map(item=>'<div class="row"><div><strong>'+esc(item.title)+'</strong><div class="muted">'+esc(item.quantity)+' · '+esc(item.location)+'</div>'+(item.moderation_reason?'<div class="muted">Catatan Admin: '+esc(item.moderation_reason)+'</div>':'')+'</div><strong>'+esc(goodsDonationStatusLabel(item.status))+'</strong></div>').join("");
    return html(layout("Donasi Barang Saya",'<section class="section"><h2>Donasi barang saya</h2><p><a class="btn" href="/donasi-barang/ajukan">Tawarkan barang</a></p>'+(rows||'<div class="empty">Belum ada penawaran barang.</div>')+'</section>',user));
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
