import type {
  CommitSample,
  ExternalActivitySummary,
  GitHubEvidenceBundle,
  GitHubRepo,
  GitHubUser,
  RepoDeepInspection,
} from '../types';

const API_BASE = 'https://api.github.com';

export class GitHubFetchError extends Error {
  status?: number;
  rateLimited?: boolean;
  constructor(message: string, status?: number, rateLimited = false) {
    super(message);
    this.name = 'GitHubFetchError';
    this.status = status;
    this.rateLimited = rateLimited;
  }
}

export function normalizeGitHubUsername(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const urlMatch = trimmed.match(/github\.com\/([A-Za-z0-9-]+)(?:\/|$|\?)/i);
  if (urlMatch) return urlMatch[1];
  return trimmed.replace(/^@/, '').replace(/\/+$/, '');
}

async function ghFetch<T>(
  path: string,
  token?: string,
  extraHeaders?: Record<string, string>,
): Promise<{ data: T; rateLimitRemaining: number | null }> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    ...extraHeaders,
  };
  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { headers });
  const remainingHeader = res.headers.get('x-ratelimit-remaining');
  const rateLimitRemaining = remainingHeader !== null ? Number(remainingHeader) : null;

  if (!res.ok) {
    if (res.status === 404) {
      throw new GitHubFetchError('GitHub user or resource not found. Double-check the username.', 404);
    }
    if (res.status === 403 && rateLimitRemaining === 0) {
      throw new GitHubFetchError(
        'GitHub unauthenticated rate limit reached (60 requests/hour). Add an optional GitHub token in Settings or try a built-in Demo profile.',
        403,
        true,
      );
    }
    if (res.status === 401) {
      throw new GitHubFetchError('GitHub token was rejected (401 Unauthorized). Check or clear your token in Settings.', 401);
    }
    throw new GitHubFetchError(`GitHub API error (${res.status}). Try again in a moment.`, res.status);
  }

  const data = (await res.json()) as T;
  return { data, rateLimitRemaining };
}

function decodeBase64Utf8(content: string): string {
  try {
    const cleaned = content.replace(/\n/g, '');
    const binary = atob(cleaned);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return '';
  }
}

