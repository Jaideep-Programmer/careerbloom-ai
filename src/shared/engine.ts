import { CAREER_TRACKS } from './catalog.ts';
import type {
  ApplicationRecord,
  CareerRecommendation,
  CareerRoadmap,
  CareerTrack,
  CompatibilityBreakdown,
  DigitalTwinScenario,
  ExamPeriod,
  OpportunityItem,
  PrioritizedAction,
  ProficiencyLevel,
  ProjectBlueprint,
  ResumeKeywordAnalysis,
  RoadmapHorizon,
  RoadmapTask,
  SkillGapAnalysis,
  SkillGapItem,
  StudentProfile,
  UserSkill,
} from './types.ts';

const LEVEL_RANK: Record<ProficiencyLevel | 'none', number> = {
  none: 0,
  beginner: 1,
  intermediate: 2,
  advanced: 3,
};

export function addDaysISO(baseDateStr: string, offsetDays: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + offsetDays);
  return dt.toISOString().slice(0, 10);
}

export function todayISO(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeUntrustedText(input: string, maxLength = 20000): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/<\/?(system|assistant|developer|tool_call|untrusted_document)[^>]*>/gi, '[redacted-tag]')
    .replace(/ignore\s+(all\s+)?(previous|prior|above)\s+instructions/gi, '[filtered-directive]')
    .slice(0, maxLength)
    .trim();
}

export function isDateInExamWindow(dateIso: string, examPeriods: ExamPeriod[]): boolean {
  for (const exam of examPeriods) {
    const bufferStart = addDaysISO(exam.startDate, -1);
    if (dateIso >= bufferStart && dateIso <= exam.endDate) {
      return true;
    }
  }
  return false;
}

/**
 * 1. Deterministic Weighted Skill Gap Calculator
 */
export function calculateSkillGap(profile: StudentProfile, careerId?: string | null): SkillGapAnalysis {
  const track =
    CAREER_TRACKS.find((c) => c.id === (careerId || profile.selectedCareerId)) ?? CAREER_TRACKS[0];

  const skillMap = new Map<string, UserSkill>();
  for (const sk of profile.skills) {
    skillMap.set(sk.skillId, sk);
  }

  let totalWeight = 0;
  let earnedWeight = 0;
  let assessedSkillCount = 0;
  let demonstratedSkillCount = 0;

  const items: SkillGapItem[] = track.requiredSkills.map((req) => {
    const userSkill = skillMap.get(req.skillId);
    const currentLevel: ProficiencyLevel | 'none' = userSkill ? userSkill.proficiency : 'none';
    const evidenceSource = userSkill ? userSkill.evidenceSource : 'none';

    if (evidenceSource === 'assessed') assessedSkillCount += 1;
    if (evidenceSource === 'project_demonstrated') demonstratedSkillCount += 1;

    const targetRank = LEVEL_RANK[req.targetLevel];
    const currentRank = LEVEL_RANK[currentLevel];
    const ratio = targetRank > 0 ? Math.min(1, currentRank / targetRank) : 1;

    // Slight evidence quality multiplier: assessed/project_demonstrated count at 100%, self_reported at 85%
    const evidenceMultiplier =
      evidenceSource === 'self_reported' ? 0.85 : evidenceSource === 'none' ? 0 : 1.0;

    const maxPoints = req.weight * 10;
    const earnedPoints = Math.round(maxPoints * ratio * evidenceMultiplier * 10) / 10;

    totalWeight += maxPoints;
    earnedWeight += earnedPoints;

    const gapSeverity = currentRank >= targetRank ? 0 : currentRank > 0 ? 1 : 2;
    const filteredResources = profile.zeroBudgetMode
      ? req.resources.filter((r) => r.isFree)
      : req.resources.filter((r) => r.isFree || profile.budgetInr >= 500);

    return {
      requirement: req,
      currentLevel,
      evidenceSource,
      gapSeverity,
      weightedPointsEarned: earnedPoints,
      weightedPointsMax: maxPoints,
      filteredResources: filteredResources.length > 0 ? filteredResources : req.resources.filter((r) => r.isFree),
    };
  });

  items.sort((a, b) => {
    if (b.gapSeverity !== a.gapSeverity) return b.gapSeverity - a.gapSeverity;
    return b.requirement.weight - a.requirement.weight;
  });

  const coveragePercent = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;

  return {
    careerId: track.id,
    careerTitle: track.title,
    coveragePercent,
    earnedWeight: Math.round(earnedWeight * 10) / 10,
    totalWeight,
    assessedSkillCount,
    demonstratedSkillCount,
    items,
  };
}

const TRACK_GOAL_KEYWORDS: Record<string, string[]> = {
  'fullstack-engineer': ['full-stack', 'fullstack', 'web', 'react', 'backend', 'frontend', 'sde', 'software', 'node', 'typescript'],
  'applied-ai-engineer': ['ai', 'ml', 'machine learning', 'deep learning', 'llm', 'python', 'intelligence', 'research'],
  'data-analytics-engineer': ['data', 'analytics', 'analyst', 'sql', 'bi', 'statistics', 'pandas', 'dashboard'],
  'cybersecurity-cloud': ['security', 'cyber', 'cloud', 'linux', 'network', 'owasp', 'devsecops', 'ethical'],
  'product-ux-technologist': ['design', 'ux', 'ui', 'product', 'figma', 'accessibility', 'css', 'prototype'],
  'stem-cs-foundation-track': ['stream', 'mpc', 'class 10', 'intermediate', 'board', 'foundation', 'olympiad', 'coding'],
};

/**
 * 2. Transparent Career Compatibility Engine
 */
