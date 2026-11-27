# ProofCard

Evidence-first GitHub proof-of-work reviewer for technical sourcers, recruiters, and hiring managers.

**Live app:** [iconiczack93.github.io/proofcard](https://iconiczack93.github.io/proofcard/)

## What it does

Most GitHub profile summaries just count stars and language percentages. ProofCard evaluates a public GitHub profile against a real role rubric and stays honest about what is and isn't visible publicly:

- **Works out of the box with zero API keys:** Queries GitHub's public API directly from your browser, separates original repos from forks, and inspects top repositories (file trees, test suites, CI workflows, READMEs, dependencies, and recent commits).
- **Strict evidence labeling:** Every rubric criterion is marked **Verified** (with clickable repo citations), **Partial**, or **Not visible publicly** (explicitly noting that absence on public GitHub does not imply lack of skill).
- **Editable role rubrics:** Includes 5 presets (Founding Full-Stack, AI & Agent Systems, Backend & Infra, Frontend & Product, Mobile / Native) plus inline custom criteria editing with instant re-scoring.
- **Grounded technical screen questions:** Generates interview questions anchored in the engineer's actual repos, recent commits, and unverified rubric areas.
- **Optional BYOK AI synthesis:** Drop in a Google Gemini or Anthropic Claude key (kept strictly in browser memory) to upgrade the summary and screen questions using only inspected evidence.
- **ATS / Notion export:** One-click Markdown scorecard copy, print/PDF styling, and shareable `?user=<handle>&role=<preset>` links.

## Run locally

```bash
npm install
npm run dev
```

## Tests & build

```bash
npm test
npm run build
```

## Privacy & architecture

ProofCard is a static client-side React + TypeScript + Tailwind app with no backend server. All GitHub, Gemini, and Anthropic calls go directly from your browser to those APIs. Optional BYOK keys and GitHub tokens stay in memory for the current session and are never persisted or proxied.

## License

[MIT](./LICENSE)
