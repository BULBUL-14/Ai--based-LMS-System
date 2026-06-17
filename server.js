const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
require('dotenv').config();

const db = require('./database');
const multer = require('multer');
const upload = multer({ dest: path.join(__dirname, 'uploads/') });
const app = express();

// Initialize SQLite DB, then start server
const { initDB } = require('./init-db');
initDB().catch(e => console.error('DB Init Error:', e.message));

const JWT_SECRET = process.env.JWT_SECRET || 'eduai_super_secret_key_2026';

// ─────────────────────────────────────────
// Middleware
// ─────────────────────────────────────────
app.use(cors({ origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE'], allowedHeaders: ['Content-Type', 'Authorization'] }));
app.use(express.json());
app.use(express.static(__dirname));

// ─────────────────────────────────────────
// Auth Middleware
// ─────────────────────────────────────────
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access denied. Please login.' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (e) {
    res.status(401).json({ error: 'Invalid or expired token. Please login again.' });
  }
}

// ─────────────────────────────────────────
// STATUS
// ─────────────────────────────────────────
app.get('/api/status', (req, res) => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  res.json({
    status: 'running',
    apiKeyConfigured: !!(apiKey && apiKey !== 'your_anthropic_api_key_here'),
    port: process.env.PORT || 5000,
    timestamp: new Date().toISOString()
  });
});

// ═══════════════════════════════════════════════════════════
// AUTH ROUTES
// ═══════════════════════════════════════════════════════════

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role, class_name, roll_no, subject, phone } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required.' });

    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) return res.status(409).json({ error: 'Email already registered.' });

    const hashed = await bcrypt.hash(password, 10);
    const avatar = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
    const [result] = await db.query(
      'INSERT INTO users (name, email, password, role, class_name, roll_no, subject, phone, avatar) VALUES (?,?,?,?,?,?,?,?,?)',
      [name, email, hashed, role || 'student', class_name || null, roll_no || null, subject || null, phone || null, avatar]
    );

    const token = jwt.sign({ id: result.insertId, name, email, role: role || 'student' }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ message: 'Registration successful!', token, user: { id: result.insertId, name, email, role: role || 'student', avatar } });
  } catch (err) {
    console.error('[Register Error]', err.message);
    res.status(500).json({ error: 'Server error. Please try again.' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) return res.status(404).json({ error: 'No account found with this email.' });

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Incorrect password.' });

    const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    res.json({
      message: 'Login successful!',
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, class_name: user.class_name, roll_no: user.roll_no, subject: user.subject, avatar: user.avatar }
    });
  } catch (err) {
    console.error('[Login Error]', err.message);
    res.status(500).json({ error: 'Server error. Please try again.' });
  }
});

