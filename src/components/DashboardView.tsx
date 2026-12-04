import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Download,
  HelpCircle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CAREER_TRACKS, SAMPLE_PERSONAS } from '../shared/catalog.ts';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { downloadTextFile } from '../utils/storage.ts';
import {
  ProgressRing,
  ResilientImage,
  SkillCoverageChart,
  WeeklyLearningChart,
  type BarDatum,
} from './Charts.tsx';

export function DashboardView() {
  const {
    state,
    skillGap,
    prioritizedActions,
    setActiveModule,
    loadPersona,
    samplePersonaBlocked,
    resetAllData,
    announce,
  } = useWorkspace();

  const [showWhy, setShowWhy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const selectedCareer =
    CAREER_TRACKS.find((c) => c.id === state.profile.selectedCareerId) ?? null;

  const roadmap7d = state.roadmaps['7d'];
  const allTasks = roadmap7d?.tasks ?? [];
  const completedTasks = allTasks.filter((t) => t.status === 'completed');
  const missedTasks = allTasks.filter((t) => t.status === 'missed');
  const completedMilestones = [
    ...(state.roadmaps['7d']?.tasks ?? []),
    ...(state.roadmaps['30d']?.tasks ?? []),
    ...(state.roadmaps['90d']?.tasks ?? []),
  ].filter((t) => t.status === 'completed' && t.isMilestone).length;

  const nextBest = prioritizedActions[0];
  const queuedActions = prioritizedActions.slice(1, 3);

  const weeklyChartData: BarDatum[] = useMemo(() => {
    const labels = ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7'];
    return labels.map((label, dayIdx) => {
      const dayTasks = allTasks.filter((t) => t.dayOffset % 7 === dayIdx);
      const plannedMinutes = dayTasks.reduce((sum, t) => sum + t.estimatedMinutes, 0);
      const completedMinutes = dayTasks
        .filter((t) => t.status === 'completed')
        .reduce((sum, t) => sum + t.estimatedMinutes, 0);
      return {
        label,
        plannedMinutes,
        completedMinutes,
        taskTitles: dayTasks.map((t) => t.title),
      };
    });
  }, [allTasks]);

  const savedProjects = state.projects.filter((p) => p.saved);
  const totalProjMilestones = savedProjects.reduce((acc, p) => acc + p.milestones.length, 0);
  const completedProjMilestones = savedProjects.reduce(
    (acc, p) => acc + p.milestones.filter((m) => m.completed).length,
    0
  );

  const upcomingDeadlines = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const items: { title: string; date: string; source: string }[] = [];

    for (const exam of state.profile.examPeriods) {
      if (exam.endDate >= today) {
        items.push({ title: exam.title, date: exam.startDate, source: 'Exam Window' });
      }
    }
    for (const opp of state.opportunities) {
      if (opp.bookmarked && opp.deadline !== 'Rolling' && opp.deadline >= today) {
        items.push({ title: opp.title, date: opp.deadline, source: 'Opportunity' });
      }
    }
    for (const app of state.applications) {
      if (app.deadline && app.deadline >= today) {
        items.push({
          title: `${app.roleTitle} · ${app.organization}`,
          date: app.deadline,
          source: 'Application',
        });
      }
    }

    return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  }, [state.profile.examPeriods, state.opportunities, state.applications]);

  const latestAgentMessage = [...state.agentMessages]
    .reverse()
    .find((m) => m.role === 'assistant');

  const handleExportWorkspace = () => {
    downloadTextFile(
      `careerbloom-workspace-${state.profile.name.toLowerCase().replace(/\s+/g, '-')}.json`,
      JSON.stringify(state, null, 2),
      'application/json;charset=utf-8'
    );
    announce('Exported full workspace JSON backup');
  };

  return (
    <div className="space-y-8">
      {/* Top Overview Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--cb-border)] pb-6">
        <div className="space-y-1">
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
            {state.profile.stage.replace('_', ' ')} · {state.profile.branch || 'General'} ·{' '}
            <span className="font-mono-num">{state.profile.weeklyHours} hrs/wk</span>
          </p>
          <h1 className="font-display text-3xl font-semibold">
            Welcome back, {state.profile.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Load sample student persona"
            aria-describedby={samplePersonaBlocked ? 'dashboard-sample-note' : undefined}
            disabled={Boolean(samplePersonaBlocked)}
            value={state.activePersonaId ?? ''}
            onChange={(e) => {
              if (e.target.value) loadPersona(e.target.value);
            }}
            className="px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B] text-xs font-medium cursor-pointer"
          >
            <option value="" disabled>
              Load Sample Persona...
            </option>
            {SAMPLE_PERSONAS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          {samplePersonaBlocked && (
            <p id="dashboard-sample-note" className="w-full text-xs text-[#526257] dark:text-[#B8B09C]">
              {samplePersonaBlocked}
            </p>
          )}

          <button
            type="button"
            onClick={handleExportWorkspace}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#1B1B1B] text-xs font-semibold hover:border-[#2F6B4F] dark:hover:border-[#D4AF37] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Data
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--cb-border)] text-xs font-medium text-[#526257] dark:text-[#B8B09C] hover:text-red-700 dark:hover:text-red-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Data
            </button>
          ) : (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  resetAllData();
                  setConfirmReset(false);
                }}
                className="px-3 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2 rounded-lg border border-[var(--cb-border)] text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Onboarding Prompt if not completed */}
      {!state.profile.onboardingCompleted && (
        <div className="p-6 rounded-xl bg-[#E7F1E8] dark:bg-[#262626] border border-[var(--cb-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold">
              Personalize your CareerOS profile
            </h2>
            <p className="text-sm text-[#526257] dark:text-[#B8B09C]">
              Complete the 2-minute interest & constraint onboarding to unlock calibrated career
              recommendations and your first adaptive roadmap.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('discover')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start Onboarding
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Dominant Anchor: Prominent Next Best Action + Skill DNA Ring */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-xl bg-gradient-to-br from-[#E7F1E8] via-[#F7F2E7] to-[#FFFDF6] dark:from-[#262626] dark:via-[#1B1B1B] dark:to-[#1B1B1B] border border-[#2F6B4F]/30 dark:border-[#D4AF37]/30 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-semibold text-[#2F6B4F] dark:text-[#D4AF37]">
                Smart Priority Engine · Next Best Action
              </span>
              {nextBest && (
                <button
                  type="button"
                  onClick={() => setShowWhy((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#F3D27A] hover:underline cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  Why This Recommendation
                </button>
              )}
            </div>

            {nextBest ? (
              <>
                <h2 className="font-display text-2xl sm:text-[26px] font-semibold leading-snug">
                  {nextBest.title}
                </h2>
                <p className="text-sm text-[#526257] dark:text-[#B8B09C]">{nextBest.reason}</p>
                <p className="text-xs font-mono-num text-[#526257] dark:text-[#B8B09C]">
                  Priority Index: {nextBest.priorityScore}/100 · Est. {nextBest.estimatedMinutes} min
                </p>
              </>
            ) : (
              <p className="text-sm text-[#526257] dark:text-[#B8B09C]">
                Select a career track in Discover Career to generate your ranked priority queue.
              </p>
            )}

            {showWhy && nextBest && (
              <div className="pt-4 mt-3 border-t border-[var(--cb-border)] space-y-2 text-xs text-[#526257] dark:text-[#B8B09C]">
                <p className="font-semibold text-[#1F2A22] dark:text-[#F8F5EE]">
                  Explainable AI Decision Trace
                </p>
                <p>
                  <strong>Profile:</strong> {nextBest.whyExplanation.profileFactors.join(' · ')}
                </p>
                <p>
                  <strong>Skill Gaps:</strong> {nextBest.whyExplanation.skillGapFactors.join(' · ')}
                </p>
                <p>
                  <strong>Constraints:</strong> {nextBest.whyExplanation.constraintFactors.join(' · ')}
                </p>
                <p>
                  <strong>Assumptions:</strong> {nextBest.whyExplanation.assumptions.join(' · ')}
                </p>
              </div>
            )}

            {queuedActions.length > 0 && (
              <div className="pt-3 border-t border-[var(--cb-border)] space-y-1.5">
                <p className="text-xs font-semibold text-[#526257] dark:text-[#B8B09C]">
                  Up Next in Priority Queue
                </p>
                {queuedActions.map((act, idx) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => setActiveModule(act.module)}
                    className="w-full flex items-center justify-between gap-3 text-left text-xs py-1 hover:text-[#2F6B4F] dark:hover:text-[#F3D27A] transition-colors cursor-pointer"
                  >
                    <span className="truncate">
                      0{idx + 2}. {act.title}
                    </span>
                    <span className="font-mono-num text-[#526257] dark:text-[#B8B09C] shrink-0">
                      {act.priorityScore}/100
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {nextBest && (
              <button
                type="button"
                onClick={() => setActiveModule(nextBest.module)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2F6B4F] hover:bg-[#24543D] dark:bg-[#D4AF37] dark:hover:bg-[#E2C156] text-[#FFFDF6] dark:text-[#0F0F0F] text-sm font-semibold transition-colors cursor-pointer"
              >
                Go to Action
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveModule('discover')}
              className="px-4 py-2.5 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs font-semibold hover:border-[#2F6B4F] dark:hover:border-[#D4AF37] transition-colors cursor-pointer"
            >
              {selectedCareer ? `Goal: ${selectedCareer.shortTitle}` : 'Select Career Goal'}
            </button>
          </div>
        </div>

        {/* Skill Coverage Ring Card */}
        <div className="lg:col-span-5 p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-6">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#526257] dark:text-[#B8B09C]">
                Weighted Skill DNA
              </p>
              <h2 className="font-display text-xl font-semibold">
                {selectedCareer ? selectedCareer.shortTitle : 'Baseline Coverage'}
              </h2>
              <p className="text-xs text-[#526257] dark:text-[#B8B09C] font-mono-num">
                {skillGap.earnedWeight} / {skillGap.totalWeight} weighted points
              </p>
              <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                {skillGap.assessedSkillCount} assessed · {skillGap.demonstratedSkillCount} project-verified
              </p>
            </div>
            <ProgressRing percent={skillGap.coveragePercent} label="Skill Coverage" />
          </div>

          <div className="pt-3 border-t border-[var(--cb-border)]">
            <SkillCoverageChart items={skillGap.items.slice(0, 3)} />
          </div>

          <button
            type="button"
            onClick={() => setActiveModule('skills')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#F3D27A] hover:underline self-start cursor-pointer"
          >
            Open Full Skill DNA & Passport
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Real State KPI Row */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-5 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-1">
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">7-Day Task Progress</p>
          <p className="font-mono-num text-2xl font-semibold">
            {completedTasks.length} / {allTasks.length}
          </p>
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
            {missedTasks.length > 0 ? (
              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                <AlertTriangle className="w-3.5 h-3.5" />
                {missedTasks.length} missed (Recovery available)
              </span>
            ) : (
              'On schedule'
            )}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-1">
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">Completed Milestones</p>
          <p className="font-mono-num text-2xl font-semibold">{completedMilestones}</p>
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
            Across 7d, 30d & 90d roadmaps
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-1">
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">Project Progress</p>
          <p className="font-mono-num text-2xl font-semibold">
            {completedProjMilestones} / {totalProjMilestones || 0}
          </p>
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
            {savedProjects.length} saved portfolio build{savedProjects.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-1">
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">Readiness & Interviews</p>
          <p className="font-mono-num text-2xl font-semibold">
            {state.applications.length} / {state.interviews.length}
          </p>
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
            Applications tracked / Mock rounds
          </p>
        </div>
      </div>

      {/* Interactive Weekly Chart + Deadlines + AI Coach */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold">Weekly Learning Progress</h2>
              <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                Select any day bar to inspect planned vs completed tasks
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('roadmap')}
              className="text-xs font-semibold text-[#2F6B4F] dark:text-[#F3D27A] hover:underline cursor-pointer"
            >
              Open Roadmap
            </button>
          </div>
          {allTasks.length > 0 ? (
            <WeeklyLearningChart data={weeklyChartData} />
          ) : (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-[#526257] dark:text-[#B8B09C]">
                No roadmap generated yet. Choose a career track to schedule your week.
              </p>
              <button
                type="button"
                onClick={() => setActiveModule('roadmap')}
                className="px-4 py-2 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold cursor-pointer"
              >
                Generate 7-Day Roadmap
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Upcoming Deadlines */}
          <div className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#2F6B4F] dark:text-[#D4AF37]" />
                Upcoming Deadlines
              </h2>
              <button
                type="button"
                onClick={() => setActiveModule('opportunities')}
                className="text-xs font-semibold text-[#2F6B4F] dark:text-[#F3D27A] hover:underline cursor-pointer"
              >
                Radar
              </button>
            </div>
            {upcomingDeadlines.length > 0 ? (
              <ul className="divide-y divide-[var(--cb-border)] text-sm">
                {upcomingDeadlines.map((d, idx) => (
                  <li key={`${d.title}-${idx}`} className="py-2.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{d.title}</p>
                      <p className="text-xs text-[#526257] dark:text-[#B8B09C]">{d.source}</p>
                    </div>
                    <span className="font-mono-num text-xs text-[#2F6B4F] dark:text-[#D4AF37] shrink-0">
                      {d.date}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                No upcoming exam dates, bookmarked deadlines, or applications saved yet.
              </p>
            )}
          </div>

          {/* AI Coach Insight Card */}
          <div className="p-6 rounded-xl bg-[#E7F1E8] dark:bg-[#262626] border border-[var(--cb-border)] space-y-4">
            <div className="flex items-center gap-3.5">
              <ResilientImage
                src="/src/assets/images/mentor_portrait_aanya_1796284380284.jpg"
                alt="CareerBloom AI Mentor"
                className="w-12 h-12 rounded-full object-cover border border-[var(--cb-border)] shrink-0"
              />
              <div>
                <h2 className="font-display text-lg font-semibold">AI Coach Insight</h2>
                <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                  Workspace-connected mentor · {state.profile.preferredLanguage.toUpperCase()}
                </p>
              </div>
            </div>
            <p className="text-sm leading-relaxed">
              {latestAgentMessage
                ? latestAgentMessage.nextBestAction || latestAgentMessage.content
                : prioritizedActions[0]
                ? `Focus right now: ${prioritizedActions[0].title}. ${prioritizedActions[0].reason}`
                : 'Open the Personal AI Agent to generate a tailored weekly action plan.'}
            </p>
            <button
              type="button"
              onClick={() => setActiveModule('agent')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Open Career Agent
            </button>
          </div>
        </div>
      </div>

      {/* Zero-Budget / Exam Quick Indicators */}
      <div className="p-4 rounded-xl border border-[var(--cb-border)] bg-[#F7F2E7]/50 dark:bg-[#1B1B1B]/60 flex flex-wrap items-center justify-between gap-4 text-xs text-[#526257] dark:text-[#B8B09C]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#D4AF37]" />
            Zero-Budget Mode:{' '}
            {state.profile.zeroBudgetMode
              ? 'Active (Free resources prioritized)'
              : `Budget ₹${state.profile.budgetInr}`}
          </span>
          <span>·</span>
          <span>
            Exam Windows Tracked:{' '}
            <strong className="font-mono-num">{state.profile.examPeriods.length}</strong>
          </span>
        </div>
        <button
          type="button"
          onClick={() => setActiveModule('twin')}
          className="font-semibold text-[#2F6B4F] dark:text-[#F3D27A] hover:underline cursor-pointer"
        >
          Compare paths in Career Digital Twin →
        </button>
      </div>
    </div>
  );
}
