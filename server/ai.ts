import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type GenerateContentConfig,
  type GenerateContentResponse,
} from '@google/genai';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

export class AiServiceError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 502, code = 'AI_SERVICE_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AiServiceError(
      'Gemini AI API key is not configured. Set GEMINI_API_KEY in Settings > Secrets to run AI analysis.',
      503,
      'AI_API_KEY_MISSING'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isQuotaError(msg: string): boolean {
  return msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429');
}

function isAuthOrBadRequestError(msg: string): boolean {
  return (
    msg.includes('API_KEY_INVALID') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('400') ||
    msg.includes('401') ||
    msg.includes('403')
  );
}

function extractRetrySeconds(msg: string): number | null {
  const match = msg.match(/retry in\s+([0-9.]+)s/i);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) ? val : null;
}

async function callSingleModel(
  ai: GoogleGenAI,
  model: string,
  contents: unknown,
  config?: GenerateContentConfig
): Promise<GenerateContentResponse> {
  const resolvedConfig: GenerateContentConfig | undefined = config
    ? {
        ...config,
        thinkingConfig: {
          thinkingLevel:
            model === FALLBACK_MODEL ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
        },
      }
    : undefined;

  return ai.models.generateContent({
    model,
    contents: contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
    config: resolvedConfig,
  });
}

async function generateWithFallback(
  ai: GoogleGenAI,
  contents: unknown,
  config?: GenerateContentConfig
): Promise<GenerateContentResponse> {
  const modelsToTry = [PRIMARY_MODEL, FALLBACK_MODEL];
  let lastError: unknown;

  for (const model of modelsToTry) {
    try {
      return await callSingleModel(ai, model, contents, config);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);

      if (isAuthOrBadRequestError(msg)) {
        break;
      }

      if (isQuotaError(msg)) {
        const retrySec = extractRetrySeconds(msg);
        if (model === PRIMARY_MODEL) {
          console.warn(
            `[AI] Primary model ${PRIMARY_MODEL} hit quota/rate limit; switching to ${FALLBACK_MODEL}.`
          );
          continue;
        }
        if (retrySec !== null && retrySec > 0 && retrySec <= 4) {
          await new Promise((resolve) => setTimeout(resolve, Math.ceil(retrySec * 1000) + 250));
          try {
            return await callSingleModel(ai, model, contents, config);
          } catch (retryErr) {
            lastError = retryErr;
          }
        }
        continue;
      }

      // Transient 5xx/network error: brief backoff and retry same model once
      await new Promise((resolve) => setTimeout(resolve, 450));
      try {
        return await callSingleModel(ai, model, contents, config);
      } catch (retryErr) {
        lastError = retryErr;
      }
    }
  }

  const message = lastError instanceof Error ? lastError.message : String(lastError);
  if (message.includes('API_KEY_INVALID') || message.includes('401')) {
    throw new AiServiceError(
      'The configured GEMINI_API_KEY was rejected by the AI provider. Please verify your API key in Settings > Secrets.',
      401,
      'AI_KEY_INVALID'
    );
  }
  if (message.includes('PERMISSION_DENIED') || message.includes('403')) {
    throw new AiServiceError(
      'Permission denied by the Gemini AI API. Please check your API key permissions in Settings > Secrets.',
      403,
      'AI_PERMISSION_DENIED'
    );
  }
  if (isQuotaError(message)) {
    const retrySec = extractRetrySeconds(message);
    const waitHint =
      retrySec !== null
        ? ` Please wait ~${Math.ceil(retrySec)} seconds before trying again, or select a billing-enabled API key in Settings > Secrets.`
        : ' Please wait briefly and try again, or select a billing-enabled API key in Settings > Secrets.';
    throw new AiServiceError(
      `Gemini API rate/quota limit reached.${waitHint}`,
      429,
      'AI_QUOTA_EXCEEDED'
    );
  }
  throw new AiServiceError(`AI generation failed: ${message}`, 502, 'AI_UPSTREAM_ERROR');
}

