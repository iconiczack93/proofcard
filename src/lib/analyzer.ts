import type {
  CriterionAssessment,
  EvidenceCitation,
  EvidenceStatus,
  GitHubEvidenceBundle,
  GitHubRepo,
  HygieneSummary,
  ProofCardReport,
  RepoDeepInspection,
  RepoHighlight,
  RubricCriterion,
  ScreenQuestion,
  StackEntry,
} from '../types';

function daysSince(isoDate: string, nowMs: number): number {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return 9999;
  return Math.max(0, Math.floor((nowMs - ts) / (1000 * 60 * 60 * 24)));
}

function repoSearchText(repo: GitHubRepo, inspection?: RepoDeepInspection): string {
  const parts = [
    repo.name,
    repo.description || '',
    repo.language || '',
    ...(repo.topics || []),
    ...(inspection?.topLevelFiles || []),
    ...(inspection?.detectedDependencies || []),
    inspection?.readmeExcerpt || '',
    ...(inspection?.recentCommits.map((c) => c.message) || []),
  ];
  return parts.join(' ').toLowerCase();
}

function truncateWords(text: string, maxLen: number): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > maxLen * 0.5 ? sliced.slice(0, lastSpace) : sliced).trimEnd()}...`;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchKeyword(text: string, kw: string): boolean {
  const clean = kw.toLowerCase().trim();
  if (!clean) return false;
  if (clean.length <= 2) {
    return new RegExp(`\\b${escapeRegex(clean)}\\b`, 'i').test(text);
  }
  return text.includes(clean);
}

function evaluateCriterion(
  criterion: RubricCriterion,
  originalRepos: GitHubRepo[],
  inspections: Record<string, RepoDeepInspection>,
  bundle: GitHubEvidenceBundle,
  nowMs: number,
): CriterionAssessment {
  const citations: EvidenceCitation[] = [];
  let strongMatches = 0;
  let weakMatches = 0;

  // Special-case velocity & OSS collaboration criteria when keywords are broad
  if (criterion.id === 'recent-velocity') {
    const active90 = originalRepos.filter((r) => daysSince(r.pushed_at, nowMs) <= 90 && !r.archived);
    const active365 = originalRepos.filter((r) => daysSince(r.pushed_at, nowMs) <= 365 && !r.archived);
    for (const repo of active90.slice(0, 3)) {
      const days = daysSince(repo.pushed_at, nowMs);
      citations.push({
        repoName: repo.name,
        url: repo.html_url,
        reason: `Pushed ${days === 0 ? 'today' : `${days}d ago`}${repo.language ? ` (${repo.language})` : ''}`,
      });
    }
    if (active90.length >= 2 || (active90.length >= 1 && active365.length >= 3)) {
      return {
        criterion,
        status: 'verified',
        summary: `${active90.length} original ${active90.length === 1 ? 'repo' : 'repos'} updated in the last 90 days (${active365.length} in the last year).`,
        citations,
        probeQuestion: `Walk through the most recent architectural change you shipped in ${active90[0]?.name || 'your latest repo'} and what drove it.`,
      };
    }
    if (active365.length >= 1) {
      return {
        criterion,
        status: 'partial',
        summary: `${active365.length} original ${active365.length === 1 ? 'repo' : 'repos'} updated in the past year, with lighter public activity over the last 90 days.`,
        citations: active365.slice(0, 2).map((r) => ({
          repoName: r.name,
          url: r.html_url,
          reason: `Last pushed ${daysSince(r.pushed_at, nowMs)}d ago`,
        })),
        probeQuestion: 'What have you been shipping most heavily over the last 6 months (including private work)?',
      };
    }
    return {
      criterion,
      status: 'not_visible',
      summary: 'No original public repositories pushed in the last 12 months. Recent work is likely in private repositories.',
      citations: [],
      probeQuestion: 'Most recent engineering output is not visible publicly. Ask for a walkthrough of a recent system built at work.',
    };
  }

  if (criterion.id === 'oss-collaboration') {
    const ext = bundle.externalActivity.externalReposContributed;
    const popularOwned = originalRepos.filter((r) => r.stargazers_count >= 15 || r.forks_count >= 5);
    for (const fullName of ext.slice(0, 3)) {
      citations.push({
        repoName: fullName,
        url: `https://github.com/${fullName}`,
        reason: 'Recent public contribution / PR / issue activity',
      });
    }
    for (const r of popularOwned.slice(0, 2)) {
      if (citations.length < 3) {
        citations.push({
          repoName: r.name,
          url: r.html_url,
          reason: `${r.stargazers_count} stars, ${r.forks_count} forks`,
        });
      }
    }
    if (ext.length >= 2 || popularOwned.length >= 1) {
      return {
        criterion,
        status: 'verified',
        summary:
          ext.length > 0
            ? `Public activity across ${ext.length} external ${ext.length === 1 ? 'repo' : 'repos'}${popularOwned.length > 0 ? ` plus ${popularOwned.length} community-adopted owned repos` : ''}.`
            : `${popularOwned.length} owned ${popularOwned.length === 1 ? 'repo' : 'repos'} with clear external community adoption.`,
        citations,
        probeQuestion: 'Tell me about a tricky code review or design disagreement you navigated with another maintainer or teammate.',
      };
    }
    if (ext.length === 1 || bundle.externalActivity.recentPrEvents > 0) {
      return {
        criterion,
        status: 'partial',
        summary: 'Some public PR or external repo interaction detected, though most visible work is solo.',
        citations,
        probeQuestion: 'How do you handle code reviews, RFCs, and shared ownership on a team?',
      };
    }
    return {
      criterion,
      status: 'not_visible',
      summary: 'Public repos appear solo-maintained with no recent external OSS PRs visible. Collaborative work likely happens in private orgs.',
      citations: [],
      probeQuestion: 'How have you collaborated across teams in private repos (code review style, design docs, incident handoffs)?',
    };
  }

  // Standard evidence scan across original repositories
  const repoMatches: Array<{ repo: GitHubRepo; score: number; reasons: string[] }> = [];

  for (const repo of originalRepos) {
    if (repo.name.toLowerCase() === bundle.user.login.toLowerCase()) continue;
    const insp = inspections[repo.name];
    const text = repoSearchText(repo, insp);
    const reasons: string[] = [];
    let score = 0;

    // Language match
    if (criterion.languageSignals && repo.language && criterion.languageSignals.includes(repo.language)) {
      score += 2;
      reasons.push(repo.language);
    }

    // File signal match
    if (criterion.fileSignals && insp) {
      const matchedFiles = insp.topLevelFiles.filter((f) =>
        criterion.fileSignals!.some((sig) => f.toLowerCase().includes(sig.toLowerCase())),
      );
      if (matchedFiles.length > 0) {
        score += 3;
        reasons.push(matchedFiles.slice(0, 2).join(', '));
      }
    }

    // Testing/CI direct flag boost
    if (criterion.id.includes('test') || criterion.id.includes('eval')) {
      if (insp?.hasTests) {
        score += 3;
        reasons.push('tests');
      }
      if (insp?.hasCI) {
        score += 2;
        reasons.push('ci');
      }
    }

    // Live deploy boost for shipped/design criteria
    if ((criterion.id === 'shipped-projects' || criterion.id === 'design-polish') && repo.homepage) {
      score += 3;
      reasons.push('live deploy');
    }

    // Keyword hits (higher weight when matched in repo name, topics, or dependencies)
    const structuredText = [
      repo.name,
      ...(repo.topics || []),
      ...(insp?.detectedDependencies || []),
    ]
      .join(' ')
      .toLowerCase();
    const matchedKeywords = criterion.keywords.filter((kw) => matchKeyword(text, kw));
    const structuredKeywordMatches = matchedKeywords.filter((kw) => matchKeyword(structuredText, kw));

    if (structuredKeywordMatches.length > 0) {
      score += Math.min(4, structuredKeywordMatches.length * 2);
      reasons.push(structuredKeywordMatches.slice(0, 2).join(', '));
    }
    const textOnlyMatches = matchedKeywords.filter((kw) => !structuredKeywordMatches.includes(kw));
    if (textOnlyMatches.length >= 3) {
      score += 3;
      reasons.push(textOnlyMatches.slice(0, 2).join(', '));
    } else if (textOnlyMatches.length >= 1) {
      score += textOnlyMatches.length;
      if (structuredKeywordMatches.length === 0) {
        reasons.push(textOnlyMatches.slice(0, 2).join(', '));
      }
    }

    // Penalize archived/tiny repos slightly so substantive work ranks first
    if (repo.archived) score = Math.max(0, score - 1);
    if (repo.size < 5 && !insp?.readmeExcerpt) score = Math.max(0, score - 1);

    if (score > 0) {
      repoMatches.push({ repo, score, reasons });
    }
  }

  repoMatches.sort((a, b) => b.score - a.score || b.repo.stargazers_count - a.repo.stargazers_count);

  const isKeywordOnlyCriterion =
    (!criterion.languageSignals || criterion.languageSignals.length === 0) &&
    (!criterion.fileSignals || criterion.fileSignals.length === 0);

  for (const m of repoMatches) {
    if (m.score >= 4 || (isKeywordOnlyCriterion && m.score >= 3)) strongMatches += 1;
    else weakMatches += 1;
  }

  const topMatches = repoMatches.slice(0, 3);
  for (const m of topMatches) {
    citations.push({
      repoName: m.repo.name,
      url: m.repo.html_url,
      reason: m.reasons.slice(0, 2).join(' | '),
    });
  }

  let status: EvidenceStatus;
  let summary: string;
  let probeQuestion: string;

  if (
    strongMatches >= 1 ||
    (weakMatches >= 2 && topMatches[0].score >= 3) ||
    (isKeywordOnlyCriterion && repoMatches.length >= 2 && topMatches[0].score >= 2)
  ) {
    status = 'verified';
    const names = topMatches.map((m) => m.repo.name).join(', ');
    summary = `Direct public evidence across ${repoMatches.length} original ${repoMatches.length === 1 ? 'repo' : 'repos'} (strongest in ${names}).`;
    probeQuestion = `In ${topMatches[0].repo.name}, what was the hardest tradeoff or failure mode you ran into around ${criterion.label}?`;
  } else if (weakMatches >= 1) {
    status = 'partial';
    summary = `Adjacent or lightweight signal in ${topMatches[0].repo.name}, but limited public depth on this requirement.`;
    probeQuestion = `Your public repo ${topMatches[0].repo.name} touches on ${criterion.label}; how deep have you gone with it in production?`;
  } else {
    status = 'not_visible';
    summary = `No direct evidence found in public repositories. Absence here does not rule out private or work experience.`;
    probeQuestion = `This did not appear in your public GitHub: can you share a concrete production example of ${criterion.label}?`;
  }

  return {
    criterion,
    status,
    summary,
    citations,
    probeQuestion,
  };
}

