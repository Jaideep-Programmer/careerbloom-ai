import React, { useState } from 'react';
import { ArrowRight, Check, Columns3, HelpCircle, Info, Sparkles } from 'lucide-react';
import { CAREER_TRACKS } from '../shared/catalog.ts';
import type { EducationStage, ProficiencyLevel, SupportedLanguage } from '../shared/types.ts';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { postApi } from '../utils/api.ts';

const INTEREST_DIMENSIONS = [
  { key: 'analyticalProblemSolving' as const, label: 'Analytical & Mathematical Problem Solving' },
  { key: 'buildingSoftwareSystems' as const, label: 'Building Software & Interactive Systems' },
  { key: 'dataAndResearch' as const, label: 'Data Patterns, AI & Research Exploration' },
  { key: 'visualDesignAndUx' as const, label: 'Visual Design, Interfaces & User Empathy' },
  { key: 'securityAndInfrastructure' as const, label: 'Networks, Linux & Security Auditing' },
  { key: 'communicationAndLeadership' as const, label: 'Communication, Teamwork & Product Strategy' },
];

const QUICK_SKILLS = [
  { skillId: 'python-core', name: 'Python Programming' },
  { skillId: 'ts-js', name: 'TypeScript & Modern JavaScript' },
  { skillId: 'react-ui', name: 'React & UI Engineering' },
  { skillId: 'node-api', name: 'Node.js & REST APIs' },
  { skillId: 'sql-db', name: 'SQL & Databases' },
  { skillId: 'dsa-core', name: 'Data Structures & Algorithms' },
  { skillId: 'logic-math', name: 'Mathematical Logic' },
  { skillId: 'ml-foundations', name: 'Machine Learning Basics' },
];