export async function extractPdfTextWithGeminiFallback(pdfBuffer: Buffer): Promise<string> {
  const ai = getAiClient();
  const base64Pdf = pdfBuffer.toString('base64');
  const response = await generateWithFallback(ai, {
    parts: [
      {
        inlineData: {
          mimeType: 'application/pdf',
          data: base64Pdf,
        },
      },
      {
        text: 'Extract all readable text from this resume PDF verbatim, preserving headings, skills, education, and work experience bullets. Return plain text only.',
      },
    ],
  });
  return (response.text ?? '').trim();
}

export interface ResumeAnalysisResult {
  overallScore: number;
  extractedSkills: string[];
  missingSkills: string[];
  educationSummary: string;
  experienceSummary: string;
  strengths: string[];
  improvements: string[];
  atsFeedback: string;
}

export async function analyzeResumeWithAi(
  resumeText: string,
  targetRole: string,
  profileSkills: string[]
): Promise<ResumeAnalysisResult> {
  const ai = getAiClient();
  const truncatedText = resumeText.slice(0, 24000);

  const response = await generateWithFallback(
    ai,
    [
      `Target Job Role: ${targetRole}`,
      `Candidate Profile Skills (if provided): ${profileSkills.join(', ') || 'None specified'}`,
      '',
      'Resume Content:',
      truncatedText,
    ].join('\n'),
    {
      systemInstruction:
        'You are a senior technical recruiter and ATS specialist evaluating engineering resumes. Analyze the resume strictly based on its actual content relative to the target role. Return an objective score from 0 to 100, concrete extracted skills, realistic missing skills for the target role, concise summaries of education and experience, actionable strengths, specific improvement recommendations, and ATS formatting/keyword advice.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallScore: {
            type: Type.INTEGER,
            description: 'Resume readiness score from 0 to 100 for the target role.',
          },
          extractedSkills: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Technical and domain skills explicitly found in the resume.',
          },
          missingSkills: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Important skills expected for the target role that are absent or weak.',
          },
          educationSummary: {
            type: Type.STRING,
            description: 'Concise 1-2 sentence summary of educational background.',
          },
          experienceSummary: {
            type: Type.STRING,
            description: 'Concise 2-3 sentence summary of projects and work experience.',
          },
          strengths: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3 to 5 specific strengths observed in the resume.',
          },
          improvements: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '4 to 6 actionable improvements with concrete rewrite guidance.',
          },
          atsFeedback: {
            type: Type.STRING,
            description: 'Detailed paragraph assessing ATS compatibility, impact metrics, and action verbs.',
          },
        },
        required: [
          'overallScore',
          'extractedSkills',
          'missingSkills',
          'educationSummary',
          'experienceSummary',
          'strengths',
          'improvements',
          'atsFeedback',
        ],
      },
    }
  );

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new AiServiceError('AI returned an empty resume analysis response.');
  }

  const parsed = JSON.parse(rawJson) as ResumeAnalysisResult;
  return {
    overallScore: Math.max(0, Math.min(100, Math.round(Number(parsed.overallScore) || 0))),
    extractedSkills: Array.isArray(parsed.extractedSkills) ? parsed.extractedSkills : [],
    missingSkills: Array.isArray(parsed.missingSkills) ? parsed.missingSkills : [],
    educationSummary: parsed.educationSummary || 'No formal education details detected.',
    experienceSummary: parsed.experienceSummary || 'No project or work experience details detected.',
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
    improvements: Array.isArray(parsed.improvements) ? parsed.improvements : [],
    atsFeedback: parsed.atsFeedback || '',
  };
}

export interface GeneratedInterviewQuestion {
  category: 'TECHNICAL' | 'HR';
  questionText: string;
  expectedPoints: string[];
}

