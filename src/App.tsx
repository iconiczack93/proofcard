import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  KeyRound,
  Loader2,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import type { ByokSettings, GitHubEvidenceBundle, ProofCardReport, RubricCriterion } from './types';
import { ROLE_PRESETS, getPresetById } from './lib/rubrics';
import { DEMO_PROFILES } from './lib/demos';
import { fetchGitHubEvidence, GitHubFetchError } from './lib/github';
import { analyzeEvidenceBundle } from './lib/analyzer';
import { enhanceReportWithLlm } from './lib/llm';
import { RubricEditor } from './components/RubricEditor';
import { SettingsModal } from './components/SettingsModal';
import { ReportView } from './components/ReportView';

const DEFAULT_DEMO = DEMO_PROFILES[0];

export function App() {
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'dark';
  });

  const [usernameInput, setUsernameInput] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState<string>(DEFAULT_DEMO.defaultRoleId);
  const [criteria, setCriteria] = useState<RubricCriterion[]>(
    () => getPresetById(DEFAULT_DEMO.defaultRoleId).criteria,
  );
  const [showRubricEditor, setShowRubricEditor] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const [settings, setSettings] = useState<ByokSettings>({
    provider: 'none',
    apiKey: '',
    githubToken: '',
  });

  const [bundle, setBundle] = useState<GitHubEvidenceBundle>(DEFAULT_DEMO.bundle);
  const [llmOverrideReport, setLlmOverrideReport] = useState<ProofCardReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isEnhancing, setIsEnhancing] = useState(false);
  const [enhanceError, setEnhanceError] = useState<string | null>(null);

  const activePreset = useMemo(() => getPresetById(selectedRoleId), [selectedRoleId]);

  const deterministicReport = useMemo(
    () =>
      analyzeEvidenceBundle(bundle, {
        id: activePreset.id,
        name: activePreset.name,
        criteria,
      }),
    [bundle, activePreset, criteria],
  );

  const displayedReport = llmOverrideReport ?? deterministicReport;

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('proofcard-theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramRole = params.get('role');
    const paramUser = params.get('user');

    if (paramRole && ROLE_PRESETS.some((p) => p.id === paramRole)) {
      setSelectedRoleId(paramRole);
      setCriteria(getPresetById(paramRole).criteria);
    }

    if (paramUser && paramUser.trim()) {
      setUsernameInput(paramUser.trim());
      void runLiveAnalysis(paramUser.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectRole = (roleId: string) => {
    setSelectedRoleId(roleId);
    setCriteria(getPresetById(roleId).criteria);
    setLlmOverrideReport(null);
    setEnhanceError(null);
  };

  const handleCriteriaChange = (next: RubricCriterion[]) => {
    setCriteria(next);
    setLlmOverrideReport(null);
    setEnhanceError(null);
  };

  const runLiveAnalysis = async (targetHandle: string) => {
    setErrorMsg(null);
    setEnhanceError(null);
    setLlmOverrideReport(null);
    setIsLoading(true);
    setProgressMsg('Fetching GitHub profile...');

    try {
      const freshBundle = await fetchGitHubEvidence(targetHandle, {
        token: settings.githubToken,
        onProgress: (step) => setProgressMsg(step),
      });
      setBundle(freshBundle);
      setUsernameInput(freshBundle.user.login);

      const url = new URL(window.location.href);
      url.searchParams.set('user', freshBundle.user.login);
      url.searchParams.set('role', selectedRoleId);
      window.history.replaceState({}, '', url.toString());

      if (settings.provider !== 'none' && settings.apiKey.trim()) {
        setProgressMsg(`Running ${settings.provider === 'gemini' ? 'Gemini' : 'Claude'} synthesis...`);
        const base = analyzeEvidenceBundle(freshBundle, {
          id: activePreset.id,
          name: activePreset.name,
          criteria,
        });
        try {
          const upgraded = await enhanceReportWithLlm(base, settings);
          setLlmOverrideReport(upgraded);
        } catch (llmErr) {
          setEnhanceError(llmErr instanceof Error ? llmErr.message : String(llmErr));
        }
      }
    } catch (err) {
      if (err instanceof GitHubFetchError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unexpected error fetching GitHub profile.');
      }
    } finally {
      setIsLoading(false);
      setProgressMsg('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameInput.trim() || isLoading) return;
    void runLiveAnalysis(usernameInput);
  };

  const handleLoadDemo = (demoId: string) => {
    const found = DEMO_PROFILES.find((d) => d.id === demoId);
    if (!found) return;
    setErrorMsg(null);
    setEnhanceError(null);
    setLlmOverrideReport(null);
    setBundle(found.bundle);
    setSelectedRoleId(found.defaultRoleId);
    setCriteria(getPresetById(found.defaultRoleId).criteria);
    setUsernameInput(found.bundle.user.login);
  };

  const handleEnhanceExisting = async () => {
    if (settings.provider === 'none' || !settings.apiKey.trim()) {
      setShowSettings(true);
      return;
    }
    setIsEnhancing(true);
    setEnhanceError(null);
    try {
      const upgraded = await enhanceReportWithLlm(deterministicReport, settings);
      setLlmOverrideReport(upgraded);
    } catch (err) {
      setEnhanceError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsEnhancing(false);
    }
  };

  const hasAnyKey =
    (settings.provider !== 'none' && settings.apiKey.trim().length > 0) ||
    settings.githubToken.trim().length > 0;

  return (
    <div className="min-h-screen bg-white text-zinc-950 transition-colors duration-150 dark:bg-[#0B0B0D] dark:text-zinc-100">
      {/* Compact Command Header */}
      <header className="no-print sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-sm dark:border-zinc-800/90 dark:bg-[#0B0B0D]/95">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-2.5 sm:flex-nowrap sm:px-6">
          {/* Brand */}
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              ProofCard
            </span>
          </div>

          {/* Inline Search Bar */}
          <form onSubmit={handleSubmit} className="order-3 flex w-full flex-1 items-center gap-1.5 sm:order-2 sm:mx-4 sm:max-w-lg">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="GitHub username or URL (e.g. tiangolo, mitchellh)"
                className="w-full rounded-md border border-zinc-200 bg-zinc-50 py-1.5 pr-8 pl-8 text-xs text-zinc-950 caret-zinc-950 placeholder:text-zinc-400 focus:border-zinc-400 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-100 dark:caret-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-600 dark:focus:bg-[#16161A]"
              />
              <kbd className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 font-mono text-[10px] text-zinc-400 dark:text-zinc-600 sm:inline">
                /
              </kbd>
            </div>
            <button
              type="submit"
              disabled={isLoading || !usernameInput.trim()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Review'}
            </button>
          </form>

          {/* Right Utilities */}
          <div className="order-2 ml-auto flex shrink-0 items-center gap-1.5 sm:order-3">
            {bundle.rateLimitRemaining !== null && !bundle.isDemo && (
              <span className="hidden font-mono text-[11px] text-zinc-400 dark:text-zinc-500 md:inline">
                quota {bundle.rateLimitRemaining}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                hasAnyKey
                  ? 'text-emerald-700 hover:bg-zinc-100 dark:text-emerald-400 dark:hover:bg-zinc-900'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{hasAnyKey ? 'Keys active' : 'Keys'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-md p-1.5 text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <a
              href="https://github.com/iconiczack93/proofcard"
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-0.5 rounded-md px-2 py-1.5 text-xs text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100 sm:inline-flex"
            >
              GitHub
              <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Slim Role & Samples Sub-bar */}
        <div className="border-t border-zinc-200/80 dark:border-zinc-800/80">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 sm:px-6">
            {/* Role Tabs */}
            <div className="flex flex-wrap items-center gap-1">
              {ROLE_PRESETS.map((preset) => {
                const active = selectedRoleId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectRole(preset.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? 'bg-zinc-900 text-white dark:bg-zinc-800 dark:text-zinc-50'
                        : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    {preset.shortName}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setShowRubricEditor((v) => !v)}
                className={`ml-1 inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition ${
                  showRubricEditor
                    ? 'text-zinc-950 underline underline-offset-4 dark:text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-800 dark:text-zinc-500 dark:hover:text-zinc-200'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3" />
                Edit rubric
              </button>
            </div>

            {/* Quiet Sample Links */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 dark:text-zinc-500">
              <span>Samples:</span>
              {DEMO_PROFILES.map((demo, i) => {
                const active = bundle.isDemo && bundle.user.login === demo.bundle.user.login;
                const shortLabel = demo.label.replace(' (Demo)', '');
                return (
                  <span key={demo.id} className="inline-flex items-center gap-2">
                    {i > 0 && <span className="text-zinc-300 dark:text-zinc-700">/</span>}
                    <button
                      type="button"
                      onClick={() => handleLoadDemo(demo.id)}
                      className={`transition ${
                        active
                          ? 'font-medium text-zinc-900 underline underline-offset-4 dark:text-zinc-100'
                          : 'hover:text-zinc-800 dark:hover:text-zinc-200'
                      }`}
                    >
                      {shortLabel}
                    </button>
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Collapsible Rubric Editor */}
        {showRubricEditor && (
          <RubricEditor
            criteria={criteria}
            onChange={handleCriteriaChange}
            onReset={() => handleCriteriaChange(activePreset.criteria)}
          />
        )}
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {isLoading && progressMsg && (
          <div className="no-print mb-6 flex items-center gap-2 border-b border-zinc-200 pb-4 font-mono text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {progressMsg}
          </div>
        )}

        {errorMsg && (
          <div className="no-print mb-6 flex items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="shrink-0 font-medium underline"
            >
              Add token
            </button>
          </div>
        )}

        <ReportView
          report={displayedReport}
          settings={settings}
          isEnhancing={isEnhancing}
          enhanceError={enhanceError}
          onEnhanceWithLlm={() => void handleEnhanceExisting()}
          onOpenSettings={() => setShowSettings(true)}
          onRefreshLive={
            bundle.isDemo && bundle.user.login !== 'alex-chen-dev'
              ? () => void runLiveAnalysis(bundle.user.login)
              : undefined
          }
        />

        <footer className="no-print mt-14 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-5 text-xs text-zinc-400 dark:border-zinc-800/90 dark:text-zinc-500">
          <span>
            Built by{' '}
            <a
              href="https://github.com/iconiczack93"
              target="_blank"
              rel="noreferrer"
              className="text-zinc-600 hover:underline dark:text-zinc-300"
            >
              Zack Stevens
            </a>
          </span>
          <span>Client-side only. Public GitHub API. Optional BYOK keys stay in session memory.</span>
        </footer>
      </main>

      <SettingsModal
        open={showSettings}
        settings={settings}
        onChange={setSettings}
        onClose={() => setShowSettings(false)}
      />
    </div>
  );
}

export default App;
