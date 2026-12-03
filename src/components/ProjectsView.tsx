import React, { useState } from 'react';
import { CheckSquare, Download, FileCode2, GitBranch, Plus, Sparkles, Square } from 'lucide-react';
import { CAREER_TRACKS } from '../shared/catalog.ts';
import { buildProjectMarkdown, buildProjectReadme, isSafeExternalUrl } from '../shared/engine.ts';
import type { ProficiencyLevel, ProjectBlueprint } from '../shared/types.ts';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { postApi } from '../utils/api.ts';
import { downloadTextFile } from '../utils/storage.ts';

export function ProjectsView() {
  const {
    state,
    saveProject,
    toggleProjectMilestone,
    updateProjectEvidence,
    announce,
  } = useWorkspace();

  const [levelFilter, setLevelFilter] = useState<'all' | ProficiencyLevel>('all');
  const [customIdea, setCustomIdea] = useState('');
  const [customLevel, setCustomLevel] = useState<ProficiencyLevel>('beginner');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [readmePreviewId, setReadmePreviewId] = useState<string | null>(null);

  const selectedTrack =
    CAREER_TRACKS.find((c) => c.id === state.profile.selectedCareerId) ?? CAREER_TRACKS[0];

  const filteredProjects = state.projects.filter(
    (p) => levelFilter === 'all' || p.level === levelFilter
  );

  const handleGenerateCustomProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setErrorMsg(null);
    try {
      const res = await postApi<{
        source: string;
        plan: {
          title: string;
          realWorldProblem: string;
          proposedSolution: string;
          features: string[];
          techStack: string[];
          architecture: string;
          milestones: string[];
          testingChecklist: string[];
          portfolioDeliverables: string[];
        };
      }>('/api/ai/project-plan', {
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
        level: customLevel,
        customIdea: customIdea.trim() || undefined,
      });

      const newProject: ProjectBlueprint = {
        id: `proj-custom-${Date.now()}`,
        title: res.plan.title,
        level: customLevel,
        careerId: selectedTrack.id,
        skillsTargeted: selectedTrack.requiredSkills.slice(0, 3).map((s) => s.skillId),
        estimatedHours: customLevel === 'beginner' ? 14 : customLevel === 'intermediate' ? 24 : 36,
        minBudgetInr: 0,
        realWorldProblem: res.plan.realWorldProblem,
        proposedSolution: res.plan.proposedSolution,
        features: res.plan.features,
        techStack: res.plan.techStack,
        architecture: res.plan.architecture,
        milestones: res.plan.milestones.map((m, idx) => ({
          id: `m-${idx + 1}`,
          title: m,
          completed: false,
        })),
        testingChecklist: res.plan.testingChecklist,
        portfolioDeliverables: res.plan.portfolioDeliverables,
        githubUrl: '',
        notes: '',
        saved: true,
      };
      saveProject(newProject);
      setCustomIdea('');
      announce(`Generated project plan: ${newProject.title}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not generate project blueprint');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--cb-border)] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#2F6B4F] dark:text-[#D4AF37]">
            Module 04 · AI Project Lab & Evidence Builder
          </p>
          <h1 className="font-display text-3xl font-semibold">Build & Showcase</h1>
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
            Completing milestones and linking GitHub evidence upgrades targeted skills to{' '}
            <strong>Project-Demonstrated</strong> in your Skill Passport.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] self-start">
          {(['all', 'beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer ${
                levelFilter === lvl
                  ? 'bg-[#2F6B4F] text-[#FFFDF6] dark:bg-[#D4AF37] dark:text-[#0F0F0F]'
                  : 'text-[#526257] dark:text-[#B8B09C]'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </header>

      {/* AI Custom Project Generator */}
      <form
        onSubmit={handleGenerateCustomProject}
        className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] grid md:grid-cols-12 gap-4 items-end"
      >
        <label className="md:col-span-6 block space-y-1.5 text-xs font-medium">
          <span>Generate Custom Project Blueprint (Optional domain/idea)</span>
          <input
            type="text"
            value={customIdea}
            onChange={(e) => setCustomIdea(e.target.value)}
            placeholder={`e.g., Campus bus tracker or ${selectedTrack.shortTitle} tool`}
            className="w-full px-3 py-2.5 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-sm"
          />
        </label>

        <label className="md:col-span-3 block space-y-1.5 text-xs font-medium">
          <span>Target Difficulty</span>
          <select
            value={customLevel}
            onChange={(e) => setCustomLevel(e.target.value as ProficiencyLevel)}
            className="w-full px-3 py-2.5 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-sm"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </label>

        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={generating}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold disabled:opacity-60 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {generating ? 'Designing...' : 'Generate AI Blueprint'}
          </button>
        </div>

        {errorMsg && (
          <p className="md:col-span-12 text-xs text-red-700 dark:text-red-400" role="alert">
            {errorMsg}
          </p>
        )}
      </form>

      {/* Project Cards */}
      <div className="space-y-6">
        {filteredProjects.map((project) => {
          const doneCount = project.milestones.filter((m) => m.completed).length;
          const readmeDraft = buildProjectReadme(project, state.profile.name);
          const showReadme = readmePreviewId === project.id;

          return (
            <article
              key={project.id}
              className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-5"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs text-[#526257] dark:text-[#B8B09C] font-mono-num capitalize">
                    {project.level} · {project.estimatedHours} hrs · ₹{project.minBudgetInr} min budget ·{' '}
                    {doneCount}/{project.milestones.length} milestones
                  </p>
                  <h2 className="font-display text-2xl font-semibold">{project.title}</h2>
                  <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                    Stack: {project.techStack.join(' · ')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!project.saved && (
                    <button
                      type="button"
                      onClick={() => saveProject(project)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Save Project
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-plan.md`,
                        buildProjectMarkdown(project)
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Plan (.md)
                  </button>
                  <button
                    type="button"
                    onClick={() => setReadmePreviewId(showReadme ? null : project.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs font-semibold cursor-pointer"
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                    {showReadme ? 'Hide README' : 'Generate README'}
                  </button>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6 text-xs leading-relaxed">
                <div className="space-y-3">
                  <div>
                    <h3 className="font-semibold text-sm mb-1">Real-World Problem</h3>
                    <p className="text-[#526257] dark:text-[#B8B09C]">{project.realWorldProblem}</p>
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm mb-1">Proposed Solution</h3>
                    <p className="text-[#526257] dark:text-[#B8B09C]">{project.proposedSolution}</p>
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm mb-1">Architecture</h3>
                    <p className="text-[#526257] dark:text-[#B8B09C]">{project.architecture}</p>
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm mb-1">Key Features</h3>
                    <ul className="list-disc pl-4 space-y-1 text-[#526257] dark:text-[#B8B09C]">
                      {project.features.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <h3 className="font-semibold text-sm mb-2">Implementation Milestones</h3>
                    <div className="space-y-2">
                      {project.milestones.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => toggleProjectMilestone(project.id, m.id)}
                          className="w-full flex items-start gap-2.5 text-left p-2.5 rounded-lg bg-[#FFFDF6] dark:bg-[#262626] border border-[var(--cb-border)] cursor-pointer"
                        >
                          {m.completed ? (
                            <CheckSquare className="w-4 h-4 text-[#2F6B4F] dark:text-[#D4AF37] shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-[#526257] shrink-0 mt-0.5" />
                          )}
                          <span className={m.completed ? 'line-through opacity-75' : ''}>{m.title}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold text-sm mb-1">Testing & Deliverables</h3>
                    <ul className="list-disc pl-4 space-y-1 text-[#526257] dark:text-[#B8B09C]">
                      {project.testingChecklist.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                      {project.portfolioDeliverables.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* GitHub Evidence & Notes */}
              <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--cb-border)] text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold inline-flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5" />
                    GitHub Repository Evidence URL
                  </span>
                  <input
                    type="url"
                    value={project.githubUrl}
                    placeholder="https://github.com/username/project-repo"
                    onChange={(e) =>
                      updateProjectEvidence(project.id, e.target.value, project.notes)
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626]"
                  />
                  {project.githubUrl && !isSafeExternalUrl(project.githubUrl) && (
                    <span className="text-red-700 dark:text-red-400">
                      Enter a valid https:// repository URL.
                    </span>
                  )}
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold">Engineering Notes (Included in README)</span>
                  <input
                    type="text"
                    value={project.notes}
                    placeholder="e.g., Added 18 Vitest cases and deployed demo"
                    onChange={(e) =>
                      updateProjectEvidence(project.id, project.githubUrl, e.target.value)
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626]"
                  />
                </label>
              </div>

              {showReadme && (
                <div className="p-4 rounded-xl bg-[#FFFDF6] dark:bg-[#0F0F0F] border border-[var(--cb-border)] space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold">
                      Generated README.md (Live from your actual project data)
                    </p>
                    <button
                      type="button"
                      onClick={() => downloadTextFile('README.md', readmeDraft)}
                      className="px-3 py-1.5 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold cursor-pointer"
                    >
                      Download README.md
                    </button>
                  </div>
                  <pre className="text-xs font-mono-num whitespace-pre-wrap overflow-x-auto text-[#1F2A22] dark:text-[#F8F5EE] leading-relaxed">
                    {readmeDraft}
                  </pre>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