export async function generateInterviewQuestionsWithAi(
  jobRole: string,
  category: 'TECHNICAL' | 'HR' | 'MIXED',
  difficulty: 'ENTRY' | 'MID' | 'SENIOR',
  skills: string[],
  count: number
): Promise<GeneratedInterviewQuestion[]> {
  const ai = getAiClient();
  const safeCount = Math.max(2, Math.min(8, count));

  const response = await generateWithFallback(
    ai,
    [
      `Target Role: ${jobRole}`,
      `Interview Category: ${category}`,
      `Difficulty Level: ${difficulty}`,
      `Key Skills: ${skills.join(', ') || 'General Software Engineering'}`,
      `Number of Questions: ${safeCount}`,
    ].join('\n'),
    {
      systemInstruction:
        'You are an experienced engineering hiring manager. Generate realistic, role-specific interview questions. When category is MIXED, include both TECHNICAL and HR behavioral questions. For each question, list 3 to 4 key evaluation points a strong candidate answer should cover.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            category: {
              type: Type.STRING,
              description: 'Either TECHNICAL or HR.',
            },
            questionText: {
              type: Type.STRING,
              description: 'Clear, realistic interview question.',
            },
            expectedPoints: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Key points expected in a strong answer.',
            },
          },
          required: ['category', 'questionText', 'expectedPoints'],
        },
      },
    }
  );

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new AiServiceError('AI returned an empty interview question list.');
  }
  const parsed = JSON.parse(rawJson) as Array<{
    category: string;
    questionText: string;
    expectedPoints: string[];
  }>;

  return parsed.slice(0, safeCount).map((q) => ({
    category: q.category?.toUpperCase() === 'HR' ? 'HR' : 'TECHNICAL',
    questionText: q.questionText,
    expectedPoints: Array.isArray(q.expectedPoints) ? q.expectedPoints : [],
  }));
}

export interface InterviewEvaluationResult {
  score: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
  suggestedAnswer: string;
}

export async function evaluateInterviewAnswerWithAi(
  jobRole: string,
  category: string,
  questionText: string,
  expectedPoints: string[],
  userAnswer: string
): Promise<InterviewEvaluationResult> {
  const ai = getAiClient();

  const response = await generateWithFallback(
    ai,
    [
      `Target Role: ${jobRole}`,
      `Category: ${category}`,
      `Question: ${questionText}`,
      `Expected Key Points: ${expectedPoints.join('; ')}`,
      '',
      `Candidate Answer: ${userAnswer}`,
    ].join('\n'),
    {
      systemInstruction:
        'You are an objective technical and behavioral interviewer. Evaluate the candidate answer fairly and rigorously on accuracy, depth, clarity, and structure (such as STAR for HR questions). Provide a score from 0 to 100, constructive feedback, specific strengths, concrete areas to improve, and a concise model reference answer.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: {
            type: Type.INTEGER,
            description: 'Score from 0 to 100.',
          },
          feedback: {
            type: Type.STRING,
            description: 'Direct, actionable assessment of the answer.',
          },
          strengths: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          improvements: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          suggestedAnswer: {
            type: Type.STRING,
            description: 'A high-scoring example answer tailored to the question.',
          },
        },
        required: ['score', 'feedback', 'strengths', 'improvements', 'suggestedAnswer'],
      },
    }
  );

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new AiServiceError('AI returned an empty answer evaluation.');
  }
  const parsed = JSON.parse(rawJson) as InterviewEvaluationResult;
  return {
    score: Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0))),
    feedback: parsed.feedback || '',
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
    improvements: Array.isArray(parsed.improvements) ? parsed.improvements : [],
    suggestedAnswer: parsed.suggestedAnswer || '',
  };
}

export interface CareerRoadmapResult {
  summary: string;
  recommendedRoles: Array<{
    title: string;
    matchScore: number;
    salaryRange: string;
    reasoning: string;
    requiredSkills: string[];
  }>;
  skillGaps: Array<{
    skill: string;
    priority: 'HIGH' | 'MEDIUM' | 'LOW';
    reason: string;
  }>;
  technologiesToLearn: Array<{
    name: string;
    category: string;
    reason: string;
    estimatedWeeks: number;
  }>;
  learningRoadmap: Array<{
    phase: string;
    duration: string;
    focus: string;
    milestones: string[];
    resources: string[];
  }>;
}

