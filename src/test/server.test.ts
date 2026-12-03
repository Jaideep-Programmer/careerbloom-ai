import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'node:http';
import { createApiRouter } from '../server/routes.ts';
import { createRateLimiter } from '../server/rateLimiter.ts';
import { SAMPLE_PERSONAS } from '../shared/catalog.ts';

describe('CareerBloom AI Express API Integration', () => {
  let server: http.Server;
  let baseUrl: string;
  let originalKey: string | undefined;

  beforeAll(async () => {
    originalKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY; // Force deterministic fallback tests without external network calls

    const app = express();
    app.use(express.json({ limit: '256kb' }));
    app.get('/favicon.ico', (_req: Request, res: Response) => {
      res.status(204).end();
    });
    app.use('/api', createRateLimiter({ windowMs: 60_000, maxRequests: 40 }), createApiRouter());
    app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
      if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
        res.status(400).json({ error: 'Malformed JSON request body.' });
        return;
      }
      if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
        res.status(413).json({ error: 'Payload exceeds 256kb limit.' });
        return;
      }
      next(err);
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (originalKey !== undefined) {
      process.env.GEMINI_API_KEY = originalKey;
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('returns 204 for /favicon.ico and health status without exposing secrets', async () => {
    const fav = await fetch(`${baseUrl}/favicon.ico`);
    expect(fav.status).toBe(204);

    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.aiConfigured).toBe(false);
    expect(JSON.stringify(data)).not.toContain('AIza');
  });

  it('rejects malformed JSON and invalid request payloads with 400', async () => {
    const malformed = await fetch(`${baseUrl}/api/ai/career-discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"bad":',
    });
    expect(malformed.status).toBe(400);

    const invalidPayload = await fetch(`${baseUrl}/api/ai/roadmap-enhance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ horizon: '999d' }),
    });
    expect(invalidPayload.status).toBe(400);
  });

  it('rejects resume analysis when consent is missing or false', async () => {
    const res = await fetch(`${baseUrl}/api/ai/resume-analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        consent: false,
        resumeText: 'A'.repeat(60),
        targetRole: 'Software Engineer',
      }),
    });
    expect(res.status).toBe(400);
  });

  it('returns deterministic keyword coverage when resume consent is granted', async () => {
    const res = await fetch(`${baseUrl}/api/ai/resume-analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        consent: true,
        resumeText:
          'Built React and TypeScript projects with Node.js APIs, SQL databases, and Vitest automated tests.',
        jobDescription: 'Seeking intern skilled in React, TypeScript, Node.js, and SQL.',
        targetRole: 'Full-Stack Intern',
      }),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe('deterministic_fallback');
    expect(data.keywordAnalysis.coveragePercent).toBeGreaterThan(0);
    expect(data.disclaimer).toMatch(/not a guaranteed ATS/i);
  });

  it('returns deterministic career insights, roadmap tasks, project plan, and mock interview rubric fallbacks', async () => {
    const profile = SAMPLE_PERSONAS[1].profile;
    const slimProfile = {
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
    };

    const discoverRes = await fetch(`${baseUrl}/api/ai/career-discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profile: slimProfile,
        recommendedTrackTitles: ['Full-Stack Software Engineer'],
      }),
    });
    expect(discoverRes.status).toBe(200);
    const discoverData = await discoverRes.json();
    expect(discoverData.insights[0].trackTitle).toBe('Full-Stack Software Engineer');

    const roadmapRes = await fetch(`${baseUrl}/api/ai/roadmap-enhance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profile: slimProfile,
        careerTitle: 'Full-Stack Software Engineer',
        horizon: '7d',
        missingSkills: ['React UI', 'SQL'],
      }),
    });
    expect(roadmapRes.status).toBe(200);
    const roadmapData = await roadmapRes.json();
    expect(roadmapData.tasks).toHaveLength(5);

    const projectRes = await fetch(`${baseUrl}/api/ai/project-plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profile: slimProfile,
        careerTitle: 'Full-Stack Software Engineer',
        level: 'intermediate',
        customIdea: 'Campus Exam Schedule Conflict Checker',
      }),
    });
    expect(projectRes.status).toBe(200);
    const projectData = await projectRes.json();
    expect(projectData.plan.title).toContain('Campus Exam Schedule Conflict Checker');
    expect(projectData.plan.milestones.length).toBeGreaterThanOrEqual(3);

    const qRes = await fetch(`${baseUrl}/api/ai/mock-interview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'generate_question',
        roleTitle: 'Full-Stack Intern',
        stage: 'undergraduate',
        skills: ['React', 'SQL'],
        previousQuestions: [],
      }),
    });
    expect(qRes.status).toBe(200);
    const qData = await qRes.json();
    expect(qData.question).toContain('Full-Stack Intern');

    const evalRes = await fetch(`${baseUrl}/api/ai/mock-interview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'evaluate_answer',
        roleTitle: 'Full-Stack Intern',
        question: qData.question,
        answer: 'I built an API using React and PostgreSQL, reproduced the bug with unit tests, and verified edge cases.',
      }),
    });
    expect(evalRes.status).toBe(200);
    const evalData = await evalRes.json();
    expect(evalData.source).toBe('deterministic_fallback');
    expect(evalData.evaluation.scoreOutOf10).toBe(0);
    expect(evalData.evaluation.explanation).toContain('No reliable technical score');
  });

  it('returns official portal directory fallback for opportunities with career match context', async () => {
    const res = await fetch(`${baseUrl}/api/ai/opportunities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stage: 'undergraduate',
        branch: 'B.Tech CSE',
        careerTitle: 'Full-Stack Software Engineer',
        category: 'all',
      }),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe('official_directory');
    expect(Array.isArray(data.opportunities)).toBe(true);
    expect(data.opportunities.length).toBeGreaterThan(0);
    expect(data.opportunities[0].matchReason).toContain('Full-Stack Software Engineer');
  });

  it('supports multilingual agent fallback in Hindi and Telugu', async () => {
    const profile = SAMPLE_PERSONAS[1].profile;
    const resTe = await fetch(`${baseUrl}/api/ai/agent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'What should I focus on this week?',
        language: 'te',
        workspaceSummary: {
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
            preferredLanguage: 'te',
            careerGoals: profile.careerGoals,
            selectedCareerId: profile.selectedCareerId,
            weeklyHours: profile.weeklyHours,
            budgetInr: profile.budgetInr,
            zeroBudgetMode: profile.zeroBudgetMode,
            constraints: profile.constraints,
            examPeriods: profile.examPeriods,
          },
          skillCoveragePercent: 45,
          roadmapCompletedCount: 2,
          roadmapMissedCount: 1,
          savedProjectsCount: 1,
          activeApplicationsCount: 0,
          upcomingDeadlines: [],
          recentHistory: [],
        },
      }),
    });
    expect(resTe.status).toBe(200);
    const dataTe = await resTe.json();
    expect(dataTe.reply).toContain('వర్క్‌స్పేస్');
    expect(dataTe.proposal?.actionType).toBe('enable_recovery_mode');
  });

  it('prioritizes real affordable project milestones instead of unrelated recovery', async () => {
    const profile = {...SAMPLE_PERSONAS[1].profile, zeroBudgetMode: true, budgetInr: 0};
    const summary = {profile, skillCoveragePercent: 0, roadmapCompletedCount: 0,
      roadmapMissedCount: 1, savedProjectsCount: 3, activeApplicationsCount: 0,
      upcomingDeadlines: [], recentHistory: [], projectCandidates: [
        {projectTitle:'Paid project', milestoneTitle:'Paid task', impact:90, minBudgetInr:500},
        {projectTitle:'Small project', milestoneTitle:'Small task', impact:10, minBudgetInr:0},
        {projectTitle:'Campus API', milestoneTitle:'Test REST endpoint', impact:40, minBudgetInr:0},
      ]};
    const request = (workspaceSummary: typeof summary) => fetch(`${baseUrl}/api/ai/agent`, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({message:'Which project milestone should I finish next for maximum skill impact?',language:'en',workspaceSummary}),
    });
    const response = await request(summary);
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.source).toBe('deterministic_fallback');
    expect(data.reply).toContain('Campus API — Test REST endpoint');
    expect(data.reply).not.toContain('Paid task');
    expect(data.proposal).toBeNull();
    const empty = await request({...summary, projectCandidates:[]});
    expect((await empty.json()).reply).toContain('No affordable unfinished');
    const invalid = await request({...summary, projectCandidates:[{...summary.projectCandidates[0],impact:-1}]});
    expect(invalid.status).toBe(400);
  });

  it('answers exam questions using upcoming saved dates and avoids unrelated recovery', async () => {
    const profile = {...SAMPLE_PERSONAS[1].profile, examPeriods: [
      {id:'past',title:'Old exam',startDate:'2000-01-01',endDate:'2000-01-02'},
      {id:'future',title:'Semester exams',startDate:'2099-01-01',endDate:'2099-01-03'},
    ]};
    const workspaceSummary = {profile,skillCoveragePercent:0,roadmapCompletedCount:0,
      roadmapMissedCount:1,savedProjectsCount:0,activeApplicationsCount:0,upcomingDeadlines:[],recentHistory:[]};
    const ask = (message:string, summary = workspaceSummary) => fetch(`${baseUrl}/api/ai/agent`, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({message,language:'en',workspaceSummary:summary}),
    });
    const response = await ask('How should I adjust my roadmap around my upcoming exams?');
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.source).toBe('deterministic_fallback');
    expect(data.reply).toContain('Semester exams');
    expect(data.reply).not.toContain('Old exam');
    expect(data.nextBestAction).toContain('Rebalance Roadmap Around Exams');
    expect(data.proposal).toBeNull();
    const missing = await ask('Help with exams',{...workspaceSummary,profile:{...profile,examPeriods:[]}});
    expect((await missing.json()).reply).toContain('No upcoming exam window');
    const technical = await ask('Explain Python functions with a simple example.');
    const answer = await technical.json();
    expect(answer.reply).toContain('cannot reliably answer');
    expect(answer.proposal).toBeNull();
    expect(answer.weeklyPlan).toEqual([]);
    const unrelated = await ask('What is the weather?');
    expect((await unrelated.json()).proposal).toBeNull();
  });

  it('enforces configurable rate limiting with 429', async () => {
    const limitedApp = express();
    limitedApp.use('/api', createRateLimiter({ windowMs: 10_000, maxRequests: 2 }), createApiRouter());
    const srv = await new Promise<http.Server>((resolve) => {
      const s = limitedApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const addr = srv.address() as { port: number };
      const url = `http://127.0.0.1:${addr.port}/api/health`;
      const r1 = await fetch(url);
      const r2 = await fetch(url);
      const r3 = await fetch(url);
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      expect(r3.status).toBe(429);
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  });

  it('enforces Firebase ID token verification on authenticated routes and rejects forged tokens on AI routes', async () => {
    const authApp = express();
    authApp.use(express.json({ limit: '256kb' }));
    authApp.use(
      '/api',
      createApiRouter({
        verifyToken: async (token: string) => {
          if (token === 'valid-verified-token') {
            return {
              uid: 'student_123',
              email: 'student@college.edu',
              emailVerified: true,
              provider: 'google.com',
            };
          }
          if (token === 'valid-unverified-token') {
            return {
              uid: 'student_unverified',
              email: 'new@college.edu',
              emailVerified: false,
              provider: 'password',
            };
          }
          throw new Error('Invalid Firebase ID token');
        },
      })
    );

    const srv = await new Promise<http.Server>((resolve) => {
      const s = authApp.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const addr = srv.address() as { port: number };
      const url = `http://127.0.0.1:${addr.port}`;

      // 1. Missing token -> 401
      const noAuth = await fetch(`${url}/api/auth/session`);
      expect(noAuth.status).toBe(401);

      // 2. Invalid token -> 401
      const badAuth = await fetch(`${url}/api/auth/session`, {
        headers: { Authorization: 'Bearer forged-token' },
      });
      expect(badAuth.status).toBe(401);

      // 3. Valid token -> 200 with verified user payload
      const goodAuth = await fetch(`${url}/api/auth/session`, {
        headers: { Authorization: 'Bearer valid-verified-token' },
      });
      expect(goodAuth.status).toBe(200);
      const sessionJson = await goodAuth.json();
      expect(sessionJson.authenticated).toBe(true);
      expect(sessionJson.user.uid).toBe('student_123');

      // 4. Cross-account UID mismatch -> 403 Forbidden
      const crossAccount = await fetch(`${url}/api/auth/verify-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-verified-token',
        },
        body: JSON.stringify({ uid: 'other_student_999' }),
      });
      expect(crossAccount.status).toBe(403);

      // 5. Unverified email user -> 403 Forbidden for sync
      const unverifiedSync = await fetch(`${url}/api/auth/verify-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-unverified-token',
        },
        body: JSON.stringify({ uid: 'student_unverified' }),
      });
      expect(unverifiedSync.status).toBe(403);

      // 6. Attempted resume upload in sync -> 400 Rejected
      const resumeReject = await fetch(`${url}/api/auth/verify-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-verified-token',
        },
        body: JSON.stringify({ uid: 'student_123', resumeText: 'secret resume' }),
      });
      expect(resumeReject.status).toBe(400);

      // 7. Valid verified owner sync check -> 200
      const validSync = await fetch(`${url}/api/auth/verify-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-verified-token',
        },
        body: JSON.stringify({ uid: 'student_123' }),
      });
      expect(validSync.status).toBe(200);

      // 8. Forged Bearer header on public/guest AI route -> 401
      const forgedAi = await fetch(`${url}/api/ai/opportunities`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer tampered-token',
        },
        body: JSON.stringify({
          stage: 'undergraduate',
          branch: 'CSE',
          careerTitle: 'Full-Stack Software Engineer',
          category: 'all',
        }),
      });
      expect(forgedAi.status).toBe(401);
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  });
});