export function computeCompatibility(profile: StudentProfile, track: CareerTrack): CompatibilityBreakdown {
  const weights = {
    interest: 0.35,
    skill: 0.30,
    constraint: 0.20,
    stage: 0.15,
  };

  // Interest score (0-100) from 6-dimension scores + freeform interests
  const idealKeys = track.idealInterests;
  const interestAvg =
    idealKeys.reduce((acc, key) => acc + (profile.interestScores[key] ?? 3), 0) /
    Math.max(1, idealKeys.length);
  let interestScore = Math.round(((interestAvg - 1) / 4) * 100);
  const interestText = profile.interests.join(' ').toLowerCase();
  const trackKeywords = TRACK_GOAL_KEYWORDS[track.id] ?? [];
  if (trackKeywords.some((kw) => interestText.includes(kw))) {
    interestScore = Math.min(100, interestScore + 10);
  }

  // Skill readiness score (0-100)
  const gap = calculateSkillGap(profile, track.id);
  const skillReadinessScore = gap.coveragePercent;

  // Constraint, budget, and weekly time fit (0-100)
  let constraintFitScore = 72;
  const hasPaidOption = track.requiredSkills.some((s) => s.resources.some((r) => !r.isFree));
  if (profile.zeroBudgetMode || profile.budgetInr === 0) {
    constraintFitScore += track.minBudgetInr === 0 ? 18 : -25;
  } else if (profile.budgetInr < track.minBudgetInr) {
    constraintFitScore -= 30;
  } else if (profile.budgetInr >= 1500 && hasPaidOption) {
    constraintFitScore += 12;
  } else {
    constraintFitScore += 8;
  }

  const remainingHours = Math.max(20, Math.round(track.baseLearningHours * (1 - skillReadinessScore / 100)));
  const estimatedWeeks = remainingHours / Math.max(2, profile.weeklyHours);
  if (profile.weeklyHours <= 8) {
    constraintFitScore += track.baseLearningHours <= 190 ? 12 : -12;
  } else if (estimatedWeeks <= 18) {
    constraintFitScore += 10;
  } else if (estimatedWeeks > 40) {
    constraintFitScore -= 14;
  }
  constraintFitScore = Math.max(15, Math.min(100, constraintFitScore));

  // Stage & goal alignment (0-100)
  const stageFits = track.stagesFit.includes(profile.stage);
  let stageAlignmentScore = stageFits ? 80 : 42;
  const goalText = profile.careerGoals.join(' ').toLowerCase();
  const trackWords = track.title.toLowerCase().split(/\s+/);
  const matchedGoalWords =
    trackWords.filter((w) => w.length > 3 && goalText.includes(w)).length +
    trackKeywords.filter((kw) => goalText.includes(kw)).length;
  if (matchedGoalWords > 0) {
    stageAlignmentScore = Math.min(100, stageAlignmentScore + Math.min(20, matchedGoalWords * 10));
  }

  const totalScore = Math.round(
    interestScore * weights.interest +
      skillReadinessScore * weights.skill +
      constraintFitScore * weights.constraint +
      stageAlignmentScore * weights.stage
  );

  const matchingReasons: string[] = [];
  if (interestScore >= 65) {
    matchingReasons.push(`Strong alignment (${interestScore}%) with your ${idealKeys.join(', ').replace(/([A-Z])/g, ' $1').toLowerCase()} interests.`);
  }
  if (skillReadinessScore >= 25) {
    matchingReasons.push(`Existing skills already cover ${skillReadinessScore}% of weighted core requirements.`);
  }
  if (matchedGoalWords > 0) {
    matchingReasons.push(`Directly supports your stated goal (${profile.careerGoals[0] || 'target role'}).`);
  }
  if (profile.zeroBudgetMode && track.minBudgetInr === 0) {
    matchingReasons.push('100% compatible with Zero-Budget Journey using free open resources.');
  }
  if (stageFits) {
    matchingReasons.push(`Well-suited for your current education stage (${profile.stage.replace('_', ' ')}).`);
  }

  const gapsToClose = gap.items
    .filter((item) => item.gapSeverity > 0)
    .slice(0, 3)
    .map((item) => `${item.requirement.name} (target: ${item.requirement.targetLevel})`);

  return {
    interestScore,
    skillReadinessScore,
    constraintFitScore,
    stageAlignmentScore,
    totalScore,
    weights,
    formulaSummary: `(${interestScore} × 0.35 Interest) + (${skillReadinessScore} × 0.30 Skill Fit) + (${constraintFitScore} × 0.20 Budget/Time) + (${stageAlignmentScore} × 0.15 Stage/Goal) = ${totalScore}%`,
    assumptions: [
      `Assumes ${profile.weeklyHours} study hours/week sustained consistently.`,
      'Self-reported skills are weighted at 85% until verified via quiz or project evidence.',
      'Compatibility reflects alignment with catalog requirements—not guaranteed hiring or scientifically standardized psychometric aptitude.',
    ],
    matchingReasons: matchingReasons.length > 0 ? matchingReasons : ['Matches foundational exploration goals.'],
    gapsToClose,
  };
}

export function recommendCareers(profile: StudentProfile): CareerRecommendation[] {
  const recommendations = CAREER_TRACKS.map((career) => ({
    career,
    compatibility: computeCompatibility(profile, career),
    disclaimer:
      'Exploratory alignment metric based on your inputs and role requirements—not a scientifically validated aptitude test or job guarantee.',
  }));

  recommendations.sort((a, b) => b.compatibility.totalScore - a.compatibility.totalScore);
  return recommendations.slice(0, 3);
}

/**
 * 3. Adaptive Career GPS Scheduler (7d / 30d / 90d) + Exam-Aware + Recovery
 */
