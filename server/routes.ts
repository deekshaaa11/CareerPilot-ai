import express, { type Response } from 'express';
import multer from 'multer';
import {
  AiServiceError,
  analyzeResumeWithAi,
  evaluateInterviewAnswerWithAi,
  extractPdfTextWithGeminiFallback,
  generateCareerRoadmapWithAi,
  generateInterviewQuestionsWithAi,
} from './ai.ts';
import {
  type AuthenticatedRequest,
  hashPassword,
  requireAuth,
  signToken,
  toSafeUser,
  verifyPassword,
} from './auth.ts';
import { db, logUserActivity, safeJsonParse, type UserRow } from './db.ts';
import { extractTextFromPdfBuffer, isValidPdfBuffer, PdfExtractionError } from './pdf.ts';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB limit
  },
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseId(raw: string | string[] | undefined): number | null {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (!val) return null;
  const num = Number(val);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function handleRouteError(err: unknown, res: Response): void {
  if (err instanceof AiServiceError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }
  if (err instanceof PdfExtractionError) {
    res.status(err.status).json({ error: err.message, code: 'PDF_ERROR' });
    return;
  }
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'PDF file exceeds the 5 MB upload limit.' });
      return;
    }
    res.status(400).json({ error: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : 'An unexpected server error occurred.';
  console.error('[API Error]', err);
  res.status(500).json({ error: message });
}

// Health check
router.get('/health', (_req, res) => {
  const key = process.env.GEMINI_API_KEY?.trim();
  res.json({
    ok: true,
    aiConfigured: Boolean(key && key !== 'MY_GEMINI_API_KEY'),
  });
});

// ---------------- AUTHENTICATION ----------------

router.post('/auth/register', (req, res) => {
  try {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const targetRole =
      typeof req.body?.targetRole === 'string' && req.body.targetRole.trim()
        ? req.body.targetRole.trim()
        : 'Full-Stack Java Developer';

    if (fullName.length < 2 || fullName.length > 100) {
      res.status(400).json({ error: 'Full name must be between 2 and 100 characters.' });
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as
      | { id: number }
      | undefined;
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const defaultSkills = JSON.stringify(['Java', 'Spring Boot', 'MySQL', 'React', 'REST APIs']);
    const insertResult = db
      .prepare(
        `INSERT INTO users (full_name, email, password_hash, target_role, skills_json)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(fullName, email, passwordHash, targetRole, defaultSkills);

    const newUserId = Number(insertResult.lastInsertRowid);
    const createdUser = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(newUserId) as unknown as UserRow;

    logUserActivity(
      newUserId,
      'AUTH',
      'Workspace account created',
      `Registered with target role ${targetRole}`
    );

    const token = signToken({ id: createdUser.id, email: createdUser.email });
    res.status(201).json({ token, user: toSafeUser(createdUser) });
  } catch (err) {
    handleRouteError(err, res);
  }
});

router.post('/auth/login', (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!EMAIL_REGEX.test(email) || !password) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }

    const userRow = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email) as UserRow | undefined;

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken({ id: userRow.id, email: userRow.email });
    res.json({ token, user: toSafeUser(userRow) });
  } catch (err) {
    handleRouteError(err, res);
  }
});

// ---------------- PROFILE ----------------

router.get('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

router.put('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.id;
    const fullName =
      typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : req.user!.fullName;
    const headline =
      typeof req.body?.headline === 'string' ? req.body.headline.trim().slice(0, 160) : req.user!.headline;
    const targetRole =
      typeof req.body?.targetRole === 'string' && req.body.targetRole.trim()
        ? req.body.targetRole.trim().slice(0, 120)
        : req.user!.targetRole;
    const experienceYearsRaw = Number(req.body?.experienceYears ?? req.user!.experienceYears);
    const experienceYears = Number.isFinite(experienceYearsRaw)
      ? Math.max(0, Math.min(50, Math.round(experienceYearsRaw)))
      : 0;
    const education =
      typeof req.body?.education === 'string' ? req.body.education.trim().slice(0, 300) : req.user!.education;
    const bio = typeof req.body?.bio === 'string' ? req.body.bio.trim().slice(0, 1000) : req.user!.bio;

    let skills: string[] = req.user!.skills;
    if (Array.isArray(req.body?.skills)) {
      skills = req.body.skills
        .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s: string) => s.trim().slice(0, 50))
        .slice(0, 40);
    }

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }

    db.prepare(
      `UPDATE users
       SET full_name = ?, headline = ?, target_role = ?, experience_years = ?,
           skills_json = ?, education = ?, bio = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      fullName,
      headline,
      targetRole,
      experienceYears,
      JSON.stringify(skills),
      education,
      bio,
      userId
    );

    const updated = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(userId) as unknown as UserRow;
    logUserActivity(userId, 'PROFILE', 'Profile updated', `Target role: ${targetRole}`);
    res.json({ user: toSafeUser(updated) });
  } catch (err) {
    handleRouteError(err, res);
  }
});

// ---------------- DASHBOARD ----------------

router.get('/dashboard', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.id;

    const resumeRows = db
      .prepare(
        `SELECT id, file_name, target_role, overall_score, extracted_skills_json, missing_skills_json, created_at
         FROM resume_analyses WHERE user_id = ? ORDER BY id DESC LIMIT 10`
      )
      .all(userId) as Array<{
      id: number;
      file_name: string;
      target_role: string;
      overall_score: number;
      extracted_skills_json: string;
      missing_skills_json: string;
      created_at: string;
    }>;

    const interviewRows = db
      .prepare(
        `SELECT id, job_role, category, difficulty, overall_score, status, created_at, completed_at
         FROM interview_sessions WHERE user_id = ? ORDER BY id DESC LIMIT 10`
      )
      .all(userId) as Array<{
      id: number;
      job_role: string;
      category: string;
      difficulty: string;
      overall_score: number | null;
      status: string;
      created_at: string;
      completed_at: string | null;
    }>;

    const careerRows = db
      .prepare(
        `SELECT id, career_goal, recommended_roles_json, skill_gaps_json, created_at
         FROM career_recommendations WHERE user_id = ? ORDER BY id DESC LIMIT 5`
      )
      .all(userId) as Array<{
      id: number;
      career_goal: string;
      recommended_roles_json: string;
      skill_gaps_json: string;
      created_at: string;
    }>;

    const activities = db
      .prepare(
        `SELECT id, activity_type, title, detail, created_at
         FROM activity_logs WHERE user_id = ? ORDER BY id DESC LIMIT 12`
      )
      .all(userId) as Array<{
      id: number;
      activity_type: string;
      title: string;
      detail: string;
      created_at: string;
    }>;

    const totalResumes = (
      db.prepare('SELECT COUNT(*) as cnt FROM resume_analyses WHERE user_id = ?').get(userId) as {
        cnt: number;
      }
    ).cnt;
    const totalInterviews = (
      db.prepare('SELECT COUNT(*) as cnt FROM interview_sessions WHERE user_id = ?').get(userId) as {
        cnt: number;
      }
    ).cnt;
    const completedInterviews = (
      db
        .prepare(
          "SELECT COUNT(*) as cnt FROM interview_sessions WHERE user_id = ? AND status = 'COMPLETED'"
        )
        .get(userId) as { cnt: number }
    ).cnt;
    const totalRoadmaps = (
      db
        .prepare('SELECT COUNT(*) as cnt FROM career_recommendations WHERE user_id = ?')
        .get(userId) as { cnt: number }
    ).cnt;

    const avgResumeScore =
      resumeRows.length > 0
        ? Math.round(resumeRows.reduce((acc, r) => acc + r.overall_score, 0) / resumeRows.length)
        : null;

    const scoredInterviews = interviewRows.filter((i) => typeof i.overall_score === 'number');
    const avgInterviewScore =
      scoredInterviews.length > 0
        ? Math.round(
            scoredInterviews.reduce((acc, i) => acc + (i.overall_score ?? 0), 0) /
              scoredInterviews.length
          )
        : null;

    const latestCareer = careerRows[0]
      ? {
          id: careerRows[0].id,
          careerGoal: careerRows[0].career_goal,
          recommendedRoles: safeJsonParse(careerRows[0].recommended_roles_json, []),
          skillGaps: safeJsonParse(careerRows[0].skill_gaps_json, []),
          createdAt: careerRows[0].created_at,
        }
      : null;

    res.json({
      stats: {
        totalResumes,
        avgResumeScore,
        totalInterviews,
        completedInterviews,
        avgInterviewScore,
        totalRoadmaps,
      },
      recentResumes: resumeRows.map((r) => ({
        id: r.id,
        fileName: r.file_name,
        targetRole: r.target_role,
        overallScore: r.overall_score,
        extractedSkills: safeJsonParse<string[]>(r.extracted_skills_json, []),
        missingSkills: safeJsonParse<string[]>(r.missing_skills_json, []),
        createdAt: r.created_at,
      })),
      recentInterviews: interviewRows.map((i) => ({
        id: i.id,
        jobRole: i.job_role,
        category: i.category,
        difficulty: i.difficulty,
        overallScore: i.overall_score,
        status: i.status,
        createdAt: i.created_at,
        completedAt: i.completed_at,
      })),
      latestCareer,
      recentActivities: activities.map((a) => ({
        id: a.id,
        activityType: a.activity_type,
        title: a.title,
        detail: a.detail,
        createdAt: a.created_at,
      })),
    });
  } catch (err) {
    handleRouteError(err, res);
  }
});

