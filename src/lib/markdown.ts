import type { EvidenceStatus, ProofCardReport } from '../types';

function statusTag(status: EvidenceStatus): string {
  if (status === 'verified') return '[VERIFIED]';
  if (status === 'partial') return '[PARTIAL]';
  return '[NOT VISIBLE]';
}

export function reportToMarkdown(report: ProofCardReport): string {
  const { bundle } = report;
  const lines: string[] = [
    `# ProofCard: ${bundle.user.name || bundle.user.login} (@${bundle.user.login})`,
    '',
    `- **GitHub:** ${bundle.user.html_url}`,
    `- **Role Rubric:** ${report.roleName}`,
    `- **Public Signal:** ${report.overallHeadline}`,
    `- **Analysis Mode:** ${report.analysisMode === 'llm' ? report.llmProviderLabel : 'Deterministic public evidence check'}`,
    `- **Generated:** ${report.generatedAt.slice(0, 10)}`,
    '',
    '## Summary',
    report.executiveSummary,
    '',
    '## Role Rubric Evidence',
    ...report.assessments.map((a) => {
      const cites =
        a.citations.length > 0
          ? ` (Evidence: ${a.citations.map((c) => `[${c.repoName}](${c.url})`).join(', ')})`
          : '';
      return `- ${statusTag(a.status)} **${a.criterion.label}** (${a.criterion.weight === 'must_have' ? 'Must-have' : 'Strong signal'}): ${a.summary}${cites}`;
    }),
    '',
    '## Top Public Repositories',
    ...(report.topRepos.length > 0
      ? report.topRepos.map(
          (r) =>
            `- **[${r.repo.name}](${r.repo.html_url})** (${r.badges.join(', ')}): ${r.whyItMatters}`,
        )
      : ['- No substantive original public repositories detected.']),
    '',
    '## Watchouts & Blind Spots',
    ...(report.watchouts.length > 0
      ? report.watchouts.map((w) => `- ${w}`)
      : ['- No major red flags detected in public repository hygiene.']),
    '',
    '## Tailored Technical Screen Questions',
    ...report.screenQuestions.map(
      (q, i) => `${i + 1}. **${q.topic}:** ${q.question} _(${q.grounding})_`,
    ),
    '',
    '---',
    '_Generated with ProofCard. Public GitHub evidence only; absence on public GitHub does not imply lack of skill._',
  ];

  return lines.join('\n');
}