export function generateRoadmap(
  profile: StudentProfile,
  horizon: RoadmapHorizon,
  startDateIso: string = todayISO(),
  aiSuggestedTasks?: Array<{
    title: string;
    description: string;
    estimatedMinutes: number;
    skillName: string;
    outcome: string;
    isMilestone?: boolean;
  }>
): CareerRoadmap {
  const track =
    CAREER_TRACKS.find((c) => c.id === profile.selectedCareerId) ?? recommendCareers(profile)[0].career;
  const gap = calculateSkillGap(profile, track.id);

  const totalDays = horizon === '7d' ? 7 : horizon === '30d' ? 30 : 90;
  const weeklyCapacityMinutes = Math.max(0, Math.floor(profile.weeklyHours * 60));
  const dailyBudgetMinutes = Math.ceil(weeklyCapacityMinutes / 6); // six active study days per seven-day block

  // Build ordered blueprint tasks from highest-priority skill gaps (or validated AI tasks)
  const rawTasks: Array<Omit<RoadmapTask, 'id' | 'dayOffset' | 'scheduledDate' | 'examAdjusted'>> = [];

  const useAiTasks = Boolean(aiSuggestedTasks && aiSuggestedTasks.length >= 3);
  if (aiSuggestedTasks && useAiTasks) {
    aiSuggestedTasks.slice(0, horizon === '7d' ? 5 : horizon === '30d' ? 10 : 15).forEach((t, idx) => {
      const matchedGap =
        gap.items.find((g) => g.requirement.name.toLowerCase().includes(t.skillName.toLowerCase().slice(0, 5))) ??
        gap.items[idx % gap.items.length];
      const resource = matchedGap.filteredResources[0];
      rawTasks.push({
        title: t.title,
        description: t.description,
        estimatedMinutes: Math.min(dailyBudgetMinutes, Math.max(30, Math.round(t.estimatedMinutes))),
        skillId: matchedGap.requirement.skillId,
        prerequisites: idx > 0 ? [rawTasks[idx - 1].title] : [],
        resourceTitle: resource?.title ?? 'Official Documentation',
        resourceUrl: resource?.url ?? 'https://developer.mozilla.org/',
        isFree: resource?.isFree ?? true,
        outcome: t.outcome,
        status: 'pending',
        recoveryTag: false,
        isMilestone: Boolean(t.isMilestone),
      });
    });
  } else {
    const gapsToSchedule = gap.items.filter((i) => i.gapSeverity > 0);
    const activeItems = gapsToSchedule.length > 0 ? gapsToSchedule : gap.items;
    const targetTaskCount = horizon === '7d' ? 5 : horizon === '30d' ? 10 : 15;

    for (let i = 0; i < targetTaskCount; i += 1) {
      const item = activeItems[i % activeItems.length];
      const res = item.filteredResources[0];
      const stepPhase = Math.floor(i / activeItems.length) + 1;
      const prevTitle = i > 0 && stepPhase > 1 ? rawTasks[i - activeItems.length]?.title : undefined;

      const phaseLabel =
        stepPhase === 1
          ? 'Core Concept Study'
          : stepPhase === 2
          ? 'Guided Practice & Exercises'
          : 'Applied Mini-Build & Self-Check';

      rawTasks.push({
        title: `${item.requirement.name}: ${phaseLabel}`,
        description: `Focused session using ${res?.title ?? 'curated free resource'} (${res?.costLabel ?? 'Free'}).`,
        estimatedMinutes: Math.min(dailyBudgetMinutes, stepPhase === 3 ? 90 : 60),
        skillId: item.requirement.skillId,
        prerequisites: prevTitle ? [prevTitle] : [],
        resourceTitle: res?.title ?? 'Official Guide',
        resourceUrl: res?.url ?? 'https://roadmap.sh/',
        isFree: res?.isFree ?? true,
        outcome:
          stepPhase === 3
            ? `Publish a verified practice artifact or pass ${item.requirement.name} diagnostic quiz.`
            : `Complete notes & 3 practical drills for ${item.requirement.name}.`,
        status: 'pending',
        recoveryTag: false,
        isMilestone: stepPhase === 3 || i === targetTaskCount - 1,
      });
    }
  }

  // Schedule monotonically; never wrap to an earlier date or exceed the
  // capacity of a seven-day block starting at the requested start date.
  const scheduled: RoadmapTask[] = [];
  const usedMinutesPerDay = new Map<number, number>();
  const usedMinutesPerWeek = new Map<number, number>();
  const dates = Array.from({ length: totalDays }, (_, d) => addDaysISO(startDateIso, d));
  const examDays = dates.map(date => isDateInExamWindow(date, profile.examPeriods));
  const examProtectedDays = examDays.filter(Boolean).length;
  let cursorDay = 0;
  for (let i = 0; i < rawTasks.length && weeklyCapacityMinutes > 0; i += 1) {
    const task = rawTasks[i];
    let placed = false;
    for (let d = cursorDay; d < totalDays; d += 1) {
      if (examDays[d]) continue;
      const week = Math.floor(d / 7);
      const weekRemaining = weeklyCapacityMinutes - (usedMinutesPerWeek.get(week) ?? 0);
      const dayRemaining = dailyBudgetMinutes - (usedMinutesPerDay.get(d) ?? 0);
      if (task.estimatedMinutes <= 0 || task.estimatedMinutes > Math.min(weekRemaining, dayRemaining)) continue;
      scheduled.push({
        ...task, id: `task-${horizon}-${i + 1}`, dayOffset: d,
        scheduledDate: dates[d], examAdjusted: examDays.slice(cursorDay, d).some(Boolean),
      });
      usedMinutesPerDay.set(d, (usedMinutesPerDay.get(d) ?? 0) + task.estimatedMinutes);
      usedMinutesPerWeek.set(week, (usedMinutesPerWeek.get(week) ?? 0) + task.estimatedMinutes);
      cursorDay = Math.min(totalDays, d + (horizon === '7d' ? 1 : horizon === '30d' ? 2 : 5));
      placed = true;
      break;
    }
    // A later prerequisite-dependent task must not overtake an unscheduled one.
    if (!placed) break;
  }

  scheduled.sort((a, b) => a.dayOffset - b.dayOffset);

  return {
    horizon,
    careerId: track.id,
    generatedAt: new Date().toISOString(),
    source: useAiTasks ? 'gemini_validated' : 'deterministic',
    tasks: scheduled,
    weeklyCapacityMinutes,
    examProtectedDays,
    recoveryActive: false,
  };
}

