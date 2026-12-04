import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../App.tsx';
import { createInitialWorkspaceState, saveWorkspaceState, loadWorkspaceState } from '../utils/storage.ts';

describe('sample persona entry points', () => {
  beforeEach(() => window.localStorage.clear());

  it('lets a new guest open a sample from the landing page', async () => {
    render(<App />);
    const sampleButton = screen.getByRole('button', { name: /load Divya’s workspace/i });
    await waitFor(() => expect(sampleButton).toBeEnabled());
    fireEvent.click(sampleButton);
    expect(await screen.findByRole('heading', { name: /welcome back, Divya Reddy/i })).toBeInTheDocument();
  });

  it('keeps the student profile intact on both landing and dashboard', async () => {
    const workspace = createInitialWorkspaceState();
    workspace.profile.name = 'Jaideep';
    workspace.profile.onboardingCompleted = true;
    saveWorkspaceState(workspace);
    render(<App />);

    await screen.findByText(/Loading a sample here would replace your current workspace/i);
    const sampleButton = screen.getByRole('button', { name: /load Divya’s workspace/i });
    expect(sampleButton).toBeDisabled();
    fireEvent.click(sampleButton);
    expect(loadWorkspaceState().profile.name).toBe('Jaideep');

    fireEvent.click(screen.getByRole('button', { name: /open workspace/i }));
    const sampleSelect = await screen.findByRole('combobox', { name: /load sample student persona/i });
    expect(sampleSelect).toBeDisabled();
    expect(sampleSelect).toHaveAccessibleDescription(/keep your progress/i);
    expect(loadWorkspaceState().profile.name).toBe('Jaideep');
  });
});
