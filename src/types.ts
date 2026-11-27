export type CriterionWeight = 'must_have' | 'strong_signal';

export type EvidenceStatus = 'verified' | 'partial' | 'not_visible';

export interface RubricCriterion {
  id: string;
  label: string;
  description: string;
  weight: CriterionWeight;
  keywords: string[];
  languageSignals?: string[];
  fileSignals?: string[];
  minRepoCount?: number;
}

export interface RolePreset {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  criteria: RubricCriterion[];
}

export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  bio: string | null;
  company: string | null;
  location: string | null;
  blog: string | null;
  public_repos: number;
  followers: number;
  following: number;
  created_at: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  fork: boolean;
  archived: boolean;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  size: number;
  topics: string[];
  homepage: string | null;
  created_at: string;
  updated_at: string;
  pushed_at: string;
  default_branch: string;
}

export interface CommitSample {
  sha: string;
  message: string;
  date: string;
  url: string;
}

export interface RepoDeepInspection {
  repoName: string;
  topLevelFiles: string[];
  readmeExcerpt: string | null;
  recentCommits: CommitSample[];
  hasTests: boolean;
  hasCI: boolean;
  hasDocker: boolean;
  hasTypes: boolean;
  hasLicense: boolean;
  hasEnvExample: boolean;
  hasPackageManifest: boolean;
  detectedDependencies: string[];
}

export interface ExternalActivitySummary {
  externalReposContributed: string[];
  recentPushEvents: number;
  recentPrEvents: number;
  recentIssueEvents: number;
}

export interface GitHubEvidenceBundle {
  user: GitHubUser;
  repos: GitHubRepo[];
  inspections: Record<string, RepoDeepInspection>;
  externalActivity: ExternalActivitySummary;
  fetchedAt: string;
  rateLimitRemaining: number | null;
  isDemo?: boolean;
}

export interface EvidenceCitation {
  repoName: string;
  url: string;
  reason: string;
}

export interface CriterionAssessment {
  criterion: RubricCriterion;
  status: EvidenceStatus;
  summary: string;
  citations: EvidenceCitation[];
  probeQuestion: string;
}

export interface RepoHighlight {
  repo: GitHubRepo;
  inspection?: RepoDeepInspection;
  signalScore: number;
  whyItMatters: string;
  badges: string[];
}

export interface StackEntry {
  language: string;
  repoCount: number;
  sharePct: number;
  exampleRepos: string[];
}

export interface HygieneSummary {
  inspectedCount: number;
  reposWithTests: number;
  reposWithCI: number;
  reposWithReadme: number;
  reposWithLiveDeploy: number;
  originalRepoCount: number;
  forkRepoCount: number;
  activeLast90Days: number;
  activeLast365Days: number;
}

export interface ScreenQuestion {
  topic: string;
  question: string;
  grounding: string;
  repoUrl?: string;
}

export interface ProofCardReport {
  bundle: GitHubEvidenceBundle;
  roleName: string;
  roleId: string;
  overallSignal: 'strong_public_signal' | 'moderate_public_signal' | 'limited_public_signal';
  overallHeadline: string;
  executiveSummary: string;
  assessments: CriterionAssessment[];
  topRepos: RepoHighlight[];
  stack: StackEntry[];
  hygiene: HygieneSummary;
  watchouts: string[];
  screenQuestions: ScreenQuestion[];
  analysisMode: 'deterministic' | 'llm';
  llmProviderLabel?: string;
  generatedAt: string;
}

export interface ByokSettings {
  provider: 'none' | 'gemini' | 'anthropic';
  apiKey: string;
  githubToken: string;
}