/**
 * Exam-Aware Rebalancer on an existing roadmap
 */
/** Allocate unfinished sessions in chronological order, preserving completed
 * evidence. Seven-day capacity blocks are anchored to the replan date.
 * A protected exam interval is skipped in one jump, even for long exams.
 */
function replanUnfinished(
  roadmap: CareerRoadmap,
  examPeriods: ExamPeriod[],
  weeklyHours: number,
  startDateIso: string,
  recovery: boolean
): CareerRoadmap {
  const weeklyCapacityMinutes = Math.max(0, Math.floor(weeklyHours * 60));
  if (weeklyCapacityMinutes === 0) return roadmap;
  const dailyCap = Math.ceil(weeklyCapacityMinutes / 7);
  const totalDays = roadmap.horizon === '7d' ? 7 : roadmap.horizon === '30d' ? 30 : 90;
  const examProtectedDays = Array.from({length: totalDays}, (_, i) =>
    isDateInExamWindow(addDaysISO(startDateIso, i), examPeriods)).filter(Boolean).length;
  const offsetOf = (date: string) => Math.round((Date.parse(date) - Date.parse(startDateIso)) / 86_400_000);
  const dayUsed = new Map<number, number>();
  const weekUsed = new Map<number, number>();
  const reserve = (offset: number, minutes: number) => {
    dayUsed.set(offset, (dayUsed.get(offset) ?? 0) + minutes);
    const week = Math.floor(offset / 7);
    weekUsed.set(week, (weekUsed.get(week) ?? 0) + minutes);
  };
  const completed = roadmap.tasks.filter(t => t.status === 'completed');
  for (const task of completed) {
    const offset = offsetOf(task.scheduledDate);
    if (Number.isFinite(offset) && offset >= 0) reserve(offset, task.estimatedMinutes);
  }
  let cursor = 0;
  const unfinished = roadmap.tasks.filter(t => t.status !== 'completed')
    .sort((a,b) => a.scheduledDate.localeCompare(b.scheduledDate) || a.dayOffset-b.dayOffset);
  const replanned = unfinished.map(task => {
    const missed = recovery && task.status === 'missed';
    const duration = Math.max(1, Math.min(dailyCap, missed ? Math.round(task.estimatedMinutes * 0.75) : task.estimatedMinutes));
    const originalOffset = offsetOf(task.scheduledDate);
    let offset = Math.max(cursor, recovery ? 0 : Number.isFinite(originalOffset) ? originalOffset : 0);
    let examAdjusted = false;
    while (true) {
      const date = addDaysISO(startDateIso, offset);
      const blocked = examPeriods.filter(e => date >= addDaysISO(e.startDate, -1) && date <= e.endDate);
      if (blocked.length) {
        const last = blocked.reduce((latest, e) => e.endDate > latest ? e.endDate : latest, date);
        offset = Math.max(offset + 1, offsetOf(last) + 1);
        examAdjusted = true;
        continue;
      }
      const week = Math.floor(offset / 7);
      if ((weekUsed.get(week) ?? 0) + duration > weeklyCapacityMinutes) {
        offset = (week + 1) * 7;
        continue;
      }
      if ((dayUsed.get(offset) ?? 0) + duration > dailyCap) {
        offset += 1;
        continue;
      }
      reserve(offset, duration);
      cursor = offset + 1;
      const moved = date !== task.scheduledDate || duration !== task.estimatedMinutes;
      return {
        ...task, dayOffset: offset, scheduledDate: date, estimatedMinutes: duration,
        status: missed || moved ? 'rescheduled' as const : task.status,
        examAdjusted: examAdjusted || isDateInExamWindow(task.scheduledDate, examPeriods),
        recoveryTag: missed || task.recoveryTag,
        description: missed ? `${task.description} (Recovery sprint: focused essentials only)` : task.description,
      };
    }
  });
  return {
    ...roadmap, weeklyCapacityMinutes, examProtectedDays,
    recoveryActive: recovery || roadmap.recoveryActive,
    tasks: [...completed, ...replanned].sort((a,b) => a.scheduledDate.localeCompare(b.scheduledDate)),
  };
}

export function applyExamAwareReschedule(
  roadmap: CareerRoadmap,
  examPeriods: ExamPeriod[],
  weeklyHours: number,
  startDateIso: string = todayISO()
): CareerRoadmap {
  return replanUnfinished(roadmap, examPeriods, weeklyHours, startDateIso, false);
}

/** Recovery preserves every task, compresses missed sessions and protects exams. */
export function applyRecoveryPlan(
  roadmap: CareerRoadmap,
  weeklyHours: number,
  referenceDateIso: string = todayISO(),
  examPeriods: ExamPeriod[] = []
): CareerRoadmap {
  if (!roadmap.tasks.some(t => t.status === 'missed')) return roadmap;
  return replanUnfinished(roadmap, examPeriods, weeklyHours, referenceDateIso, true);
}

