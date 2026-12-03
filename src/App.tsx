import React, { Suspense, lazy, useEffect, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import {
  Briefcase,
  Compass,
  FileText,
  GitCompare,
  Home,
  Layers,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  Sparkles,
  Sun,
  Target,
  Wrench,
  X,
} from 'lucide-react';
import { AuthProvider } from './context/AuthContext.tsx';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext.tsx';
import type { CareerWorkspaceState, SupportedLanguage } from './shared/types.ts';
import { LANGUAGE_LABELS, UI_COPY } from './utils/i18n.ts';
import { AccountMenu } from './components/AccountMenu.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { CloudSyncBanner } from './components/CloudSyncBanner.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { DashboardView } from './components/DashboardView.tsx';

const DiscoverView = lazy(() =>
  import('./components/DiscoverView.tsx').then((m) => ({ default: m.DiscoverView }))
);
const RoadmapView = lazy(() =>
  import('./components/RoadmapView.tsx').then((m) => ({ default: m.RoadmapView }))
);
const SkillsView = lazy(() =>
  import('./components/SkillsView.tsx').then((m) => ({ default: m.SkillsView }))
);
const ProjectsView = lazy(() =>
  import('./components/ProjectsView.tsx').then((m) => ({ default: m.ProjectsView }))
);
const OpportunitiesView = lazy(() =>
  import('./components/OpportunitiesView.tsx').then((m) => ({ default: m.OpportunitiesView }))
);
const ResumeView = lazy(() =>
  import('./components/ResumeView.tsx').then((m) => ({ default: m.ResumeView }))
);
const ReadinessView = lazy(() =>
  import('./components/ReadinessView.tsx').then((m) => ({ default: m.ReadinessView }))
);
const DigitalTwinView = lazy(() =>
  import('./components/DigitalTwinView.tsx').then((m) => ({ default: m.DigitalTwinView }))
);
const AgentView = lazy(() =>
  import('./components/AgentView.tsx').then((m) => ({ default: m.AgentView }))
);

const SIDEBAR_STORAGE_KEY = 'careerbloom_sidebar_collapsed_v1';

function ModuleSkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-label="Loading module">
      <div className="h-8 w-64 rounded bg-[#F7F2E7] dark:bg-[#1B1B1B]" />
      <div className="h-44 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B]" />
      <div className="h-44 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B]" />
    </div>
  );
}