function buildRepoHighlights(
  originalRepos: GitHubRepo[],
  inspections: Record<string, RepoDeepInspection>,
  login: string,
  nowMs: number,
): RepoHighlight[] {
  const candidates = originalRepos.filter(
    (r) => r.name.toLowerCase() !== login.toLowerCase() && r.size > 0,
  );

  const scored = candidates.map((repo) => {
    const insp = inspections[repo.name];
    const ageDays = daysSince(repo.pushed_at, nowMs);
    let score = 0;

    if (ageDays <= 30) score += 28;
    else if (ageDays <= 180) score += 20;
    else if (ageDays <= 365) score += 10;

    score += Math.min(30, Math.log2(repo.stargazers_count + 1) * 6);
    if (repo.description) score += 8;
    if (repo.homepage) score += 8;
    if (insp?.hasTests) score += 10;
    if (insp?.hasCI) score += 8;
    if (insp?.hasTypes) score += 5;
    if (insp?.readmeExcerpt && insp.readmeExcerpt.length > 150) score += 8;
    if (repo.archived) score -= 15;

    const badges: string[] = [];
    if (repo.language) badges.push(repo.language);
    if (ageDays <= 60 && !repo.archived) badges.push('Active');
    if (insp?.hasTests) badges.push('Tests');
    if (insp?.hasCI) badges.push('CI');
    if (insp?.hasDocker) badges.push('Docker');
    if (repo.homepage) badges.push('Live URL');
    if (repo.stargazers_count >= 10) badges.push(`${repo.stargazers_count} stars`);
    if (repo.archived) badges.push('Archived');

    const reasons: string[] = [];
    if (repo.description) {
      reasons.push(repo.description);
    } else if (insp?.readmeExcerpt) {
      reasons.push(insp.readmeExcerpt.slice(0, 180) + (insp.readmeExcerpt.length > 180 ? '...' : ''));
    } else {
      reasons.push('Original repository with no description or README summary.');
    }

    return {
      repo,
      inspection: insp,
      signalScore: score,
      whyItMatters: reasons[0],
      badges: badges.slice(0, 6),
    };
  });

  scored.sort((a, b) => b.signalScore - a.signalScore);
  return scored.slice(0, 5);
}