// ---------------- AI RESUME ANALYZER ----------------

function formatResumeRow(row: Record<string, unknown>) {
  return {
    id: row.id as number,
    fileName: row.file_name as string,
    targetRole: row.target_role as string,
    extractedText: row.extracted_text as string,
    overallScore: row.overall_score as number,
    extractedSkills: safeJsonParse<string[]>(row.extracted_skills_json as string, []),
    missingSkills: safeJsonParse<string[]>(row.missing_skills_json as string, []),
    educationSummary: row.education_summary as string,
    experienceSummary: row.experience_summary as string,
    strengths: safeJsonParse<string[]>(row.strengths_json as string, []),
    improvements: safeJsonParse<string[]>(row.improvements_json as string, []),
    atsFeedback: row.ats_feedback as string,
    createdAt: row.created_at as string,
  };
}

router.post(
  '/resumes/analyze',
  requireAuth,
  (req, res, next) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        handleRouteError(err, res);
        return;
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res) => {
    try {
      const user = req.user!;
      const targetRole =
        typeof req.body?.targetRole === 'string' && req.body.targetRole.trim()
          ? req.body.targetRole.trim().slice(0, 120)
          : user.targetRole;

      let fileName = 'pasted-resume.txt';
      let extractedText = '';

      if (req.file) {
        fileName = req.file.originalname.slice(0, 140) || 'resume.pdf';
        if (!isValidPdfBuffer(req.file.buffer)) {
          res.status(400).json({
            error: 'Invalid file format. Only valid PDF (.pdf) documents are supported.',
          });
          return;
        }
        extractedText = await extractTextFromPdfBuffer(req.file.buffer);
        if (extractedText.length < 40) {
          // Scanned PDF or image-based PDF fallback via Gemini multimodal
          extractedText = await extractPdfTextWithGeminiFallback(req.file.buffer);
        }
      } else if (typeof req.body?.resumeText === 'string') {
        extractedText = req.body.resumeText.trim();
        fileName =
          typeof req.body?.fileName === 'string' && req.body.fileName.trim()
            ? req.body.fileName.trim().slice(0, 140)
            : 'pasted-resume.txt';
      } else {
        res.status(400).json({
          error: 'Please upload a PDF resume or paste your resume content.',
        });
        return;
      }

      if (extractedText.length < 40) {
        res.status(422).json({
          error:
            'Could not extract enough readable text from this resume. Please upload a text-selectable PDF or paste your resume text.',
        });
        return;
      }

      const analysis = await analyzeResumeWithAi(extractedText, targetRole, user.skills);

      const result = db
        .prepare(
          `INSERT INTO resume_analyses (
            user_id, file_name, target_role, extracted_text, overall_score,
            extracted_skills_json, missing_skills_json, education_summary,
            experience_summary, strengths_json, improvements_json, ats_feedback
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          user.id,
          fileName,
          targetRole,
          extractedText,
          analysis.overallScore,
          JSON.stringify(analysis.extractedSkills),
          JSON.stringify(analysis.missingSkills),
          analysis.educationSummary,
          analysis.experienceSummary,
          JSON.stringify(analysis.strengths),
          JSON.stringify(analysis.improvements),
          analysis.atsFeedback
        );

      const createdRow = db
        .prepare('SELECT * FROM resume_analyses WHERE id = ?')
        .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

      logUserActivity(
        user.id,
        'RESUME',
        `Analyzed ${fileName}`,
        `Score ${analysis.overallScore}/100 for ${targetRole}`
      );

      res.status(201).json({ analysis: formatResumeRow(createdRow) });
    } catch (err) {
      handleRouteError(err, res);
    }
  }
);

router.get('/resumes', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const rows = db
      .prepare('SELECT * FROM resume_analyses WHERE user_id = ? ORDER BY id DESC')
      .all(req.user!.id) as Array<Record<string, unknown>>;
    res.json({ analyses: rows.map(formatResumeRow) });
  } catch (err) {
    handleRouteError(err, res);
  }
});

router.get('/resumes/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid resume analysis ID.' });
      return;
    }
    const row = db
      .prepare('SELECT * FROM resume_analyses WHERE id = ? AND user_id = ?')
      .get(id, req.user!.id) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Resume analysis not found.' });
      return;
    }
    res.json({ analysis: formatResumeRow(row) });
  } catch (err) {
    handleRouteError(err, res);
  }
});

router.delete('/resumes/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid resume analysis ID.' });
      return;
    }
    const info = db
      .prepare('DELETE FROM resume_analyses WHERE id = ? AND user_id = ?')
      .run(id, req.user!.id);

    if (info.changes === 0) {
      res.status(404).json({ error: 'Resume analysis not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    handleRouteError(err, res);
  }
});

// ---------------- AI INTERVIEW PREPARATION ----------------

function formatQuestionRow(row: Record<string, unknown>) {
  return {
    id: row.id as number,
    sessionId: row.session_id as number,
    questionOrder: row.question_order as number,
    category: row.category as string,
    questionText: row.question_text as string,
    expectedPoints: safeJsonParse<string[]>(row.expected_points_json as string, []),
    userAnswer: (row.user_answer as string | null) ?? null,
    aiScore: (row.ai_score as number | null) ?? null,
    aiFeedback: (row.ai_feedback as string | null) ?? null,
    strengths: safeJsonParse<string[]>(row.strengths_json as string | null, []),
    improvements: safeJsonParse<string[]>(row.improvements_json as string | null, []),
    suggestedAnswer: (row.suggested_answer as string | null) ?? null,
    answeredAt: (row.answered_at as string | null) ?? null,
  };
}

function getFullInterviewSession(sessionId: number, userId: number) {
  const sessionRow = db
    .prepare('SELECT * FROM interview_sessions WHERE id = ? AND user_id = ?')
    .get(sessionId, userId) as Record<string, unknown> | undefined;

  if (!sessionRow) return null;

  const questionRows = db
    .prepare('SELECT * FROM interview_questions WHERE session_id = ? ORDER BY question_order ASC')
    .all(sessionId) as Array<Record<string, unknown>>;

  return {
    id: sessionRow.id as number,
    jobRole: sessionRow.job_role as string,
    category: sessionRow.category as string,
    difficulty: sessionRow.difficulty as string,
    skillsFocus: safeJsonParse<string[]>(sessionRow.skills_focus_json as string, []),
    overallScore: (sessionRow.overall_score as number | null) ?? null,
    status: sessionRow.status as string,
    createdAt: sessionRow.created_at as string,
    completedAt: (sessionRow.completed_at as string | null) ?? null,
    questions: questionRows.map(formatQuestionRow),
  };
}

router.post('/interviews/start', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const jobRole =
      typeof req.body?.jobRole === 'string' && req.body.jobRole.trim()
        ? req.body.jobRole.trim().slice(0, 120)
        : user.targetRole;

    const categoryRaw = typeof req.body?.category === 'string' ? req.body.category.toUpperCase() : 'MIXED';
    const category: 'TECHNICAL' | 'HR' | 'MIXED' =
      categoryRaw === 'TECHNICAL' || categoryRaw === 'HR' ? categoryRaw : 'MIXED';

    const difficultyRaw =
      typeof req.body?.difficulty === 'string' ? req.body.difficulty.toUpperCase() : 'MID';
    const difficulty: 'ENTRY' | 'MID' | 'SENIOR' =
      difficultyRaw === 'ENTRY' || difficultyRaw === 'SENIOR' ? difficultyRaw : 'MID';

    const countRaw = Number(req.body?.questionCount ?? 4);
    const questionCount = Number.isFinite(countRaw) ? Math.max(2, Math.min(8, Math.round(countRaw))) : 4;

    const skills = Array.isArray(req.body?.skills)
      ? req.body.skills
          .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s: string) => s.trim())
      : user.skills;

    const generatedQuestions = await generateInterviewQuestionsWithAi(
      jobRole,
      category,
      difficulty,
      skills,
      questionCount
    );

    const sessionInsert = db
      .prepare(
        `INSERT INTO interview_sessions (user_id, job_role, category, difficulty, skills_focus_json)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(user.id, jobRole, category, difficulty, JSON.stringify(skills));

    const sessionId = Number(sessionInsert.lastInsertRowid);
    const insertQuestion = db.prepare(
      `INSERT INTO interview_questions (session_id, question_order, category, question_text, expected_points_json)
       VALUES (?, ?, ?, ?, ?)`
    );

    generatedQuestions.forEach((q, idx) => {
      insertQuestion.run(
        sessionId,
        idx + 1,
        q.category,
        q.questionText,
        JSON.stringify(q.expectedPoints)
      );
    });

    logUserActivity(
      user.id,
      'INTERVIEW',
      `Started ${category} interview`,
      `${jobRole} (${difficulty} · ${generatedQuestions.length} questions)`
    );

    const session = getFullInterviewSession(sessionId, user.id);
    res.status(201).json({ session });
  } catch (err) {
    handleRouteError(err, res);
  }
});