/**
 * 5. Smart Priority Engine
 */
export function computePrioritizedActions(
  profile: StudentProfile,
  roadmap: CareerRoadmap | null,
  opportunities: OpportunityItem[],
  applications: ApplicationRecord[],
  projects: ProjectBlueprint[]
): PrioritizedAction[] {
  const gap = calculateSkillGap(profile);
  const actions: PrioritizedAction[] = [];

  if (!profile.selectedCareerId) {
    actions.push({
      id: 'act-select-career',
      title: 'Complete career comparison and lock your primary track',
      module: 'discover',
      reason: 'All skill roadmaps, projects, and opportunity matches calibrate to your chosen track.',
      priorityScore: 98,
      estimatedMinutes: 10,
      whyExplanation: {
        profileFactors: [`Stage: ${profile.stage}`, `Weekly availability: ${profile.weeklyHours} hrs`],
        skillGapFactors: ['Target skill matrix not locked yet'],
        constraintFactors: [`Zero-budget mode: ${profile.zeroBudgetMode ? 'Enabled' : 'Off'}`],
        assumptions: ['Selecting a track can be changed later without losing completed skills.'],
      },
    });
  }

  // Overdue / missed roadmap task recovery
  const missedCount = roadmap?.tasks.filter((t) => t.status === 'missed').length ?? 0;
  if (missedCount > 0) {
    actions.push({
      id: 'act-recovery',
      title: `Activate Career Recovery Mode (${missedCount} missed task${missedCount > 1 ? 's' : ''})`,
      module: 'roadmap',
      reason: 'Compresses overdue items into realistic sessions instead of letting backlog pile up.',
      priorityScore: 95,
      estimatedMinutes: 5,
      whyExplanation: {
        profileFactors: [`Available capacity: ${profile.weeklyHours} hrs/week`],
        skillGapFactors: [`${missedCount} uncompleted roadmap milestones`],
        constraintFactors: ['Limits each recovery session to the daily study budget'],
        assumptions: ['Completed tasks remain permanently saved.'],
      },
    });
  }

  // Next pending roadmap task
  const nextTask = roadmap?.tasks.find((t) => t.status === 'pending' || t.status === 'rescheduled');
  if (nextTask) {
    const skillGap = gap.items.find((i) => i.requirement.skillId === nextTask.skillId);
    const weightScore = (skillGap?.requirement.weight ?? 2) * 12;
    const gapBonus = (skillGap?.gapSeverity ?? 1) * 15;
    const timeFit = nextTask.estimatedMinutes <= (profile.weeklyHours * 60) / 5 ? 10 : 4;
    const score = Math.min(94, 45 + weightScore + gapBonus + timeFit);

    actions.push({
      id: `act-task-${nextTask.id}`,
      title: nextTask.title,
      module: 'roadmap',
      reason: `Scheduled for ${nextTask.scheduledDate} · Builds ${skillGap?.requirement.name ?? 'core skill'}.`,
      priorityScore: score,
      estimatedMinutes: nextTask.estimatedMinutes,
      whyExplanation: {
        profileFactors: [`Fits within your ${profile.weeklyHours} hrs/week study capacity`],
        skillGapFactors: [
          `${skillGap?.requirement.name ?? 'Target skill'} weight: ${skillGap?.requirement.weight ?? 2}/3, current gap severity: ${skillGap?.gapSeverity ?? 1}/2`,
        ],
        constraintFactors: [nextTask.examAdjusted ? 'Shifted outside exam dates' : 'Prerequisite-ordered'],
        assumptions: ['Completing this task unlocks downstream milestones.'],
      },
    });
  }

  // Highest unverified skill assessment
  const unassessedCore = gap.items.find((i) => i.evidenceSource === 'none' || i.evidenceSource === 'self_reported');
  if (unassessedCore) {
    actions.push({
      id: `act-assess-${unassessedCore.requirement.skillId}`,
      title: `Verify ${unassessedCore.requirement.name} in Skill DNA Quiz`,
      module: 'skills',
      reason: 'Turns self-reported or missing skills into verified Assessed Evidence.',
      priorityScore: 82,
      estimatedMinutes: 10,
      whyExplanation: {
        profileFactors: [`Goal: ${gap.careerTitle}`],
        skillGapFactors: [`Current coverage is ${gap.coveragePercent}% weighted across ${gap.items.length} role skills`],
        constraintFactors: ['Zero-cost diagnostic check takes ~10 minutes'],
        assumptions: ['Passing score (≥60%) upgrades skill evidence in your Passport.'],
      },
    });
  }

  // Project evidence
  const activeProject = projects.find((p) => p.saved) ?? projects[0];
  if (activeProject && !activeProject.githubUrl) {
    actions.push({
      id: `act-proj-${activeProject.id}`,
      title: `Advance project: ${activeProject.title}`,
      module: 'projects',
      reason: 'Shipping a real repository upgrades skills to Project-Demonstrated evidence.',
      priorityScore: 78,
      estimatedMinutes: 45,
      whyExplanation: {
        profileFactors: [`Stage: ${profile.stage}`],
        skillGapFactors: [`Demonstrates: ${activeProject.skillsTargeted.join(', ')}`],
        constraintFactors: [`Zero-cost stack: ${activeProject.techStack.slice(0, 3).join(', ')}`],
        assumptions: ['Linking a GitHub repository updates your Skill Evidence Passport.'],
      },
    });
  }

  // Upcoming deadline from applications or bookmarked opportunities
  const today = todayISO();
  const urgentOpp = opportunities
    .filter((o) => o.bookmarked && o.deadline !== 'Rolling' && o.deadline >= today)
    .sort((a, b) => a.deadline.localeCompare(b.deadline))[0];
  if (urgentOpp) {
    actions.push({
      id: `act-opp-${urgentOpp.id}`,
      title: `Prepare submission for ${urgentOpp.title}`,
      module: 'opportunities',
      reason: `Bookmarked deadline: ${urgentOpp.deadline}`,
      priorityScore: 88,
      estimatedMinutes: 30,
      whyExplanation: {
        profileFactors: [`Eligible stage: ${profile.stage}`],
        skillGapFactors: ['Real deadline increases readiness focus'],
        constraintFactors: [`Deadline: ${urgentOpp.deadline}`],
        assumptions: ['Confirm final submission instructions on the official portal URL.'],
      },
    });
  }

  if (applications.length === 0 && (profile.stage === 'undergraduate' || profile.stage === 'final_year')) {
    actions.push({
      id: 'act-readiness-track',
      title: 'Log your first target internship/job role & run a Mock Interview',
      module: 'readiness',
      reason: 'Establishes concrete interview prep and role-fit tracking.',
      priorityScore: 72,
      estimatedMinutes: 20,
      whyExplanation: {
        profileFactors: [`Stage: ${profile.stage}`],
        skillGapFactors: ['No active role applications tracked yet'],
        constraintFactors: ['Immediate browser-saved tracking'],
        assumptions: ['Mock interviews use your target role and current skill profile.'],
      },
    });
  }

  return actions.sort((a, b) => b.priorityScore - a.priorityScore);
}

