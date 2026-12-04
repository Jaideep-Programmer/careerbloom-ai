import React from 'react';
import {
  ArrowRight,
  Compass,
  FileText,
  Layers,
  Moon,
  Radar,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Wrench,
} from 'lucide-react';
import { SAMPLE_PERSONAS } from '../shared/catalog.ts';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { AccountMenu } from './AccountMenu.tsx';
import { ResilientImage } from './Charts.tsx';

export function LandingPage() {
  const { setActiveModule, loadPersona, samplePersonaBlocked, theme, toggleTheme, state } = useWorkspace();

  return (
    <div className="min-h-screen bg-[#FFFDF6] dark:bg-[#0F0F0F] text-[#1F2A22] dark:text-[#F8F5EE]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-[var(--cb-border)] bg-[#FFFDF6]/95 dark:bg-[#0F0F0F]/95 sticky top-0 z-30 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-semibold tracking-tight text-[#1F2A22] dark:text-[#F8F5EE] whitespace-nowrap shrink-0"
          >
            CareerBloom AI
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#526257] dark:text-[#B8B09C]"
          >
            <a
              href="#modules"
              className="hover:text-[#2F6B4F] dark:hover:text-[#F3D27A] transition-colors whitespace-nowrap shrink-0"
            >
              Modules
            </a>
            <a
              href="#innovations"
              className="hover:text-[#2F6B4F] dark:hover:text-[#F3D27A] transition-colors whitespace-nowrap shrink-0"
            >
              Innovations
            </a>
            <a
              href="#personas"
              className="hover:text-[#2F6B4F] dark:hover:text-[#F3D27A] transition-colors whitespace-nowrap shrink-0"
            >
              Personas
            </a>
            <a
              href="#privacy"
              className="hover:text-[#2F6B4F] dark:hover:text-[#F3D27A] transition-colors whitespace-nowrap shrink-0"
            >
              Privacy
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <AccountMenu compact />
            <button
              type="button"
              onClick={() =>
                setActiveModule(state.profile.onboardingCompleted ? 'dashboard' : 'discover')
              }
              className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#2F6B4F] hover:bg-[#24543D] text-[#FFFDF6] dark:bg-[#D4AF37] dark:hover:bg-[#E2C156] dark:text-[#0F0F0F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Workspace
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split Section */}
        <section className="max-w-7xl mx-auto px-6 pt-12 pb-10 lg:pt-16 lg:pb-14">
          <div className="grid lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between py-2 space-y-8">
              <div className="space-y-5">
                <p className="text-sm font-medium text-[#2F6B4F] dark:text-[#D4AF37]">
                  Career Operating System · Class 10 to Final-Year Placements
                </p>
                <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.08] tracking-tight text-[#1F2A22] dark:text-[#F8F5EE]">
                  Discover your potential. Engineer your future.
                </h1>
                <p className="text-base sm:text-lg text-[#526257] dark:text-[#B8B09C] max-w-2xl leading-relaxed">
                  CareerBloom AI replaces scattered advice and generic roadmaps with transparent skill
                  diagnostics, exam-aware schedules, verifiable project blueprints, and a multilingual
                  career companion grounded in your real progress.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveModule('discover')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#2F6B4F] hover:bg-[#24543D] text-[#FFFDF6] dark:bg-[#D4AF37] dark:hover:bg-[#E2C156] dark:text-[#0F0F0F] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Start Guided Discovery
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModule('dashboard')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B] hover:border-[#2F6B4F] dark:hover:border-[#D4AF37] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Go to Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#1B1B1B] text-sm font-medium text-[#526257] dark:text-[#B8B09C] hover:text-[#1F2A22] dark:hover:text-[#F8F5EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                    <span>{theme === 'light' ? 'Gold Dark' : 'Ivory Light'}</span>
                  </button>
                </div>
                <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                  Guest-first access · No mandatory sign-up · Progress saved privately in your browser
                </p>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B]">
                <ResilientImage
                  src="/src/assets/images/hero_career_atelier_1796284380331.jpg"
                  alt="Sunlit architectural study desk with emerald fern and brass compass"
                  fallbackTitle="CareerBloom Studio Workspace"
                  className="w-full h-full lg:h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-Column Summary Strip Below Hero Split */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-[var(--cb-border)] pt-8">
            <div className="p-4 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)]">
              <p className="font-mono-num text-2xl font-semibold text-[#2F6B4F] dark:text-[#D4AF37]">8</p>
              <p className="text-sm font-semibold mt-1">Integrated Modules</p>
              <p className="text-xs text-[#526257] dark:text-[#B8B09C] mt-0.5">
                Discovery through Mock Interviews
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)]">
              <p className="font-mono-num text-2xl font-semibold text-[#2F6B4F] dark:text-[#D4AF37]">7 / 30 / 90</p>
              <p className="text-sm font-semibold mt-1">Adaptive Day Horizons</p>
              <p className="text-xs text-[#526257] dark:text-[#B8B09C] mt-0.5">
                Exam-aware & recovery scheduling
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)]">
              <p className="font-mono-num text-2xl font-semibold text-[#2F6B4F] dark:text-[#D4AF37]">₹0</p>
              <p className="text-sm font-semibold mt-1">Zero-Budget Ready</p>
              <p className="text-xs text-[#526257] dark:text-[#B8B09C] mt-0.5">
                Curated free open-courseware paths
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)]">
              <p className="font-mono-num text-2xl font-semibold text-[#2F6B4F] dark:text-[#D4AF37]">EN · HI · TE</p>
              <p className="text-sm font-semibold mt-1">Trilingual Career Agent</p>
              <p className="text-xs text-[#526257] dark:text-[#B8B09C] mt-0.5">
                English, हिंदी, and తెలుగు guidance
              </p>
            </div>
          </div>
        </section>

        {/* Instant Sample Personas */}
        <section id="personas" className="border-t border-[var(--cb-border)] bg-[#F7F2E7]/60 dark:bg-[#1B1B1B]/40 py-14">
          <div className="max-w-7xl mx-auto px-6 space-y-8">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-medium text-[#2F6B4F] dark:text-[#D4AF37]">
                Immediate Demonstration
              </p>
              <h2 className="font-display text-3xl font-semibold">
                Try a live student journey in one click
              </h2>
              <p className="text-sm text-[#526257] dark:text-[#B8B09C]">
                Explore realistic profiles from Class 10 stream selection to final-year campus placement
                preparation, or start fresh with your own onboarding.
              </p>
            </div>

            {samplePersonaBlocked && (
              <p id="landing-sample-note" className="text-sm text-[#526257] dark:text-[#B8B09C]">
                {samplePersonaBlocked}
              </p>
            )}
            <div className="grid md:grid-cols-3 gap-6">
              {SAMPLE_PERSONAS.map((persona, idx) => (
                <div
                  key={persona.id}
                  className="p-6 rounded-xl bg-[#FFFDF6] dark:bg-[#1B1B1B] border border-[var(--cb-border)] flex flex-col justify-between gap-5"
                >
                  <div className="space-y-2.5">
                    <p className="text-xs text-[#526257] dark:text-[#B8B09C] font-mono-num">
                      0{idx + 1}. Sample Persona · {persona.profile.weeklyHours} hrs/week
                    </p>
                    <h3 className="font-display text-xl font-semibold">{persona.label}</h3>
                    <p className="text-sm text-[#526257] dark:text-[#B8B09C] leading-relaxed">
                      {persona.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => loadPersona(persona.id)}
                    disabled={Boolean(samplePersonaBlocked)}
                    aria-describedby={samplePersonaBlocked ? 'landing-sample-note' : undefined}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#E7F1E8] hover:bg-[#d7e8da] text-[#1F2A22] dark:bg-[#262626] dark:hover:bg-[#323232] dark:text-[#F8F5EE] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    Load {persona.profile.name.split(' ')[0]}’s Workspace
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Eight Building Blocks */}
        <section id="modules" className="max-w-7xl mx-auto px-6 py-16 space-y-10">
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-xs font-medium text-[#2F6B4F] dark:text-[#D4AF37]">
                Eight Connected Modules
              </p>
              <h2 className="font-display text-3xl font-semibold">
                Every stage of career clarity in one coherent system
              </h2>
              <p className="text-sm text-[#526257] dark:text-[#B8B09C] max-w-2xl">
                Unlike disconnected tools, every assessment, milestone, GitHub repository, and
                application updates your central Skill DNA and Next Best Action.
              </p>
            </div>
            <div className="lg:col-span-5">
              <div className="rounded-xl overflow-hidden border border-[var(--cb-border)] aspect-[4/3]">
                <ResilientImage
                  src="/src/assets/images/bloom_pathway_motif_1796284380998.jpg"
                  alt="Emerald botanical leaf beside brushed brass calipers on archival paper"
                  fallbackTitle="Precision Career Architecture"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: Compass,
                title: '01. Discover Your Career',
                desc: 'Transparent weighted compatibility across interests, skills, constraints, and stage.',
                mod: 'discover' as const,
              },
              {
                icon: Target,
                title: '02. Adaptive Career GPS',
                desc: '7, 30, and 90-day schedules respecting weekly study hours, prerequisites, and exams.',
                mod: 'roadmap' as const,
              },
              {
                icon: Layers,
                title: '03. Skill DNA & Passport',
                desc: 'Weighted skill gap analysis, diagnostic quizzes, and free-vs-paid clarity.',
                mod: 'skills' as const,
              },
              {
                icon: Wrench,
                title: '04. AI Project Lab',
                desc: 'Architecture plans, milestone tracking, README generator, and GitHub evidence.',
                mod: 'projects' as const,
              },
              {
                icon: Radar,
                title: '05. Opportunity Radar',
                desc: 'Google Search grounded discovery & official portals with expired filtering.',
                mod: 'opportunities' as const,
              },
              {
                icon: FileText,
                title: '06. Identity Studio',
                desc: 'Consent-gated PDF/DOCX resume parsing, keyword coverage, and honest rewrites.',
                mod: 'resume' as const,
              },
              {
                icon: ShieldCheck,
                title: '07. Job Readiness',
                desc: 'Application stage pipeline and Gemini-evaluated mock interviews.',
                mod: 'readiness' as const,
              },
              {
                icon: Sparkles,
                title: '08. Personal AI Agent',
                desc: 'Workspace-aware companion in English, Hindi, and Telugu with plan approvals.',
                mod: 'agent' as const,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => setActiveModule(item.mod)}
                  className="text-left p-5 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] hover:border-[#2F6B4F] dark:hover:border-[#D4AF37] transition-colors space-y-2.5 cursor-pointer"
                >
                  <Icon className="w-5 h-5 text-[#2F6B4F] dark:text-[#D4AF37]" />
                  <h3 className="font-display text-base font-semibold">{item.title}</h3>
                  <p className="text-xs text-[#526257] dark:text-[#B8B09C] leading-relaxed">
                    {item.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Signature Innovations */}
        <section id="innovations" className="border-t border-[var(--cb-border)] py-16">
          <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-xl overflow-hidden border border-[var(--cb-border)] aspect-[4/3]">
                <ResilientImage
                  src="/src/assets/images/project_lab_blueprint_1796284380185.jpg"
                  alt="Architectural drafting tools and grid paper on stone desk"
                  fallbackTitle="Engineering Blueprints & Twin Simulator"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#2F6B4F] dark:text-[#D4AF37]">
                  Seven Signature Innovations
                </p>
                <h2 className="font-display text-3xl font-semibold">
                  Engineered for real student life—not idealized timelines
                </h2>
              </div>
              <div className="grid sm:grid-cols-2 gap-4 text-sm">
                {[
                  ['Career Digital Twin', 'Simulate how hours, headstart skills, and budget reshape two career timelines.'],
                  ['Exam-Aware Planner', 'Automatically dials back study load during mid-terms and boards, then redistributes.'],
                  ['Career Recovery Mode', 'Turns missed tasks into realistic compressed sprints while preserving completed work.'],
                  ['Skill Evidence Passport', 'Separates self-reported, quiz-assessed, and project-demonstrated skills cleanly.'],
                  ['Zero-Budget Journey', 'Filters strictly to verified free NPTEL, MDN, Kaggle, and open-source pathways.'],
                  ['Explainable AI & Priority Engine', 'Inspect the exact weights, gaps, and assumptions behind every Next Best Action.'],
                ].map(([title, desc]) => (
                  <div
                    key={title}
                    className="p-4 rounded-xl border border-[var(--cb-border)] bg-[#F7F2E7]/70 dark:bg-[#1B1B1B]"
                  >
                    <p className="font-semibold text-[#1F2A22] dark:text-[#F8F5EE]">{title}</p>
                    <p className="text-xs text-[#526257] dark:text-[#B8B09C] mt-1 leading-relaxed">
                      {desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Privacy & Reliability Footer */}
        <footer id="privacy" className="border-t border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B] py-10">
          <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-1 max-w-xl">
              <p className="font-display text-lg font-semibold">CareerBloom AI</p>
              <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                Privacy-first architecture: API keys stay strictly on the server, resume text requires
                explicit consent before AI review, and compatibility calculations never fabricate job
                guarantees.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleTheme}
                className="px-4 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs font-semibold cursor-pointer"
              >
                Toggle {theme === 'light' ? 'Dark' : 'Light'} Theme
              </button>
              <button
                type="button"
                onClick={() => setActiveModule('discover')}
                className="px-4 py-2 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold cursor-pointer"
              >
                Launch App
              </button>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
