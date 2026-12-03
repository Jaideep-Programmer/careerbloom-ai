import React, { useState } from 'react';
import { Briefcase, MessageSquare, Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { CAREER_TRACKS } from '../shared/catalog.ts';
import { isSafeExternalUrl } from '../shared/engine.ts';
import type { ApplicationStage, MockInterviewEvaluation } from '../shared/types.ts';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { postApi } from '../utils/api.ts';

const STAGES: ApplicationStage[] = [
  'saved',
  'applied',
  'shortlisted',
  'interviewed',
  'selected',
  'rejected',
];

export function ReadinessView() {
  const {
    state,
    skillGap,
    addApplication,
    updateApplicationStage,
    deleteApplication,
    addInterviewSession,
    announce,
  } = useWorkspace();

  const selectedTrack =
    CAREER_TRACKS.find((c) => c.id === state.profile.selectedCareerId) ?? CAREER_TRACKS[0];

  // Application Tracker form
  const [roleTitle, setRoleTitle] = useState(selectedTrack.sampleRoles[0] || '');
  const [organization, setOrganization] = useState('');
  const [appUrl, setAppUrl] = useState('');
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');

  // Mock Interview state
  const [interviewRole, setInterviewRole] = useState(
    selectedTrack.sampleRoles[0] || selectedTrack.title
  );
  const [currentQuestion, setCurrentQuestion] = useState(
    `Tell me about a technical challenge you solved while learning ${selectedTrack.shortTitle}. How did you debug and verify your solution?`
  );
  const [focusArea, setFocusArea] = useState('Problem Solving & Communication');
  const [userAnswer, setUserAnswer] = useState('');
  const [loadingQ, setLoadingQ] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [interviewError, setInterviewError] = useState<string | null>(null);

  const handleAddApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleTitle.trim() || !organization.trim()) return;
    addApplication({
      roleTitle: roleTitle.trim(),
      organization: organization.trim(),
      url: appUrl.trim() && isSafeExternalUrl(appUrl.trim()) ? appUrl.trim() : undefined,
      stage: 'saved',
      deadline: deadline || undefined,
      notes: notes.trim(),
    });
    setOrganization('');
    setAppUrl('');
    setDeadline('');
    setNotes('');
    announce('Added role to Application Tracker');
  };

  const handleGenerateQuestion = async () => {
    setLoadingQ(true);
    setInterviewError(null);
    try {
      const res = await postApi<{ source: string; question: string; focusArea: string }>(
        '/api/ai/mock-interview',
        {
          mode: 'generate_question',
          roleTitle: interviewRole,
          stage: state.profile.stage,
          skills: state.profile.skills.map((s) => s.name),
          previousQuestions: state.interviews.slice(0, 5).map((i) => i.question),
        }
      );
      setCurrentQuestion(res.question);
      setFocusArea(res.focusArea);
      setUserAnswer('');
      announce('Generated new mock interview question');
    } catch (err) {
      setInterviewError(err instanceof Error ? err.message : 'Could not generate question');
    } finally {
      setLoadingQ(false);
    }
  };

  const handleEvaluateAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (userAnswer.trim().length < 5) {
      setInterviewError('Enter a clear multi-word answer before submitting.');
      return;
    }
    setEvaluating(true);
    setInterviewError(null);
    try {
      const res = await postApi<{
        source: 'gemini' | 'deterministic_fallback';
        evaluation: MockInterviewEvaluation;
      }>('/api/ai/mock-interview', {
        mode: 'evaluate_answer',
        roleTitle: interviewRole,
        question: currentQuestion,
        answer: userAnswer,
      });
      addInterviewSession({
        id: `int-${Date.now()}`,
        roleTitle: interviewRole,
        question: currentQuestion,
        focusArea,
        userAnswer,
        evaluation: res.evaluation,
        createdAt: new Date().toISOString().slice(0, 10),
        source: res.source,
      });
      announce(res.source === 'gemini' ? `Interview answer evaluated: ${res.evaluation.scoreOutOf10}/10` : 'Practice feedback received; no verified score');
    } catch (err) {
      setInterviewError(err instanceof Error ? err.message : 'Evaluation failed');
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="space-y-1 border-b border-[var(--cb-border)] pb-6">
        <p className="text-xs font-medium text-[#2F6B4F] dark:text-[#D4AF37]">
          Module 07 · Role Readiness, Pipeline & AI Mock Interviews
        </p>
        <h1 className="font-display text-3xl font-semibold">Internship & Job Readiness</h1>
        <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
          Current Role Alignment ({selectedTrack.shortTitle}):{' '}
          <strong className="font-mono-num">{skillGap.coveragePercent}% weighted skill coverage</strong>
        </p>
      </header>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Application Tracker */}
        <section className="lg:col-span-6 space-y-5">
          <div className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-4">
            <h2 className="font-display text-xl font-semibold flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-[#2F6B4F] dark:text-[#D4AF37]" />
              Application Tracker
            </h2>

            <form onSubmit={handleAddApp} className="grid sm:grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span>Role Title</span>
                <input
                  type="text"
                  required
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626]"
                />
              </label>
              <label className="block space-y-1">
                <span>Company / Program</span>
                <input
                  type="text"
                  required
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="e.g., Campus Drive / Startup"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626]"
                />
              </label>
              <label className="block space-y-1">
                <span>Deadline (Optional)</span>
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626]"
                />
              </label>
              <label className="block space-y-1">
                <span>Posting URL (Optional)</span>
                <input
                  type="url"
                  value={appUrl}
                  onChange={(e) => setAppUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626]"
                />
              </label>
              <label className="sm:col-span-2 block space-y-1">
                <span>Preparation Notes</span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Key skills to revise before test/interview"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626]"
                />
              </label>
              <button
                type="submit"
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Application
              </button>
            </form>

            {state.applications.length === 0 ? (
              <p className="text-xs text-[#526257] dark:text-[#B8B09C] pt-2">
                No applications logged yet. Add a target internship or placement role above.
              </p>
            ) : (
              <div className="space-y-3 pt-3 border-t border-[var(--cb-border)]">
                {state.applications.map((app) => (
                  <div
                    key={app.id}
                    className="p-3.5 rounded-lg bg-[#FFFDF6] dark:bg-[#262626] border border-[var(--cb-border)] space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm">{app.roleTitle}</p>
                        <p className="text-[#526257] dark:text-[#B8B09C]">
                          {app.organization}
                          {app.deadline ? ` · Deadline: ${app.deadline}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete ${app.roleTitle}`}
                        onClick={() => deleteApplication(app.id)}
                        className="p-1 text-[#526257] hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {app.notes && (
                      <p className="text-[#526257] dark:text-[#B8B09C]">{app.notes}</p>
                    )}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <label className="inline-flex items-center gap-2">
                        <span>Stage:</span>
                        <select
                          aria-label={`Stage for ${app.roleTitle}`}
                          value={app.stage}
                          onChange={(e) =>
                            updateApplicationStage(app.id, e.target.value as ApplicationStage)
                          }
                          className="px-2 py-1 rounded border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B] capitalize"
                        >
                          {STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </label>
                      <span className="font-mono-num text-[#526257] dark:text-[#B8B09C]">
                        Updated {app.updatedAt}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* AI Mock Interview Studio */}
        <section className="lg:col-span-6 space-y-5">
          <div className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#2F6B4F] dark:text-[#D4AF37]" />
                AI Mock Interview Studio
              </h2>
              <button
                type="button"
                onClick={handleGenerateQuestion}
                disabled={loadingQ}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {loadingQ ? 'Generating...' : 'New Question'}
              </button>
            </div>

            <label className="block space-y-1 text-xs font-medium">
              <span>Target Interview Role</span>
              <input
                type="text"
                value={interviewRole}
                onChange={(e) => setInterviewRole(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-sm"
              />
            </label>

            <div className="p-4 rounded-lg bg-[#E7F1E8] dark:bg-[#262626] border border-[var(--cb-border)] space-y-1.5">
              <p className="text-xs font-mono-num text-[#2F6B4F] dark:text-[#D4AF37]">
                Focus Area: {focusArea}
              </p>
              <p className="text-sm font-semibold leading-relaxed">{currentQuestion}</p>
            </div>

            <form onSubmit={handleEvaluateAnswer} className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-medium">Your Answer</span>
                <textarea
                  rows={5}
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  placeholder="Write your structured answer (approach, example, trade-offs)..."
                  className="w-full px-3 py-2.5 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-sm"
                />
              </label>

              {interviewError && (
                <p className="text-red-700 dark:text-red-400" role="alert">
                  {interviewError}
                </p>
              )}

              <button
                type="submit"
                disabled={evaluating}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {evaluating ? 'Evaluating Answer...' : 'Evaluate Answer'}
              </button>
            </form>
          </div>

          {/* Interview Evaluation History */}
          {state.interviews.length > 0 && (
            <div className="space-y-4">
              <h3 className="font-display text-lg font-semibold">
                Interview History ({state.interviews.length})
              </h3>
              {state.interviews.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="p-5 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {item.roleTitle} · {item.createdAt}
                    </span>
                    <span className="font-mono-num text-sm font-semibold text-[#2F6B4F] dark:text-[#D4AF37]">
                      {item.source === 'gemini' ? `${item.evaluation.scoreOutOf10} / 10` : 'Not scored'}
                    </span>
                  </div>
                  <p className="text-[#526257] dark:text-[#B8B09C]">{item.evaluation.explanation}</p>
                  <div>
                    <p className="font-semibold">Strengths</p>
                    <ul className="list-disc pl-4 text-[#526257] dark:text-[#B8B09C]">
                      {item.evaluation.strengths.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold">Areas to Improve</p>
                    <ul className="list-disc pl-4 text-[#526257] dark:text-[#B8B09C]">
                      {item.evaluation.improvements.map((imp) => (
                        <li key={imp}>{imp}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3 rounded-lg bg-[#FFFDF6] dark:bg-[#262626] border border-[var(--cb-border)]">
                    <p className="font-semibold mb-1">Sample Strong Structure</p>
                    <p className="text-[#526257] dark:text-[#B8B09C]">
                      {item.evaluation.sampleAnswer}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
