// database folder ane sqlite3 package import kariye chiye
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// database folder na hoy to automatic banavi de che
const dbDir = path.join(__dirname, '../database');
fs.mkdirSync(dbDir, { recursive: true });

// SQLite database file kholiye chiye ane lock thase to 5 second wait kare evo timeout set karyo che
const dbPath = process.env.DB_PATH || path.join(dbDir, 'chat.db');
const db = new sqlite3.Database(dbPath);
db.configure('busyTimeout', 5000);

// INSERT, UPDATE, DELETE jevi SQL query async/await thi chalava mate promise wrapper
const run = (sql, params = []) => new Promise((resolve, reject) => {
  db.run(sql, params, function(err) {
    if (err) return reject(err);
    resolve({ lastID: this.lastID, changes: this.changes });
  });
});

// database mathi ek j row lavva mate aa helper function che
const get = (sql, params = []) => new Promise((resolve, reject) => {
  db.get(sql, params, (err, row) => {
    if (err) return reject(err);
    resolve(row);
  });
});

// database mathi badhi matching rows list ma lavva mate aa helper che
const all = (sql, params = []) => new Promise((resolve, reject) => {
  db.all(sql, params, (err, rows) => {
    if (err) return reject(err);
    resolve(rows || []);
  });
});

// juna database ma koi navi column na hoy to error vagar add kari de che
const ensureColumn = (tableName, columnName, definition) => new Promise((resolve) => {
  db.all(`PRAGMA table_info(${tableName})`, (err, rows) => {
    if (err) {
      console.error(`[DB Migration] Failed to inspect ${tableName}:`, err.message);
      return resolve();
    }
    const exists = rows.some((row) => row.name === columnName);
    if (!exists) {
      db.run(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`, (alterErr) => {
        if (alterErr) {
          console.error(`[DB Migration] Failed to add ${tableName}.${columnName}:`, alterErr.message);
        }
        resolve();
      });
      return;
    }
    resolve();
  });
});

// logout pachi juna token invalid karva users table ma token_version column check kare che
const ensureTokenVersionColumn = () => {
  db.all('PRAGMA table_info(users)', (err, rows) => {
    if (err) {
      console.error('[DB Migration] Unable to inspect users table:', err.message);
      return;
    }

    const exists = rows.some((row) => row.name === 'token_version');
    if (!exists) {
      db.run('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1', (alterErr) => {
        if (alterErr) {
          console.error('[DB Migration] Failed to add token_version column:', alterErr.message);
          return;
        }

        db.run('UPDATE users SET token_version = 1 WHERE token_version IS NULL', (updateErr) => {
          if (updateErr) {
            console.error('[DB Migration] Failed to initialize existing user token versions:', updateErr.message);
          }
        });
      });
      return;
    }

    db.run('UPDATE users SET token_version = 1 WHERE token_version IS NULL', (updateErr) => {
      if (updateErr) {
        console.error('[DB Migration] Failed to normalize existing user token versions:', updateErr.message);
      }
    });
  });
};

// badha table ane index ready thai jay pachi j server start thay te mate promise banavyo che
let resolveDbReady;
const dbReady = new Promise((resolve) => {
  resolveDbReady = resolve;
});

// database speed vadharva WAL mode, cache ane badha zaruri tables line ma banaviye chiye
db.serialize(() => {
  db.run('PRAGMA journal_mode = WAL');
  db.run('PRAGMA synchronous = NORMAL');
  db.run('PRAGMA busy_timeout = 5000');
  db.run('PRAGMA cache_size = -20000');

  // registered users, password hash ane E2EE public key store karva mate table
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    token_version INTEGER NOT NULL DEFAULT 1,
    public_key TEXT DEFAULT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  )`);

  // 1-to-1 private chat messages, status ticks, voice transcript ane encryption data store kare che
  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER NOT NULL,
    receiver_id INTEGER NOT NULL,
    message TEXT NOT NULL,
    file_url TEXT DEFAULT NULL,
    file_name TEXT DEFAULT NULL,
    status TEXT NOT NULL DEFAULT 'sent',
    is_edited INTEGER DEFAULT 0,
    is_deleted INTEGER DEFAULT 0,
    transcript TEXT DEFAULT NULL,
    is_encrypted INTEGER DEFAULT 0,
    iv TEXT DEFAULT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY(sender_id) REFERENCES users(id),
    FOREIGN KEY(receiver_id) REFERENCES users(id)
  )`);

    // 3. Groups table
  db.run(`CREATE TABLE IF NOT EXISTS groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_by INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY(created_by) REFERENCES users(id)
  )`);

  // 4. Group Members table
  db.run(`CREATE TABLE IF NOT EXISTS group_members (
    group_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    joined_at TEXT DEFAULT (datetime('now')),
    PRIMARY KEY(group_id, user_id),
    FOREIGN KEY(group_id) REFERENCES groups(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);

  // 5. Group Messages table
  db.run(`CREATE TABLE IF NOT EXISTS group_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    message TEXT NOT NULL,
    file_url TEXT DEFAULT NULL,
    file_name TEXT DEFAULT NULL,
    status TEXT NOT NULL DEFAULT 'sent',
    is_edited INTEGER DEFAULT 0,
    is_deleted INTEGER DEFAULT 0,
    transcript TEXT DEFAULT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY(group_id) REFERENCES groups(id),
    FOREIGN KEY(sender_id) REFERENCES users(id)
  )`);

  // 6. Contacts table (Stage 2: Telegram-style contact management)
  db.run(`CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    contact_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, contact_id),
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(contact_id) REFERENCES users(id)
  )`);

  ensureTokenVersionColumn();

  // Backward-compatible idempotent column migrations, followed by index creation
  Promise.all([
    ensureColumn('messages', 'file_url', 'TEXT DEFAULT NULL'),
    ensureColumn('messages', 'file_name', 'TEXT DEFAULT NULL'),
    ensureColumn('group_messages', 'file_url', 'TEXT DEFAULT NULL'),
    ensureColumn('group_messages', 'file_name', 'TEXT DEFAULT NULL'),
    ensureColumn('messages', 'status', "TEXT NOT NULL DEFAULT 'sent'"),
    ensureColumn('messages', 'is_edited', 'INTEGER DEFAULT 0'),
    ensureColumn('messages', 'is_deleted', 'INTEGER DEFAULT 0'),
    ensureColumn('group_messages', 'status', "TEXT NOT NULL DEFAULT 'sent'"),
    ensureColumn('group_messages', 'is_edited', 'INTEGER DEFAULT 0'),
    ensureColumn('group_messages', 'is_deleted', 'INTEGER DEFAULT 0'),
    ensureColumn('messages', 'transcript', 'TEXT DEFAULT NULL'),
    ensureColumn('group_messages', 'transcript', 'TEXT DEFAULT NULL'),
    ensureColumn('users', 'public_key', 'TEXT DEFAULT NULL'),
    ensureColumn('messages', 'is_encrypted', 'INTEGER DEFAULT 0'),
    ensureColumn('messages', 'iv', 'TEXT DEFAULT NULL'),
  ]).then(() => {
    // chat history fast load thay te mate database indexes banaviye chiye
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_messages_pair ON messages(sender_id, receiver_id, created_at)',
      'CREATE INDEX IF NOT EXISTS idx_messages_rev_pair ON messages(receiver_id, sender_id, created_at)',
      'CREATE INDEX IF NOT EXISTS idx_messages_status ON messages(receiver_id, status)',
      'CREATE INDEX IF NOT EXISTS idx_group_messages_group ON group_messages(group_id, created_at)',
      'CREATE INDEX IF NOT EXISTS idx_group_members_user ON group_members(user_id, group_id)',
      'CREATE INDEX IF NOT EXISTS idx_contacts_user ON contacts(user_id, contact_id)',
    ];
    // badha indexes bani jay etle server start karva dbReady signal aapiye chiye
    Promise.all(
      indexes.map((sql) =>
        run(sql).catch((idxErr) => {
          console.error('[DB Index Error]:', idxErr.message);
        })
      )
    ).then(() => resolveDbReady());
  });
});

module.exports = { db, run, get, all, dbReady };