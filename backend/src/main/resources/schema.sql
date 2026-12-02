CREATE DATABASE IF NOT EXISTS careerpilot_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE careerpilot_db;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  headline VARCHAR(160) NOT NULL DEFAULT '',
  target_role VARCHAR(120) NOT NULL DEFAULT 'Full-Stack Java Developer',
  experience_years INT NOT NULL DEFAULT 0,
  skills_json TEXT NOT NULL,
  education VARCHAR(300) NOT NULL DEFAULT '',
  bio TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS resume_analyses (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  file_name VARCHAR(160) NOT NULL,
  target_role VARCHAR(120) NOT NULL,
  extracted_text LONGTEXT NOT NULL,
  overall_score INT NOT NULL,
  extracted_skills_json TEXT NOT NULL,
  missing_skills_json TEXT NOT NULL,
  education_summary TEXT NOT NULL,
  experience_summary TEXT NOT NULL,
  strengths_json TEXT NOT NULL,
  improvements_json TEXT NOT NULL,
  ats_feedback TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_resume_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS interview_sessions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  job_role VARCHAR(120) NOT NULL,
  category VARCHAR(20) NOT NULL,
  difficulty VARCHAR(20) NOT NULL,
  skills_focus_json TEXT NOT NULL,
  overall_score INT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  CONSTRAINT fk_interview_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS interview_questions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  session_id BIGINT NOT NULL,
  question_order INT NOT NULL,
  category VARCHAR(20) NOT NULL,
  question_text TEXT NOT NULL,
  expected_points_json TEXT NOT NULL,
  user_answer LONGTEXT NULL,
  ai_score INT NULL,
  ai_feedback TEXT NULL,
  strengths_json TEXT NULL,
  improvements_json TEXT NULL,
  suggested_answer LONGTEXT NULL,
  answered_at TIMESTAMP NULL,
  CONSTRAINT fk_question_session FOREIGN KEY (session_id) REFERENCES interview_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS career_recommendations (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  current_skills_json TEXT NOT NULL,
  career_goal VARCHAR(200) NOT NULL,
  recommended_roles_json LONGTEXT NOT NULL,
  skill_gaps_json LONGTEXT NOT NULL,
  technologies_to_learn_json LONGTEXT NOT NULL,
  learning_roadmap_json LONGTEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_career_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS activity_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  activity_type VARCHAR(30) NOT NULL,
  title VARCHAR(160) NOT NULL,
  detail VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
