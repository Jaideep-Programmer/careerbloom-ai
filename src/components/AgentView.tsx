import React, { useState } from 'react';
import { Check, Send, Sparkles, X } from 'lucide-react';
import type { AgentMessage, PlanChangeProposal, SupportedLanguage } from '../shared/types.ts';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { postApi } from '../utils/api.ts';
import { LANGUAGE_LABELS, UI_COPY } from '../utils/i18n.ts';
import { ResilientImage } from './Charts.tsx';

export function AgentView() {
  const {
    state,
    skillGap,
    setLanguage,
    appendAgentMessages,
    resolveAgentProposal,
    announce,
  } = useWorkspace();

  const lang = state.profile.preferredLanguage;
  const copy = UI_COPY[lang];
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const roadmap7d = state.roadmaps['7d'];
  const completedCount = roadmap7d?.tasks.filter((t) => t.status === 'completed').length ?? 0;
  const missedCount = roadmap7d?.tasks.filter((t) => t.status === 'missed').length ?? 0;

  const sendMessage = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || sending) return;

    const userMsg: AgentMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      language: lang,
      timestamp: new Date().toISOString(),
    };

    setSending(true);
    setErrorMsg(null);
    setInput('');

    try {
      const res = await postApi<{
        source: 'gemini' | 'deterministic_fallback';
        reply: string;
        nextBestAction: string;
        weeklyPlan: string[];
        proposal?: {
          title: string;
          description: string;
          actionType: PlanChangeProposal['actionType'];
          targetValue: string;
        } | null;
      }>('/api/ai/agent', {
        message: trimmed,
        language: lang,
        workspaceSummary: {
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
            preferredLanguage: lang,
            careerGoals: state.profile.careerGoals,
            selectedCareerId: state.profile.selectedCareerId,
            weeklyHours: state.profile.weeklyHours,
            budgetInr: state.profile.budgetInr,
            zeroBudgetMode: state.profile.zeroBudgetMode,
            constraints: state.profile.constraints,
            examPeriods: state.profile.examPeriods,
          },
          skillCoveragePercent: skillGap.coveragePercent,
          roadmapCompletedCount: completedCount,
          roadmapMissedCount: missedCount,
          savedProjectsCount: state.projects.filter((p) => p.saved).length,
          projectCandidates: state.projects.filter((p) => p.saved).flatMap((p) => {
            const next = p.milestones.find((m) => !m.completed);
            if (!next || !p.title.trim() || !next.title.trim()) return [];
            const impact = skillGap.items.reduce((sum, item) =>
              sum + (p.skillsTargeted.includes(item.requirement.skillId)
                ? Math.max(0, item.weightedPointsMax - item.weightedPointsEarned) : 0), 0);
            return [{ projectTitle: p.title.slice(0, 140), milestoneTitle: next.title.slice(0, 200),
              impact: Math.min(1000, impact), minBudgetInr: Math.min(500000, Math.max(0, p.minBudgetInr)) }];
          }).sort((a, b) => b.impact - a.impact).slice(0, 20),
          activeApplicationsCount: state.applications.length,
          upcomingDeadlines: state.profile.examPeriods.map((e) => `${e.title}: ${e.startDate}`),
          recentHistory: state.agentMessages.slice(-6).map((m) => ({
            role: m.role,
            content: m.content.slice(0, 1000),
          })),
        },
      });

      const assistantMsg: AgentMessage = {
        id: `msg-a-${Date.now() + 1}`,
        role: 'assistant',
        content: res.reply,
        language: lang,
        timestamp: new Date().toISOString(),
        nextBestAction: res.nextBestAction,
        weeklyPlan: res.weeklyPlan,
        source: res.source,
        proposals: res.proposal
          ? [
              {
                id: `prop-${Date.now()}`,
                title: res.proposal.title,
                description: res.proposal.description,
                actionType: res.proposal.actionType,
                payload: { targetValue: res.proposal.targetValue },
                status: 'pending',
              },
            ]
          : undefined,
      };

      appendAgentMessages([userMsg, assistantMsg]);
      announce('Received Career Agent response');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Career Agent');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--cb-border)] pb-6">
        <div className="flex items-center gap-4">
          <ResilientImage
            src="/src/assets/images/mentor_portrait_aanya_1796284380284.jpg"
            alt="CareerBloom AI Mentor"
            className="w-12 h-12 rounded-full object-cover border border-[var(--cb-border)] shrink-0"
          />
          <div>
            <p className="text-xs font-medium text-[#2F6B4F] dark:text-[#D4AF37]">
              Module 08 · Workspace-Aware Multilingual Companion
            </p>
            <h1 className="font-display text-3xl font-semibold">{copy.agent}</h1>
          </div>
        </div>

        {/* Language Toggle */}
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] self-start">
          {(['en', 'hi', 'te'] as SupportedLanguage[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLanguage(code)}
              aria-pressed={lang === code}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                lang === code
                  ? 'bg-[#2F6B4F] text-[#FFFDF6] dark:bg-[#D4AF37] dark:text-[#0F0F0F]'
                  : 'text-[#526257] dark:text-[#B8B09C]'
              }`}
            >
              {LANGUAGE_LABELS[code]}
            </button>
          ))}
        </div>
      </header>

      {/* Live Workspace Context Strip */}
      <div className="p-4 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] text-xs text-[#526257] dark:text-[#B8B09C] flex flex-wrap gap-4">
        <span>
          <strong>Active Track:</strong> {skillGap.careerTitle}
        </span>
        <span>·</span>
        <span>
          <strong>Skill DNA:</strong>{' '}
          <span className="font-mono-num">{skillGap.coveragePercent}%</span>
        </span>
        <span>·</span>
        <span>
          <strong>Roadmap:</strong>{' '}
          <span className="font-mono-num">
            {completedCount} done / {missedCount} missed
          </span>
        </span>
        <span>·</span>
        <span>
          <strong>Projects:</strong>{' '}
          <span className="font-mono-num">{state.projects.filter((p) => p.saved).length}</span>
        </span>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {[
          'Generate my weekly action plan and next best step',
          'How should I adjust my roadmap around my upcoming exams?',
          'Which project milestone should I finish next for maximum skill impact?',
        ].map((q) => (
          <button
            key={q}
            type="button"
            disabled={sending}
            onClick={() => sendMessage(q)}
            className="px-3.5 py-2 rounded-lg border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B] text-xs font-medium hover:border-[#2F6B4F] dark:hover:border-[#D4AF37] cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Conversation History */}
      <div className="space-y-4" role="log" aria-label="Career Agent conversation" aria-live="polite" aria-relevant="additions">
        {state.agentMessages.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] text-sm text-[#526257] dark:text-[#B8B09C]">
            {copy.agentGreeting}
          </div>
        ) : (
          state.agentMessages.map((msg) => (
            <div
              key={msg.id}
              className={`p-5 rounded-xl border space-y-3 ${
                msg.role === 'user'
                  ? 'bg-[#E7F1E8]/60 dark:bg-[#262626] border-[var(--cb-border)] ml-auto max-w-3xl'
                  : 'bg-[#F7F2E7] dark:bg-[#1B1B1B] border-[var(--cb-border)] max-w-4xl'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-[#526257] dark:text-[#B8B09C]">
                <span className="font-semibold">
                  {msg.role === 'user' ? state.profile.name : 'CareerBloom AI Agent'}
                </span>
                <span className="font-mono-num">
                  {msg.language.toUpperCase()}
                  {msg.source ? ` · ${msg.source === 'gemini' ? 'Gemini' : 'Deterministic'}` : ''}
                </span>
              </div>

              <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>

              {msg.nextBestAction && (
                <div className="p-3.5 rounded-lg bg-[#FFFDF6] dark:bg-[#262626] border border-[var(--cb-border)] text-xs space-y-1">
                  <p className="font-semibold text-[#2F6B4F] dark:text-[#D4AF37]">
                    {copy.nextBestActionTitle}
                  </p>
                  <p>{msg.nextBestAction}</p>
                </div>
              )}

              {msg.weeklyPlan && msg.weeklyPlan.length > 0 && (
                <div className="text-xs space-y-1.5">
                  <p className="font-semibold">{copy.weeklyPlanTitle}</p>
                  <ul className="list-disc pl-5 space-y-1 text-[#526257] dark:text-[#B8B09C]">
                    {msg.weeklyPlan.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* User Approval Workflow for Plan Changes */}
              {msg.proposals &&
                msg.proposals.map((prop) => (
                  <div
                    key={prop.id}
                    className="p-4 rounded-lg bg-[#E7F1E8] dark:bg-[#262626] border border-[#2F6B4F] dark:border-[#D4AF37] space-y-2.5 text-xs"
                  >
                    <p className="font-semibold flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#2F6B4F] dark:text-[#D4AF37]" />
                      Proposed Workspace Update: {prop.title}
                    </p>
                    <p className="text-[#526257] dark:text-[#B8B09C]">{prop.description}</p>
                    {prop.status === 'pending' ? (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => resolveAgentProposal(msg.id, prop.id, 'approved')}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] font-semibold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve & Apply
                        </button>
                        <button
                          type="button"
                          onClick={() => resolveAgentProposal(msg.id, prop.id, 'rejected')}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg border border-[var(--cb-border)] font-medium cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Dismiss
                        </button>
                      </div>
                    ) : (
                      <p className="font-semibold capitalize">Status: {prop.status}</p>
                    )}
                  </div>
                ))}
            </div>
          ))
        )}
      </div>

      {errorMsg && (
        <p className="text-xs text-red-700 dark:text-red-400" role="alert">
          {errorMsg}
        </p>
      )}

      {/* Prompt Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={copy.askPlaceholder}
          maxLength={2000}
          aria-label="Message to Personal AI Career Agent"
          className="flex-1 px-4 py-3 rounded-lg border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B] text-sm"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-sm font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          {sending ? 'Thinking...' : copy.send}
        </button>
      </form>
    </div>
  );
}