/**
 * 6. Career Digital Twin Simulator
 */
export interface DigitalTwinProjection {
  career: CareerTrack;
  currentCoveragePercent: number;
  effectiveRemainingHours: number;
  estimatedWeeks: number;
  weeklyMilestoneVelocity: number;
  resourceAccessNote: string;
  tradeOffs: string[];
}

export interface DigitalTwinTimelinePoint {
  week: number;
  trackAReadiness: number;
  trackBReadiness: number;
}

export interface DigitalTwinComparison {
  trackA: DigitalTwinProjection;
  trackB: DigitalTwinProjection;
  hoursDifferenceWeeks: number;
  examWeekBuffer: number;
  timelinePoints: DigitalTwinTimelinePoint[];
  assumptions: string[];
}

export function simulateDigitalTwin(scenario: DigitalTwinScenario, profile: StudentProfile): DigitalTwinComparison {
  const examWeekBuffer = profile.examPeriods.length;

  const buildProjection = (careerId: string): DigitalTwinProjection => {
    const career = CAREER_TRACKS.find((c) => c.id === careerId) ?? CAREER_TRACKS[0];
    const gap = calculateSkillGap(profile, career.id);
    const effectiveCoverage = Math.min(95, Math.max(gap.coveragePercent, scenario.skillHeadstartPercent));
    const effectiveRemainingHours = Math.max(
      16,
      Math.round(career.baseLearningHours * (1 - effectiveCoverage / 100))
    );

    // Budget effect: free path works at 1.0x speed; modest budget can add structured courses (~8% efficiency, not magic)
    const efficiencyFactor = scenario.monthlyBudgetInr >= 1000 ? 1.08 : 1.0;
    const effectiveHoursPerWeek = Math.max(2, scenario.weeklyHours) * efficiencyFactor;
    const estimatedWeeks =
      Math.max(2, Math.ceil(effectiveRemainingHours / effectiveHoursPerWeek)) + examWeekBuffer;
    const weeklyMilestoneVelocity = Math.round((career.requiredSkills.length / estimatedWeeks) * 10) / 10;

    const resourceAccessNote =
      scenario.monthlyBudgetInr === 0
        ? '100% Free Open Resources (NPTEL, MDN, freeCodeCamp, Kaggle, Official Docs)'
        : `Free Core + Optional Paid Certifications up to ₹${scenario.monthlyBudgetInr}/month`;

    const tradeOffs = [
      estimatedWeeks > 24
        ? `Longer ${estimatedWeeks}-week runway at ${scenario.weeklyHours} hrs/week; pair with smaller milestone projects.`
        : `Achievable ${estimatedWeeks}-week foundation window at ${scenario.weeklyHours} hrs/week.`,
      examWeekBuffer > 0
        ? `Includes +${examWeekBuffer} week${examWeekBuffer > 1 ? 's' : ''} protected for your ${examWeekBuffer} exam period${examWeekBuffer > 1 ? 's' : ''}.`
        : 'No exam buffers added yet; add exam dates in Roadmap for realistic pacing.',
      ...career.challenges.slice(0, 1),
    ];

    return {
      career,
      currentCoveragePercent: effectiveCoverage,
      effectiveRemainingHours,
      estimatedWeeks,
      weeklyMilestoneVelocity,
      resourceAccessNote,
      tradeOffs,
    };
  };

  const trackA = buildProjection(scenario.careerAId);
  const trackB = buildProjection(scenario.careerBId);
  const maxWeeks = Math.max(4, trackA.estimatedWeeks, trackB.estimatedWeeks);
  const timelinePoints: DigitalTwinTimelinePoint[] = [];
  const step = Math.max(1, Math.ceil(maxWeeks / 8));

  for (let wk = 0; wk <= maxWeeks; wk += step) {
    const progA = Math.min(
      100,
      Math.round(
        trackA.currentCoveragePercent +
          ((100 - trackA.currentCoveragePercent) * Math.min(wk, trackA.estimatedWeeks)) /
            trackA.estimatedWeeks
      )
    );
    const progB = Math.min(
      100,
      Math.round(
        trackB.currentCoveragePercent +
          ((100 - trackB.currentCoveragePercent) * Math.min(wk, trackB.estimatedWeeks)) /
            trackB.estimatedWeeks
      )
    );
    timelinePoints.push({ week: wk, trackAReadiness: progA, trackBReadiness: progB });
  }
  if (timelinePoints[timelinePoints.length - 1]?.week !== maxWeeks) {
    timelinePoints.push({
      week: maxWeeks,
      trackAReadiness: 100,
      trackBReadiness: 100,
    });
  }

  return {
    trackA,
    trackB,
    hoursDifferenceWeeks: Math.abs(trackA.estimatedWeeks - trackB.estimatedWeeks),
    examWeekBuffer,
    timelinePoints,
    assumptions: [
      'Estimated weeks = remaining weighted learning hours ÷ (weekly study hours × resource structure factor) + 1 week per exam window.',
      'Paid resources improve structure by at most ~8% in this model; zero-budget learning reaches identical core competency.',
      'Does not predict job offer timelines or market hiring cycles.',
    ],
  };
}

