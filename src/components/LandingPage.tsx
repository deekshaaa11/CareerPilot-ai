import { useState } from 'react';
import { ArrowRight, Compass, FileText, Layers, Mic } from 'lucide-react';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
}

const HERO_IMAGE = '/src/assets/images/hero_career_workspace_1796173343822.jpg';
const STUDIO_IMAGE = '/src/assets/images/feature_interview_studio_1796173343906.jpg';
const PORTRAIT_IMAGE = '/src/assets/images/avatar_candidate_portrait_1796173344318.jpg';

export function LandingPage({ onOpenAuth }: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [studioImgFailed, setStudioImgFailed] = useState(false);
  const [portraitImgFailed, setPortraitImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar: Strict 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            CareerPilot AI
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600"
          >
            <a
              href="#capabilities"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#workflow"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#architecture"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <a
              href="#outcomes"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Outcomes
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-[1280px] px-6 py-14 lg:py-20">
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
              <div className="flex flex-col justify-center lg:col-span-6">
                <p className="text-xs font-medium text-slate-500">
                  Career & Placement Preparation Platform
                </p>
                <h1
                  className="mt-4 font-bold tracking-tight text-slate-900 [text-wrap:balance]"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', lineHeight: 1.08 }}
                >
                  Structured preparation for technical hiring and placement.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
                  Upload PDF resumes for line-by-line skill extraction and ATS diagnostics,
                  practice technical and HR interviews with scored feedback, and build
                  sequenced learning roadmaps grounded in your target engineering role.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-5">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0"
                  >
                    Create Free Account
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="text-sm font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-slate-900 hover:decoration-slate-900 whitespace-nowrap shrink-0"
                  >
                    Open existing workspace
                  </button>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span>PDF Resume Parsing</span>
                  <span aria-hidden="true">·</span>
                  <span>Technical & Behavioral Coaching</span>
                  <span aria-hidden="true">·</span>
                  <span>JWT-Secured History</span>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative aspect-16/9 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 lg:h-full lg:aspect-auto lg:min-h-[380px]">
                  {!heroImgFailed ? (
                    <img
                      src={HERO_IMAGE}
                      alt="Modern software engineering study desk with laptop and printed resume folio"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full min-h-[340px] flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 p-8 text-center">
                      <Layers className="h-10 w-10 text-slate-500" />
                      <p className="mt-3 text-sm font-medium text-slate-700">
                        CareerPilot AI Placement Workspace
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Full-width 4-column core capabilities strip below Hero split */}
            <div
              id="capabilities"
              className="mt-14 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="bg-white p-6">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="font-mono text-xs font-medium tabular-nums">01.</span>
                  <FileText className="h-4 w-4 text-blue-700" />
                </div>
                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  PDF Resume Diagnostics
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Extracts text from uploaded PDFs, audits skills against your target role, and
                  identifies missing keywords and ATS formatting gaps.
                </p>
              </div>

              <div className="bg-white p-6">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="font-mono text-xs font-medium tabular-nums">02.</span>
                  <Mic className="h-4 w-4 text-blue-700" />
                </div>
                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  Technical & HR Interviews
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Generates role-calibrated questions by seniority and scores every submitted answer
                  with concrete reference solutions.
                </p>
              </div>

              <div className="bg-white p-6">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="font-mono text-xs font-medium tabular-nums">03.</span>
                  <Compass className="h-4 w-4 text-blue-700" />
                </div>
                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  Role & Skill-Gap Mapping
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Evaluates current competencies against market roles and orders high-priority
                  technologies into multi-phase study milestones.
                </p>
              </div>

              <div className="bg-white p-6">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="font-mono text-xs font-medium tabular-nums">04.</span>
                  <Layers className="h-4 w-4 text-blue-700" />
                </div>
                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  Longitudinal History
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Persists every resume evaluation, mock interview transcript, and career roadmap
                  so you can measure progress across iterations.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow & Interview Studio Section */}
        <section id="workflow" className="border-b border-slate-200 bg-slate-50">
          <div className="mx-auto max-w-[1280px] px-6 py-16 lg:py-20">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <div className="aspect-4/3 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-200">
                  {!studioImgFailed ? (
                    <img
                      src={STUDIO_IMAGE}
                      alt="Minimalist glass interview preparation room with wooden desk and laptop"
                      referrerPolicy="no-referrer"
                      onError={() => setStudioImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-slate-100 p-8 text-center">
                      <Mic className="h-10 w-10 text-slate-400" />
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7">
                <p className="text-xs font-medium text-slate-500">Preparation Workflow</p>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                  From raw resume draft to interview-ready execution.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-slate-600">
                  Every module connects to your persisted candidate profile so insights from your
                  latest PDF audit automatically inform your mock interview prompts and skill-gap
                  roadmap.
                </p>

                <div className="mt-8 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                  <div className="flex flex-col gap-1 p-5 sm:flex-row sm:items-baseline sm:gap-6">
                    <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums shrink-0">
                      01. Audit
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Upload PDF resume and target job title
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">
                        Text is extracted server-side and scored on technical coverage, measurable
                        impact, and ATS readability.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 p-5 sm:flex-row sm:items-baseline sm:gap-6">
                    <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums shrink-0">
                      02. Practice
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Complete scored Technical and HR mock sessions
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">
                        Answer tailored questions one by one and inspect expected rubric points,
                        weaknesses, and model reference responses.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 p-5 sm:flex-row sm:items-baseline sm:gap-6">
                    <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums shrink-0">
                      03. Roadmap
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Close missing skill gaps with phased milestones
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">
                        Receive ranked role matches, prioritized skill gaps, and weekly learning
                        milestones saved to your dashboard.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Full-Stack Architecture Section */}
        <section id="architecture" className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-[1280px] px-6 py-16 lg:py-20">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-slate-500">Full-Stack Architecture</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                Engineered with clean separation across client, API, and data layers.
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-6">
                <h3 className="text-base font-semibold text-slate-900">
                  React & Tailwind Workspace
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Modular SPA views for dashboard analytics, multipart PDF upload, interactive
                  question-by-question interview coaching, and career timeline planning.
                </p>
                <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 font-mono">
                  <span>React 19</span>
                  <span aria-hidden="true">·</span>
                  <span>TypeScript</span>
                  <span aria-hidden="true">·</span>
                  <span>Tailwind CSS v4</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-6">
                <h3 className="text-base font-semibold text-slate-900">
                  Java 21 Spring Boot & Live API
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Includes a complete Maven Spring Boot 3 backend (`backend/`) with Spring Security
                  JWT, JPA entities, MySQL schema, PDFBox parser, and Spring AI, alongside the live
                  Express + SQLite runtime powering this preview.
                </p>
                <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 font-mono">
                  <span>Java 21</span>
                  <span aria-hidden="true">·</span>
                  <span>Spring Boot</span>
                  <span aria-hidden="true">·</span>
                  <span>MySQL / SQLite</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-6">
                <h3 className="text-base font-semibold text-slate-900">
                  Server-Side Gemini AI
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  All AI prompts execute exclusively on the server using structured JSON schemas
                  with explicit error reporting when credentials are missing or rate-limited.
                </p>
                <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 font-mono">
                  <span>Gemini 4 Hydrogen</span>
                  <span aria-hidden="true">·</span>
                  <span>Structured JSON</span>
                  <span aria-hidden="true">·</span>
                  <span>JWT Auth</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Outcomes / Proof Section */}
        <section id="outcomes" className="bg-slate-900 text-white">
          <div className="mx-auto max-w-[1280px] px-6 py-16 lg:py-20">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <p className="text-xs font-medium text-slate-400">Placement Outcomes</p>
                <blockquote className="mt-4 text-xl font-medium leading-relaxed text-slate-100 sm:text-2xl">
                  “Before using CareerPilot AI, my Java backend resume lacked measurable system
                  throughput metrics and Spring Security keywords. Raising my resume audit score from
                  61 to 88 and completing six timed mock interviews helped me clear three backend
                  onsites in four weeks.”
                </blockquote>
                <div className="mt-6 flex items-center gap-4">
                  <div className="h-12 w-12 overflow-hidden rounded-full border border-slate-700 bg-slate-800 shrink-0">
                    {!portraitImgFailed ? (
                      <img
                        src={PORTRAIT_IMAGE}
                        alt="Portrait of Daniel Mercer, Backend Software Engineer"
                        referrerPolicy="no-referrer"
                        onError={() => setPortraitImgFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-slate-300">
                        DM
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">Daniel Mercer</div>
                    <div className="text-xs text-slate-400">
                      Backend Software Engineer · Placed in 2026 Spring Cohort
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-8">
                  <h3 className="text-lg font-semibold text-white">
                    Start your preparation ledger
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    Create a workspace account to upload your first PDF resume, run a tailored
                    interview drill, and save a custom engineering career roadmap.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                  >
                    Create Free Account
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-4 px-6 py-8 sm:flex-row sm:items-center">
          <div className="text-sm font-semibold text-slate-900">CareerPilot AI</div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-500">
            <a href="#capabilities" className="hover:text-slate-900">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-slate-900">
              Workflow
            </a>
            <a href="#architecture" className="hover:text-slate-900">
              Architecture
            </a>
            <span>© {new Date().getFullYear()} CareerPilot AI</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
