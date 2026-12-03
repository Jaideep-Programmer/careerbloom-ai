import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  HeartHandshake,
  Pencil,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CAREER_TRACKS } from '../shared/catalog.ts';
import { generateRoadmap, isSafeExternalUrl } from '../shared/engine.ts';
import type { RoadmapHorizon } from '../shared/types.ts';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { postApi } from '../utils/api.ts';

export function RoadmapView() {
  const {
    state,
    skillGap,
    updateProfile,
    setRoadmap,
    updateTaskStatus,
    editTask,
    triggerRecoveryMode,
    triggerExamRebalance,
    announce,
  } = useWorkspace();

  const [horizon, setHorizon] = useState<RoadmapHorizon>('7d');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editMinutes, setEditMinutes] = useState(60);

  const [examTitle, setExamTitle] = useState('');
  const [examStart, setExamStart] = useState('');
  const [examEnd, setExamEnd] = useState('');
  const [examError, setExamError] = useState<string | null>(null);

  const [enhancing, setEnhancing] = useState(false);
  const [enhanceMsg, setEnhanceMsg] = useState<string | null>(null);

  const currentRoadmap = state.roadmaps[horizon] ?? generateRoadmap(state.profile, horizon);
  const selectedTrack =
    CAREER_TRACKS.find((c) => c.id === currentRoadmap.careerId) ?? CAREER_TRACKS[0];

  const completedCount = currentRoadmap.tasks.filter((t) => t.status === 'completed').length;
  const missedTasks = currentRoadmap.tasks.filter((t) => t.status === 'missed');
  const missedCount = missedTasks.length;
  const missedMinutesTotal = missedTasks.reduce((sum, t) => sum + t.estimatedMinutes, 0);
  const compressedRecoveryMinutes = Math.round(missedMinutesTotal * 0.75);
  const examAdjustedCount = currentRoadmap.tasks.filter((t) => t.examAdjusted).length;

  const handleGenerateDeterministic = () => {
    const fresh = generateRoadmap(state.profile, horizon);
    setRoadmap(horizon, fresh);
    setEnhanceMsg('Generated deterministic prerequisite-ordered roadmap.');
    announce(`Generated ${horizon} roadmap`);
  };

  const handleEnhanceWithGemini = async () => {
    setEnhancing(true);
    setEnhanceMsg(null);
    try {
      const res = await postApi<{
        source: string;
        notice?: string;
        tasks: Array<{
          title: string;
          description: string;
          estimatedMinutes: number;
          skillName: string;
          outcome: string;
          isMilestone?: boolean;
        }>;
      }>('/api/ai/roadmap-enhance', {
        profile: {
          name: state.profile.name,
          stage: state.profile.stage,
          branch: state.profile.branch,
          interests: state.profile.interests,
          strengths: state.profile.strengths,
          skills: state.profile.skills.map((s) => ({
            skillId: s.skillId,
            name: s.name,
            proficiency: s.proficiency,
            evidenceSource: s.evidenceSource,
          })),
          preferredLanguage: state.profile.preferredLanguage,
          careerGoals: state.profile.careerGoals,
          selectedCareerId: state.profile.selectedCareerId,
          weeklyHours: state.profile.weeklyHours,
          budgetInr: state.profile.budgetInr,
          zeroBudgetMode: state.profile.zeroBudgetMode,
          constraints: state.profile.constraints,
          examPeriods: state.profile.examPeriods,
        },
        careerTitle: selectedTrack.title,
        horizon,
        missingSkills: skillGap.items
          .filter((i) => i.gapSeverity > 0)
          .map((i) => i.requirement.name),
      });

      const validatedRoadmap = generateRoadmap(
        state.profile,
        horizon,
        new Date().toISOString().slice(0, 10),
        res.tasks
      );
      setRoadmap(horizon, validatedRoadmap);
      setEnhanceMsg(
        res.notice ??
          (res.source === 'gemini'
            ? 'Gemini tasks validated against your weekly hours and exam calendar.'
            : 'Deterministic tasks applied against your weekly hours and exam calendar.')
      );
      announce('Updated roadmap schedule');
    } catch (err) {
      setEnhanceMsg(
        err instanceof Error
          ? `${err.message} Using deterministic schedule.`
          : 'Using deterministic schedule.'
      );
    } finally {
      setEnhancing(false);
    }
  };

  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle.trim() || !examStart || !examEnd) {
      setExamError('Enter exam title, start date, and end date.');
      return;
    }
    if (examEnd < examStart) {
      setExamError('End date must be on or after the start date.');
      return;
    }
    setExamError(null);
    const nextExams = [
      ...state.profile.examPeriods,
      { id: `exam-${Date.now()}`, title: examTitle.trim(), startDate: examStart, endDate: examEnd },
    ];
    updateProfile({ examPeriods: nextExams });
    setExamTitle('');
    setExamStart('');
    setExamEnd('');
    announce('Added exam window');
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--cb-border)] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#2F6B4F] dark:text-[#D4AF37]">
            Module 02 · Adaptive Career GPS · {selectedTrack.shortTitle}
          </p>
          <h1 className="font-display text-3xl font-semibold">Adaptive Study Roadmap</h1>
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
            Weekly cap: <span className="font-mono-num">{state.profile.weeklyHours} hrs/week</span> ·
            Zero-budget: {state.profile.zeroBudgetMode ? 'On' : 'Off'} · Exam-protected days:{' '}
            <span className="font-mono-num">{currentRoadmap.examProtectedDays}</span>
          </p>
        </div>

        {/* Horizon Segmented Tabs */}
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] self-start">
          {(['7d', '30d', '90d'] as RoadmapHorizon[]).map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setHorizon(h)}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                horizon === h
                  ? 'bg-[#2F6B4F] text-[#FFFDF6] dark:bg-[#D4AF37] dark:text-[#0F0F0F]'
                  : 'text-[#526257] dark:text-[#B8B09C] hover:text-[#1F2A22] dark:hover:text-[#F8F5EE]'
              }`}
            >
              {h === '7d' ? '7-Day Sprint' : h === '30d' ? '30-Day Plan' : '90-Day Arc'}
            </button>
          ))}
        </div>
      </header>

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleGenerateDeterministic}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B] text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Rebuild Schedule
          </button>

          <button
            type="button"
            onClick={handleEnhanceWithGemini}
            disabled={enhancing}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold disabled:opacity-60 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {enhancing ? 'Generating...' : 'Personalize Tasks with AI'}
          </button>

          <label className="inline-flex items-center gap-2 text-xs font-medium px-3 py-2 rounded-lg border border-[var(--cb-border)] cursor-pointer">
            <input
              type="checkbox"
              checked={state.profile.zeroBudgetMode}
              onChange={(e) => updateProfile({ zeroBudgetMode: e.target.checked }, true)}
              className="accent-[#2F6B4F] dark:accent-[#D4AF37]"
            />
            Zero-Budget Mode
          </label>
        </div>

        <p className="text-xs font-mono-num text-[#526257] dark:text-[#B8B09C]">
          {completedCount} / {currentRoadmap.tasks.length} tasks completed
        </p>
      </div>

      {enhanceMsg && (
        <p className="text-xs text-[#2F6B4F] dark:text-[#F3D27A]">{enhanceMsg}</p>
      )}

      {/* Career Recovery Mode Alert */}
      {missedCount > 0 && (
        <div className="p-5 rounded-xl bg-[#E7F1E8] dark:bg-[#262626] border border-[#2F6B4F] dark:border-[#D4AF37] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <HeartHandshake className="w-5 h-5 text-[#2F6B4F] dark:text-[#D4AF37] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">
                Career Recovery Mode Recommended ({missedCount} missed task{missedCount > 1 ? 's' : ''})
              </p>
              <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                Compresses <span className="font-mono-num font-semibold">{missedMinutesTotal}m</span>{' '}
                missed backlog into focused{' '}
                <span className="font-mono-num font-semibold">{compressedRecoveryMinutes}m</span>{' '}
                recovery sprints (75% cap) while keeping your {completedCount} completed task
                {completedCount === 1 ? '' : 's'} intact.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => triggerRecoveryMode(horizon)}
            className="px-4 py-2 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Activate Recovery Plan
          </button>
        </div>
      )}

      {currentRoadmap.recoveryActive && missedCount === 0 && (
        <div className="p-4 rounded-xl bg-[#E7F1E8]/60 dark:bg-[#262626] border border-[var(--cb-border)] text-xs flex items-center gap-2.5">
          <HeartHandshake className="w-4 h-4 text-[#2F6B4F] dark:text-[#D4AF37] shrink-0" />
          <span>
            <strong>Career Recovery Mode active:</strong> Missed tasks were rebalanced into shorter
            sprints without losing completed progress.
          </span>
        </div>
      )}

      {/* Main Grid: Task Timeline + Exam-Aware Planner */}
      <div className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-4">
          {currentRoadmap.tasks.length === 0 && (
            <div role="status" className="p-5 rounded-xl border border-[var(--cb-border)] space-y-2">
              <p className="font-semibold">No study sessions fit this planning window.</p>
              <p className="text-sm text-[#526257] dark:text-[#B8B09C]">Your time limit and protected exam dates have been respected. Choose a longer horizon or review your available hours before rebuilding.</p>
            </div>
          )}
          {currentRoadmap.tasks.map((task) => {
            const isEditing = editingId === task.id;
            return (
              <div
                key={task.id}
                className={`p-5 rounded-xl border space-y-3 ${
                  task.status === 'completed'
                    ? 'bg-[#E7F1E8]/50 dark:bg-[#262626]/60 border-[var(--cb-border)] opacity-85'
                    : 'bg-[#F7F2E7] dark:bg-[#1B1B1B] border-[var(--cb-border)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#526257] dark:text-[#B8B09C]">
                  <div className="flex flex-wrap items-center gap-2 font-mono-num">
                    <span>{task.scheduledDate}</span>
                    <span>·</span>
                    <span>{task.estimatedMinutes} min</span>
                    <span>·</span>
                    <span>{task.isFree ? 'Free Resource' : 'Paid Option'}</span>
                    {task.isMilestone && (
                      <>
                        <span>·</span>
                        <span className="font-semibold text-[#2F6B4F] dark:text-[#D4AF37]">
                          Milestone
                        </span>
                      </>
                    )}
                    {task.examAdjusted && (
                      <>
                        <span>·</span>
                        <span>Exam-Adjusted</span>
                      </>
                    )}
                    {task.recoveryTag && (
                      <>
                        <span>·</span>
                        <span>Recovery Sprint</span>
                      </>
                    )}
                  </div>
                  <span className="font-semibold capitalize text-[#1F2A22] dark:text-[#F8F5EE]">
                    {task.status}
                  </span>
                </div>

                {isEditing ? (
                  <div className="grid sm:grid-cols-3 gap-3 pt-1">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      aria-label="Edit task title"
                      className="sm:col-span-3 px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-sm"
                    />
                    <input
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      aria-label="Edit task date"
                      className="px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs"
                    />
                    <input
                      type="number"
                      min={15}
                      max={240}
                      value={editMinutes}
                      onChange={(e) => setEditMinutes(Number(e.target.value))}
                      aria-label="Edit task minutes"
                      className="px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs font-mono-num"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          editTask(horizon, task.id, editTitle, editDate, editMinutes);
                          setEditingId(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 rounded-lg border border-[var(--cb-border)] text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h3 className="font-display text-lg font-semibold">{task.title}</h3>
                    <p className="text-xs text-[#526257] dark:text-[#B8B09C] leading-relaxed">
                      {task.description}
                    </p>
                    <div className="text-xs space-y-1">
                      <p>
                        <strong>Practical Outcome:</strong> {task.outcome}
                      </p>
                      {task.prerequisites.length > 0 && (
                        <p className="text-[#526257] dark:text-[#B8B09C]">
                          <strong>Prerequisites:</strong> {task.prerequisites.join(', ')}
                        </p>
                      )}
                    </div>
                  </>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--cb-border)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateTaskStatus(
                          horizon,
                          task.id,
                          task.status === 'completed' ? 'pending' : 'completed'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {task.status === 'completed' ? 'Completed' : 'Mark Complete'}
                    </button>

                    {task.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => updateTaskStatus(horizon, task.id, 'missed')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cb-border)] text-xs font-medium cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Mark Missed
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(task.id);
                        setEditTitle(task.title);
                        setEditDate(task.scheduledDate);
                        setEditMinutes(task.estimatedMinutes);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--cb-border)] text-xs font-medium cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Reschedule / Edit
                    </button>
                  </div>

                  {isSafeExternalUrl(task.resourceUrl) && (
                    <a
                      href={task.resourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2F6B4F] dark:text-[#F3D27A] hover:underline"
                    >
                      {task.resourceTitle}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Exam-Aware Planner Sidebar */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#2F6B4F] dark:text-[#D4AF37]" />
                Exam-Aware Planner
              </h2>
              <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                Add college mid-terms, internals, or board exam dates. CareerBloom automatically
                protects those dates and shifts heavy tasks afterward.
              </p>
            </div>

            <form onSubmit={handleAddExam} className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span>Exam / Busy Period</span>
                <input
                  type="text"
                  required
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  placeholder="e.g., Semester 4 Mid-Terms"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626]"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span>Start Date</span>
                  <input
                    type="date"
                    required
                    value={examStart}
                    onChange={(e) => setExamStart(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626]"
                  />
                </label>
                <label className="block space-y-1">
                  <span>End Date</span>
                  <input
                    type="date"
                    required
                    value={examEnd}
                    onChange={(e) => setExamEnd(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626]"
                  />
                </label>
              </div>
              {examError && (
                <p className="text-red-700 dark:text-red-400" role="alert">
                  {examError}
                </p>
              )}
              <button
                type="submit"
                className="w-full py-2 px-4 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] font-semibold cursor-pointer"
              >
                Add Exam Window
              </button>
              <p className="text-[11px] text-[#526257] dark:text-[#B8B09C] font-mono-num">
                Protected days: {currentRoadmap.examProtectedDays} · Exam-adjusted tasks: {examAdjustedCount}
              </p>
            </form>

            {state.profile.examPeriods.length > 0 && (
              <div className="space-y-3 pt-3 border-t border-[var(--cb-border)]">
                <ul className="space-y-2 text-xs">
                  {state.profile.examPeriods.map((ex) => (
                    <li
                      key={ex.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#FFFDF6] dark:bg-[#262626] border border-[var(--cb-border)]"
                    >
                      <div>
                        <p className="font-semibold">{ex.title}</p>
                        <p className="font-mono-num text-[#526257] dark:text-[#B8B09C]">
                          {ex.startDate} → {ex.endDate}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${ex.title}`}
                        onClick={() =>
                          updateProfile({
                            examPeriods: state.profile.examPeriods.filter((item) => item.id !== ex.id),
                          })
                        }
                        className="p-1 text-[#526257] hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => triggerExamRebalance(horizon)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#2F6B4F] dark:border-[#D4AF37] text-xs font-semibold text-[#2F6B4F] dark:text-[#F3D27A] cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5" />
                  Rebalance Roadmap Around Exams
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
