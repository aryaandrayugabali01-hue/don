import { timingSafeEqual } from "node:crypto";
import { Pool } from "pg";
import { attachDatabasePool } from "@neon/functions";

const originSecret = process.env.ORIGIN_SECRET;
if (!originSecret) throw new Error("ORIGIN_SECRET is required");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");

const expectedSecret = Buffer.from(originSecret);
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 8_000
});
attachDatabasePool(pool);

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const json = (body, status = 200) => Response.json(body, {
  status,
  headers: {
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY"
  }
});

function authorized(request) {
  const supplied = request.headers.get("x-secret");
  if (!supplied) return false;
  const candidate = Buffer.from(supplied);
  return candidate.length === expectedSecret.length &&
    timingSafeEqual(candidate, expectedSecret);
}

async function bodyJson(request) {
  const raw = await request.arrayBuffer();
  if (raw.byteLength > 65_536) throw new ApiError(413, "Ukuran permintaan terlalu besar.");
  try {
    return JSON.parse(new TextDecoder().decode(raw));
  } catch {
    throw new ApiError(400, "Format JSON tidak valid.");
  }
}

function requiredString(value, max, label) {
  const text = String(value ?? "").trim();
  if (!text || text.length > max) throw new ApiError(400, label + " tidak valid.");
  return text;
}

async function requireSession(client, tokenHash) {
  const hash = requiredString(tokenHash, 128, "Session");
  const result = await client.query(
    "SELECT s.token_hash,s.csrf_token,u.id::text AS id,u.email,u.display_name,u.picture_url,u.role,u.status " +
    "FROM sessions s JOIN users u ON u.id=s.user_id " +
    "WHERE s.token_hash=$1 AND s.expires_at>now() AND u.status='active' LIMIT 1",
    [hash]
  );
  return result.rows[0] || null;
}

function requireAdmin(user) {
  if (!user || !["admin", "owner"].includes(user.role)) {
    throw new ApiError(403, "Akses pengelola diperlukan.");
  }
}

async function publicCampaigns() {
  const result = await pool.query(
    "SELECT slug,title,summary,target_amount,collected_amount,category " +
    "FROM campaigns WHERE status='ACTIVE' ORDER BY created_at DESC LIMIT 30"
  );
  return result.rows;
}

async function campaignBySlug(slug) {
  const result = await pool.query(
    "SELECT id::text AS id,slug,title,summary,description,target_amount,collected_amount,category " +
    "FROM campaigns WHERE slug=$1 AND status='ACTIVE' LIMIT 1",
    [slug]
  );
  return result.rows[0] || null;
}

async function syncGoogleUser(body) {
  const profile = body?.profile || {};
  const googleSub = requiredString(profile.sub, 255, "Google subject");
  const email = requiredString(profile.email, 320, "Email").toLowerCase();
  const displayName = requiredString(profile.name || email, 180, "Nama");
  const picture = profile.picture ? String(profile.picture).slice(0, 2048) : null;
  if (profile.email_verified !== true) throw new ApiError(401, "Email Google belum terverifikasi.");
  const tokenHash = requiredString(body.tokenHash, 128, "Session hash");
  const csrfToken = requiredString(body.csrfToken, 128, "CSRF token");
  const role = body.isOwner === true ? "owner" : "member";

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const userResult = await client.query(
      "INSERT INTO users(google_sub,email,display_name,picture_url,role,status) " +
      "VALUES($1,$2,$3,$4,$5,'active') " +
      "ON CONFLICT(google_sub) DO UPDATE SET " +
      "email=EXCLUDED.email,display_name=EXCLUDED.display_name,picture_url=EXCLUDED.picture_url," +
      "role=CASE WHEN EXCLUDED.role='owner' THEN 'owner' ELSE users.role END,updated_at=now() " +
      "RETURNING id::text AS id,email,display_name,picture_url,role,status",
      [googleSub, email, displayName, picture, role]
    );
    const user = userResult.rows[0];
    if (!user || user.status !== "active") throw new ApiError(403, "Akun tidak aktif.");
    await client.query(
      "INSERT INTO wallets(user_id,balance) VALUES($1,0) ON CONFLICT(user_id) DO NOTHING",
      [user.id]
    );
    await client.query(
      "INSERT INTO sessions(token_hash,user_id,csrf_token,expires_at) " +
      "VALUES($1,$2,$3,now()+interval '30 days')",
      [tokenHash, user.id, csrfToken]
    );
    await client.query("COMMIT");
    return user;
  } catch (error) {
    await client.query("ROLLBACK");
    if (error instanceof ApiError) throw error;
    if (error.code === "23505") throw new ApiError(409, "Email sudah terhubung ke akun lain.");
    throw error;
  } finally {
    client.release();
  }
}

async function resolveSession(body) {
  const tokenHash = requiredString(body?.tokenHash, 128, "Session hash");
  const client = await pool.connect();
  try {
    const user = await requireSession(client, tokenHash);
    return { user };
  } finally {
    client.release();
  }
}

async function revokeSession(body) {
  const tokenHash = requiredString(body?.tokenHash, 128, "Session hash");
  const result = await pool.query("DELETE FROM sessions WHERE token_hash=$1", [tokenHash]);
  return { revoked: result.rowCount > 0 };
}

async function walletSummary(body) {
  const client = await pool.connect();
  try {
    const user = await requireSession(client, body?.sessionHash);
    if (!user) throw new ApiError(401, "Sesi tidak valid.");
    const [wallet, ledger] = await Promise.all([
      client.query("SELECT balance FROM wallets WHERE user_id=$1", [user.id]),
      client.query(
        "SELECT direction,amount,note,created_at FROM wallet_ledger " +
        "WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50",
        [user.id]
      )
    ]);
    return {
      balance: wallet.rows[0]?.balance ?? 0,
      transactions: ledger.rows
    };
  } finally {
    client.release();
  }
}