// Get logged-in user profile
app.get('/api/auth/me', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, name, email, role, class_name, roll_no, subject, phone, avatar, created_at FROM users WHERE id = ?', [req.user.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'User not found.' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// USERS ROUTES
// ═══════════════════════════════════════════════════════════

// Get all users (admin/professor only)
app.get('/api/users', authMiddleware, async (req, res) => {
  try {
    const { role, class_name } = req.query;
    let query = 'SELECT id, name, email, role, class_name, roll_no, subject, phone, avatar, created_at FROM users WHERE 1=1';
    const params = [];
    if (role) { query += ' AND role = ?'; params.push(role); }
    if (class_name) { query += ' AND class_name = ?'; params.push(class_name); }
    query += ' ORDER BY created_at DESC';
    const [rows] = await db.query(query, params);
    res.json({ total: rows.length, users: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add a new user
app.post('/api/users', authMiddleware, async (req, res) => {
  try {
    const { name, email, password, role, class_name, roll_no, subject, phone } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password required.' });

    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) return res.status(409).json({ error: 'Email already exists.' });

    const hashed = await bcrypt.hash(password, 10);
    const avatar = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
    const [result] = await db.query(
      'INSERT INTO users (name, email, password, role, class_name, roll_no, subject, phone, avatar) VALUES (?,?,?,?,?,?,?,?,?)',
      [name, email, hashed, role || 'student', class_name || null, roll_no || null, subject || null, phone || null, avatar]
    );
    res.status(201).json({ message: 'User added successfully!', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update user
app.put('/api/users/:id', authMiddleware, async (req, res) => {
  try {
    const { name, email, role, class_name, roll_no, subject, phone } = req.body;
    await db.query(
      'UPDATE users SET name=?, email=?, role=?, class_name=?, roll_no=?, subject=?, phone=? WHERE id=?',
      [name, email, role, class_name || null, roll_no || null, subject || null, phone || null, req.params.id]
    );
    res.json({ message: 'User updated successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete user
app.delete('/api/users/:id', authMiddleware, async (req, res) => {
  try {
    await db.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ message: 'User deleted successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Dashboard Stats
app.get('/api/dashboard/stats', authMiddleware, async (req, res) => {
  try {
    const [[{ professors }]] = await db.query("SELECT COUNT(*) AS professors FROM users WHERE role='professor'");
    const [[{ students }]]   = await db.query("SELECT COUNT(*) AS students FROM users WHERE role='student'");
    const [[{ tests }]]      = await db.query("SELECT COUNT(*) AS tests FROM tests");
    const [[{ homework }]]   = await db.query("SELECT COUNT(*) AS homework FROM homework");

    // Average attendance from attendance table
    const [[attRow]] = await db.query("SELECT ROUND(AVG(status='present')*100, 0) AS avg_att FROM attendance");
    const avg_attendance = attRow.avg_att || 76;

    res.json({ professors, students, tests, homework, avg_attendance });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// ATTENDANCE ROUTES
// ═══════════════════════════════════════════════════════════
app.get('/api/attendance', authMiddleware, async (req, res) => {
  try {
    const { class_name, date, student_id } = req.query;
    let query = `SELECT a.*, u.name, u.roll_no, u.avatar FROM attendance a 
                 JOIN users u ON a.student_id = u.id WHERE 1=1`;
    const params = [];
    if (class_name) { query += ' AND a.class_name = ?'; params.push(class_name); }
    if (date)       { query += ' AND a.date = ?';       params.push(date); }
    if (student_id) { query += ' AND a.student_id = ?'; params.push(student_id); }
    query += ' ORDER BY a.date DESC, u.name ASC';
    const [rows] = await db.query(query, params);
    res.json({ total: rows.length, attendance: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mark / Save attendance
app.post('/api/attendance', authMiddleware, async (req, res) => {
  try {
    const { records } = req.body; // [{student_id, class_name, date, status}]
    if (!records || !Array.isArray(records)) return res.status(400).json({ error: 'records array required.' });

    for (const r of records) {
      await db.query(
        `INSERT OR REPLACE INTO attendance (student_id, class_name, subject, date, status, marked_by)
         VALUES (?,?,?,?,?,?)`,
        [r.student_id, r.class_name, r.subject || '', r.date, r.status || 'present', req.user.id]
      );
    }
    res.json({ message: `${records.length} attendance records saved.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get attendance percentage per class
app.get('/api/attendance/summary', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT class_name,
             COUNT(*) AS total,
             SUM(status='present') AS present,
             ROUND(SUM(status='present')/COUNT(*)*100, 0) AS percentage
      FROM attendance GROUP BY class_name ORDER BY class_name
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// ANNOUNCEMENTS ROUTES
// ═══════════════════════════════════════════════════════════
app.get('/api/announcements', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT a.*, u.name AS author FROM announcements a
      LEFT JOIN users u ON a.created_by = u.id
      ORDER BY a.created_at DESC LIMIT 20
    `);
    res.json({ total: rows.length, announcements: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/announcements', authMiddleware, async (req, res) => {
  try {
    const { title, body, target } = req.body;
    if (!title || !body) return res.status(400).json({ error: 'Title and body are required.' });
    const [result] = await db.query(
      'INSERT INTO announcements (title, body, target, created_by) VALUES (?,?,?,?)',
      [title, body, target || 'all', req.user.id]
    );
    res.status(201).json({ message: 'Announcement posted!', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/announcements/:id', authMiddleware, async (req, res) => {
  try {
    await db.query('DELETE FROM announcements WHERE id = ?', [req.params.id]);
    res.json({ message: 'Announcement deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// FEES ROUTES
// ═══════════════════════════════════════════════════════════
app.get('/api/fees', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT f.*, u.name, u.class_name, u.roll_no FROM fees f
      JOIN users u ON f.student_id = u.id ORDER BY f.created_at DESC
    `);
    const [[{ total_collected }]] = await db.query("SELECT SUM(amount) AS total_collected FROM fees WHERE status='paid'");
    const [[{ total_pending }]]   = await db.query("SELECT SUM(amount) AS total_pending FROM fees WHERE status IN ('due','partial')");
    res.json({ fees: rows, total_collected: total_collected || 0, total_pending: total_pending || 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/fees', authMiddleware, async (req, res) => {
  try {
    const { student_id, amount, status, month, year } = req.body;
    const [result] = await db.query(
      'INSERT INTO fees (student_id, amount, status, month, year) VALUES (?,?,?,?,?)',
      [student_id, amount, status || 'due', month, year || new Date().getFullYear()]
    );
    res.status(201).json({ message: 'Fee record added!', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/fees/:id', authMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    const paid_at = status === 'paid' ? new Date() : null;
    await db.query('UPDATE fees SET status=?, paid_at=? WHERE id=?', [status, paid_at, req.params.id]);
    res.json({ message: 'Fee status updated!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// HOMEWORK ROUTES
// ═══════════════════════════════════════════════════════════
app.get('/api/homework', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT h.*, u.name AS teacher_name FROM homework h
      LEFT JOIN users u ON h.created_by = u.id ORDER BY h.created_at DESC
    `);
    res.json({ total: rows.length, homework: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/homework', authMiddleware, async (req, res) => {
  try {
    const { title, class_name, subject, description, due_date, total } = req.body;
    const [result] = await db.query(
      'INSERT INTO homework (title, class_name, subject, description, due_date, total, created_by) VALUES (?,?,?,?,?,?,?)',
      [title, class_name, subject, description || '', due_date, total || 0, req.user.id]
    );
    res.status(201).json({ message: 'Homework added!', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/homework/:id', authMiddleware, async (req, res) => {
  try {
    await db.query('DELETE FROM homework WHERE id = ?', [req.params.id]);
    res.json({ message: 'Homework deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// TESTS ROUTES
// ═══════════════════════════════════════════════════════════
app.get('/api/tests', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT t.*, u.name AS teacher_name FROM tests t
      LEFT JOIN users u ON t.created_by = u.id ORDER BY t.created_at DESC
    `);
    res.json({ total: rows.length, tests: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tests', authMiddleware, async (req, res) => {
  try {
    const { title, class_name, subject, num_questions, duration, due_date, status } = req.body;
    const [result] = await db.query(
      'INSERT INTO tests (title, class_name, subject, num_questions, duration, due_date, status, created_by) VALUES (?,?,?,?,?,?,?,?)',
      [title, class_name, subject, num_questions || 0, duration || 60, due_date, status || 'upcoming', req.user.id]
    );
    res.status(201).json({ message: 'Test created!', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/tests/:id', authMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    await db.query('UPDATE tests SET status=? WHERE id=?', [status, req.params.id]);
    res.json({ message: 'Test updated!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/tests/:id', authMiddleware, async (req, res) => {
  try {
    await db.query('DELETE FROM tests WHERE id = ?', [req.params.id]);
    res.json({ message: 'Test deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// NOTES ROUTES
// ═══════════════════════════════════════════════════════════
app.get('/api/notes', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT n.*, u.name AS teacher_name FROM notes n
      LEFT JOIN users u ON n.uploaded_by = u.id ORDER BY n.created_at DESC
    `);
    res.json({ total: rows.length, notes: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/notes', authMiddleware, upload.single('file'), async (req, res) => {
  try {
    const { title, class_name, subject } = req.body;
    let file_url = null;
    let file_type = 'PDF';
    let file_size = 'N/A';
    
    if (req.file) {
      file_url = '/uploads/' + req.file.filename;
      file_type = req.file.originalname.split('.').pop().toUpperCase();
      file_size = (req.file.size / 1024 / 1024).toFixed(2) + ' MB';
    }

    const [result] = await db.query(
      'INSERT INTO notes (title, class_name, subject, file_type, file_size, file_url, uploaded_by) VALUES (?,?,?,?,?,?,?)',
      [title, class_name, subject, file_type, file_size, file_url, req.user.id]
    );
    res.status(201).json({ message: 'Note uploaded!', id: result.insertId, file_url });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/notes/:id', authMiddleware, async (req, res) => {
  try {
    await db.query('DELETE FROM notes WHERE id = ?', [req.params.id]);
    res.json({ message: 'Note deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// MESSAGES / CHAT ROUTES
// ═══════════════════════════════════════════════════════════
app.get('/api/messages/:partnerId', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT m.*, u.name AS sender_name, u.avatar AS sender_avatar FROM messages m
      JOIN users u ON m.sender_id = u.id
      WHERE (m.sender_id=? AND m.receiver_id=?) OR (m.sender_id=? AND m.receiver_id=?)
      ORDER BY m.created_at ASC
    `, [req.user.id, req.params.partnerId, req.params.partnerId, req.user.id]);
    res.json({ messages: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/messages', authMiddleware, async (req, res) => {
  try {
    const { receiver_id, message } = req.body;
    if (!receiver_id || !message) return res.status(400).json({ error: 'receiver_id and message required.' });
    const [result] = await db.query(
      'INSERT INTO messages (sender_id, receiver_id, message) VALUES (?,?,?)',
      [req.user.id, receiver_id, message]
    );
    res.status(201).json({ message: 'Message sent!', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get professors list for chat
app.get('/api/professors', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query("SELECT id, name, subject, avatar FROM users WHERE role='professor'");
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// AI PROXY — Anthropic Claude
// ═══════════════════════════════════════════════════════════
app.post('/api/ai', async (req, res) => {
  try {
    const { system, userMsg, model, max_tokens } = req.body;
    if (!userMsg?.trim()) return res.status(400).json({ error: 'userMsg is required.' });

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey || apiKey === 'your_anthropic_api_key_here') {
      return res.status(500).json({ error: '⚠️ Anthropic API key not set in .env file.' });
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: model || 'claude-3-haiku-20240307',
        max_tokens: max_tokens || 1000,
        system: system || 'You are a helpful AI assistant.',
        messages: [{ role: 'user', content: userMsg }]
      })
    });

    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({ error: data.error?.message || 'API failed' });
    console.log(`[AI] OK — ${data.usage?.output_tokens || '?'} tokens`);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────
// Serve login.html for /login
// ─────────────────────────────────────────
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'login.html')));

// Fallback
app.get('/{*splat}', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ─────────────────────────────────────────
// Start Server
// ─────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║        BIST College LMS — Backend            ║');
  console.log('╠══════════════════════════════════════════════╣');
  console.log(`║  🌐  http://localhost:${PORT}                   ║`);
  console.log('║  📋  /api/auth, /api/users, /api/attendance  ║');
  console.log('║      /api/fees, /api/homework, /api/tests    ║');
  console.log('║      /api/notes, /api/messages, /api/ai      ║');
  console.log('╚══════════════════════════════════════════════╝');
  console.log('');
});