router.post('/interviews/:sessionId/answer', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.id;
    const sessionId = parseId(req.params.sessionId);
    const questionId = Number(req.body?.questionId);
    const userAnswer = typeof req.body?.answer === 'string' ? req.body.answer.trim() : '';

    if (!sessionId || !Number.isInteger(questionId) || questionId <= 0) {
      res.status(400).json({ error: 'Valid session ID and question ID are required.' });
      return;
    }
    if (userAnswer.length < 10) {
      res.status(400).json({ error: 'Please write a response of at least 10 characters before submitting.' });
      return;
    }

    const sessionRow = db
      .prepare('SELECT * FROM interview_sessions WHERE id = ? AND user_id = ?')
      .get(sessionId, userId) as Record<string, unknown> | undefined;
    if (!sessionRow) {
      res.status(404).json({ error: 'Interview session not found.' });
      return;
    }

    const questionRow = db
      .prepare('SELECT * FROM interview_questions WHERE id = ? AND session_id = ?')
      .get(questionId, sessionId) as Record<string, unknown> | undefined;
    if (!questionRow) {
      res.status(404).json({ error: 'Interview question not found in this session.' });
      return;
    }

    const expectedPoints = safeJsonParse<string[]>(questionRow.expected_points_json as string, []);
    const evaluation = await evaluateInterviewAnswerWithAi(
      sessionRow.job_role as string,
      questionRow.category as string,
      questionRow.question_text as string,
      expectedPoints,
      userAnswer
    );

    db.prepare(
      `UPDATE interview_questions
       SET user_answer = ?, ai_score = ?, ai_feedback = ?, strengths_json = ?,
           improvements_json = ?, suggested_answer = ?, answered_at = datetime('now')
       WHERE id = ?`
    ).run(
      userAnswer,
      evaluation.score,
      evaluation.feedback,
      JSON.stringify(evaluation.strengths),
      JSON.stringify(evaluation.improvements),
      evaluation.suggestedAnswer,
      questionId
    );

    const allQuestions = db
      .prepare('SELECT ai_score FROM interview_questions WHERE session_id = ?')
      .all(sessionId) as Array<{ ai_score: number | null }>;

    const answered = allQuestions.filter((q) => typeof q.ai_score === 'number');
    const overallScore =
      answered.length > 0
        ? Math.round(answered.reduce((sum, q) => sum + (q.ai_score ?? 0), 0) / answered.length)
        : null;
    const isCompleted = answered.length === allQuestions.length && allQuestions.length > 0;

    if (isCompleted) {
      db.prepare(
        `UPDATE interview_sessions
         SET overall_score = ?, status = 'COMPLETED', completed_at = datetime('now')
         WHERE id = ?`
      ).run(overallScore, sessionId);

      logUserActivity(
        userId,
        'INTERVIEW',
        `Completed ${sessionRow.job_role as string} interview`,
        `Final score: ${overallScore}/100`
      );
    } else {
      db.prepare('UPDATE interview_sessions SET overall_score = ? WHERE id = ?').run(
        overallScore,
        sessionId
      );
    }

    const session = getFullInterviewSession(sessionId, userId);
    res.json({ session });
  } catch (err) {
    handleRouteError(err, res);
  }
});

