export interface UserProfile {
  id: number;
  fullName: string;
  email: string;
  headline: string;
  targetRole: string;
  experienceYears: number;
  skills: string[];
  education: string;
  bio: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeAnalysis {
  id: number;
  fileName: string;
  targetRole: string;
  extractedText: string;
  overallScore: number;
  extractedSkills: string[];
  missingSkills: string[];
  educationSummary: string;
  experienceSummary: string;
  strengths: string[];
  improvements: string[];
  atsFeedback: string;
  createdAt: string;
}

export interface InterviewQuestion {
  id: number;
  sessionId: number;
  questionOrder: number;
  category: 'TECHNICAL' | 'HR' | string;
  questionText: string;
  expectedPoints: string[];
  userAnswer: string | null;
  aiScore: number | null;
  aiFeedback: string | null;
  strengths: string[];
  improvements: string[];
  suggestedAnswer: string | null;
  answeredAt: string | null;
}

export interface InterviewSession {
  id: number;
  jobRole: string;
  category: 'TECHNICAL' | 'HR' | 'MIXED' | string;
  difficulty: 'ENTRY' | 'MID' | 'SENIOR' | string;
  skillsFocus: string[];
  overallScore: number | null;
  status: 'IN_PROGRESS' | 'COMPLETED' | string;
  createdAt: string;
  completedAt: string | null;
  questions: InterviewQuestion[];
}

export interface RecommendedRole {
  title: string;
  matchScore: number;
  salaryRange: string;
  reasoning: string;
  requiredSkills: string[];
}

export interface SkillGap {
  skill: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  reason: string;
}

export interface TechnologyToLearn {
  name: string;
  category: string;
  reason: string;
  estimatedWeeks: number;
}

export interface RoadmapPhase {
  phase: string;
  duration: string;
  focus: string;
  milestones: string[];
  resources: string[];
}

export interface CareerRecommendation {
  id: number;
  currentSkills: string[];
  careerGoal: string;
  summary: string;
  recommendedRoles: RecommendedRole[];
  skillGaps: SkillGap[];
  technologiesToLearn: TechnologyToLearn[];
  learningRoadmap: RoadmapPhase[];
  createdAt: string;
}

export interface ActivityLog {
  id: number;
  activityType: 'AUTH' | 'RESUME' | 'INTERVIEW' | 'CAREER' | 'PROFILE' | string;
  title: string;
  detail: string;
  createdAt: string;
}

export interface DashboardData {
  stats: {
    totalResumes: number;
    avgResumeScore: number | null;
    totalInterviews: number;
    completedInterviews: number;
    avgInterviewScore: number | null;
    totalRoadmaps: number;
  };
  recentResumes: Array<{
    id: number;
    fileName: string;
    targetRole: string;
    overallScore: number;
    extractedSkills: string[];
    missingSkills: string[];
    createdAt: string;
  }>;
  recentInterviews: Array<{
    id: number;
    jobRole: string;
    category: string;
    difficulty: string;
    overallScore: number | null;
    status: string;
    createdAt: string;
    completedAt: string | null;
  }>;
  latestCareer: {
    id: number;
    careerGoal: string;
    recommendedRoles: RecommendedRole[];
    skillGaps: SkillGap[];
    createdAt: string;
  } | null;
  recentActivities: ActivityLog[];
}

export type WorkspaceTab =
  | 'overview'
  | 'resume'
  | 'interview'
  | 'career'
  | 'profile';
