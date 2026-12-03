import React, { useMemo, useState } from 'react';
import { GitCompare, Info } from 'lucide-react';
import { CAREER_TRACKS } from '../shared/catalog.ts';
import { simulateDigitalTwin } from '../shared/engine.ts';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { DigitalTwinTrajectoryChart } from './Charts.tsx';

export function DigitalTwinView() {
  const { state, selectCareer, setActiveModule } = useWorkspace();

  const [careerAId, setCareerAId] = useState(
    state.profile.selectedCareerId || CAREER_TRACKS[0].id
  );
  const [careerBId, setCareerBId] = useState(CAREER_TRACKS[1].id);
  const [weeklyHours, setWeeklyHours] = useState(state.profile.weeklyHours);
  const [skillHeadstartPercent, setSkillHeadstartPercent] = useState(15);
  const [monthlyBudgetInr, setMonthlyBudgetInr] = useState(state.profile.budgetInr);

  const comparison = useMemo(
    () =>
      simulateDigitalTwin(
        {
          careerAId,
          careerBId,
          weeklyHours,
          skillHeadstartPercent,
          monthlyBudgetInr,
        },
        state.profile
      ),
    [careerAId, careerBId, weeklyHours, skillHeadstartPercent, monthlyBudgetInr, state.profile]
  );

  const maxWeeks = Math.max(
    10,
    comparison.trackA.estimatedWeeks,
    comparison.trackB.estimatedWeeks
  );

  return (
    <div className="space-y-8">
      <header className="space-y-1 border-b border-[var(--cb-border)] pb-6">
        <p className="text-xs font-medium text-[#2F6B4F] dark:text-[#D4AF37]">
          Signature Innovation · Career Digital Twin Simulator
        </p>
        <h1 className="font-display text-3xl font-semibold">Career Digital Twin</h1>
        <p className="text-xs text-[#526257] dark:text-[#B8B09C] max-w-3xl">
          Test "what-if" scenarios comparing two career paths across weekly study hours, starting
          skill headstart, and budget—showing realistic schedule trade-offs and explicit model
          assumptions.
        </p>
      </header>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Controls */}
        <section className="lg:col-span-5 p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-5">
          <h2 className="font-display text-xl font-semibold flex items-center gap-2">
            <GitCompare className="w-5 h-5 text-[#2F6B4F] dark:text-[#D4AF37]" />
            Simulation Parameters
          </h2>

          <label className="block space-y-1.5 text-xs font-medium">
            <span>Career Path A</span>
            <select
              value={careerAId}
              onChange={(e) => setCareerAId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-sm"
            >
              {CAREER_TRACKS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5 text-xs font-medium">
            <span>Career Path B</span>
            <select
              value={careerBId}
              onChange={(e) => setCareerBId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-sm"
            >
              {CAREER_TRACKS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5 text-xs font-medium">
            <span>
              Weekly Learning Hours:{' '}
              <strong className="font-mono-num text-[#2F6B4F] dark:text-[#D4AF37]">
                {weeklyHours} hrs/week
              </strong>
            </span>
            <input
              type="range"
              min={2}
              max={35}
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(Number(e.target.value))}
              className="w-full accent-[#2F6B4F] dark:accent-[#D4AF37]"
            />
          </label>

          <label className="block space-y-1.5 text-xs font-medium">
            <span>
              Existing Skill Headstart Floor:{' '}
              <strong className="font-mono-num text-[#2F6B4F] dark:text-[#D4AF37]">
                {skillHeadstartPercent}%
              </strong>
            </span>
            <input
              type="range"
              min={0}
              max={75}
              step={5}
              value={skillHeadstartPercent}
              onChange={(e) => setSkillHeadstartPercent(Number(e.target.value))}
              className="w-full accent-[#2F6B4F] dark:accent-[#D4AF37]"
            />
          </label>

          <label className="block space-y-1.5 text-xs font-medium">
            <span>
              Monthly Learning Budget:{' '}
              <strong className="font-mono-num text-[#2F6B4F] dark:text-[#D4AF37]">
                ₹{monthlyBudgetInr}
              </strong>
            </span>
            <input
              type="range"
              min={0}
              max={5000}
              step={250}
              value={monthlyBudgetInr}
              onChange={(e) => setMonthlyBudgetInr(Number(e.target.value))}
              className="w-full accent-[#2F6B4F] dark:accent-[#D4AF37]"
            />
          </label>
        </section>

        {/* Live Twin Output */}
        <section className="lg:col-span-7 space-y-6">
          {/* Timeline Comparison Bars */}
          <div className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-semibold">
                Estimated Learning Schedule Comparison
              </h2>
              <span className="font-mono-num text-xs text-[#526257] dark:text-[#B8B09C]">
                Delta: {comparison.hoursDifferenceWeeks} wks · Exam buffer: +{comparison.examWeekBuffer} wks
              </span>
            </div>

            {[comparison.trackA, comparison.trackB].map((proj, idx) => {
              const barPct = Math.round((proj.estimatedWeeks / maxWeeks) * 100);
              return (
                <div key={`${proj.career.id}-${idx}`} className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">{proj.career.title}</span>
                    <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#D4AF37]">
                      {proj.estimatedWeeks} weeks ({proj.effectiveRemainingHours} hrs left)
                    </span>
                  </div>
                  <div className="h-3.5 rounded-full bg-[#FFFDF6] dark:bg-[#262626] border border-[var(--cb-border)] overflow-hidden">
                    <div
                      className="h-full bg-[#2F6B4F] dark:bg-[#D4AF37] transition-all duration-300"
                      style={{ width: `${Math.max(8, barPct)}%` }}
                    />
                  </div>
                  <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                    Coverage: <span className="font-mono-num">{proj.currentCoveragePercent}%</span> ·
                    Velocity: <span className="font-mono-num">{proj.weeklyMilestoneVelocity}</span> skills/wk ·{' '}
                    {proj.resourceAccessNote}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Trajectory Curve */}
          <div className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-3">
            <h3 className="font-display text-lg font-semibold">Projected Readiness Trajectory</h3>
            <DigitalTwinTrajectoryChart
              points={comparison.timelinePoints}
              labelA={comparison.trackA.career.shortTitle}
              labelB={comparison.trackB.career.shortTitle}
            />
          </div>

          {/* Trade-offs & Commit */}
          <div className="grid sm:grid-cols-2 gap-5">
            {[comparison.trackA, comparison.trackB].map((proj, idx) => (
              <div
                key={`card-${proj.career.id}-${idx}`}
                className="p-5 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] flex flex-col justify-between gap-4 text-xs"
              >
                <div className="space-y-2">
                  <h3 className="font-display text-base font-semibold">{proj.career.shortTitle}</h3>
                  <ul className="list-disc pl-4 space-y-1 text-[#526257] dark:text-[#B8B09C]">
                    {proj.tradeOffs.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    selectCareer(proj.career.id);
                    setActiveModule('roadmap');
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] font-semibold cursor-pointer"
                >
                  Adopt {proj.career.shortTitle} Path
                </button>
              </div>
            ))}
          </div>

          {/* Explicit Model Assumptions */}
          <div className="p-4 rounded-xl bg-[#E7F1E8] dark:bg-[#262626] border border-[var(--cb-border)] text-xs space-y-1.5">
            <p className="font-semibold flex items-center gap-1.5">
              <Info className="w-4 h-4 text-[#2F6B4F] dark:text-[#D4AF37]" />
              Model Assumptions & Transparency
            </p>
            <ul className="list-disc pl-5 space-y-1 text-[#526257] dark:text-[#B8B09C]">
              {comparison.assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
