const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const dbPath = path.join(__dirname, 'kodbank.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Failed to connect to SQLite database', err);
  } else {
    console.log('Connected to SQLite database at', dbPath);
  }
});

db.serialize(() => {
  db.run(
    `CREATE TABLE IF NOT EXISTS koduser (
      uid TEXT PRIMARY KEY,
      uname TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      role TEXT NOT NULL,
      balance INTEGER NOT NULL DEFAULT 100000
    )`,
    (err) => {
      if (err) {
        console.error('Error creating koduser table', err);
      }
    }
  );

  db.run(
    `CREATE TABLE IF NOT EXISTS UserToken (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uname TEXT NOT NULL,
      token TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    (err) => {
      if (err) {
        console.error('Error creating UserToken table', err);
      }
    }
  );
});

module.exports = db;

