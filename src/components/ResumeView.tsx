import React, { useState } from 'react';
import { Download, FileText, Lock, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import { CAREER_TRACKS } from '../shared/catalog.ts';
import { analyzeResumeKeywords } from '../shared/engine.ts';
import type { ResumeAnalysisResult } from '../shared/types.ts';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { postApi } from '../utils/api.ts';
import { extractResumeFile } from '../utils/documentParser.ts';
import { downloadTextFile } from '../utils/storage.ts';

export function ResumeView() {
  const { state, setResumeAnalysis, announce } = useWorkspace();
  const selectedTrack =
    CAREER_TRACKS.find((c) => c.id === state.profile.selectedCareerId) ?? CAREER_TRACKS[0];

  const [resumeText, setResumeText] = useState('');
  const [fileMeta, setFileMeta] = useState<string | null>(null);
  const [jobDescription, setJobDescription] = useState('');
  const [targetRole, setTargetRole] = useState(selectedTrack.sampleRoles[0] || selectedTrack.title);
  const [consentChecked, setConsentChecked] = useState(false);

  const [extracting, setExtracting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const localKeywordPreview =
    resumeText.trim().length >= 30
      ? analyzeResumeKeywords(resumeText, jobDescription, targetRole)
      : null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtracting(true);
    setErrorMsg(null);
    setConsentChecked(false);
    try {
      const extracted = await extractResumeFile(file);
      setResumeText(extracted.text);
      setFileMeta(
        `Extracted ${extracted.charCount} characters locally from ${extracted.fileName} (${extracted.fileType.toUpperCase()})${
          extracted.truncated ? ' [trimmed to 24,000 chars]' : ''
        }. Nothing has been sent to AI yet.`
      );
      announce(`Extracted text from ${extracted.fileName}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to extract document text');
    } finally {
      setExtracting(false);
    }
  };

  const handleAnalyze = async () => {
    if (!consentChecked) {
      setErrorMsg('Please confirm consent before sending extracted resume text to Gemini.');
      return;
    }
    if (resumeText.trim().length < 40) {
      setErrorMsg('Provide at least 40 characters of resume text to analyze.');
      return;
    }

    setAnalyzing(true);
    setErrorMsg(null);
    try {
      const result = await postApi<ResumeAnalysisResult>('/api/ai/resume-analyze', {
        consent: true,
        resumeText,
        jobDescription,
        targetRole,
      });
      setResumeAnalysis(result);
      announce('Resume and professional identity analysis ready');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Resume analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleExportReport = () => {
    const analysis = state.lastResumeAnalysis;
    if (!analysis) return;
    const md = [
      `# CareerBloom AI — Professional Identity Report`,
      ``,
      `- **Target Role**: ${targetRole}`,
      `- **Analyzed**: ${analysis.analyzedAt.slice(0, 10)}`,
      `- **Keyword Coverage**: ${analysis.keywordAnalysis.coveragePercent}%`,
      `- **Matched Keywords**: ${analysis.keywordAnalysis.matchedKeywords.join(', ') || 'None'}`,
      `- **Missing Keywords**: ${analysis.keywordAnalysis.missingKeywords.join(', ') || 'None'}`,
      ``,
      `## Honest Resume Feedback`,
      ...analysis.feedback.map((f) => `- ${f}`),
      ``,
      `## Improved Bullet Suggestions (Verify Metrics Before Using)`,
      ...analysis.improvedBullets.map((b) => `- **${b.originalContext}**: ${b.improved} _(${b.reason})_`),
      ``,
      `## LinkedIn Headline`,
      analysis.linkedinHeadline,
      ``,
      `## LinkedIn About Section`,
      analysis.aboutSection,
      ``,
      `## Portfolio Suggestions`,
      ...analysis.portfolioSuggestions.map((s) => `- ${s}`),
      ``,
      `> ${analysis.disclaimer}`,
    ].join('\n');

    downloadTextFile('careerbloom-identity-report.md', md);
    announce('Exported Professional Identity Report');
  };

  const analysis = state.lastResumeAnalysis;

  return (
    <div className="space-y-8">
      <header className="space-y-1 border-b border-[var(--cb-border)] pb-6">
        <p className="text-xs font-medium text-[#2F6B4F] dark:text-[#D4AF37]">
          Module 06 · Consent-Gated PDF/DOCX Extraction & Keyword Transparency
        </p>
        <h1 className="font-display text-3xl font-semibold">Professional Identity Studio</h1>
        <p className="text-xs text-[#526257] dark:text-[#B8B09C] max-w-3xl">
          Documents are parsed locally in your browser first. Resume text is never sent to Gemini
          until you explicitly review and consent, and original resumes or analyses are never
          uploaded to Cloud Firestore.
        </p>
      </header>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Input Column */}
        <div className="lg:col-span-6 space-y-5">
          <div className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-4">
            <h2 className="font-display text-xl font-semibold flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#2F6B4F] dark:text-[#D4AF37]" />
              1. Upload Resume (PDF, DOCX, TXT) or Paste Text
            </h2>

            <label className="flex flex-col items-center justify-center p-5 rounded-xl border border-dashed border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] cursor-pointer hover:border-[#2F6B4F] transition-colors text-center gap-2">
              <Upload className="w-5 h-5 text-[#2F6B4F] dark:text-[#D4AF37]" />
              <span className="text-xs font-semibold">
                {extracting ? 'Extracting document locally...' : 'Choose PDF, DOCX, or TXT file'}
              </span>
              <span className="text-xs text-[#526257] dark:text-[#B8B09C]">Max 5 MB · Parsed locally</span>
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>

            {fileMeta && (
              <p className="text-xs text-[#2F6B4F] dark:text-[#F3D27A]">{fileMeta}</p>
            )}

            <label className="block space-y-1.5 text-xs font-medium">
              <span>Extracted / Pasted Resume Text</span>
              <textarea
                rows={7}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Paste your resume text here or upload a file above..."
                className="w-full px-3 py-2.5 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs font-mono-num"
              />
            </label>

            <label className="block space-y-1.5 text-xs font-medium">
              <span>Target Role Title</span>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-sm"
              />
            </label>

            <label className="block space-y-1.5 text-xs font-medium">
              <span>Job Description (Optional — enables targeted keyword coverage)</span>
              <textarea
                rows={4}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste a target internship or job description to compare required skills & keywords..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs"
              />
            </label>

            {/* Explicit Consent Gate */}
            <div className="p-4 rounded-lg bg-[#E7F1E8] dark:bg-[#262626] border border-[var(--cb-border)] space-y-3 text-xs">
              <div className="flex items-center gap-2 font-semibold">
                <Lock className="w-4 h-4 text-[#2F6B4F] dark:text-[#D4AF37]" />
                Privacy Consent Required Before AI Analysis
              </div>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 accent-[#2F6B4F] dark:accent-[#D4AF37]"
                />
                <span>
                  I consent to sending the extracted resume text and job description above to
                  Gemini for feedback. Untrusted text is fenced and never cached across sessions.
                </span>
              </label>
            </div>

            {errorMsg && (
              <p className="text-xs text-red-700 dark:text-red-400" role="alert">
                {errorMsg}
              </p>
            )}

            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing || !consentChecked}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {analyzing ? 'Analyzing with Gemini...' : 'Analyze Resume & Identity'}
            </button>
          </div>
        </div>

        {/* Results Column */}
        <div className="lg:col-span-6 space-y-6">
          {localKeywordPreview && (
            <div className="p-5 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold">
                  Deterministic Keyword Coverage
                </h2>
                <span className="font-mono-num text-lg font-semibold text-[#2F6B4F] dark:text-[#D4AF37]">
                  {localKeywordPreview.coveragePercent}%
                </span>
              </div>
              <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                <strong>Matched:</strong>{' '}
                {localKeywordPreview.matchedKeywords.join(', ') || 'None detected yet'}
              </p>
              <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                <strong>Missing from text:</strong>{' '}
                {localKeywordPreview.missingKeywords.join(', ') || 'None'}
              </p>
            </div>
          )}

          {analysis ? (
            <div className="p-6 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold">Identity Studio Report</h2>
                  <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                    Source: {analysis.source === 'gemini' ? 'Gemini 4 Flash' : 'Deterministic Engine'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportReport}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Report
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <h3 className="font-semibold text-sm">Actionable Feedback</h3>
                <ul className="list-disc pl-4 space-y-1 text-[#526257] dark:text-[#B8B09C]">
                  {analysis.feedback.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2 text-xs">
                <h3 className="font-semibold text-sm">Improved Bullet Suggestions</h3>
                {analysis.improvedBullets.map((b, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-lg bg-[#FFFDF6] dark:bg-[#262626] border border-[var(--cb-border)] space-y-1"
                  >
                    <p className="font-semibold">{b.improved}</p>
                    <p className="text-[#526257] dark:text-[#B8B09C]">
                      Context: {b.originalContext} · {b.reason}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-2 text-xs">
                <h3 className="font-semibold text-sm">LinkedIn Headline & About Draft</h3>
                <p className="p-3 rounded-lg bg-[#FFFDF6] dark:bg-[#262626] border border-[var(--cb-border)] font-medium">
                  {analysis.linkedinHeadline}
                </p>
                <p className="p-3 rounded-lg bg-[#FFFDF6] dark:bg-[#262626] border border-[var(--cb-border)] text-[#526257] dark:text-[#B8B09C]">
                  {analysis.aboutSection}
                </p>
              </div>

              <div className="space-y-1.5 text-xs">
                <h3 className="font-semibold text-sm">Portfolio Suggestions</h3>
                <ul className="list-disc pl-4 space-y-1 text-[#526257] dark:text-[#B8B09C]">
                  {analysis.portfolioSuggestions.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3 rounded-lg bg-[#E7F1E8] dark:bg-[#262626] text-xs flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#2F6B4F] dark:text-[#D4AF37] shrink-0 mt-0.5" />
                <p>{analysis.disclaimer}</p>
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] text-center space-y-2">
              <p className="font-display text-lg font-semibold">No Report Generated Yet</p>
              <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                Upload or paste your resume, review the live keyword preview, check the privacy
                consent box, and run analysis.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