async function adminCampaignList(body) {
  const client = await pool.connect();
  try {
    const user = await requireSession(client, body?.sessionHash);
    requireAdmin(user);
    const result = await client.query(
      "SELECT title,target_amount,collected_amount,status FROM campaigns " +
      "ORDER BY created_at DESC LIMIT 100"
    );
    return { campaigns: result.rows };
  } finally {
    client.release();
  }
}

async function createCampaign(body) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const user = await requireSession(client, body?.sessionHash);
    requireAdmin(user);
    const title = requiredString(body.title, 180, "Judul");
    const summary = requiredString(body.summary, 300, "Ringkasan");
    const description = requiredString(body.description, 10_000, "Deskripsi");
    const category = String(body.category || "Umum").trim().slice(0, 80) || "Umum";
    const target = Number(body.targetAmount);
    if (!Number.isSafeInteger(target) || target < 1000) {
      throw new ApiError(400, "Target donasi minimal Rp1.000.");
    }
    const slugBase = title.toLowerCase().normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
      .slice(0, 120) || "kampanye";
    const slug = slugBase + "-" + crypto.randomUUID().slice(0, 8);
    const inserted = await client.query(
      "INSERT INTO campaigns(slug,title,summary,description,target_amount,category,status,created_by) " +
      "VALUES($1,$2,$3,$4,$5,$6,'DRAFT',$7) RETURNING id::text AS id",
      [slug, title, summary, description, target, category, user.id]
    );
    await client.query(
      "INSERT INTO admin_audit_logs(actor_user_id,action,target_type,target_id,details_json) " +
      "VALUES($1,'CAMPAIGN_CREATED','campaign',$2,$3::jsonb)",
      [user.id, inserted.rows[0].id, JSON.stringify({ slug, title, status: "DRAFT" })]
    );
    await client.query("COMMIT");
    return { id: inserted.rows[0].id, slug };
  } catch (error) {
    await client.query("ROLLBACK");
    if (error instanceof ApiError) throw error;
    throw error;
  } finally {
    client.release();
  }
}

async function donate(body) {
  const client = await pool.connect();
  try {
    const user = await requireSession(client, body?.sessionHash);
    if (!user) throw new ApiError(401, "Sesi tidak valid.");
    const slug = requiredString(body.slug, 180, "Kampanye");
    const amount = Number(body.amount);
    if (!Number.isSafeInteger(amount) || amount < 1000 || amount > 100_000_000) {
      throw new ApiError(400, "Nominal donasi harus Rp1.000 sampai Rp100.000.000.");
    }
    const message = String(body.message || "").trim().slice(0, 1000);
    const anonymous = body.anonymous === true;
    const idempotencyKey = requiredString(body.idempotencyKey, 128, "Idempotency key");
    const result = await client.query(
      "SELECT donate_from_wallet($1::uuid,$2,$3,$4,$5,$6) AS id",
      [user.id, slug, amount, message || null, anonymous, idempotencyKey]
    );
    return { id: result.rows[0].id, status: "CONFIRMED" };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (String(error.message || "").includes("INSUFFICIENT_BALANCE")) {
      throw new ApiError(409, "Saldo tidak mencukupi. Silakan top up.");
    }
    if (String(error.message || "").includes("CAMPAIGN_NOT_ACTIVE")) {
      throw new ApiError(409, "Kampanye tidak aktif.");
    }
    if (String(error.message || "").includes("INVALID_DONATION_AMOUNT")) {
      throw new ApiError(400, "Nominal donasi tidak valid.");
    }
    throw error;
  } finally {
    client.release();
  }
}

export default {
  async fetch(request) {
    if (!authorized(request)) return json({ error: "Unauthorized" }, 401);
    const url = new URL(request.url);
    try {
      if (request.method === "GET" && url.pathname === "/health") {
        await pool.query("SELECT 1");
        return json({ ok: true, database: "neon-postgresql" });
      }
      if (request.method === "GET" && url.pathname === "/public/campaigns") {
        return json({ campaigns: await publicCampaigns() });
      }
      if (request.method === "GET" && url.pathname.startsWith("/public/campaigns/")) {
        const slug = decodeURIComponent(url.pathname.slice("/public/campaigns/".length));
        const campaign = await campaignBySlug(slug);
        return campaign ? json({ campaign }) : json({ error: "Kampanye tidak tersedia." }, 404);
      }
      if (request.method === "POST") {
        const body = await bodyJson(request);
        if (url.pathname === "/internal/auth/google-sync") {
          return json({ user: await syncGoogleUser(body) }, 201);
        }
        if (url.pathname === "/internal/sessions/resolve") {
          return json(await resolveSession(body));
        }
        if (url.pathname === "/internal/sessions/revoke") {
          return json(await revokeSession(body));
        }
        if (url.pathname === "/internal/wallet") {
          return json(await walletSummary(body));
        }
        if (url.pathname === "/internal/admin/campaigns/list") {
          return json(await adminCampaignList(body));
        }
        if (url.pathname === "/internal/admin/campaigns/create") {
          return json(await createCampaign(body), 201);
        }
        if (url.pathname === "/internal/donations") {
          return json(await donate(body), 201);
        }
      }
      return json({ error: "Endpoint tidak ditemukan." }, 404);
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 500;
      const message = error instanceof ApiError ? error.message : "Terjadi kesalahan pada layanan database.";
      if (!(error instanceof ApiError)) {
        console.error("DonasiKita Neon API error", {
          path: url.pathname,
          code: error?.code || "UNKNOWN",
          message: String(error?.message || error).slice(0, 200)
        });
      }
      return json({ error: message }, status);
    }
  }
};
