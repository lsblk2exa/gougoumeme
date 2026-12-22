const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
});

const MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS users (
     id SERIAL PRIMARY KEY,
     username TEXT NOT NULL UNIQUE,
     password_hash TEXT,
     is_admin BOOLEAN NOT NULL DEFAULT FALSE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS sessions (
     token_hash TEXT PRIMARY KEY,
     user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     expires_at TIMESTAMPTZ NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS templates (
     id SERIAL PRIMARY KEY,
     name TEXT NOT NULL,
     mime TEXT NOT NULL,
     image BYTEA NOT NULL,
     width INT, height INT,
     user_id INT REFERENCES users(id) ON DELETE SET NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS memes (
     id SERIAL PRIMARY KEY,
     title TEXT NOT NULL DEFAULT '',
     template_name TEXT NOT NULL DEFAULT '',
     mime TEXT NOT NULL,
     image BYTEA NOT NULL,
     width INT, height INT,
     user_id INT REFERENCES users(id) ON DELETE SET NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS notes (
     singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
     markdown TEXT NOT NULL DEFAULT '',
     revision INT NOT NULL DEFAULT 0,
     updated_at TIMESTAMPTZ
   )`,
  `INSERT INTO notes DEFAULT VALUES ON CONFLICT DO NOTHING`,
  `CREATE TABLE IF NOT EXISTS note_images (
     id TEXT PRIMARY KEY,
     mime TEXT NOT NULL,
     image BYTEA NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL`,
  `ALTER TABLE sessions ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE`,
  `UPDATE users SET is_admin = FALSE WHERE is_admin`,
  `CREATE INDEX IF NOT EXISTS memes_created_idx ON memes (id DESC)`,
  `CREATE TABLE IF NOT EXISTS likes (
     meme_id INT NOT NULL REFERENCES memes(id) ON DELETE CASCADE,
     user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     PRIMARY KEY (meme_id, user_id)
   )`,
  // PokéClicker : JSON compressé. holder = l'onglet qui a la main, rev = numéro de sauvegarde.
  `CREATE TABLE IF NOT EXISTS poke_saves (
     user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
     holder TEXT NOT NULL,
     rev INT NOT NULL DEFAULT 0,
     data BYTEA,
     resume JSONB,
     saved_at TIMESTAMPTZ
   )`,
  `CREATE TABLE IF NOT EXISTS poke_history (
     user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     day DATE NOT NULL,
     data BYTEA NOT NULL,
     PRIMARY KEY (user_id, day)
   )`,
];

async function migrate() {
  for (let attempt = 1; ; attempt++) {
    try {
      for (const sql of MIGRATIONS) await pool.query(sql);
      await pool.query('DELETE FROM sessions WHERE expires_at < now()');
      return;
    } catch (e) {
      if (attempt >= 30) throw e;
      console.error(`DB pas prête (${e.code || e.message}), nouvel essai ${attempt}/30…`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

module.exports = { pool, migrate };