export async function generateCareerRoadmapWithAi(params: {
  skills: string[];
  experienceYears: number;
  education: string;
  careerGoal: string;
  latestResumeContext?: string;
}): Promise<CareerRoadmapResult> {
  const ai = getAiClient();

  const response = await generateWithFallback(
    ai,
    [
      `Current Skills: ${params.skills.join(', ') || 'Entry-level / foundational programming'}`,
      `Years of Experience: ${params.experienceYears}`,
      `Education: ${params.education || 'Not specified'}`,
      `Career Goal: ${params.careerGoal}`,
      params.latestResumeContext
        ? `Recent Resume Context: ${params.latestResumeContext}`
        : '',
    ]
      .filter(Boolean)
      .join('\n'),
    {
      systemInstruction:
        'You are a principal engineering career advisor. Based on the candidate profile, skills, experience, and goal, return concise JSON with 3 realistic job roles with match scores (0-100), 3 prioritized skill gaps (HIGH, MEDIUM, LOW), 4 technologies to learn, and a 4-phase learning roadmap with actionable milestones and study topics. Keep each description to 1-2 crisp sentences.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description: 'Executive summary of career positioning and strategic direction.',
          },
          recommendedRoles: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                matchScore: { type: Type.INTEGER },
                salaryRange: { type: Type.STRING },
                reasoning: { type: Type.STRING },
                requiredSkills: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['title', 'matchScore', 'salaryRange', 'reasoning', 'requiredSkills'],
            },
          },
          skillGaps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                skill: { type: Type.STRING },
                priority: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ['skill', 'priority', 'reason'],
            },
          },
          technologiesToLearn: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                category: { type: Type.STRING },
                reason: { type: Type.STRING },
                estimatedWeeks: { type: Type.INTEGER },
              },
              required: ['name', 'category', 'reason', 'estimatedWeeks'],
            },
          },
          learningRoadmap: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                phase: { type: Type.STRING },
                duration: { type: Type.STRING },
                focus: { type: Type.STRING },
                milestones: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                resources: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['phase', 'duration', 'focus', 'milestones', 'resources'],
            },
          },
        },
        required: [
          'summary',
          'recommendedRoles',
          'skillGaps',
          'technologiesToLearn',
          'learningRoadmap',
        ],
      },
    }
  );

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new AiServiceError('AI returned an empty career recommendation.');
  }
  const parsed = JSON.parse(rawJson) as CareerRoadmapResult;
  const recommendedRoles = Array.isArray(parsed.recommendedRoles)
    ? parsed.recommendedRoles.map((r) => ({
        ...r,
        matchScore: Math.max(0, Math.min(100, Math.round(Number(r.matchScore) || 0))),
        requiredSkills: Array.isArray(r.requiredSkills) ? r.requiredSkills : [],
      }))
    : [];
  const learningRoadmap = Array.isArray(parsed.learningRoadmap) ? parsed.learningRoadmap : [];

  if (recommendedRoles.length === 0 || learningRoadmap.length === 0) {
    throw new AiServiceError(
      'AI returned an incomplete career roadmap. Please try again.',
      502,
      'AI_INCOMPLETE_RESPONSE'
    );
  }

  return {
    summary: parsed.summary || '',
    recommendedRoles,
    skillGaps: Array.isArray(parsed.skillGaps)
      ? parsed.skillGaps.map((g) => ({
          ...g,
          priority:
            g.priority === 'HIGH' || g.priority === 'LOW' ? g.priority : 'MEDIUM',
        }))
      : [],
    technologiesToLearn: Array.isArray(parsed.technologiesToLearn)
      ? parsed.technologiesToLearn
      : [],
    learningRoadmap,
  };
}
