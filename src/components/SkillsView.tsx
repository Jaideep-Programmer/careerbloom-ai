import React, { useEffect, useMemo, useState } from 'react';
import { Award, BookOpen, CheckCircle2, Download, ExternalLink, HelpCircle, Link2 } from 'lucide-react';
import { DIAGNOSTIC_QUESTIONS } from '../shared/catalog.ts';
import { buildSkillPassportMarkdown, isSafeExternalUrl } from '../shared/engine.ts';
import type { ProficiencyLevel } from '../shared/types.ts';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { downloadTextFile } from '../utils/storage.ts';
import { ProgressRing } from './Charts.tsx';

export function SkillsView() {
  const { state, skillGap, upsertSkill, announce } = useWorkspace();
  const [tab, setTab] = useState<'gaps' | 'quiz' | 'passport'>('gaps');
  const [freeOnlyFilter, setFreeOnlyFilter] = useState(state.profile.zeroBudgetMode);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [quizFeedback, setQuizFeedback] = useState<Record<string, boolean>>({});
  const [proofSkillId, setProofSkillId] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [proofError, setProofError] = useState<string | null>(null);

  useEffect(() => {
    setFreeOnlyFilter(state.profile.zeroBudgetMode);
  }, [state.profile.zeroBudgetMode]);

  const relevantQuestions = useMemo(() => {
    const roleSkillIds = new Set(skillGap.items.map((i) => i.requirement.skillId));
    const matched = DIAGNOSTIC_QUESTIONS.filter((q) => roleSkillIds.has(q.skillId));
    return matched.length > 0 ? matched : DIAGNOSTIC_QUESTIONS.slice(0, 5);
  }, [skillGap.items]);

  const handleAnswerQuestion = (questionId: string, optionIdx: number, correctIndex: number, skillId: string, skillName: string, level: ProficiencyLevel) => {
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
    const isCorrect = optionIdx === correctIndex;
    setQuizFeedback((prev) => ({ ...prev, [questionId]: isCorrect }));
    if (isCorrect) {
      upsertSkill(skillId, skillName, level === 'beginner' ? 'beginner' : 'intermediate', 'assessed', {
        lastAssessedScore: 100,
        evidenceNote: 'Verified via Skill DNA diagnostic check',
      });
      announce(`Passed assessment for ${skillName}; Skill Evidence Passport updated.`);
    }
  };

  const handleDownloadPassport = (format: 'md' | 'json') => {
    if (format === 'md') {
      const md = buildSkillPassportMarkdown(state.profile, skillGap);
      downloadTextFile('skill-evidence-passport.md', md);
    } else {
      downloadTextFile(
        'skill-evidence-passport.json',
        JSON.stringify(
          {
            learner: state.profile.name,
            stage: state.profile.stage,
            targetCareer: skillGap.careerTitle,
            coveragePercent: skillGap.coveragePercent,
            skills: state.profile.skills,
          },
          null,
          2
        ),
        'application/json;charset=utf-8'
      );
    }
    announce(`Downloaded Skill Evidence Passport (${format.toUpperCase()})`);
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--cb-border)] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#2F6B4F] dark:text-[#D4AF37]">
            Module 03 · Weighted Skill DNA & Evidence Passport
          </p>
          <h1 className="font-display text-3xl font-semibold">Learn & Upskill</h1>
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
            Target Track: {skillGap.careerTitle} · Weighted Coverage:{' '}
            <span className="font-mono-num font-semibold">{skillGap.coveragePercent}%</span>
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] self-start">
          {[
            { id: 'gaps' as const, label: 'Skill Gaps & Resources' },
            { id: 'quiz' as const, label: 'Diagnostic Quiz' },
            { id: 'passport' as const, label: 'Evidence Passport' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-[#2F6B4F] text-[#FFFDF6] dark:bg-[#D4AF37] dark:text-[#0F0F0F]'
                  : 'text-[#526257] dark:text-[#B8B09C]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {tab === 'gaps' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)]">
            <div className="flex items-center gap-5">
              <ProgressRing percent={skillGap.coveragePercent} size={86} label="Role Skill Coverage" />
              <div className="space-y-1 text-xs">
                <p className="text-sm font-semibold">Deterministic Weighted Skill Formula</p>
                <p className="text-[#526257] dark:text-[#B8B09C]">
                  Core skills carry 3× weight, important 2×, supplementary 1×. Assessed &
                  project-demonstrated skills earn 100% weight; self-reported skills earn 85%.
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={freeOnlyFilter}
                onChange={(e) => setFreeOnlyFilter(e.target.checked)}
                className="accent-[#2F6B4F] dark:accent-[#D4AF37]"
              />
              Show Free Learning Resources Only
            </label>
          </div>

          <div className="space-y-4">
            {skillGap.items.map((item) => {
              const resources = freeOnlyFilter
                ? item.requirement.resources.filter((r) => r.isFree)
                : item.requirement.resources;

              return (
                <div
                  key={item.requirement.skillId}
                  className="p-5 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs text-[#526257] dark:text-[#B8B09C] font-mono-num">
                        {item.requirement.category} · Weight {item.requirement.weight}/3 · Target:{' '}
                        {item.requirement.targetLevel}
                      </p>
                      <h2 className="font-display text-lg font-semibold">
                        {item.requirement.name}
                      </h2>
                    </div>

                    <div className="flex items-center gap-3">
                      <label className="text-xs flex items-center gap-2">
                        <span className="text-[#526257] dark:text-[#B8B09C]">Level:</span>
                        <select
                          aria-label={`Set proficiency for ${item.requirement.name}`}
                          value={item.currentLevel}
                          onChange={(e) => {
                            const val = e.target.value as ProficiencyLevel | 'none';
                            if (val !== 'none') {
                              upsertSkill(
                                item.requirement.skillId,
                                item.requirement.name,
                                val,
                                item.evidenceSource === 'none' ? 'self_reported' : item.evidenceSource
                              );
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs"
                        >
                          <option value="none">Not started</option>
                          <option value="beginner">Beginner</option>
                          <option value="intermediate">Intermediate</option>
                          <option value="advanced">Advanced</option>
                        </select>
                      </label>

                      <span className="font-mono-num text-xs font-semibold text-[#2F6B4F] dark:text-[#D4AF37]">
                        {item.weightedPointsEarned}/{item.weightedPointsMax} pts
                      </span>
                    </div>
                  </div>

                  {/* Resource List */}
                  <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--cb-border)]">
                    {resources.map((res) => (
                      <div
                        key={res.id}
                        className="p-3.5 rounded-lg bg-[#FFFDF6] dark:bg-[#262626] border border-[var(--cb-border)] flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <p className="font-semibold">{res.title}</p>
                          <p className="text-[#526257] dark:text-[#B8B09C]">
                            {res.provider} · {res.level} · {res.estimatedHours}h ·{' '}
                            <strong
                              className={
                                res.isFree
                                  ? 'text-[#2F6B4F] dark:text-[#D4AF37]'
                                  : 'text-amber-700 dark:text-amber-300'
                              }
                            >
                              {res.isFree ? 'Free Learning' : res.costLabel}
                            </strong>
                          </p>
                        </div>
                        {isSafeExternalUrl(res.url) && (
                          <a
                            href={res.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${res.title}`}
                            className="p-1.5 text-[#2F6B4F] dark:text-[#F3D27A] shrink-0"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'quiz' && (
        <div className="space-y-5">
          <div className="p-4 rounded-xl bg-[#E7F1E8] dark:bg-[#262626] border border-[var(--cb-border)] text-xs flex items-center gap-2.5">
            <HelpCircle className="w-4 h-4 text-[#2F6B4F] dark:text-[#D4AF37] shrink-0" />
            <p>
              Answering diagnostic checks correctly upgrades your skill from{' '}
              <strong>Self-Reported</strong> to <strong>Assessed</strong> evidence and boosts your
              Skill DNA progress ring.
            </p>
          </div>

          {relevantQuestions.map((q, idx) => {
            const chosen = selectedAnswers[q.id];
            const answered = chosen !== undefined;
            const correct = quizFeedback[q.id];
            return (
              <div
                key={q.id}
                className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-4"
              >
                <div className="text-xs text-[#526257] dark:text-[#B8B09C]">
                  Question 0{idx + 1} · {q.skillName} · {q.level}
                </div>
                <h3 className="font-display text-lg font-semibold">{q.question}</h3>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, optIdx) => {
                    const isThisChosen = chosen === optIdx;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          handleAnswerQuestion(
                            q.id,
                            optIdx,
                            q.correctIndex,
                            q.skillId,
                            q.skillName,
                            q.level
                          )
                        }
                        className={`text-left p-3.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                          isThisChosen
                            ? optIdx === q.correctIndex
                              ? 'bg-[#E7F1E8] dark:bg-[#262626] border-[#2F6B4F] dark:border-[#D4AF37] font-semibold'
                              : 'bg-red-50 dark:bg-red-950/40 border-red-600'
                            : 'bg-[#FFFDF6] dark:bg-[#262626] border-[var(--cb-border)] hover:border-[#2F6B4F]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {answered && (
                  <div className="p-3.5 rounded-lg bg-[#FFFDF6] dark:bg-[#0F0F0F] border border-[var(--cb-border)] text-xs space-y-1">
                    <p
                      className={`font-semibold ${
                        correct
                          ? 'text-[#2F6B4F] dark:text-[#D4AF37]'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {correct
                        ? 'Correct — Skill Evidence Passport updated to Assessed.'
                        : 'Not quite — Review the explanation below and retry.'}
                    </p>
                    <p className="text-[#526257] dark:text-[#B8B09C]">{q.explanation}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'passport' && (
        <div className="space-y-6">
          <div className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
                <Award className="w-5 h-5 text-[#2F6B4F] dark:text-[#D4AF37]" />
                Skill Evidence Passport
              </h2>
              <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                Transparent distinction between Self-Reported, Quiz-Assessed, and
                Project-Demonstrated skills.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleDownloadPassport('md')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Markdown
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPassport('json')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[var(--cb-border)] text-xs font-semibold cursor-pointer"
              >
                Export JSON
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const targetId = proofSkillId || skillGap.items[0]?.requirement.skillId;
              const targetItem = skillGap.items.find((i) => i.requirement.skillId === targetId);
              if (!targetItem) return;
              const trimmedUrl = proofUrl.trim();
              if (trimmedUrl && !isSafeExternalUrl(trimmedUrl)) {
                setProofError('Enter a valid https:// or http:// URL.');
                return;
              }
              setProofError(null);
              const levelToSave: ProficiencyLevel =
                targetItem.currentLevel === 'none' ? 'beginner' : targetItem.currentLevel;
              const evidenceTier = trimmedUrl
                ? 'project_demonstrated'
                : targetItem.evidenceSource === 'none'
                ? 'self_reported'
                : targetItem.evidenceSource;
              upsertSkill(
                targetItem.requirement.skillId,
                targetItem.requirement.name,
                levelToSave,
                evidenceTier,
                {
                  evidenceUrl: trimmedUrl || undefined,
                  evidenceNote: proofNote.trim() || 'Linked evidence in Skill Passport',
                }
              );
              setProofUrl('');
              setProofNote('');
              announce(`Updated evidence proof for ${targetItem.requirement.name}`);
            }}
            className="p-5 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] grid sm:grid-cols-12 gap-3 items-end text-xs"
          >
            <label className="sm:col-span-3 block space-y-1 font-medium">
              <span>Skill to Verify</span>
              <select
                value={proofSkillId || skillGap.items[0]?.requirement.skillId || ''}
                onChange={(e) => setProofSkillId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626]"
              >
                {skillGap.items.map((item) => (
                  <option key={item.requirement.skillId} value={item.requirement.skillId}>
                    {item.requirement.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="sm:col-span-4 block space-y-1 font-medium">
              <span>GitHub / Demo URL (Upgrades to Project Evidence)</span>
              <input
                type="url"
                value={proofUrl}
                onChange={(e) => setProofUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626]"
              />
            </label>

            <label className="sm:col-span-3 block space-y-1 font-medium">
              <span>Verification Note</span>
              <input
                type="text"
                value={proofNote}
                onChange={(e) => setProofNote(e.target.value)}
                placeholder="e.g., Built CRUD API + tests"
                className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626]"
              />
            </label>

            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] font-semibold cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                Attach Proof
              </button>
            </div>

            {proofError && (
              <p className="sm:col-span-12 text-red-700 dark:text-red-400" role="alert">
                {proofError}
              </p>
            )}
          </form>

          <div className="overflow-x-auto rounded-xl border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--cb-border)]">
                  <th className="py-3 px-4 font-semibold">Skill</th>
                  <th className="py-3 px-4 font-semibold">Proficiency</th>
                  <th className="py-3 px-4 font-semibold">Evidence Tier</th>
                  <th className="py-3 px-4 font-semibold">Verification Proof</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cb-border)]">
                {skillGap.items.map((item) => {
                  const userSkill = state.profile.skills.find(
                    (s) => s.skillId === item.requirement.skillId
                  );
                  return (
                    <tr key={item.requirement.skillId}>
                      <td className="py-3 px-4 font-medium">{item.requirement.name}</td>
                      <td className="py-3 px-4 capitalize">{item.currentLevel}</td>
                      <td className="py-3 px-4">
                        {item.evidenceSource === 'project_demonstrated' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#2F6B4F] dark:text-[#D4AF37]">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Project-Demonstrated
                          </span>
                        )}
                        {item.evidenceSource === 'assessed' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#2F6B4F] dark:text-[#F3D27A]">
                            <BookOpen className="w-3.5 h-3.5" /> Assessed (Quiz)
                          </span>
                        )}
                        {item.evidenceSource === 'self_reported' && 'Self-Reported (85% weight)'}
                        {item.evidenceSource === 'none' && 'Unverified / Missing'}
                      </td>
                      <td className="py-3 px-4 text-[#526257] dark:text-[#B8B09C]">
                        {userSkill?.evidenceUrl && isSafeExternalUrl(userSkill.evidenceUrl) ? (
                          <a
                            href={userSkill.evidenceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline text-[#2F6B4F] dark:text-[#F3D27A]"
                          >
                            View GitHub Evidence
                          </a>
                        ) : userSkill?.lastAssessedScore !== undefined ? (
                          `Diagnostic Score: ${userSkill.lastAssessedScore}%`
                        ) : (
                          userSkill?.evidenceNote || 'Pass quiz or ship project to verify'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