router.get('/interviews', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const rows = db
      .prepare('SELECT id FROM interview_sessions WHERE user_id = ? ORDER BY id DESC')
      .all(req.user!.id) as Array<{ id: number }>;

    const sessions = rows
      .map((r) => getFullInterviewSession(r.id, req.user!.id))
      .filter((s): s is NonNullable<typeof s> => s !== null);

    res.json({ sessions });
  } catch (err) {
    handleRouteError(err, res);
  }
});

router.get('/interviews/:sessionId', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const sessionId = parseId(req.params.sessionId);
    if (!sessionId) {
      res.status(400).json({ error: 'Invalid interview session ID.' });
      return;
    }
    const session = getFullInterviewSession(sessionId, req.user!.id);
    if (!session) {
      res.status(404).json({ error: 'Interview session not found.' });
      return;
    }
    res.json({ session });
  } catch (err) {
    handleRouteError(err, res);
  }
});

router.delete('/interviews/:sessionId', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const sessionId = parseId(req.params.sessionId);
    if (!sessionId) {
      res.status(400).json({ error: 'Invalid interview session ID.' });
      return;
    }
    const info = db
      .prepare('DELETE FROM interview_sessions WHERE id = ? AND user_id = ?')
      .run(sessionId, req.user!.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Interview session not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    handleRouteError(err, res);
  }
});

