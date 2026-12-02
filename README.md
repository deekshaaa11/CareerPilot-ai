# CareerPilot AI — Intelligent Career & Placement Preparation Platform

CareerPilot AI is a full-stack career readiness and technical placement preparation platform featuring JWT-authenticated accounts, PDF resume auditing, Technical & HR mock interview coaching, career role recommendations, and a progress dashboard.

## Repository Structure

```text
.
├── src/                        # React 19 + TypeScript + Tailwind CSS v4 frontend
├── server.ts & server/         # Express + Node SQLite + @google/genai live server (Port 3000)
├── backend/                    # Java 21 + Spring Boot 3 + MySQL + Spring Security JWT + Spring AI
│   ├── pom.xml
│   ├── .env.example
│   └── src/main/
│       ├── resources/
│       │   ├── application.properties.example
│       │   └── schema.sql
│       └── java/com/careerpilot/
│           ├── config/         # SecurityConfig, JwtService, JwtAuthenticationFilter
│           ├── controller/     # Auth, Profile, Dashboard, Resume, Interview, Career REST APIs
│           ├── dto/            # Validated Java 21 request records
│           ├── entity/         # JPA entities mapped to MySQL tables
│           ├── exception/      # GlobalExceptionHandler
│           ├── repository/     # Spring Data JPA repositories
│           └── service/        # CareerPilotService, PdfExtractorService (PDFBox), AiAnalysisService
├── index.html
├── package.json
└── .env.example
```

## Core Features

- **User Authentication & Profile Management**: Registration, login, salted password hashing (`scrypt` in Node / `BCrypt` in Spring Security), stateless JWT `Bearer` tokens, and editable candidate skills/target role profile.
- **AI Resume Analyzer**: Upload `.pdf` resumes (validated `%PDF-` signature, 5 MB limit, text extraction via `unpdf` / Apache PDFBox) or paste text to evaluate ATS score (`0–100`), extracted skills, missing skills, education/experience summaries, and improvement suggestions.
- **AI Interview Preparation**: Generate Technical, HR, or Mixed mock interviews calibrated by seniority, submit written answers, and receive AI-scored feedback, strengths, improvements, and reference answers.
- **AI Career Recommendations & Roadmaps**: Match candidate skills against realistic job roles, prioritize skill gaps (`HIGH`, `MEDIUM`, `LOW`), recommend technologies to learn, and generate a 4-phase learning roadmap.
- **Dashboard**: Real-time statistics, chronological score progression chart, recent resume/interview ledger, and activity log.

## Option A: Running the Live Full-Stack Preview (React + Express + SQLite + Gemini AI)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` or set `GEMINI_API_KEY` in environment/secrets):
   ```bash
   export GEMINI_API_KEY="your_gemini_api_key"
   ```
3. Start the full-stack server on port `3000`:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   npm start
   ```

## Option B: Running the Java 21 + Spring Boot + MySQL Backend

### Prerequisites
- Java 21 JDK
- Apache Maven 3.9+
- MySQL 8.0+

### 1. MySQL Database Setup
Create the database and tables using `backend/src/main/resources/schema.sql`:
```bash
mysql -u root -p < backend/src/main/resources/schema.sql
```

### 2. Configure Spring Boot Properties
```bash
cd backend
cp src/main/resources/application.properties.example src/main/resources/application.properties
cp .env.example .env
```
Set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET` (at least 32 characters), and `GEMINI_API_KEY`.

### 3. Build & Run Spring Boot API
```bash
cd backend
mvn clean spring-boot:run
```
The Spring Boot REST API runs on `http://localhost:8080`. Update the Vite dev proxy in `vite.config.ts` to point `/api` to `http://localhost:8080` when developing directly against the Java backend.

## REST API Endpoints

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server & AI key configuration status |
| `POST` | `/api/auth/register` | Public | Create candidate account & issue JWT |
| `POST` | `/api/auth/login` | Public | Authenticate & issue JWT |
| `GET` | `/api/profile` | Bearer | Fetch current user profile |
| `PUT` | `/api/profile` | Bearer | Update user profile & skills |
| `GET` | `/api/dashboard` | Bearer | Aggregate stats, history, and activity log |
| `POST` | `/api/resumes/analyze` | Bearer | Upload PDF or paste resume for AI audit |
| `GET` | `/api/resumes` | Bearer | List saved resume analyses |
| `DELETE` | `/api/resumes/:id` | Bearer | Delete resume analysis |
| `POST` | `/api/interviews/start` | Bearer | Generate tailored mock interview questions |
| `POST` | `/api/interviews/:sessionId/answer` | Bearer | Submit & score interview answer |
| `GET` | `/api/interviews` | Bearer | List interview sessions |
| `DELETE` | `/api/interviews/:sessionId` | Bearer | Delete interview session |
| `POST` | `/api/careers/recommend` | Bearer | Generate career roles & learning roadmap |
| `GET` | `/api/careers` | Bearer | List saved career roadmaps |
| `DELETE` | `/api/careers/:id` | Bearer | Delete career roadmap |
