import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'careerpilot.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    headline TEXT NOT NULL DEFAULT '',
    target_role TEXT NOT NULL DEFAULT 'Full-Stack Java Developer',
    experience_years INTEGER NOT NULL DEFAULT 0,
    skills_json TEXT NOT NULL DEFAULT '[]',
    education TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS resume_analyses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    file_name TEXT NOT NULL,
    target_role TEXT NOT NULL,
    extracted_text TEXT NOT NULL,
    overall_score INTEGER NOT NULL,
    extracted_skills_json TEXT NOT NULL,
    missing_skills_json TEXT NOT NULL,
    education_summary TEXT NOT NULL,
    experience_summary TEXT NOT NULL,
    strengths_json TEXT NOT NULL,
    improvements_json TEXT NOT NULL,
    ats_feedback TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS interview_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    job_role TEXT NOT NULL,
    category TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    skills_focus_json TEXT NOT NULL,
    overall_score INTEGER,
    status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    completed_at TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS interview_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    question_order INTEGER NOT NULL,
    category TEXT NOT NULL,
    question_text TEXT NOT NULL,
    expected_points_json TEXT NOT NULL,
    user_answer TEXT,
    ai_score INTEGER,
    ai_feedback TEXT,
    strengths_json TEXT,
    improvements_json TEXT,
    suggested_answer TEXT,
    answered_at TEXT,
    FOREIGN KEY (session_id) REFERENCES interview_sessions(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS career_recommendations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    current_skills_json TEXT NOT NULL,
    career_goal TEXT NOT NULL,
    recommended_roles_json TEXT NOT NULL,
    skill_gaps_json TEXT NOT NULL,
    technologies_to_learn_json TEXT NOT NULL,
    learning_roadmap_json TEXT NOT NULL,
    summary TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    activity_type TEXT NOT NULL,
    title TEXT NOT NULL,
    detail TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

export interface UserRow {
  id: number;
  full_name: string;
  email: string;
  password_hash: string;
  headline: string;
  target_role: string;
  experience_years: number;
  skills_json: string;
  education: string;
  bio: string;
  created_at: string;
  updated_at: string;
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function logUserActivity(
  userId: number,
  activityType: 'AUTH' | 'RESUME' | 'INTERVIEW' | 'CAREER' | 'PROFILE',
  title: string,
  detail: string
): void {
  const stmt = db.prepare(
    'INSERT INTO activity_logs (user_id, activity_type, title, detail) VALUES (?, ?, ?, ?)'
  );
  stmt.run(userId, activityType, title, detail);
}
