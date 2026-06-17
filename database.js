const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = path.join(__dirname, 'eduai_lms.db');
const db = new sqlite3.Database(DB_PATH);

// Enable WAL mode and foreign keys
db.serialize(() => {
  db.run('PRAGMA journal_mode=WAL');
  db.run('PRAGMA foreign_keys=ON');
});

// mysql2-compatible async interface
const pool = {
  query: (sql, params = []) => new Promise((resolve, reject) => {
    const upper = sql.trim().toUpperCase();
    if (upper.startsWith('SELECT') || upper.startsWith('WITH') || upper.startsWith('PRAGMA')) {
      db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve([rows || [], []]);
      });
    } else if (upper.startsWith('INSERT')) {
      db.run(sql, params, function(err) {
        if (err) return reject(err);
        resolve([{ insertId: this.lastID, affectedRows: this.changes }, []]);
      });
    } else {
      db.run(sql, params, function(err) {
        if (err) return reject(err);
        resolve([{ affectedRows: this.changes }, []]);
      });
    }
  }),
  getConnection: async () => ({ release: () => {} })
};

module.exports = pool;
module.exports.db = db;
module.exports.dbRaw = db;