export function selectReposForDeepInspection(repos: GitHubRepo[], login: string, limit = 4): GitHubRepo[] {
  const now = Date.now();
  const candidates = repos.filter((r) => {
    if (r.fork) return false;
    if (r.name.toLowerCase() === login.toLowerCase()) return false;
    if (r.size === 0) return false;
    return true;
  });

  const scored = candidates.map((r) => {
    const ageDays = Math.max(0, (now - new Date(r.pushed_at).getTime()) / (1000 * 60 * 60 * 24));
    const recencyScore = ageDays <= 30 ? 30 : ageDays <= 180 ? 20 : ageDays <= 365 ? 10 : 2;
    const starScore = Math.min(35, Math.log2(r.stargazers_count + 1) * 7);
    const substanceScore = (r.description ? 8 : 0) + (r.language ? 8 : 0) + (r.homepage ? 6 : 0) + (r.topics.length > 0 ? 5 : 0);
    const archivePenalty = r.archived ? -12 : 0;
    return { repo: r, score: recencyScore + starScore + substanceScore + archivePenalty };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.repo);
}

async function inspectRepository(
  owner: string,
  repo: GitHubRepo,
  token?: string,
): Promise<{ inspection: RepoDeepInspection; rateLimitRemaining: number | null }> {
  let latestRemaining: number | null = null;

  const [contentsRes, readmeRes, commitsRes] = await Promise.allSettled([
    ghFetch<Array<{ name: string; type: string }>>(`/repos/${owner}/${repo.name}/contents`, token),
    ghFetch<{ content?: string }>(`/repos/${owner}/${repo.name}/readme`, token),
    ghFetch<Array<{ sha: string; html_url: string; commit: { message: string; author: { date: string } } }>>(
      `/repos/${owner}/${repo.name}/commits?per_page=5`,
      token,
    ),
  ]);

  let topLevelFiles: string[] = [];
  if (contentsRes.status === 'fulfilled') {
    latestRemaining = contentsRes.value.rateLimitRemaining ?? latestRemaining;
    if (Array.isArray(contentsRes.value.data)) {
      topLevelFiles = contentsRes.value.data.map((item) => (item.type === 'dir' ? `${item.name}/` : item.name));
    }
  }

  let readmeExcerpt: string | null = null;
  if (readmeRes.status === 'fulfilled') {
    latestRemaining = readmeRes.value.rateLimitRemaining ?? latestRemaining;
    if (readmeRes.value.data?.content) {
      const full = decodeBase64Utf8(readmeRes.value.data.content)
        .replace(/<[^>]+>/g, ' ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      readmeExcerpt = full.slice(0, 900);
    }
  }

  let recentCommits: CommitSample[] = [];
  if (commitsRes.status === 'fulfilled') {
    latestRemaining = commitsRes.value.rateLimitRemaining ?? latestRemaining;
    if (Array.isArray(commitsRes.value.data)) {
      recentCommits = commitsRes.value.data.slice(0, 5).map((c) => ({
        sha: c.sha.slice(0, 7),
        message: (c.commit?.message || '').split('\n')[0].slice(0, 120),
        date: c.commit?.author?.date || '',
        url: c.html_url,
      }));
    }
  }

  const lowerFiles = topLevelFiles.map((f) => f.toLowerCase());
  const hasTests = lowerFiles.some((f) =>
    f.startsWith('test') ||
    f.startsWith('__tests__') ||
    f.includes('vitest') ||
    f.includes('jest') ||
    f.includes('pytest') ||
    f.includes('spec'),
  );
  const hasCI = lowerFiles.some((f) => f === '.github/' || f === '.gitlab-ci.yml' || f === '.circleci/');
  const hasDocker = lowerFiles.some((f) => f.includes('dockerfile') || f.includes('docker-compose'));
  const hasTypes =
    repo.language === 'TypeScript' ||
    repo.language === 'Rust' ||
    repo.language === 'Go' ||
    repo.language === 'Swift' ||
    repo.language === 'Kotlin' ||
    lowerFiles.some((f) => f === 'tsconfig.json' || f === 'mypy.ini' || f === 'pyrightconfig.json');
  const hasLicense = lowerFiles.some((f) => f.startsWith('license'));
  const hasEnvExample = lowerFiles.some((f) => f.includes('.env.example') || f.includes('.env.template'));
  const hasPackageManifest = lowerFiles.some((f) =>
    ['package.json', 'pyproject.toml', 'requirements.txt', 'cargo.toml', 'go.mod', 'package.swift', 'pom.xml'].includes(f),
  );

  // Extract lightweight dependency hints from package.json if present (only when token is set or remaining > 12)
  const detectedDependencies: string[] = [];
  if (lowerFiles.includes('package.json') && (token || (latestRemaining !== null && latestRemaining > 12))) {
    try {
      const pkgRes = await ghFetch<{ content?: string }>(`/repos/${owner}/${repo.name}/contents/package.json`, token);
      latestRemaining = pkgRes.rateLimitRemaining ?? latestRemaining;
      if (pkgRes.data?.content) {
        const parsed = JSON.parse(decodeBase64Utf8(pkgRes.data.content)) as {
          dependencies?: Record<string, string>;
          devDependencies?: Record<string, string>;
        };
        const allDeps = [
          ...Object.keys(parsed.dependencies || {}),
          ...Object.keys(parsed.devDependencies || {}),
        ];
        detectedDependencies.push(...allDeps.slice(0, 35));
      }
    } catch {
      // ignore package.json parse failures
    }
  }

  return {
    inspection: {
      repoName: repo.name,
      topLevelFiles: topLevelFiles.slice(0, 30),
      readmeExcerpt,
      recentCommits,
      hasTests:
        hasTests ||
        detectedDependencies.some((d) => ['vitest', 'jest', 'playwright', 'cypress', 'mocha', '@testing-library/react'].includes(d)),
      hasCI,
      hasDocker,
      hasTypes,
      hasLicense,
      hasEnvExample,
      hasPackageManifest,
      detectedDependencies,
    },
    rateLimitRemaining: latestRemaining,
  };
}

function summarizeExternalEvents(
  events: Array<{ type: string; repo?: { name: string } }>,
  login: string,
): ExternalActivitySummary {
  const lowerLogin = login.toLowerCase();
  const externalSet = new Set<string>();
  let recentPushEvents = 0;
  let recentPrEvents = 0;
  let recentIssueEvents = 0;

  for (const ev of events) {
    if (ev.type === 'PushEvent') recentPushEvents += 1;
    if (ev.type === 'PullRequestEvent') recentPrEvents += 1;
    if (ev.type === 'IssuesEvent' || ev.type === 'IssueCommentEvent') recentIssueEvents += 1;
    const repoName = ev.repo?.name;
    if (repoName && !repoName.toLowerCase().startsWith(`${lowerLogin}/`)) {
      if (['PullRequestEvent', 'PushEvent', 'IssuesEvent', 'PullRequestReviewEvent'].includes(ev.type)) {
        externalSet.add(repoName);
      }
    }
  }

  return {
    externalReposContributed: Array.from(externalSet).slice(0, 8),
    recentPushEvents,
    recentPrEvents,
    recentIssueEvents,
  };
}

export async function fetchGitHubEvidence(
  rawUsername: string,
  options?: {
    token?: string;
    onProgress?: (step: string) => void;
  },
): Promise<GitHubEvidenceBundle> {
  const username = normalizeGitHubUsername(rawUsername);
  if (!username) {
    throw new GitHubFetchError('Enter a GitHub username or profile URL.');
  }

  const token = options?.token;
  options?.onProgress?.(`Fetching @${username} profile and repositories...`);

  const [userRes, reposRes, eventsRes] = await Promise.all([
    ghFetch<GitHubUser>(`/users/${encodeURIComponent(username)}`, token),
    ghFetch<GitHubRepo[]>(
      `/users/${encodeURIComponent(username)}/repos?sort=pushed&per_page=60&type=owner`,
      token,
    ),
    ghFetch<Array<{ type: string; repo?: { name: string } }>>(
      `/users/${encodeURIComponent(username)}/events/public?per_page=40`,
      token,
    ).catch(() => ({ data: [], rateLimitRemaining: null })),
  ]);

  let rateLimitRemaining = reposRes.rateLimitRemaining ?? userRes.rateLimitRemaining;
  const user = userRes.data;
  const repos = Array.isArray(reposRes.data) ? reposRes.data : [];
  const externalActivity = summarizeExternalEvents(Array.isArray(eventsRes.data) ? eventsRes.data : [], user.login);

  // Respect rate limits: inspect up to 4 repos normally, or fewer if remaining quota is tight.
  const inspectCount =
    token?.trim()
      ? 5
      : rateLimitRemaining !== null && rateLimitRemaining < 18
        ? Math.max(1, Math.floor((rateLimitRemaining - 2) / 3))
        : 4;

  const targets = selectReposForDeepInspection(repos, user.login, inspectCount);
  const inspections: Record<string, RepoDeepInspection> = {};

  if (targets.length > 0) {
    options?.onProgress?.(`Inspecting top ${targets.length} original repos (files, READMEs, commits)...`);
    const inspected = await Promise.all(
      targets.map((repo) => inspectRepository(user.login, repo, token)),
    );
    for (const item of inspected) {
      inspections[item.inspection.repoName] = item.inspection;
      if (item.rateLimitRemaining !== null) {
        rateLimitRemaining = item.rateLimitRemaining;
      }
    }
  }

  return {
    user,
    repos,
    inspections,
    externalActivity,
    fetchedAt: new Date().toISOString(),
    rateLimitRemaining,
    isDemo: false,
  };
}