// ---------------- AI CAREER RECOMMENDATIONS ----------------

function formatCareerRow(row: Record<string, unknown>) {
  return {
    id: row.id as number,
    currentSkills: safeJsonParse<string[]>(row.current_skills_json as string, []),
    careerGoal: row.career_goal as string,
    summary: row.summary as string,
    recommendedRoles: safeJsonParse(row.recommended_roles_json as string, []),
    skillGaps: safeJsonParse(row.skill_gaps_json as string, []),
    technologiesToLearn: safeJsonParse(row.technologies_to_learn_json as string, []),
    learningRoadmap: safeJsonParse(row.learning_roadmap_json as string, []),
    createdAt: row.created_at as string,
  };
}

router.post('/careers/recommend', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const careerGoal =
      typeof req.body?.careerGoal === 'string' && req.body.careerGoal.trim()
        ? req.body.careerGoal.trim().slice(0, 200)
        : user.targetRole;

    const skills = Array.isArray(req.body?.skills)
      ? req.body.skills
          .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s: string) => s.trim())
      : user.skills;

    const latestResume = db
      .prepare(
        'SELECT target_role, overall_score, extracted_skills_json, missing_skills_json FROM resume_analyses WHERE user_id = ? ORDER BY id DESC LIMIT 1'
      )
      .get(user.id) as
      | {
          target_role: string;
          overall_score: number;
          extracted_skills_json: string;
          missing_skills_json: string;
        }
      | undefined;

    const latestResumeContext = latestResume
      ? `Latest resume scored ${latestResume.overall_score}/100 for ${latestResume.target_role}. Extracted skills: ${safeJsonParse<string[]>(latestResume.extracted_skills_json, []).join(', ')}. Identified missing skills: ${safeJsonParse<string[]>(latestResume.missing_skills_json, []).join(', ')}.`
      : undefined;

    const recommendation = await generateCareerRoadmapWithAi({
      skills,
      experienceYears: user.experienceYears,
      education: user.education,
      careerGoal,
      latestResumeContext,
    });

    const insert = db
      .prepare(
        `INSERT INTO career_recommendations (
          user_id, current_skills_json, career_goal, recommended_roles_json,
          skill_gaps_json, technologies_to_learn_json, learning_roadmap_json, summary
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        user.id,
        JSON.stringify(skills),
        careerGoal,
        JSON.stringify(recommendation.recommendedRoles),
        JSON.stringify(recommendation.skillGaps),
        JSON.stringify(recommendation.technologiesToLearn),
        JSON.stringify(recommendation.learningRoadmap),
        recommendation.summary
      );

    const created = db
      .prepare('SELECT * FROM career_recommendations WHERE id = ?')
      .get(Number(insert.lastInsertRowid)) as Record<string, unknown>;

    logUserActivity(
      user.id,
      'CAREER',
      'Generated career roadmap',
      `Goal: ${careerGoal} (${recommendation.recommendedRoles.length} matched roles)`
    );

    res.status(201).json({ recommendation: formatCareerRow(created) });
  } catch (err) {
    handleRouteError(err, res);
  }
});

router.get('/careers', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const rows = db
      .prepare('SELECT * FROM career_recommendations WHERE user_id = ? ORDER BY id DESC')
      .all(req.user!.id) as Array<Record<string, unknown>>;
    res.json({ recommendations: rows.map(formatCareerRow) });
  } catch (err) {
    handleRouteError(err, res);
  }
});

router.delete('/careers/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid recommendation ID.' });
      return;
    }
    const info = db
      .prepare('DELETE FROM career_recommendations WHERE id = ? AND user_id = ?')
      .run(id, req.user!.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Career recommendation not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    handleRouteError(err, res);
  }
});

export default router;