function buildStackBreakdown(originalRepos: GitHubRepo[], login: string): StackEntry[] {
  const map = new Map<string, string[]>();
  const counted = originalRepos.filter(
    (r) => r.language && r.name.toLowerCase() !== login.toLowerCase() && !r.archived,
  );
  const source = counted.length > 0 ? counted : originalRepos.filter((r) => r.language);

  for (const r of source) {
    if (!r.language) continue;
    const list = map.get(r.language) ?? [];
    list.push(r.name);
    map.set(r.language, list);
  }

  const total = Array.from(map.values()).reduce((sum, list) => sum + list.length, 0) || 1;
  return Array.from(map.entries())
    .map(([language, repoNames]) => ({
      language,
      repoCount: repoNames.length,
      sharePct: Math.round((repoNames.length / total) * 100),
      exampleRepos: repoNames.slice(0, 3),
    }))
    .sort((a, b) => b.repoCount - a.repoCount)
    .slice(0, 6);
}

function buildHygieneSummary(
  repos: GitHubRepo[],
  inspections: Record<string, RepoDeepInspection>,
  login: string,
  nowMs: number,
): HygieneSummary {
  const original = repos.filter((r) => !r.fork && r.name.toLowerCase() !== login.toLowerCase());
  const forks = repos.filter((r) => r.fork);
  const inspList = Object.values(inspections);

  return {
    inspectedCount: inspList.length,
    reposWithTests: inspList.filter((i) => i.hasTests).length,
    reposWithCI: inspList.filter((i) => i.hasCI).length,
    reposWithReadme: inspList.filter((i) => Boolean(i.readmeExcerpt && i.readmeExcerpt.length > 40)).length,
    reposWithLiveDeploy: original.filter((r) => Boolean(r.homepage && r.homepage.trim())).length,
    originalRepoCount: original.length,
    forkRepoCount: forks.length,
    activeLast90Days: original.filter((r) => daysSince(r.pushed_at, nowMs) <= 90 && !r.archived).length,
    activeLast365Days: original.filter((r) => daysSince(r.pushed_at, nowMs) <= 365 && !r.archived).length,
  };
}

