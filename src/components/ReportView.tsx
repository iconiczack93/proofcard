import { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ClipboardCopy,
  Link2,
  Printer,
  RefreshCw,
} from 'lucide-react';
import type { ByokSettings, EvidenceStatus, ProofCardReport } from '../types';
import { reportToMarkdown } from '../lib/markdown';

interface ReportViewProps {
  report: ProofCardReport;
  settings: ByokSettings;
  isEnhancing: boolean;
  enhanceError: string | null;
  onEnhanceWithLlm: () => void;
  onOpenSettings: () => void;
  onRefreshLive?: () => void;
}

const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178C6',
  JavaScript: '#EAB308',
  Python: '#3572A5',
  Swift: '#F05138',
  Go: '#00ADD8',
  Rust: '#DEA584',
  HTML: '#E34C26',
  CSS: '#6366F1',
  Java: '#B07219',
  Kotlin: '#A97BFF',
  Shell: '#22C55E',
  'C++': '#F34B7D',
  C: '#71717A',
  Ruby: '#E11D48',
  Dart: '#06B6D4',
};

function langDotColor(lang: string | null): string {
  if (!lang) return '#71717A';
  return LANG_COLORS[lang] || '#71717A';
}

function StatusIndicator({ status }: { status: EvidenceStatus }) {
  if (status === 'verified') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Verified
      </span>
    );
  }
  if (status === 'partial') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] font-medium text-amber-700 dark:text-amber-400">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Partial
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-500">
      <span className="h-1.5 w-1.5 rounded-full bg-zinc-300 dark:bg-zinc-600" />
      Not visible
    </span>
  );
}