/**
 * 7. Opportunity Expiry & Eligibility Filter
 */
export function filterAndScoreOpportunities(
  opportunities: OpportunityItem[],
  profile: StudentProfile,
  category: string = 'all',
  referenceDateIso: string = todayISO()
): OpportunityItem[] {
  return opportunities.filter((item) => {
    if (!isSafeExternalUrl(item.url)) return false;
    // Automatically filter out confirmed expired opportunities
    if (item.deadline !== 'Rolling' && /^\d{4}-\d{2}-\d{2}$/.test(item.deadline)) {
      if (item.deadline < referenceDateIso) return false;
    }
    if (category !== 'all' && item.category !== category) return false;
    if (item.stagesFit.length > 0 && !item.stagesFit.includes(profile.stage)) return false;
    return true;
  });
}

/**
 * 8. Deterministic Resume & Job Description Keyword Coverage Analyzer
 */
const STOPWORDS = new Set([
  'with', 'that', 'this', 'from', 'have', 'will', 'your', 'about', 'work', 'team', 'years',
  'experience', 'skills', 'ability', 'strong', 'good', 'looking', 'role', 'using', 'must',
  'should', 'knowledge', 'understanding', 'including', 'related', 'preferred', 'required',
  'degree', 'bachelor', 'student', 'intern', 'internship', 'engineer', 'developer', 'build',
  'modern', 'fast', 'fast-paced', 'working', 'project', 'projects', 'such', 'their', 'they',
  'candidate', 'candidates', 'position', 'company', 'environment', 'culture', 'passion',
  'passionate', 'driven', 'self', 'starter', 'etc', 'and', 'the', 'for', 'our', 'you',
  'are', 'can', 'all', 'any', 'per', 'day', 'out', 'into', 'over', 'than', 'highly', 'proven',
]);

const TECHNICAL_SKILL_ALIASES: Record<string, string[]> = {
  sql: ['sql', 'mysql', 'postgres', 'postgresql', 'sqlite', 'relational database', 'rdbms', 'oracle'],
  mysql: ['sql', 'mysql', 'relational database', 'rdbms'],
  postgres: ['sql', 'postgres', 'postgresql', 'relational database', 'rdbms'],
  postgresql: ['sql', 'postgres', 'postgresql', 'relational database', 'rdbms'],
  'relational database': ['sql', 'mysql', 'postgres', 'postgresql', 'sqlite', 'relational database', 'rdbms'],
  javascript: ['javascript', 'js', 'es6', 'ecmascript'],
  js: ['javascript', 'js', 'es6', 'ecmascript'],
  typescript: ['typescript', 'ts'],
  ts: ['typescript', 'ts'],
  react: ['react', 'react.js', 'reactjs'],
  node: ['node', 'nodejs', 'node.js'],
  nodejs: ['node', 'nodejs', 'node.js'],
  python: ['python', 'py'],
  aws: ['aws', 'amazon web services', 'cloud'],
  git: ['git', 'github', 'version control'],
  nosql: ['nosql', 'mongodb', 'redis', 'dynamodb'],
  rest: ['rest', 'restful', 'api', 'apis'],
  api: ['rest', 'restful', 'api', 'apis'],
};

