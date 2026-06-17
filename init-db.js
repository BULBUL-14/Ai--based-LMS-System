const { dbRaw: db } = require('./database');
const bcrypt = require('bcryptjs');

function run(sql, params = []) {
  return new Promise((res, rej) => db.run(sql, params, function(err) { err ? rej(err) : res(this); }));
}

function get(sql, params = []) {
  return new Promise((res, rej) => db.get(sql, params, (err, row) => err ? rej(err) : res(row)));
}

async function initDB() {
  await run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL, role TEXT DEFAULT 'student', class_name TEXT,
    roll_no TEXT, subject TEXT, phone TEXT, avatar TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await run(`CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL, class_name TEXT NOT NULL,
    subject TEXT, date TEXT NOT NULL, status TEXT DEFAULT 'present', marked_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(student_id, date, class_name),
    FOREIGN KEY(student_id) REFERENCES users(id) ON DELETE CASCADE
  )`);

  await run(`CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, body TEXT NOT NULL,
    target TEXT DEFAULT 'all', created_by INTEGER, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await run(`CREATE TABLE IF NOT EXISTS fees (
    id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL, amount REAL NOT NULL,
    status TEXT DEFAULT 'due', month TEXT, year INTEGER, paid_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(student_id) REFERENCES users(id) ON DELETE CASCADE
  )`);

  await run(`CREATE TABLE IF NOT EXISTS homework (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, class_name TEXT NOT NULL,
    subject TEXT NOT NULL, description TEXT, due_date TEXT, submitted INTEGER DEFAULT 0,
    total INTEGER DEFAULT 0, created_by INTEGER, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await run(`CREATE TABLE IF NOT EXISTS tests (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, class_name TEXT NOT NULL,
    subject TEXT NOT NULL, num_questions INTEGER DEFAULT 0, duration INTEGER DEFAULT 60,
    due_date TEXT, status TEXT DEFAULT 'upcoming', created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await run(`CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, class_name TEXT NOT NULL,
    subject TEXT NOT NULL, file_type TEXT DEFAULT 'PDF', file_size TEXT,
    file_url TEXT, uploaded_by INTEGER, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, sender_id INTEGER NOT NULL, receiver_id INTEGER NOT NULL,
    message TEXT NOT NULL, read_status INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Seed only if empty
  const row = await get('SELECT COUNT(*) as c FROM users');
  if (row && row.c > 0) { console.log('✅ DB ready (already seeded)'); return; }

  const hash = bcrypt.hashSync('password123', 10);
  const users = [
    ['Arjun Kapoor','arjun@eduai.com',hash,'student','B.Tech CS 3rd Yr','CS301',null,'AK'],
    ['Priya Sharma','priya@eduai.com',hash,'student','B.Tech CS 3rd Yr','CS302',null,'PS'],
    ['Ravi Mishra','ravi@eduai.com',hash,'student','B.Tech IT 2nd Yr','IT201',null,'RM'],
    ['Sneha Gupta','sneha@eduai.com',hash,'student','B.Tech ECE 1st Yr','EC101',null,'SG'],
    ['Vikram Tiwari','vikram@eduai.com',hash,'student','M.Tech CS 1st Yr','MT101',null,'VT'],
    ['Nisha Kumar','nisha@eduai.com',hash,'student','MBA 1st Yr','MB101',null,'NK'],
    ['Aman Rao','aman@eduai.com',hash,'student','B.Tech CS 3rd Yr','CS303',null,'AR'],
    ['Sunita Jain','sunita@eduai.com',hash,'professor',null,null,'Mathematics','SJ'],
    ['Kabir Sheikh','kabir@eduai.com',hash,'professor',null,null,'Physics','KS'],
    ['Ramesh Verma','ramesh@eduai.com',hash,'professor',null,null,'Chemistry','RV'],
    ['Jasmeet Kaur','jasmeet@eduai.com',hash,'professor',null,null,'English','JK'],
    ['Admin User','admin@eduai.com',hash,'admin',null,null,null,'AD'],
  ];
  for (const u of users) {
    await run('INSERT OR IGNORE INTO users (name,email,password,role,class_name,roll_no,subject,avatar) VALUES (?,?,?,?,?,?,?,?)', u);
  }

  const anns = [
    ['📅 Exam Time Table Released','Annual exams begin 20 May. Download from portal.','all',12],
    ['🎉 Holiday — Eid al-Fitr','College closed 21 April. Resumes 22 April.','all',12],
  ];
  for (const a of anns) await run('INSERT INTO announcements (title,body,target,created_by) VALUES (?,?,?,?)', a);

  const feesData = [[1,12000,'paid'],[2,12000,'paid'],[3,12000,'due'],[4,14500,'paid'],[5,6000,'partial'],[6,11000,'due'],[7,12000,'paid']];
  for (const f of feesData) await run('INSERT INTO fees (student_id,amount,status,month,year) VALUES (?,?,?,?,?)', [...f,'June',2026]);

  const hw = [
    ['Mathematics — Exercise 5.3','B.Tech CS 3rd Yr','Mathematics','2026-06-17',38,45,8],
    ['English Essay — My Dream','B.Tech ECE 1st Yr','English','2026-06-16',22,38,11],
    ['Physics Lab Report','B.Tech IT 2nd Yr','Physics','2026-06-15',40,40,9],
    ['Chemistry Equations Practice','M.Tech CS 1st Yr','Chemistry','2026-06-19',0,35,10],
  ];
  for (const h of hw) await run('INSERT INTO homework (title,class_name,subject,due_date,submitted,total,created_by) VALUES (?,?,?,?,?,?,?)', h);

  const tests = [
    ['Mathematics Chapter 5 Quiz','B.Tech CS 3rd Yr','Mathematics',30,45,'2026-06-18','upcoming',8],
    ['Physics Unit Test','B.Tech IT 2nd Yr','Physics',25,60,'2026-06-20','draft',9],
    ['English Grammar Test','B.Tech ECE 1st Yr','English',40,90,'2026-06-10','completed',11],
    ['Chemistry Mock Exam','M.Tech CS 1st Yr','Chemistry',50,120,'2026-06-25','upcoming',10],
  ];
  for (const t of tests) await run('INSERT INTO tests (title,class_name,subject,num_questions,duration,due_date,status,created_by) VALUES (?,?,?,?,?,?,?,?)', t);

  const notesData = [
    ['Mathematics Integration Notes','B.Tech CS 3rd Yr','Mathematics','PDF','2.3 MB',8],
    ['Physics Electromagnetic Waves','B.Tech IT 2nd Yr','Physics','PDF','1.8 MB',9],
    ['Chemistry Periodic Table Guide','M.Tech CS 1st Yr','Chemistry','PDF','3.1 MB',10],
    ['English Grammar Handbook','B.Tech ECE 1st Yr','English','PDF','900 KB',11],
  ];
  for (const n of notesData) await run('INSERT INTO notes (title,class_name,subject,file_type,file_size,uploaded_by) VALUES (?,?,?,?,?,?)', n);

  console.log('✅ Database initialized and seeded!');
}

module.exports = { initDB };
