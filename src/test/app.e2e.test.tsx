import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../App.tsx';

describe('CareerBloom AI End-to-End Student Journey & Accessibility', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('completes landing -> persona load -> collapsible sidebar -> interactive charts -> roadmap, skills passport, projects, twin, and consent gate', async () => {
    render(<App />);

    // 1. Landing page renders headline and accessible nav
    expect(
      screen.getByRole('heading', { name: /Discover your potential\. Engineer your future\./i })
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /Primary/i })).toBeInTheDocument();

    // 2. Toggle theme on landing page and verify persistence
    const themeBtn = screen.getByRole('button', { name: /Switch to dark mode/i });
    fireEvent.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('careerbloom_theme_v1')).toBe('dark');

    // 3. Load Divya's B.Tech CSE persona in one click
    const sampleButton = screen.getByRole('button', { name: /Load Divya’s Workspace/i });
    await waitFor(() => expect(sampleButton).toBeEnabled());
    fireEvent.click(sampleButton);
    expect(await screen.findByRole('heading', { name: /Welcome back, Divya Reddy/i })).toBeInTheDocument();

    // 4. Test collapsible desktop sidebar toggle & persistence
    const collapseBtn = screen.getByRole('button', { name: /Collapse sidebar/i });
    fireEvent.click(collapseBtn);
    expect(window.localStorage.getItem('careerbloom_sidebar_collapsed_v1')).toBe('true');
    expect(screen.getByRole('button', { name: /Expand sidebar/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Expand sidebar/i }));
    expect(window.localStorage.getItem('careerbloom_sidebar_collapsed_v1')).toBe('false');

    // 5. Interactive Weekly Learning Effort chart day selector updates inspector
    const day3Btn = screen.getByRole('button', { name: /^Day 3$/i });
    fireEvent.click(day3Btn);
    expect(screen.getByText(/Day 3:/i)).toBeInTheDocument();

    // 6. Explainable AI ("Why This Recommendation") expands cleanly
    const whyBtn = screen.getByRole('button', { name: /Why This Recommendation/i });
    fireEvent.click(whyBtn);
    expect(screen.getByText(/Explainable AI Decision Trace/i)).toBeInTheDocument();

    // 7. Navigate to Adaptive GPS Roadmap & test task completion
    fireEvent.click(screen.getByRole('button', { name: /Adaptive GPS|రోడ్‌మ్యాప్ GPS/i }));
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Adaptive Study Roadmap/i })).toBeInTheDocument();
      },
      { timeout: 5000 }
    );
    const completeButtons = screen.getAllByRole('button', { name: /Mark Complete/i });
    fireEvent.click(completeButtons[0]);
    expect(screen.getByText(/1 \/ 5 tasks completed/i)).toBeInTheDocument();

    // 8. Navigate to Skill DNA, test Diagnostic Quiz & inline Evidence Passport proof attachment
    fireEvent.click(screen.getByRole('button', { name: /Skill DNA|స్కిల్ DNA/i }));
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Learn & Upskill/i })).toBeInTheDocument();
      },
      { timeout: 5000 }
    );
    fireEvent.click(screen.getByRole('button', { name: /Diagnostic Quiz/i }));
    expect(await screen.findByText(/Question 01/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Evidence Passport/i }));
    expect(await screen.findByRole('heading', { name: /Skill Evidence Passport/i })).toBeInTheDocument();

    const proofUrlInput = screen.getByPlaceholderText(/https:\/\/github\.com\/\.\.\./i);
    fireEvent.change(proofUrlInput, { target: { value: 'https://github.com/divya/react-lab' } });
    fireEvent.click(screen.getByRole('button', { name: /Attach Proof/i }));
    expect(await screen.findByText(/View GitHub Evidence/i)).toBeInTheDocument();

    // 9. Navigate to AI Project Lab and preview generated README
    fireEvent.click(screen.getByRole('button', { name: /Project Lab|ప్రాజెక్ట్ ల్యాబ్/i }));
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Build & Showcase/i })).toBeInTheDocument();
      },
      { timeout: 5000 }
    );
    const readmeBtns = screen.getAllByRole('button', { name: /Generate README/i });
    fireEvent.click(readmeBtns[0]);
    expect(await screen.findByText(/Generated README\.md/i)).toBeInTheDocument();

    // 10. Navigate to Identity Studio & verify consent gate disables submit until checked
    fireEvent.click(screen.getByRole('button', { name: /Identity Studio|ప్రొఫైల్ స్టూడియో/i }));
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Professional Identity Studio/i })).toBeInTheDocument();
      },
      { timeout: 5000 }
    );
    const analyzeBtn = screen.getByRole('button', { name: /Analyze Resume & Identity/i });
    expect(analyzeBtn).toBeDisabled();

    // 11. Navigate to Digital Twin & verify trajectory chart + assumptions render
    fireEvent.click(screen.getByRole('button', { name: /Digital Twin|డిజిటల్ ట్విన్/i }));
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Career Digital Twin/i })).toBeInTheDocument();
      },
      { timeout: 5000 }
    );
    expect(screen.getByText(/Projected Readiness Trajectory/i)).toBeInTheDocument();
    expect(screen.getByText(/Model Assumptions & Transparency/i)).toBeInTheDocument();

    // 12. Verify workspace persisted to localStorage
    const persisted = window.localStorage.getItem('careerbloom_workspace_v1');
    expect(persisted).toContain('Divya Reddy');
  });

  it('syncs Opportunity Radar applications to Job Readiness, runs Mock Interview, and switches Agent language', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/ai/mock-interview')) {
        return new Response(
          JSON.stringify({
            source: 'gemini',
            evaluation: {
              scoreOutOf10: 8,
              strengths: ['Clear debugging methodology'],
              improvements: ['Add Big-O time complexity'],
              explanation: 'Solid structured engineering explanation.',
              sampleAnswer: 'Start with root cause isolation, then verify with unit tests.',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/api/ai/agent')) {
        return new Response(
          JSON.stringify({
            source: 'gemini',
            reply: 'మీరు ఈ వారం React ప్రాజెక్ట్ పూర్తి చేయండి.',
            nextBestAction: 'Finish SQL joins lab',
            weeklyPlan: ['Revise SQL joins', 'Complete API tests'],
            proposal: {
              title: 'Add SQL Sprint',
              description: 'Add a focused 45m SQL join lab task.',
              actionType: 'add_roadmap_task',
              targetValue: 'SQL Joins Practical Lab',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ error: 'Unexpected call' }), { status: 500 });
    });

    render(<App />);
    const sampleButton = screen.getByRole('button', { name: /Load Divya’s Workspace/i });
    await waitFor(() => expect(sampleButton).toBeEnabled());
    fireEvent.click(sampleButton);
    await screen.findByRole('heading', { name: /Welcome back, Divya Reddy/i });

    // Opportunity Radar -> Mark Applied -> verify synced into Job Readiness Application Tracker
    fireEvent.click(screen.getByRole('button', { name: /Opportunity Radar|అవకాశాల రాడార్/i }));
    expect(
      await screen.findByRole('heading', { name: /Opportunity Radar/i }, { timeout: 5000 })
    ).toBeInTheDocument();
    const markAppliedBtns = screen.getAllByRole('button', { name: /Mark Applied/i });
    fireEvent.click(markAppliedBtns[0]);
    expect(screen.getByRole('button', { name: /Marked Applied/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Job Readiness|ఉద్యోగ సిద్ధత/i }));
    expect(
      await screen.findByRole('heading', { name: /Internship & Job Readiness/i }, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/Smart India Hackathon/i)).toBeInTheDocument();

    // Mock Interview submission & evaluation rendering
    const answerBox = screen.getByPlaceholderText(/Write your structured answer/i);
    fireEvent.change(answerBox, {
      target: { value: 'I isolated the API timeout by adding structured logging and Vitest assertions.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Evaluate Answer/i }));
    expect(await screen.findByText(/8 \/ 10/i)).toBeInTheDocument();

    // Personal AI Agent language switch & proposal approval
    fireEvent.click(screen.getByRole('button', { name: /AI Career Agent|AI కెరీర్ ఏజెంట్/i }));
    await waitFor(() => {
      expect(screen.getByLabelText(/Message to Personal AI Career Agent/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /తెలుగు/i }));
    const agentInput = screen.getByLabelText(/Message to Personal AI Career Agent/i);
    fireEvent.change(agentInput, { target: { value: 'What next?' } });
    fireEvent.submit(agentInput.closest('form')!);
    expect(await screen.findByText(/Add SQL Sprint/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Approve & Apply/i }));
    expect(await screen.findByText(/Status: approved/i)).toBeInTheDocument();
  });
});

