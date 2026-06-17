-- ═══════════════════════════════════════════════════════════
-- EduAI LMS — Database Setup Script
-- Run: sudo mysql < setup-db.sql
-- ═══════════════════════════════════════════════════════════

-- Create database
CREATE DATABASE IF NOT EXISTS eduai_lms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Create a dedicated user (avoids root permission issues)
CREATE USER IF NOT EXISTS 'eduai_admin'@'localhost' IDENTIFIED BY 'EduAI@2026';
GRANT ALL PRIVILEGES ON eduai_lms.* TO 'eduai_admin'@'localhost';
FLUSH PRIVILEGES;

USE eduai_lms;

-- ─────────────────────────────────────────
-- USERS TABLE (Students + Professors)
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('student', 'professor', 'admin') DEFAULT 'student',
  class_name VARCHAR(100),
  roll_no VARCHAR(30),
  subject VARCHAR(100),
  phone VARCHAR(15),
  avatar VARCHAR(10),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────
-- ATTENDANCE TABLE
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS attendance (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  class_name VARCHAR(100) NOT NULL,
  subject VARCHAR(100),
  date DATE NOT NULL,
  status ENUM('present', 'absent', 'late') DEFAULT 'present',
  marked_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ─────────────────────────────────────────
-- ANNOUNCEMENTS TABLE
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS announcements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  target ENUM('all', 'students', 'professors', 'parents') DEFAULT 'all',
  created_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────
-- FEES TABLE
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fees (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  status ENUM('paid', 'due', 'partial') DEFAULT 'due',
  month VARCHAR(20),
  year INT,
  paid_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ─────────────────────────────────────────
-- HOMEWORK TABLE
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS homework (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  class_name VARCHAR(100) NOT NULL,
  subject VARCHAR(100) NOT NULL,
  description TEXT,
  due_date DATE,
  submitted INT DEFAULT 0,
  total INT DEFAULT 0,
  created_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────
-- TESTS TABLE
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  class_name VARCHAR(100) NOT NULL,
  subject VARCHAR(100) NOT NULL,
  num_questions INT DEFAULT 0,
  duration INT DEFAULT 60,
  due_date DATE,
  status ENUM('draft', 'upcoming', 'ongoing', 'completed') DEFAULT 'upcoming',
  created_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────
-- NOTES TABLE
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  class_name VARCHAR(100) NOT NULL,
  subject VARCHAR(100) NOT NULL,
  file_type VARCHAR(10) DEFAULT 'PDF',
  file_size VARCHAR(20),
  file_url VARCHAR(500),
  uploaded_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────
-- CHAT MESSAGES TABLE
-- ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sender_id INT NOT NULL,
  receiver_id INT NOT NULL,
  message TEXT NOT NULL,
  read_status TINYINT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────
-- SEED DATA — Demo Users
-- ─────────────────────────────────────────
-- Password for all: "password123" (bcrypt hashed)
INSERT IGNORE INTO users (name, email, password, role, class_name, roll_no, subject, avatar) VALUES
('Arjun Kapoor',  'arjun@eduai.com',   '$2b$10$rIC9yFRQ0lbw6OzTOzr09.bnqz1UJPiE6jRw2XmNX0nU5xkYGxpnm', 'student',   'B.Tech CS 3rd Yr', 'CS301', NULL, 'AK'),
('Priya Sharma',  'priya@eduai.com',   '$2b$10$rIC9yFRQ0lbw6OzTOzr09.bnqz1UJPiE6jRw2XmNX0nU5xkYGxpnm', 'student',   'B.Tech CS 3rd Yr', 'CS302', NULL, 'PS'),
('Ravi Mishra',   'ravi@eduai.com',    '$2b$10$rIC9yFRQ0lbw6OzTOzr09.bnqz1UJPiE6jRw2XmNX0nU5xkYGxpnm', 'student',   'B.Tech IT 2nd Yr',  'IT201', NULL, 'RM'),
('Sneha Gupta',   'sneha@eduai.com',   '$2b$10$rIC9yFRQ0lbw6OzTOzr09.bnqz1UJPiE6jRw2XmNX0nU5xkYGxpnm', 'student',   'B.Tech ECE 1st Yr', 'EC101', NULL, 'SG'),
('Vikram Tiwari', 'vikram@eduai.com',  '$2b$10$rIC9yFRQ0lbw6OzTOzr09.bnqz1UJPiE6jRw2XmNX0nU5xkYGxpnm', 'student',   'M.Tech CS 1st Yr',  'MT101', NULL, 'VT'),
('Nisha Kumar',   'nisha@eduai.com',   '$2b$10$rIC9yFRQ0lbw6OzTOzr09.bnqz1UJPiE6jRw2XmNX0nU5xkYGxpnm', 'student',   'MBA 1st Yr',        'MB101', NULL, 'NK'),
('Sunita Jain',   'sunita@eduai.com',  '$2b$10$rIC9yFRQ0lbw6OzTOzr09.bnqz1UJPiE6jRw2XmNX0nU5xkYGxpnm', 'professor', NULL,                NULL,    'Mathematics', 'SJ'),
('Kabir Sheikh',  'kabir@eduai.com',   '$2b$10$rIC9yFRQ0lbw6OzTOzr09.bnqz1UJPiE6jRw2XmNX0nU5xkYGxpnm', 'professor', NULL,                NULL,    'Physics', 'KS'),
('Ramesh Verma',  'ramesh@eduai.com',  '$2b$10$rIC9yFRQ0lbw6OzTOzr09.bnqz1UJPiE6jRw2XmNX0nU5xkYGxpnm', 'professor', NULL,                NULL,    'Chemistry', 'RV'),
('Jasmeet Kaur',  'jasmeet@eduai.com', '$2b$10$rIC9yFRQ0lbw6OzTOzr09.bnqz1UJPiE6jRw2XmNX0nU5xkYGxpnm', 'professor', NULL,                NULL,    'English', 'JK'),
('Admin User',    'admin@eduai.com',   '$2b$10$rIC9yFRQ0lbw6OzTOzr09.bnqz1UJPiE6jRw2XmNX0nU5xkYGxpnm', 'admin',     NULL,                NULL,    NULL, 'AD');

-- Seed Announcements
INSERT IGNORE INTO announcements (title, body, target, created_by) VALUES
('📅 Exam Time Table Released', 'Annual exams begin 20 May. Download from portal.', 'all', 11),
('🎉 Holiday — Eid al-Fitr', 'College closed 21 April. Resumes 22 April.', 'all', 11);

-- Seed Fees
INSERT IGNORE INTO fees (student_id, amount, status, month, year) VALUES
(1, 12000, 'paid', 'April', 2026),
(2, 12000, 'paid', 'April', 2026),
(3, 12000, 'due',  'April', 2026),
(4, 14500, 'paid', 'April', 2026),
(5, 6000,  'partial', 'April', 2026);

-- Seed Homework
INSERT IGNORE INTO homework (title, class_name, subject, due_date, submitted, total, created_by) VALUES
('Mathematics — Exercise 5.3',   'B.Tech CS 3rd Yr', 'Mathematics', '2026-04-17', 38, 45, 7),
('English Essay — My Dream',     'B.Tech ECE 1st Yr','English',     '2026-04-16', 22, 38, 10),
('Physics Lab Report',           'B.Tech IT 2nd Yr', 'Physics',     '2026-04-15', 40, 40, 8),
('Chemistry Equations Practice', 'M.Tech CS 1st Yr', 'Chemistry',   '2026-04-19', 0,  35, 9);

-- Seed Tests
INSERT IGNORE INTO tests (title, class_name, subject, num_questions, duration, due_date, status, created_by) VALUES
('Mathematics Chapter 5 Quiz', 'B.Tech CS 3rd Yr', 'Mathematics', 30, 45, '2026-04-18', 'upcoming', 7),
('Physics Unit Test',          'B.Tech IT 2nd Yr', 'Physics',     25, 60, '2026-04-20', 'draft', 8),
('English Grammar Test',       'B.Tech ECE 1st Yr','English',     40, 90, '2026-04-10', 'completed', 10),
('Chemistry Mock Exam',        'M.Tech CS 1st Yr', 'Chemistry',   50, 120,'2026-04-25', 'upcoming', 9);

-- Seed Notes
INSERT IGNORE INTO notes (title, class_name, subject, file_type, file_size, uploaded_by) VALUES
('Mathematics Integration Notes',     'B.Tech CS 3rd Yr', 'Mathematics', 'PDF', '2.3 MB', 7),
('Physics Electromagnetic Waves',     'B.Tech IT 2nd Yr', 'Physics',     'PDF', '1.8 MB', 8),
('Chemistry Periodic Table Guide',    'M.Tech CS 1st Yr', 'Chemistry',   'PDF', '3.1 MB', 9),
('English Grammar Handbook',          'B.Tech ECE 1st Yr','English',     'PDF', '900 KB', 10);

SELECT 'EduAI LMS Database setup complete!' AS Status;
SELECT COUNT(*) AS total_users FROM users;