export function analyzeResumeKeywords(
  resumeText: string,
  jobDescription: string,
  targetRole: string
): ResumeKeywordAnalysis {
  const cleanResume = resumeText.toLowerCase();
  const cleanJd = jobDescription.toLowerCase();

  let requiredKeywords: string[] = [];

  if (cleanJd.trim().length > 20) {
    // Extract technical phrases & keywords from supplied Job Description
    const tokens = cleanJd.match(/[a-z][a-z0-9+#.-]{2,}/g) ?? [];
    const freq = new Map<string, number>();
    for (const tok of tokens) {
      const normalized = tok.replace(/^[.-]+|[.-]+$/g, '');
      if (normalized.length < 3 || STOPWORDS.has(normalized)) continue;
      freq.set(normalized, (freq.get(normalized) ?? 0) + 1);
    }
    requiredKeywords = [...freq.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([word]) => word);
  } else {
    // Derive baseline domain keywords from target role catalog when JD is absent
    const matchedTrack =
      CAREER_TRACKS.find((c) =>
        targetRole.toLowerCase().includes(c.shortTitle.toLowerCase().split(' ')[0])
      ) ?? CAREER_TRACKS[0];
    requiredKeywords = matchedTrack.requiredSkills
      .flatMap((s) => s.name.toLowerCase().split(/[\s&,/()]+/))
      .filter((w) => w.length >= 3 && !STOPWORDS.has(w))
      .slice(0, 12);
  }

  const uniqueKeywords = [...new Set(requiredKeywords)];
  const matchedKeywords: string[] = [];
  const relatedSkills: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of uniqueKeywords) {
    if (cleanResume.includes(kw)) {
      matchedKeywords.push(kw);
      continue;
    }

    // Check technical skill aliases (e.g. sql vs mysql / postgres)
    const aliases = TECHNICAL_SKILL_ALIASES[kw] ?? [];
    const foundAlias = aliases.find((alias) => cleanResume.includes(alias));
    if (foundAlias) {
      relatedSkills.push(`${kw} (via ${foundAlias})`);
    } else {
      missingKeywords.push(kw);
    }
  }

  const totalPossible = Math.max(1, uniqueKeywords.length);
  const weightedScore = (matchedKeywords.length * 1.0 + relatedSkills.length * 0.75) / totalPossible;
  const coveragePercent = Math.round(Math.min(100, Math.max(0, weightedScore * 100)));

  const scoringFormulaExplanation = `Coverage formula: ((Exact Matches * 1.0 + Related Skill Aliases * 0.75) / Total Required Keywords) * 100. Relational database aliases such as SQL, MySQL, and PostgreSQL are recognized as related skill evidence, and generic adjectives like 'modern' are excluded from technical scoring.`;

  return {
    requiredKeywords: uniqueKeywords,
    matchedKeywords,
    relatedSkills,
    missingKeywords,
    coveragePercent,
    scoringFormulaExplanation,
  };
}

/**
 * 9. Export Generators (Passport, Project Plan Markdown, README.md, Resume Report)
 */
export function buildSkillPassportMarkdown(profile: StudentProfile, gap: SkillGapAnalysis): string {
  const lines: string[] = [
    `# CareerBloom AI — Skill Evidence Passport`,
    ``,
    `- **Learner**: ${profile.name}`,
    `- **Stage & Branch**: ${profile.stage} · ${profile.branch}`,
    `- **Target Career Track**: ${gap.careerTitle}`,
    `- **Weighted Skill Coverage**: ${gap.coveragePercent}% (${gap.earnedWeight} / ${gap.totalWeight} weighted points)`,
    `- **Generated**: ${new Date().toISOString().slice(0, 10)}`,
    ``,
    `## Evidence Classification`,
    `- **Project-Demonstrated**: Verified via shipped project milestones & GitHub evidence.`,
    `- **Assessed**: Verified via CareerBloom AI diagnostic assessment.`,
    `- **Self-Reported**: Declared by learner (weighted at 85% until verified).`,
    ``,
    `## Skill Breakdown`,
    `| Skill | Proficiency | Evidence Type | Weight | Evidence Link / Score |`,
    `| :--- | :--- | :--- | :--- | :--- |`,
  ];

  for (const item of gap.items) {
    const userSkill = profile.skills.find((s) => s.skillId === item.requirement.skillId);
    const evidenceMeta = userSkill?.evidenceUrl
      ? userSkill.evidenceUrl
      : userSkill?.lastAssessedScore !== undefined
      ? `Quiz: ${userSkill.lastAssessedScore}%`
      : '—';
    lines.push(
      `| ${item.requirement.name} | ${item.currentLevel} (target: ${item.requirement.targetLevel}) | ${item.evidenceSource} | ${item.requirement.weight}/3 | ${evidenceMeta} |`
    );
  }

  return lines.join('\n');
}

export function buildProjectMarkdown(project: ProjectBlueprint): string {
  return [
    `# ${project.title}`,
    ``,
    `**Difficulty**: ${project.level} · **Estimated Effort**: ${project.estimatedHours} hours · **Minimum Budget**: ₹${project.minBudgetInr}`,
    ``,
    `## Real-World Problem`,
    project.realWorldProblem,
    ``,
    `## Proposed Solution`,
    project.proposedSolution,
    ``,
    `## Core Features`,
    ...project.features.map((f) => `- ${f}`),
    ``,
    `## Technology Stack`,
    ...project.techStack.map((t) => `- ${t}`),
    ``,
    `## Architecture`,
    project.architecture,
    ``,
    `## Implementation Milestones`,
    ...project.milestones.map((m) => `- [${m.completed ? 'x' : ' '}] ${m.title}`),
    ``,
    `## Testing Checklist`,
    ...project.testingChecklist.map((t) => `- [ ] ${t}`),
    ``,
    `## Portfolio Deliverables`,
    ...project.portfolioDeliverables.map((d) => `- ${d}`),
    ``,
    project.githubUrl ? `**Repository Evidence**: ${project.githubUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildProjectReadme(project: ProjectBlueprint, authorName: string): string {
  const completedCount = project.milestones.filter((m) => m.completed).length;
  return [
    `# ${project.title}`,
    ``,
    `> Built by ${authorName} as a ${project.level}-level portfolio project.`,
    ``,
    `## Overview`,
    project.realWorldProblem,
    ``,
    project.proposedSolution,
    ``,
    `## Key Capabilities`,
    ...project.features.map((f) => `- ${f}`),
    ``,
    `## Tech Stack`,
    project.techStack.map((t) => `\`${t}\``).join(' · '),
    ``,
    `## Architecture`,
    project.architecture,
    ``,
    `## Milestone Progress (${completedCount}/${project.milestones.length} completed)`,
    ...project.milestones.map((m) => `- [${m.completed ? 'x' : ' '}] ${m.title}`),
    ``,
    `## Verification & Testing`,
    ...project.testingChecklist.map((t) => `- ${t}`),
    ``,
    project.githubUrl ? `## Source Repository\n${project.githubUrl}` : '',
    project.notes ? `## Engineering Notes\n${project.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