export function ReportView({
  report,
  settings,
  isEnhancing,
  enhanceError,
  onEnhanceWithLlm,
  onOpenSettings,
  onRefreshLive,
}: ReportViewProps) {
  const [copiedMd, setCopiedMd] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedQuestionIdx, setCopiedQuestionIdx] = useState<number | null>(null);

  const { bundle, hygiene } = report;
  const memberSince = new Date(bundle.user.created_at).getFullYear();
  const totalCriteria = report.assessments.length || 1;
  const verifiedCount = report.assessments.filter((a) => a.status === 'verified').length;
  const partialCount = report.assessments.filter((a) => a.status === 'partial').length;
  const notVisibleCount = report.assessments.filter((a) => a.status === 'not_visible').length;
  const hasLlmKey = settings.provider !== 'none' && settings.apiKey.trim().length > 0;

  const copyMarkdown = async () => {
    await navigator.clipboard.writeText(reportToMarkdown(report));
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 1800);
  };

  const copyShareLink = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('user', bundle.user.login);
    url.searchParams.set('role', report.roleId);
    await navigator.clipboard.writeText(url.toString());
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const copyQuestion = async (text: string, idx: number) => {
    await navigator.clipboard.writeText(text);
    setCopiedQuestionIdx(idx);
    setTimeout(() => setCopiedQuestionIdx(null), 1600);
  };

  return (
    <div className="space-y-8">
      {/* Candidate Header Strip */}
      <section className="flex flex-col justify-between gap-5 border-b border-zinc-200 pb-6 dark:border-zinc-800/90 lg:flex-row lg:items-start">
        <div className="flex items-start gap-4">
          <img
            src={bundle.user.avatar_url}
            alt={bundle.user.login}
            className="h-14 w-14 shrink-0 rounded-full border border-zinc-200 object-cover dark:border-zinc-800"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <h1 className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                {bundle.user.name || bundle.user.login}
              </h1>
              <a
                href={bundle.user.html_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 font-mono text-xs text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                @{bundle.user.login}
                <ArrowUpRight className="h-3 w-3" />
              </a>
              {bundle.isDemo && (
                <span className="rounded border border-zinc-200 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                  sample
                </span>
              )}
            </div>

            {bundle.user.bio && (
              <p className="mt-1 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
                {bundle.user.bio}
              </p>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-500">
              {bundle.user.location && <span>{bundle.user.location}</span>}
              {bundle.user.location && <span>/</span>}
              <span>since {memberSince}</span>
              <span>/</span>
              <span>
                {hygiene.originalRepoCount} original, {hygiene.forkRepoCount} forks
              </span>
              <span>/</span>
              <span>{hygiene.activeLast90Days} active 90d</span>
              {bundle.isDemo && onRefreshLive && (
                <>
                  <span>/</span>
                  <button
                    type="button"
                    onClick={onRefreshLive}
                    className="no-print inline-flex items-center gap-1 text-zinc-700 underline decoration-zinc-300 underline-offset-2 hover:text-zinc-950 dark:text-zinc-300 dark:decoration-zinc-700 dark:hover:text-white"
                  >
                    <RefreshCw className="h-3 w-3" />
                    fetch live
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Quiet Utility Actions */}
        <div className="no-print flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={copyMarkdown}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            {copiedMd ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
            {copiedMd ? 'Copied' : 'Copy Markdown'}
          </button>
          <button
            type="button"
            onClick={copyShareLink}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Link2 className="h-3.5 w-3.5" />}
            {copiedLink ? 'Copied' : 'Share'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </section>

      {/* Main 2-Column Editorial Layout */}
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Left Primary Column (8 cols) */}
        <div className="space-y-10 lg:col-span-8">
          {/* 1. Rubric Scorecard */}
          <section>
            <div className="flex items-baseline justify-between gap-2 pb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Rubric Scorecard: {report.roleName}
              </h2>
              <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                {verifiedCount}/{totalCriteria} verified
              </span>
            </div>

            <div className="divide-y divide-zinc-200/80 border-y border-zinc-200 dark:divide-zinc-800/80 dark:border-zinc-800">
              {report.assessments.map((a) => (
                <div key={a.criterion.id} className="print-break-inside-avoid py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-zinc-950 dark:text-zinc-100">
                        {a.criterion.label}
                      </span>
                      {a.criterion.weight === 'must_have' && (
                        <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                          required
                        </span>
                      )}
                    </div>
                    <StatusIndicator status={a.status} />
                  </div>

                  <p className="mt-1 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {a.summary}
                  </p>

                  {a.citations.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5">
                      {a.citations.map((c) => (
                        <a
                          key={`${a.criterion.id}-${c.repoName}`}
                          href={c.url}
                          target="_blank"
                          rel="noreferrer"
                          title={c.reason}
                          className="group inline-flex items-center gap-1 rounded border border-zinc-200/90 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] text-zinc-700 transition hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:text-white"
                        >
                          <span>{c.repoName}</span>
                          <span className="max-w-[200px] truncate text-zinc-400 dark:text-zinc-500">
                            {c.reason}
                          </span>
                          <ArrowUpRight className="h-3 w-3 text-zinc-400" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* 2. Public Proof of Work */}
          <section>
            <div className="flex items-baseline justify-between gap-2 pb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Top Original Repositories
              </h2>
              <span className="font-mono text-xs text-zinc-400 dark:text-zinc-500">
                forks excluded
              </span>
            </div>

            {report.topRepos.length === 0 ? (
              <p className="border-y border-zinc-200 py-5 text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                No substantive original public repositories found.
              </p>
            ) : (
              <div className="divide-y divide-zinc-200/80 border-y border-zinc-200 dark:divide-zinc-800/80 dark:border-zinc-800">
                {report.topRepos.map((item) => (
                  <article key={item.repo.id} className="print-break-inside-avoid py-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <a
                          href={item.repo.html_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-sm font-medium text-zinc-950 hover:underline dark:text-zinc-100"
                        >
                          {item.repo.name}
                          <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
                        </a>
                        {item.repo.language && (
                          <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: langDotColor(item.repo.language) }}
                            />
                            {item.repo.language}
                          </span>
                        )}
                        {item.repo.stargazers_count > 0 && (
                          <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                            {item.repo.stargazers_count.toLocaleString()} stars
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                        {item.repo.pushed_at.slice(0, 10)}
                      </span>
                    </div>

                    <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {item.whyItMatters}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-500">
                      {item.inspection?.hasTests && (
                        <span className="text-emerald-700 dark:text-emerald-400">tests</span>
                      )}
                      {item.inspection?.hasCI && (
                        <span className="text-emerald-700 dark:text-emerald-400">ci</span>
                      )}
                      {item.inspection?.hasDocker && <span>docker</span>}
                      {item.repo.homepage && (
                        <a
                          href={item.repo.homepage}
                          target="_blank"
                          rel="noreferrer"
                          className="text-zinc-700 underline decoration-zinc-300 underline-offset-2 hover:text-zinc-950 dark:text-zinc-300 dark:decoration-zinc-700 dark:hover:text-white"
                        >
                          live url
                        </a>
                      )}
                      {item.inspection?.recentCommits[0] && (
                        <span className="truncate">
                          commit {item.inspection.recentCommits[0].sha}:{' '}
                          {item.inspection.recentCommits[0].message}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* 3. Tailored Technical Screen Questions */}
          <section>
            <div className="flex items-baseline justify-between gap-2 pb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Suggested Screen Questions
              </h2>
              <span className="font-mono text-xs text-zinc-400 dark:text-zinc-500">
                grounded in repos & gaps
              </span>
            </div>

            <ol className="divide-y divide-zinc-200/80 border-y border-zinc-200 dark:divide-zinc-800/80 dark:border-zinc-800">
              {report.screenQuestions.map((q, idx) => (
                <li
                  key={idx}
                  className="print-break-inside-avoid group flex items-start justify-between gap-4 py-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                      <span>0{idx + 1}</span>
                      <span>/</span>
                      <span>{q.topic}</span>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-900 dark:text-zinc-100">
                      {q.question}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-500">
                      {q.grounding}
                      {q.repoUrl && (
                        <>
                          {' '}
                          <a
                            href={q.repoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="underline decoration-zinc-300 underline-offset-2 hover:text-zinc-900 dark:decoration-zinc-700 dark:hover:text-zinc-200"
                          >
                            repo
                          </a>
                        </>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyQuestion(q.question, idx)}
                    className="no-print shrink-0 rounded px-2 py-1 font-mono text-[11px] text-zinc-400 opacity-70 transition hover:bg-zinc-100 hover:text-zinc-900 group-hover:opacity-100 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                  >
                    {copiedQuestionIdx === idx ? 'copied' : 'copy'}
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Right Sidebar Rail (4 cols) */}
        <aside className="space-y-8 lg:col-span-4">
          {/* Summary */}
          <section className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-4 dark:border-zinc-800/90 dark:bg-[#111114]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Summary
              </h3>
              <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                {report.analysisMode === 'llm' ? report.llmProviderLabel : 'static scan'}
              </span>
            </div>

            <p className="mt-2.5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              {report.executiveSummary}
            </p>

            {/* Minimal 3-segment ratio bar */}
            <div className="mt-4 flex h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              {verifiedCount > 0 && (
                <div
                  className="bg-emerald-500"
                  style={{ width: `${(verifiedCount / totalCriteria) * 100}%` }}
                />
              )}
              {partialCount > 0 && (
                <div
                  className="bg-amber-400"
                  style={{ width: `${(partialCount / totalCriteria) * 100}%` }}
                />
              )}
              {notVisibleCount > 0 && (
                <div
                  className="bg-zinc-300 dark:bg-zinc-700"
                  style={{ width: `${(notVisibleCount / totalCriteria) * 100}%` }}
                />
              )}
            </div>
            <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
              <span>{verifiedCount} verified</span>
              <span>{partialCount} partial</span>
              <span>{notVisibleCount} not visible</span>
            </div>

            {enhanceError && (
              <p className="mt-3 rounded border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs text-red-700 dark:text-red-300">
                {enhanceError}
              </p>
            )}

            <div className="no-print mt-4 border-t border-zinc-200/80 pt-3 dark:border-zinc-800">
              {hasLlmKey ? (
                <button
                  type="button"
                  onClick={onEnhanceWithLlm}
                  disabled={isEnhancing}
                  className="w-full rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  {isEnhancing
                    ? 'Running synthesis...'
                    : report.analysisMode === 'llm'
                      ? 'Re-run model synthesis'
                      : 'Run model synthesis'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="text-xs text-zinc-500 underline decoration-zinc-300 underline-offset-2 transition hover:text-zinc-900 dark:text-zinc-400 dark:decoration-zinc-700 dark:hover:text-zinc-100"
                >
                  Add Gemini or Claude key for deeper synthesis
                </button>
              )}
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-zinc-400 dark:text-zinc-500">
              Public GitHub only. Missing criteria are unverified, not rejection signals.
            </p>
          </section>

          {/* Languages */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Languages
            </h3>
            {report.stack.length === 0 ? (
              <p className="mt-2 text-xs text-zinc-500">None detected.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {report.stack.map((s) => (
                  <li key={s.language} className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-zinc-800 dark:text-zinc-200">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: langDotColor(s.language) }}
                      />
                      {s.language}
                    </span>
                    <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      {s.repoCount} ({s.sharePct}%)
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Repo Hygiene */}
          <section className="border-t border-zinc-200 pt-6 dark:border-zinc-800/90">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Inspected Hygiene ({hygiene.inspectedCount} repos)
            </h3>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-zinc-500 dark:text-zinc-400">Test suites</dt>
                <dd className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                  {hygiene.reposWithTests}/{hygiene.inspectedCount}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500 dark:text-zinc-400">CI workflows</dt>
                <dd className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                  {hygiene.reposWithCI}/{hygiene.inspectedCount}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500 dark:text-zinc-400">Detailed READMEs</dt>
                <dd className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                  {hygiene.reposWithReadme}/{hygiene.inspectedCount}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500 dark:text-zinc-400">Live deployments</dt>
                <dd className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                  {hygiene.reposWithLiveDeploy}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500 dark:text-zinc-400">External OSS repos</dt>
                <dd className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                  {bundle.externalActivity.externalReposContributed.length}
                </dd>
              </div>
            </dl>
          </section>

          {/* Watchouts & Blind Spots */}
          <section className="border-t border-zinc-200 pt-6 dark:border-zinc-800/90">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Blind Spots to Probe
            </h3>
            {report.watchouts.length === 0 ? (
              <p className="mt-2.5 text-xs text-zinc-500 dark:text-zinc-400">
                No obvious public repo hygiene gaps.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {report.watchouts.map((note, idx) => (
                  <li key={idx} className="border-l-2 border-zinc-200 pl-3 dark:border-zinc-800">
                    {note}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