function WorkspaceShell() {
  const { state, theme, toggleTheme, setActiveModule, setLanguage, announcement, announce } =
    useWorkspace();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarCollapsed));
    }
  }, [sidebarCollapsed]);

  const lang = state.profile.preferredLanguage;
  const copy = UI_COPY[lang];

  if (state.activeModule === 'landing') {
    return (
      <>
        <div className="sr-only" aria-live="polite">
          {announcement}
        </div>
        <LandingPage />
        <AuthModal />
      </>
    );
  }

  const navItems: {
    id: CareerWorkspaceState['activeModule'];
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: copy.dashboard, icon: Home },
    { id: 'discover', label: copy.discover, icon: Compass },
    { id: 'roadmap', label: copy.roadmap, icon: Target },
    { id: 'skills', label: copy.skills, icon: Layers },
    { id: 'projects', label: copy.projects, icon: Wrench },
    { id: 'opportunities', label: copy.opportunities, icon: Radar },
    { id: 'resume', label: copy.resume, icon: FileText },
    { id: 'readiness', label: copy.readiness, icon: Briefcase },
    { id: 'twin', label: copy.twin, icon: GitCompare },
    { id: 'agent', label: copy.agent, icon: Sparkles },
  ];

  const activeNav = navItems.find((n) => n.id === state.activeModule) ?? navItems[0];

  const handleSelectNav = (id: CareerWorkspaceState['activeModule']) => {
    setActiveModule(id);
    setMobileMenuOpen(false);
  };

  const toggleSidebar = () => {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    announce(next ? 'Collapsed sidebar' : 'Expanded sidebar');
  };

  return (
    <div className="min-h-screen bg-[#FFFDF6] dark:bg-[#0F0F0F] text-[#1F2A22] dark:text-[#F8F5EE] flex flex-col lg:flex-row">
      {/* Skip to main content for keyboard users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#2F6B4F] focus:text-[#FFFDF6] dark:focus:bg-[#D4AF37] dark:focus:text-[#0F0F0F] text-xs font-semibold"
      >
        Skip to main content
      </a>

      {/* Screen-reader announcements */}
      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>

      {/* Collapsible Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 border-r border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B] justify-between sticky top-0 h-screen transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'lg:w-[76px] p-3' : 'lg:w-64 p-5'
        }`}
      >
        <div className="space-y-6">
          <div
            className={`flex items-center ${
              sidebarCollapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            {!sidebarCollapsed && (
              <button
                type="button"
                onClick={() => setActiveModule('landing')}
                className="font-display text-xl font-semibold tracking-tight text-left whitespace-nowrap cursor-pointer"
              >
                CareerBloom AI
              </button>
            )}
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!sidebarCollapsed}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] hover:border-[#2F6B4F] dark:hover:border-[#D4AF37] transition-colors cursor-pointer"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          <nav aria-label="Workspace modules" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = state.activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.label}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center ${
                    sidebarCollapsed ? 'justify-center px-2.5' : 'gap-3 px-3.5'
                  } py-2.5 rounded-lg text-sm font-medium transition-colors text-left cursor-pointer ${
                    active
                      ? 'bg-[#2F6B4F] text-[#FFFDF6] dark:bg-[#D4AF37] dark:text-[#0F0F0F] font-semibold'
                      : 'text-[#526257] dark:text-[#B8B09C] hover:bg-[#E7F1E8] dark:hover:bg-[#262626] hover:text-[#1F2A22] dark:hover:text-[#F8F5EE]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-[var(--cb-border)]">
          <div
            className={`flex items-center ${
              sidebarCollapsed ? 'flex-col gap-2' : 'justify-between gap-2'
            }`}
          >
            {!sidebarCollapsed && (
              <>
                <label className="sr-only" htmlFor="sidebar-lang">
                  Language
                </label>
                <select
                  id="sidebar-lang"
                  value={lang}
                  onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                  className="flex-1 px-2.5 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs font-medium cursor-pointer"
                >
                  <option value="en">{LANGUAGE_LABELS.en}</option>
                  <option value="hi">{LANGUAGE_LABELS.hi}</option>
                  <option value="te">{LANGUAGE_LABELS.te}</option>
                </select>
              </>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              title={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              className="p-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] hover:border-[#2F6B4F] dark:hover:border-[#D4AF37] cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setActiveModule('landing')}
              className="w-full text-left text-xs text-[#526257] dark:text-[#B8B09C] hover:underline cursor-pointer"
            >
              ← Overview & Personas
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Compact Header (<=15% viewport height) */}
      <header className="lg:hidden sticky top-0 z-30 border-b border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B] px-4 py-3 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setActiveModule('landing')}
          className="font-display text-lg font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          CareerBloom AI
        </button>

        <div className="flex items-center gap-2">
          <AccountMenu compact />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            className="p-2.5 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] cursor-pointer"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle workspace navigation"
            aria-controls={mobileMenuOpen ? "mobile-workspace-navigation" : undefined}
            aria-expanded={mobileMenuOpen}
            className="p-2.5 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div id="mobile-workspace-navigation" className="lg:hidden border-b border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B] px-4 py-4 space-y-3">
          <nav aria-label="Mobile workspace navigation" className="grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = state.activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold text-left cursor-pointer ${
                    active
                      ? 'bg-[#2F6B4F] text-[#FFFDF6] dark:bg-[#D4AF37] dark:text-[#0F0F0F]'
                      : 'bg-[#FFFDF6] dark:bg-[#262626] border border-[var(--cb-border)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--cb-border)]">
            <select
              aria-label="Select mobile language"
              value={lang}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#262626] text-xs font-medium"
            >
              <option value="en">{LANGUAGE_LABELS.en}</option>
              <option value="hi">{LANGUAGE_LABELS.hi}</option>
              <option value="te">{LANGUAGE_LABELS.te}</option>
            </select>
            <button
              type="button"
              onClick={() => handleSelectNav('landing')}
              className="text-xs font-medium text-[#526257] dark:text-[#B8B09C] underline"
            >
              Overview & Personas
            </button>
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Contextual Top Bar */}
        <div className="hidden lg:flex items-center justify-between gap-6 px-8 py-3.5 border-b border-[var(--cb-border)] bg-[#FFFDF6]/90 dark:bg-[#0F0F0F]/90 sticky top-0 z-20 backdrop-blur-sm">
          <div className="text-xs text-[#526257] dark:text-[#B8B09C] flex items-center gap-2">
            <span>Workspace</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[#1F2A22] dark:text-[#F8F5EE]">
              {activeNav.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{state.profile.weeklyHours} hrs/wk</span>
          </div>

          <div className="flex items-center gap-3">
            <select
              aria-label="Workspace language"
              value={lang}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B] text-xs font-medium cursor-pointer"
            >
              <option value="en">{LANGUAGE_LABELS.en}</option>
              <option value="hi">{LANGUAGE_LABELS.hi}</option>
              <option value="te">{LANGUAGE_LABELS.te}</option>
            </select>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B] text-xs font-semibold hover:border-[#2F6B4F] dark:hover:border-[#D4AF37] transition-colors cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>
            <AccountMenu />
          </div>
        </div>

        <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 scroll-mt-20">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8">
            <CloudSyncBanner />
            <Suspense fallback={<ModuleSkeleton />}>
              <motion.div
                key={state.activeModule}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {state.activeModule === 'dashboard' && <DashboardView />}
                {state.activeModule === 'discover' && <DiscoverView />}
                {state.activeModule === 'roadmap' && <RoadmapView />}
                {state.activeModule === 'skills' && <SkillsView />}
                {state.activeModule === 'projects' && <ProjectsView />}
                {state.activeModule === 'opportunities' && <OpportunitiesView />}
                {state.activeModule === 'resume' && <ResumeView />}
                {state.activeModule === 'readiness' && <ReadinessView />}
                {state.activeModule === 'twin' && <DigitalTwinView />}
                {state.activeModule === 'agent' && <AgentView />}
              </motion.div>
            </Suspense>
          </div>
        </main>
      </div>
      <AuthModal />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <WorkspaceProvider>
            <WorkspaceShell />
          </WorkspaceProvider>
        </AuthProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