export function DiscoverView() {
  const {
    state,
    updateProfile,
    recommendations,
    selectCareer,
    setActiveModule,
    upsertSkill,
    announce,
  } = useWorkspace();

  const { profile } = state;
  const [aiInsights, setAiInsights] = useState<
    Record<string, { personalizedWhy: string; firstWeekFocus: string }>
  >({});
  const [aiSource, setAiSource] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [expandedWhyId, setExpandedWhyId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const [newConstraint, setNewConstraint] = useState('');
  const [newGoal, setNewGoal] = useState('');

  const handleToggleSkill = (skillId: string, name: string, level: ProficiencyLevel | 'none') => {
    if (level === 'none') {
      updateProfile({
        skills: profile.skills.filter((s) => s.skillId !== skillId),
      });
    } else {
      upsertSkill(skillId, name, level, 'self_reported');
    }
  };

  const handleGetAiInsights = async () => {
    setLoadingAi(true);
    setAiError(null);
    try {
      const res = await postApi<{
        source: string;
        insights: { trackTitle: string; personalizedWhy: string; firstWeekFocus: string }[];
      }>('/api/ai/career-discover', {
        profile: {
          name: profile.name,
          stage: profile.stage,
          branch: profile.branch,
          interests: profile.interests,
          strengths: profile.strengths,
          skills: profile.skills.map((s) => ({
            skillId: s.skillId,
            name: s.name,
            proficiency: s.proficiency,
            evidenceSource: s.evidenceSource,
          })),
          preferredLanguage: profile.preferredLanguage,
          careerGoals: profile.careerGoals,
          selectedCareerId: profile.selectedCareerId,
          weeklyHours: profile.weeklyHours,
          budgetInr: profile.budgetInr,
          zeroBudgetMode: profile.zeroBudgetMode,
          constraints: profile.constraints,
          examPeriods: profile.examPeriods,
        },
        recommendedTrackTitles: recommendations.map((r) => r.career.title),
      });
      const mapped: Record<string, { personalizedWhy: string; firstWeekFocus: string }> = {};
      for (const item of res.insights) {
        mapped[item.trackTitle] = {
          personalizedWhy: item.personalizedWhy,
          firstWeekFocus: item.firstWeekFocus,
        };
      }
      setAiInsights(mapped);
      setAiSource(res.source);
      announce('Generated personalized career explanations');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not fetch personalized AI insights');
    } finally {
      setLoadingAi(false);
    }
  };

  const toggleCompare = (careerId: string) => {
    setCompareIds((prev) =>
      prev.includes(careerId)
        ? prev.filter((id) => id !== careerId)
        : prev.length >= 2
        ? [prev[1], careerId]
        : [...prev, careerId]
    );
  };

  const comparedTracks = compareIds
    .map((id) => recommendations.find((r) => r.career.id === id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return (
    <div className="space-y-10">
      <header className="space-y-2 border-b border-[var(--cb-border)] pb-6">
        <p className="text-xs font-medium text-[#2F6B4F] dark:text-[#D4AF37]">
          Module 01 · Personalized Onboarding & Transparent Assessment
        </p>
        <h1 className="font-display text-3xl font-semibold">Discover Your Career</h1>
        <p className="text-sm text-[#526257] dark:text-[#B8B09C] max-w-3xl">
          Calibrate your education stage, constraints, existing skills, and 6-dimension interest
          profile. Compatibility scores update live using transparent, inspectable weights.
        </p>
      </header>

      {/* Profile & Constraint Calibration Form */}
      <section className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-5">
          <h2 className="font-display text-xl font-semibold">1. Student Profile & Constraints</h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-xs font-medium">
              <span>Full Name</span>
              <input
                type="text"
                value={profile.name}
                onChange={(e) => updateProfile({ name: e.target.value, onboardingCompleted: true })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-sm"
              />
            </label>

            <label className="block space-y-1.5 text-xs font-medium">
              <span>Education Stage</span>
              <select
                value={profile.stage}
                onChange={(e) =>
                  updateProfile({ stage: e.target.value as EducationStage, onboardingCompleted: true }, true)
                }
                className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-sm"
              >
                <option value="class10">Class 10 (Stream Discovery)</option>
                <option value="intermediate">Intermediate / 11th–12th</option>
                <option value="undergraduate">Undergraduate (B.Tech / Degree)</option>
                <option value="final_year">Final-Year (Placements / Grad)</option>
              </select>
            </label>

            <label className="block space-y-1.5 text-xs font-medium">
              <span>Branch / Stream</span>
              <input
                type="text"
                value={profile.branch}
                placeholder="e.g., B.Tech CSE, MPC, Commerce"
                onChange={(e) => updateProfile({ branch: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-sm"
              />
            </label>

            <label className="block space-y-1.5 text-xs font-medium">
              <span>Preferred Language</span>
              <select
                value={profile.preferredLanguage}
                onChange={(e) =>
                  updateProfile({ preferredLanguage: e.target.value as SupportedLanguage })
                }
                className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-sm"
              >
                <option value="en">English</option>
                <option value="hi">Hindi (हिंदी)</option>
                <option value="te">Telugu (తెలుగు)</option>
              </select>
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-2">
            <label className="block space-y-1.5 text-xs font-medium">
              <span>
                Weekly Study Hours:{' '}
                <strong className="font-mono-num text-[#2F6B4F] dark:text-[#D4AF37]">
                  {profile.weeklyHours} hrs/week
                </strong>
              </span>
              <input
                type="range"
                min={2}
                max={35}
                value={profile.weeklyHours}
                onChange={(e) =>
                  updateProfile({ weeklyHours: Number(e.target.value) }, true)
                }
                className="w-full accent-[#2F6B4F] dark:accent-[#D4AF37]"
              />
            </label>

            <label className="block space-y-1.5 text-xs font-medium">
              <span>
                Monthly Learning Budget:{' '}
                <strong className="font-mono-num">₹{profile.budgetInr}</strong>
              </span>
              <input
                type="number"
                min={0}
                max={50000}
                step={250}
                disabled={profile.zeroBudgetMode}
                value={profile.zeroBudgetMode ? 0 : profile.budgetInr}
                onChange={(e) =>
                  updateProfile({ budgetInr: Math.max(0, Number(e.target.value)) })
                }
                className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-sm font-mono-num disabled:opacity-50"
              />
            </label>
          </div>

          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={profile.zeroBudgetMode}
              onChange={(e) =>
                updateProfile(
                  {
                    zeroBudgetMode: e.target.checked,
                    budgetInr: e.target.checked ? 0 : profile.budgetInr,
                  },
                  true
                )
              }
              className="w-4 h-4 accent-[#2F6B4F] dark:accent-[#D4AF37]"
            />
            <span>Enable Zero-Budget Journey (100% free open-courseware & tools)</span>
          </label>

          {/* Goals & Constraints */}
          <div className="space-y-3 pt-2 border-t border-[var(--cb-border)]">
            <div className="flex gap-2">
              <input
                type="text"
                value={newGoal}
                onChange={(e) => setNewGoal(e.target.value)}
                placeholder="Add a career goal (e.g., Summer 2027 Internship)"
                aria-label="Add career goal"
                className="flex-1 px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newGoal.trim()) return;
                  updateProfile({ careerGoals: [...profile.careerGoals, newGoal.trim()] });
                  setNewGoal('');
                }}
                className="px-3.5 py-2 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold cursor-pointer"
              >
                Add Goal
              </button>
            </div>
            <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
              Goals: {profile.careerGoals.join(' · ') || 'None added yet'}
            </p>

            <div className="flex gap-2">
              <input
                type="text"
                value={newConstraint}
                onChange={(e) => setNewConstraint(e.target.value)}
                placeholder="Add constraint (e.g., Hostel curfew, 2hr commute)"
                aria-label="Add constraint"
                className="flex-1 px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newConstraint.trim()) return;
                  updateProfile({ constraints: [...profile.constraints, newConstraint.trim()] });
                  setNewConstraint('');
                }}
                className="px-3.5 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs font-semibold cursor-pointer"
              >
                Add Constraint
              </button>
            </div>
            {profile.constraints.length > 0 && (
              <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                Constraints: {profile.constraints.join(' · ')}
              </p>
            )}
          </div>
        </div>

        {/* 2. Interest Assessment & Current Skills */}
        <div className="lg:col-span-6 space-y-6">
          <div className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-4">
            <h2 className="font-display text-xl font-semibold">
              2. Six-Dimension Interest Assessment (1–5)
            </h2>
            <div className="space-y-3.5">
              {INTEREST_DIMENSIONS.map((dim) => {
                const val = profile.interestScores[dim.key];
                return (
                  <label key={dim.key} className="block space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-medium">{dim.label}</span>
                      <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#D4AF37]">
                        {val} / 5
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      value={val}
                      onChange={(e) =>
                        updateProfile({
                          interestScores: {
                            ...profile.interestScores,
                            [dim.key]: Number(e.target.value),
                          },
                          onboardingCompleted: true,
                        })
                      }
                      className="w-full accent-[#2F6B4F] dark:accent-[#D4AF37]"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <div className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-4">
            <h2 className="font-display text-xl font-semibold">3. Existing Skills & Proficiency</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {QUICK_SKILLS.map((sk) => {
                const existing = profile.skills.find((s) => s.skillId === sk.skillId);
                return (
                  <label key={sk.skillId} className="block text-xs space-y-1">
                    <span className="font-medium block truncate">{sk.name}</span>
                    <select
                      value={existing?.proficiency ?? 'none'}
                      onChange={(e) =>
                        handleToggleSkill(
                          sk.skillId,
                          sk.name,
                          e.target.value as ProficiencyLevel | 'none'
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs"
                    >
                      <option value="none">Not yet learned</option>
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Recommended Top 3 Career Tracks */}
      <section className="space-y-5 pt-4 border-t border-[var(--cb-border)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold">
              Top 3 Recommended Career Paths
            </h2>
            <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
              Ranked deterministically from your interests (35%), skill readiness (30%), budget/time (20%), and stage fit (15%).
            </p>
          </div>
          <button
            type="button"
            onClick={handleGetAiInsights}
            disabled={loadingAi}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {loadingAi ? 'Personalizing Insights...' : 'Enrich with Gemini Insights'}
          </button>
        </div>

        {aiError && (
          <p className="text-xs text-red-700 dark:text-red-400" role="alert">
            {aiError}
          </p>
        )}
        {aiSource && (
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
            Personalization source: {aiSource === 'gemini' ? 'Gemini 4 Flash (Live)' : 'Deterministic Profile Engine'}
          </p>
        )}

        {/* Transparent Disclaimer */}
        <div className="p-4 rounded-xl bg-[#E7F1E8] dark:bg-[#262626] border border-[var(--cb-border)] flex items-start gap-3 text-xs text-[#1F2A22] dark:text-[#F8F5EE]">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#2F6B4F] dark:text-[#D4AF37]" />
          <p>
            Compatibility percentages are transparent heuristic alignment metrics built from your
            inputs and role requirements—not scientifically validated aptitude tests or employment
            guarantees.
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {recommendations.map((rec, idx) => {
            const isSelected = profile.selectedCareerId === rec.career.id;
            const isComparing = compareIds.includes(rec.career.id);
            const insight = aiInsights[rec.career.title];
            const showWhy = expandedWhyId === rec.career.id;

            return (
              <div
                key={rec.career.id}
                className={`p-6 rounded-xl border flex flex-col justify-between gap-5 ${
                  isSelected
                    ? 'bg-[#E7F1E8]/70 dark:bg-[#262626] border-[#2F6B4F] dark:border-[#D4AF37]'
                    : 'bg-[#F7F2E7] dark:bg-[#1B1B1B] border-[var(--cb-border)]'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#526257] dark:text-[#B8B09C]">
                    <span className="font-mono-num">Rank 0{idx + 1}</span>
                    <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#D4AF37]">
                      {rec.compatibility.totalScore}% Alignment
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-xl font-semibold">{rec.career.title}</h3>
                    <p className="text-xs text-[#526257] dark:text-[#B8B09C] mt-1.5 leading-relaxed">
                      {rec.career.summary}
                    </p>
                  </div>

                  {insight && (
                    <div className="p-3.5 rounded-lg bg-[#FFFDF6] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-1.5 text-xs">
                      <p className="font-semibold text-[#2F6B4F] dark:text-[#F3D27A]">
                        AI Personalized Note
                      </p>
                      <p>{insight.personalizedWhy}</p>
                      <p className="text-[#526257] dark:text-[#B8B09C]">
                        <strong>Week 1 Focus:</strong> {insight.firstWeekFocus}
                      </p>
                    </div>
                  )}

                  <div className="space-y-2 text-xs">
                    <p>
                      <strong>Qualifications:</strong> {rec.career.requiredQualifications[0]}
                    </p>
                    <p>
                      <strong>Core Skills:</strong>{' '}
                      {rec.career.requiredSkills.map((s) => s.name).join(', ')}
                    </p>
                    <p>
                      <strong>Alternative Path:</strong> {rec.career.alternativePathways[0]}
                    </p>
                    <p className="text-[#2F6B4F] dark:text-[#D4AF37]">
                      <strong>Advantages:</strong> {rec.career.advantages[0]}
                    </p>
                    <p className="text-[#526257] dark:text-[#B8B09C]">
                      <strong>Challenges:</strong> {rec.career.challenges[0]}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedWhyId(showWhy ? null : rec.career.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#F3D27A] hover:underline cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    {showWhy ? 'Hide Compatibility Math' : 'Why This Recommendation'}
                  </button>

                  {showWhy && (
                    <div className="p-3.5 rounded-lg bg-[#FFFDF6] dark:bg-[#0F0F0F] border border-[var(--cb-border)] text-xs space-y-1.5 font-mono-num">
                      <p>{rec.compatibility.formulaSummary}</p>
                      <ul className="list-disc pl-4 space-y-1 font-sans text-[#526257] dark:text-[#B8B09C]">
                        {rec.compatibility.matchingReasons.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                        {rec.compatibility.assumptions.slice(0, 2).map((a) => (
                          <li key={a}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="space-y-2 pt-2 border-t border-[var(--cb-border)]">
                  <button
                    type="button"
                    onClick={() => {
                      selectCareer(rec.career.id);
                      setActiveModule('roadmap');
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#2F6B4F] hover:bg-[#24543D] dark:bg-[#D4AF37] dark:hover:bg-[#E2C156] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold cursor-pointer"
                  >
                    {isSelected ? (
                      <>
                        <Check className="w-4 h-4" /> Selected · Open Roadmap
                      </>
                    ) : (
                      <>
                        Select Path & Build Roadmap <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompare(rec.career.id)}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[var(--cb-border)] text-xs font-medium cursor-pointer"
                  >
                    <Columns3 className="w-3.5 h-3.5" />
                    {isComparing ? 'Remove from Comparison' : 'Compare Side-by-Side'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Side-by-Side Comparison Table */}
        {comparedTracks.length === 2 && (
          <div className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold">Side-by-Side Career Comparison</h3>
              <button
                type="button"
                onClick={() => setActiveModule('twin')}
                className="text-xs font-semibold text-[#2F6B4F] dark:text-[#F3D27A] hover:underline cursor-pointer"
              >
                Simulate in Digital Twin →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--cb-border)]">
                    <th className="py-2.5 pr-4 font-semibold">Dimension</th>
                    <th className="py-2.5 px-4 font-semibold">{comparedTracks[0].career.title}</th>
                    <th className="py-2.5 pl-4 font-semibold">{comparedTracks[1].career.title}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--cb-border)]">
                  <tr>
                    <td className="py-2.5 pr-4 font-medium">Alignment Score</td>
                    <td className="py-2.5 px-4 font-mono-num">{comparedTracks[0].compatibility.totalScore}%</td>
                    <td className="py-2.5 pl-4 font-mono-num">{comparedTracks[1].compatibility.totalScore}%</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium">Estimated Baseline Hours</td>
                    <td className="py-2.5 px-4 font-mono-num">{comparedTracks[0].career.baseLearningHours} hrs</td>
                    <td className="py-2.5 pl-4 font-mono-num">{comparedTracks[1].career.baseLearningHours} hrs</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium">Top Key Gaps</td>
                    <td className="py-2.5 px-4">{comparedTracks[0].compatibility.gapsToClose.join('; ') || 'None'}</td>
                    <td className="py-2.5 pl-4">{comparedTracks[1].compatibility.gapsToClose.join('; ') || 'None'}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium">Alternative Pathway</td>
                    <td className="py-2.5 px-4">{comparedTracks[0].career.alternativePathways[0]}</td>
                    <td className="py-2.5 pl-4">{comparedTracks[1].career.alternativePathways[0]}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
