const { randomBytes } = require('node:crypto');

function hasVercelKvEnv() {
  return Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}

function hasPostgresEnv() {
  return Boolean(process.env.POSTGRES_URL);
}

function createMemoryStore() {
  const sessions = new Map();

  return {
    async create(userId, ttlMs) {
      const token = randomBytes(48).toString('hex');
      const now = Date.now();
      sessions.set(token, { userId, issuedAt: now, expiresAt: now + ttlMs });
      return { token, session: sessions.get(token) };
    },
    async get(token) {
      const session = sessions.get(token);
      if (!session) return null;
      if (session.expiresAt <= Date.now()) {
        sessions.delete(token);
        return null;
      }
      return session;
    },
    async destroy(token) {
      sessions.delete(token);
    },
    async cleanup() {},
  };
}

function createKvStore() {
  // eslint-disable-next-line global-require
  const { kv } = require('@vercel/kv');

  return {
    async create(userId, ttlMs) {
      const token = randomBytes(48).toString('hex');
      const now = Date.now();
      const session = { userId, issuedAt: now, expiresAt: now + ttlMs };
      const ttlSeconds = Math.max(1, Math.floor(ttlMs / 1000));
      await kv.set(`session:${token}`, session, { ex: ttlSeconds });
      return { token, session };
    },
    async get(token) {
      if (!token) return null;
      const session = await kv.get(`session:${token}`);
      if (!session) return null;
      if (session.expiresAt <= Date.now()) {
        await kv.del(`session:${token}`);
        return null;
      }
      return session;
    },
    async destroy(token) {
      if (!token) return;
      await kv.del(`session:${token}`);
    },
    async cleanup() {},
  };
}

function createPgStore() {
  // eslint-disable-next-line global-require
  const { sql } = require('@vercel/postgres');

  let ready = null;
  function ensureTable() {
    if (!ready) {
      ready = sql`
        CREATE TABLE IF NOT EXISTS sessions (
          token TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          expires_at BIGINT NOT NULL
        )
      `.catch((err) => {
        ready = null;
        throw err;
      });
    }
    return ready;
  }

  return {
    async create(userId, ttlMs) {
      await ensureTable();
      const token = randomBytes(48).toString('hex');
      const now = Date.now();
      const session = { userId, issuedAt: now, expiresAt: now + ttlMs };
      await sql`
        INSERT INTO sessions (token, data, expires_at)
        VALUES (${token}, ${JSON.stringify(session)}::jsonb, ${session.expiresAt})
      `;
      return { token, session };
    },
    async get(token) {
      if (!token) return null;
      await ensureTable();
      const { rows } = await sql`
        SELECT data FROM sessions WHERE token = ${token} LIMIT 1
      `;
      if (!rows.length) return null;
      const session = rows[0].data;
      if (session.expiresAt <= Date.now()) {
        await sql`DELETE FROM sessions WHERE token = ${token}`;
        return null;
      }
      return session;
    },
    async destroy(token) {
      if (!token) return;
      await ensureTable();
      await sql`DELETE FROM sessions WHERE token = ${token}`;
    },
    async cleanup() {
      await ensureTable();
      await sql`DELETE FROM sessions WHERE expires_at <= ${Date.now()}`;
    },
  };
}

function createSessionStore() {
  if (hasVercelKvEnv()) {
    return createKvStore();
  }
  if (hasPostgresEnv()) {
    return createPgStore();
  }
  return createMemoryStore();
}

module.exports = { createSessionStore };

