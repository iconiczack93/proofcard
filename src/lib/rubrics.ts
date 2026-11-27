import type { RolePreset, RubricCriterion } from '../types';

export const ROLE_PRESETS: RolePreset[] = [
  {
    id: 'founding-fullstack',
    name: 'Founding / Full-Stack Engineer',
    shortName: 'Founding Full-Stack',
    tagline: 'End-to-end product shipping across frontend, backend APIs, data, and deployment.',
    criteria: [
      {
        id: 'ts-web-ui',
        label: 'Modern Web UI & TypeScript',
        description: 'Ships real user-facing interfaces in TypeScript, React, Next.js, Vue, or Svelte.',
        weight: 'must_have',
        keywords: ['react', 'next', 'nextjs', 'vue', 'svelte', 'tailwind', 'vite', 'frontend', 'ui', 'dashboard', 'web app'],
        languageSignals: ['TypeScript', 'JavaScript'],
        fileSignals: ['package.json', 'tsconfig.json', 'vite.config', 'next.config'],
      },
      {
        id: 'backend-api-data',
        label: 'Backend Services & Data Layer',
        description: 'Builds APIs, databases, auth, or background jobs rather than UI-only templates.',
        weight: 'must_have',
        keywords: ['api', 'server', 'backend', 'postgres', 'sqlite', 'supabase', 'prisma', 'fastapi', 'express', 'graphql', 'rest', 'webhook', 'database', 'sql'],
        languageSignals: ['TypeScript', 'Python', 'Go', 'Rust'],
        fileSignals: ['schema.prisma', 'supabase', 'migrations', 'server.py', 'server.ts', 'server.js'],
      },
      {
        id: 'shipped-projects',
        label: 'End-to-End Shipped Projects',
        description: 'Original, non-fork repos with clear documentation, live deployments, or real users.',
        weight: 'must_have',
        keywords: ['deploy', 'vercel', 'netlify', 'cloudflare', 'github pages', 'production', 'live', 'docker', 'app'],
        fileSignals: ['README.md', 'Dockerfile', 'vercel.json', 'wrangler', 'fly.toml'],
      },
      {
        id: 'testing-ci',
        label: 'Testing & CI Discipline',
        description: 'Evidence of automated tests, linting, or GitHub Actions CI workflows.',
        weight: 'strong_signal',
        keywords: ['pytest', 'vitest', 'jest', 'playwright', 'cypress', 'ci', 'github actions', 'unit test'],
        fileSignals: ['.github', 'tests', 'test', 'vitest.config', 'jest.config', 'pytest.ini'],
      },
      {
        id: 'recent-velocity',
        label: 'Recent Shipping Velocity',
        description: 'Active commit cadence and sustained iteration on owned repositories.',
        weight: 'strong_signal',
        keywords: ['release', 'changelog', 'v2', 'cli', 'tool'],
      },
    ],
  },
  {
    id: 'ai-agent-systems',
    name: 'AI / Agent Systems Engineer',
    shortName: 'AI & Agent Systems',
    tagline: 'LLM orchestration, tool use, MCP servers, evals, retrieval, and production guardrails.',
    criteria: [
      {
        id: 'llm-orchestration',
        label: 'LLM APIs, Agents & Tool Use',
        description: 'Direct work with Claude, OpenAI, Gemini APIs, MCP servers, or multi-step agent loops.',
        weight: 'must_have',
        keywords: ['mcp', 'agent', 'claude', 'anthropic', 'openai', 'gemini', 'llm', 'tool', 'prompt', 'rag', 'embeddings', 'model-context-protocol', 'langchain', 'swarm'],
        languageSignals: ['Python', 'TypeScript'],
      },
      {
        id: 'evals-guardrails',
        label: 'Reliability, Evals & Guardrails',
        description: 'Testing harnesses, structured outputs, sandboxing, rate limits, or fallback handling.',
        weight: 'must_have',
        keywords: ['eval', 'benchmark', 'guardrail', 'sandbox', 'retry', 'zod', 'pydantic', 'schema', 'fallback', 'timeout', 'test', 'verification'],
        fileSignals: ['tests', 'test', 'evals', 'benchmarks'],
      },
      {
        id: 'automation-integration',
        label: 'Real-World Integrations (APIs / CDP / Pipelines)',
        description: 'Connects models to real systems: browsers, webhooks, messaging, DBs, or background workers.',
        weight: 'must_have',
        keywords: ['cdp', 'browser', 'playwright', 'webhook', 'bot', 'imessage', 'slack', 'telegram', 'worker', 'queue', 'cron', 'pipeline', 'automation', 'cli'],
        languageSignals: ['Python', 'TypeScript', 'JavaScript', 'Go'],
      },
      {
        id: 'python-ts-depth',
        label: 'Python & TypeScript Depth',
        description: 'Comfortable across Python data/AI ecosystems and TypeScript/Node services.',
        weight: 'strong_signal',
        keywords: ['python', 'typescript', 'fastapi', 'asyncio', 'node', 'sdk'],
        languageSignals: ['Python', 'TypeScript'],
      },
      {
        id: 'docs-packaging',
        label: 'Clear Architecture & Packaging',
        description: 'Explains tradeoffs in READMEs/design docs and ships clean reproducible configs.',
        weight: 'strong_signal',
        keywords: ['architecture', 'design', 'protocol', 'sdk', 'package', 'cli'],
        fileSignals: ['DESIGN.md', 'ARCHITECTURE.md', '.env.example', 'pyproject.toml', 'package.json'],
      },
    ],
  },
  {
    id: 'backend-infra',
    name: 'Backend / Infrastructure Engineer',
    shortName: 'Backend & Infra',
    tagline: 'Distributed systems, APIs, databases, reliability, queues, containers, and observability.',
    criteria: [
      {
        id: 'systems-languages',
        label: 'Backend & Systems Languages',
        description: 'Substantive projects in Go, Rust, Python, TypeScript/Node, Java, or C++.',
        weight: 'must_have',
        keywords: ['go', 'golang', 'rust', 'python', 'node', 'grpc', 'http', 'tcp', 'websocket', 'cli', 'daemon', 'service'],
        languageSignals: ['Go', 'Rust', 'Python', 'TypeScript', 'Java', 'C++', 'C'],
      },
      {
        id: 'data-storage',
        label: 'Databases, Queues & State',
        description: 'Works directly with SQL, Postgres, SQLite, Redis, Kafka, or transactional queues.',
        weight: 'must_have',
        keywords: ['postgres', 'postgresql', 'sqlite', 'redis', 'kafka', 'queue', 'sql', 'storage', 'cache', 'database', 'transaction', 'migrations'],
      },
      {
        id: 'infra-containers',
        label: 'Containers, Linux & Deployment',
        description: 'Docker, Kubernetes, Terraform, systemd, CI/CD pipelines, or cloud automation.',
        weight: 'must_have',
        keywords: ['docker', 'kubernetes', 'k8s', 'terraform', 'systemd', 'linux', 'aws', 'gcp', 'cloudflare', 'nginx', 'vps', 'ci', 'deploy'],
        fileSignals: ['Dockerfile', 'docker-compose', '.github', 'Makefile', 'terraform'],
      },
      {
        id: 'testing-reliability',
        label: 'Testing, Observability & Security',
        description: 'Automated tests, structured logging, retries, auth boundaries, or encryption.',
        weight: 'strong_signal',
        keywords: ['test', 'benchmark', 'logging', 'metrics', 'prometheus', 'opentelemetry', 'auth', 'encryption', 'security', 'rate limit'],
        fileSignals: ['tests', 'test', '.github'],
      },
      {
        id: 'oss-collaboration',
        label: 'Open-Source & Collaborative Signal',
        description: 'Public PRs, issues, or reusable libraries built for other developers.',
        weight: 'strong_signal',
        keywords: ['library', 'sdk', 'package', 'plugin', 'protocol', 'spec'],
      },
    ],
  },
  {
    id: 'frontend-product',
    name: 'Frontend / Product Engineer',
    shortName: 'Frontend & Product',
    tagline: 'Interactive UI craft, TypeScript architecture, design systems, performance, and UX polish.',
    criteria: [
      {
        id: 'ui-frameworks',
        label: 'React / Modern Frontend Frameworks',
        description: 'Production-quality UI code in React, Next.js, Vue, Svelte, or Solid.',
        weight: 'must_have',
        keywords: ['react', 'nextjs', 'next.js', 'vue', 'svelte', 'solid', 'vite', 'spa', 'component', 'frontend'],
        languageSignals: ['TypeScript', 'JavaScript', 'Vue', 'Svelte'],
        fileSignals: ['package.json', 'vite.config', 'next.config'],
      },
      {
        id: 'typescript-state',
        label: 'TypeScript & Client State Architecture',
        description: 'Strict TypeScript, clean component composition, and thoughtful data/state management.',
        weight: 'must_have',
        keywords: ['typescript', 'state', 'hooks', 'router', 'query', 'store', 'canvas', 'svg', 'animation', 'css', 'tailwind'],
        languageSignals: ['TypeScript'],
        fileSignals: ['tsconfig.json'],
      },
      {
        id: 'design-polish',
        label: 'Visual Craft & Live Demos',
        description: 'Deployed web apps, interactive visualizations, design systems, or component libraries.',
        weight: 'must_have',
        keywords: ['design system', 'ui', 'dashboard', 'interactive', 'chart', 'visualization', 'accessibility', 'a11y', 'css', 'animation', 'demo'],
      },
      {
        id: 'frontend-testing',
        label: 'Build Tooling, Testing & Performance',
        description: 'Automated tests, bundle hygiene, linting, or CI checks.',
        weight: 'strong_signal',
        keywords: ['vitest', 'jest', 'playwright', 'storybook', 'eslint', 'performance', 'lighthouse'],
        fileSignals: ['.github', 'tests', 'test', 'eslint'],
      },
      {
        id: 'browser-platform',
        label: 'Web Platform Depth',
        description: 'Browser extensions, WebSockets, Canvas/WebGL, WebCrypto, or PWA capabilities.',
        weight: 'strong_signal',
        keywords: ['extension', 'chrome', 'websocket', 'webgl', 'canvas', 'pwa', 'service worker', 'webcrypto', 'dom'],
      },
    ],
  },
  {
    id: 'mobile-native',
    name: 'Mobile / Native Engineer',
    shortName: 'Mobile / Native',
    tagline: 'iOS (Swift/SwiftUI), Android (Kotlin), React Native, on-device APIs, and shipping polish.',
    criteria: [
      {
        id: 'native-languages',
        label: 'Swift / Kotlin / Mobile Stack',
        description: 'Real native or cross-platform apps in Swift, SwiftUI, Kotlin, Flutter, or React Native.',
        weight: 'must_have',
        keywords: ['swift', 'swiftui', 'ios', 'iphone', 'xcode', 'uikit', 'kotlin', 'android', 'react-native', 'expo', 'flutter', 'dart'],
        languageSignals: ['Swift', 'Kotlin', 'Dart', 'Objective-C'],
        fileSignals: ['xcodeproj', 'Package.swift', 'Podfile', 'build.gradle', 'pubspec.yaml'],
      },
      {
        id: 'device-apis',
        label: 'On-Device Frameworks & Hardware APIs',
        description: 'Uses platform capabilities like MapKit, CoreLocation, AVFoundation, haptics, audio, or notifications.',
        weight: 'must_have',
        keywords: ['mapkit', 'location', 'gps', 'navigation', 'haptic', 'speech', 'audio', 'camera', 'bluetooth', 'widget', 'notifications', 'offline'],
      },
      {
        id: 'app-architecture',
        label: 'App State, Persistence & Networking',
        description: 'Clean local storage, API integration, background refresh, or real-time feeds.',
        weight: 'strong_signal',
        keywords: ['api', 'feed', 'gbfs', 'json', 'sqlite', 'coredata', 'swiftdata', 'sync', 'cache', 'websocket', 'rest'],
      },
      {
        id: 'shipping-docs',
        label: 'Build Instructions & App Polish',
        description: 'Clear Xcode/Android build steps, dark mode, responsive UX, and low-dependency discipline.',
        weight: 'strong_signal',
        keywords: ['app store', 'testflight', 'dark mode', 'xcode', 'build', 'release'],
        fileSignals: ['README.md'],
      },
      {
        id: 'cross-stack-fluency',
        label: 'Backend / Tooling Fluency',
        description: 'Can build companion APIs, scripts, or automation alongside mobile apps.',
        weight: 'strong_signal',
        keywords: ['backend', 'server', 'api', 'script', 'cli', 'node', 'python'],
        languageSignals: ['TypeScript', 'Python', 'Go'],
      },
    ],
  },
];

export function getPresetById(id: string): RolePreset {
  return ROLE_PRESETS.find((p) => p.id === id) ?? ROLE_PRESETS[0];
}

export function createCustomCriterion(label: string, description: string, weight: 'must_have' | 'strong_signal'): RubricCriterion {
  const cleanLabel = label.trim();
  const cleanDesc = description.trim() || `Public GitHub evidence demonstrating ${cleanLabel}.`;
  const tokens = `${cleanLabel} ${cleanDesc}`
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));

  return {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: cleanLabel,
    description: cleanDesc,
    weight,
    keywords: Array.from(new Set(tokens)).slice(0, 12),
  };
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'our',
  'have', 'has', 'are', 'was', 'were', 'will', 'can', 'using', 'experience',
  'strong', 'solid', 'good', 'work', 'working', 'ability', 'skills', 'skill',
  'building', 'build', 'built', 'public', 'github', 'evidence', 'demonstrating',
]);
