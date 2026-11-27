import { describe, expect, it } from 'vitest';
import { analyzeEvidenceBundle } from './analyzer';
import { DEMO_PROFILES } from './demos';
import { normalizeGitHubUsername, selectReposForDeepInspection } from './github';
import { reportToMarkdown } from './markdown';
import { createCustomCriterion, getPresetById } from './rubrics';

describe('normalizeGitHubUsername', () => {
  it('handles plain handles, @handles, and full GitHub URLs', () => {
    expect(normalizeGitHubUsername('iconiczack93')).toBe('iconiczack93');
    expect(normalizeGitHubUsername('  @simonw  ')).toBe('simonw');
    expect(normalizeGitHubUsername('https://github.com/shadcn/ui')).toBe('shadcn');
    expect(normalizeGitHubUsername('https://github.com/mitchellh/')).toBe('mitchellh');
    expect(normalizeGitHubUsername('')).toBe('');
  });
});

describe('selectReposForDeepInspection', () => {
  it('excludes forks, profile README repos, and empty repos', () => {
    const thinDemo = DEMO_PROFILES.find((d) => d.id === 'demo-enterprise-thin')!;
    const picked = selectReposForDeepInspection(thinDemo.bundle.repos, thinDemo.bundle.user.login, 4);
    expect(picked.some((r) => r.fork)).toBe(false);
    expect(picked.map((r) => r.name)).toContain('go-rate-limiter-notes');
  });
});

describe('analyzeEvidenceBundle', () => {
  it('verifies strong public AI tooling signal with concrete repo citations', () => {
    const aiDemo = DEMO_PROFILES.find((d) => d.id === 'demo-ai-builder')!;
    const preset = getPresetById('ai-agent-systems');
    const report = analyzeEvidenceBundle(aiDemo.bundle, preset);

    expect(report.overallSignal).toBe('strong_public_signal');
    expect(report.assessments.length).toBe(preset.criteria.length);

    const llmCrit = report.assessments.find((a) => a.criterion.id === 'llm-orchestration');
    expect(llmCrit?.status).toBe('verified');
    expect(llmCrit?.citations.some((c) => c.repoName === 'llm')).toBe(true);
    expect(report.hygiene.reposWithTests).toBeGreaterThanOrEqual(2);
    expect(report.screenQuestions.length).toBeGreaterThanOrEqual(3);
  });

  it('handles thin public GitHub profiles honestly without harsh rejection claims', () => {
    const thinDemo = DEMO_PROFILES.find((d) => d.id === 'demo-enterprise-thin')!;
    const preset = getPresetById('backend-infra');
    const report = analyzeEvidenceBundle(thinDemo.bundle, preset);

    expect(report.overallSignal).not.toBe('strong_public_signal');
    const notVisible = report.assessments.filter((a) => a.status === 'not_visible');
    expect(notVisible.length).toBeGreaterThanOrEqual(2);
    expect(report.watchouts.some((w) => w.toLowerCase().includes('private') || w.toLowerCase().includes('thin sample'))).toBe(true);
  });

  it('supports custom criteria dynamically', () => {
    const aiDemo = DEMO_PROFILES.find((d) => d.id === 'demo-ai-builder')!;
    const custom = createCustomCriterion('SQLite & Playwright', 'SQLite databases and Playwright automation', 'must_have');
    const report = analyzeEvidenceBundle(aiDemo.bundle, {
      id: 'custom-role',
      name: 'Custom Tooling Role',
      criteria: [custom],
    });
    expect(report.assessments[0].status).toBe('verified');
    expect(report.assessments[0].citations.length).toBeGreaterThan(0);
  });
});

describe('reportToMarkdown', () => {
  it('generates recruiter-ready markdown with zero em dashes', () => {
    const feDemo = DEMO_PROFILES.find((d) => d.id === 'demo-frontend-builder')!;
    const preset = getPresetById('frontend-product');
    const report = analyzeEvidenceBundle(feDemo.bundle, preset);
    const md = reportToMarkdown(report);

    expect(md).toContain('# ProofCard:');
    expect(md).toContain('## Role Rubric Evidence');
    expect(md).toContain('## Tailored Technical Screen Questions');
    expect(md).not.toContain('\u2014');
  });
});