function buildWatchouts(
  hygiene: HygieneSummary,
  assessments: CriterionAssessment[],
  bundle: GitHubEvidenceBundle,
): string[] {
  const notes: string[] = [];

  if (hygiene.originalRepoCount <= 2) {
    notes.push(
      `Only ${hygiene.originalRepoCount} original public ${hygiene.originalRepoCount === 1 ? 'repo' : 'repos'} found. Public GitHub is a thin sample here, so lean heavily on work-history walkthroughs.`,
    );
  }

  if (hygiene.forkRepoCount > hygiene.originalRepoCount && hygiene.forkRepoCount >= 3) {
    notes.push(
      `More public forks (${hygiene.forkRepoCount}) than original repos (${hygiene.originalRepoCount}). Verify ownership of claimed projects during the screen.`,
    );
  }

  if (hygiene.inspectedCount >= 2 && hygiene.reposWithTests === 0) {
    notes.push(
      `No automated test suites detected in the top ${hygiene.inspectedCount} inspected repos. Probe how they test production changes and handle regressions.`,
    );
  }

  if (hygiene.inspectedCount >= 2 && hygiene.reposWithCI === 0) {
    notes.push(
      `No CI/CD workflows (.github/workflows) detected in the top ${hygiene.inspectedCount} inspected repos. Ask about deployment and release hygiene at work.`,
    );
  }

  if (hygiene.activeLast365Days === 0 && hygiene.originalRepoCount > 0) {
    notes.push(
      'No public commits to original repos in the past 12 months. Public code reflects older work rather than current day-to-day output.',
    );
  }

  const missingMustHaves = assessments.filter(
    (a) => a.criterion.weight === 'must_have' && a.status === 'not_visible',
  );
  if (missingMustHaves.length > 0) {
    notes.push(
      `Must-have criteria not visible publicly: ${missingMustHaves.map((m) => m.criterion.label).join(', ')}. Treat as unverified (not a rejection signal) and probe directly.`,
    );
  }

  if (bundle.externalActivity.externalReposContributed.length === 0 && hygiene.originalRepoCount > 0) {
    notes.push(
      'Public repositories look mostly solo-authored. Ask how they navigate code reviews, shared codebases, and team handoffs.',
    );
  }

  return notes.slice(0, 5);
}

function buildScreenQuestions(
  assessments: CriterionAssessment[],
  topRepos: RepoHighlight[],
): ScreenQuestion[] {
  const questions: ScreenQuestion[] = [];
  const seenTopics = new Set<string>();

  // 1. Concrete architecture question on top repo
  if (topRepos[0]) {
    const top = topRepos[0];
    const recentCommit = top.inspection?.recentCommits[0]?.message;
    questions.push({
      topic: `Architecture deep-dive (${top.repo.name})`,
      question: recentCommit
        ? `In ${top.repo.name}, walk me through the overall architecture and what prompted your recent change ("${truncateWords(recentCommit, 72)}"). What would you redesign if it had to handle 10x scale or other teammates contributing?`
        : `In ${top.repo.name}, walk me through the core architecture and the trickiest edge case you had to solve. What would you change if you rebuilt it today?`,
      grounding: `Grounded in top original repo ${top.repo.name} (${top.badges.join(', ') || 'public repo'}).`,
      repoUrl: top.repo.html_url,
    });
    seenTopics.add(top.repo.name);
  }

  // 2. Questions from verified must-haves (depth check)
  for (const a of assessments) {
    if (questions.length >= 5) break;
    if (a.status === 'verified' && a.citations[0] && !seenTopics.has(a.criterion.label)) {
      questions.push({
        topic: `Depth check: ${a.criterion.label}`,
        question: a.probeQuestion,
        grounding: `Verified via ${a.citations.map((c) => c.repoName).join(', ')}.`,
        repoUrl: a.citations[0].url,
      });
      seenTopics.add(a.criterion.label);
    }
  }

  // 3. Questions from not_visible or partial must-haves (blind-spot probe)
  for (const a of assessments) {
    if (questions.length >= 5) break;
    if ((a.status === 'not_visible' || a.status === 'partial') && !seenTopics.has(a.criterion.label)) {
      questions.push({
        topic: `Gap probe: ${a.criterion.label}`,
        question: a.probeQuestion,
        grounding:
          a.status === 'partial'
            ? `Only partial public signal (${a.citations[0]?.repoName || 'lightweight match'}).`
            : 'Not visible in public repositories; verify via work experience.',
        repoUrl: a.citations[0]?.url,
      });
      seenTopics.add(a.criterion.label);
    }
  }

  return questions.slice(0, 5);
}

export function analyzeEvidenceBundle(
  bundle: GitHubEvidenceBundle,
  role: { id: string; name: string; criteria: RubricCriterion[] },
  nowMs: number = Date.now(),
): ProofCardReport {
  const originalRepos = bundle.repos.filter((r) => !r.fork);
  const assessments = role.criteria.map((criterion) =>
    evaluateCriterion(criterion, originalRepos, bundle.inspections, bundle, nowMs),
  );
  const topRepos = buildRepoHighlights(originalRepos, bundle.inspections, bundle.user.login, nowMs);
  const stack = buildStackBreakdown(originalRepos, bundle.user.login);
  const hygiene = buildHygieneSummary(bundle.repos, bundle.inspections, bundle.user.login, nowMs);
  const watchouts = buildWatchouts(hygiene, assessments, bundle);
  const screenQuestions = buildScreenQuestions(assessments, topRepos);

  const mustHaves = assessments.filter((a) => a.criterion.weight === 'must_have');
  const verifiedMustHaves = mustHaves.filter((a) => a.status === 'verified').length;
  const totalVerified = assessments.filter((a) => a.status === 'verified').length;
  const totalPartial = assessments.filter((a) => a.status === 'partial').length;

  let overallSignal: ProofCardReport['overallSignal'];
  let overallHeadline: string;

  if (
    hygiene.originalRepoCount >= 3 &&
    verifiedMustHaves >= Math.max(1, Math.ceil(mustHaves.length * 0.66)) &&
    totalVerified >= Math.ceil(assessments.length * 0.5)
  ) {
    overallSignal = 'strong_public_signal';
    overallHeadline = `Strong public proof of work for ${role.name}`;
  } else if (totalVerified >= 1 || totalPartial >= 2) {
    overallSignal = 'moderate_public_signal';
    overallHeadline = `Partial public signal for ${role.name}; probe gaps in screen`;
  } else {
    overallSignal = 'limited_public_signal';
    overallHeadline = `Limited public GitHub signal; evaluate primarily via work history`;
  }

  const topLanguages = stack.slice(0, 3).map((s) => s.language).join(', ');
  const topRepoNames = topRepos.slice(0, 3).map((r) => r.repo.name).join(', ');
  const executiveSummary =
    hygiene.originalRepoCount === 0
      ? `@${bundle.user.login} has no original public repositories to evaluate. Public GitHub does not provide enough evidence for ${role.name}; rely on direct interview walkthroughs of private or employer work.`
      : `@${bundle.user.login} has ${hygiene.originalRepoCount} original public ${hygiene.originalRepoCount === 1 ? 'repo' : 'repos'} (${hygiene.activeLast90Days} active in the last 90 days)${topLanguages ? `, centered on ${topLanguages}` : ''}. Across ${assessments.length} rubric criteria for ${role.name}, ${totalVerified} are verified publicly, ${totalPartial} show partial signal, and ${assessments.length - totalVerified - totalPartial} are not visible on public GitHub.${topRepoNames ? ` Strongest public artifacts: ${topRepoNames}.` : ''}`;

  return {
    bundle,
    roleName: role.name,
    roleId: role.id,
    overallSignal,
    overallHeadline,
    executiveSummary,
    assessments,
    topRepos,
    stack,
    hygiene,
    watchouts,
    screenQuestions,
    analysisMode: 'deterministic',
    generatedAt: new Date().toISOString(),
  };
}
