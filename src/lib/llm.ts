import type { ByokSettings, EvidenceStatus, ProofCardReport } from '../types';

interface LlmUpgradePayload {
  executiveSummary: string;
  criteriaUpdates: Array<{
    id: string;
    status: EvidenceStatus;
    summary: string;
    probeQuestion: string;
  }>;
  watchouts: string[];
  screenQuestions: Array<{
    topic: string;
    question: string;
    grounding: string;
  }>;
}

function buildCompactEvidencePrompt(report: ProofCardReport): string {
  const { bundle } = report;
  const repoDigest = report.topRepos.map((item) => ({
    name: item.repo.name,
    url: item.repo.html_url,
    language: item.repo.language,
    stars: item.repo.stargazers_count,
    pushedAt: item.repo.pushed_at.slice(0, 10),
    homepage: item.repo.homepage,
    description: item.repo.description,
    topics: item.repo.topics,
    files: item.inspection?.topLevelFiles.slice(0, 20) || [],
    hasTests: item.inspection?.hasTests ?? false,
    hasCI: item.inspection?.hasCI ?? false,
    dependencies: item.inspection?.detectedDependencies.slice(0, 20) || [],
    recentCommits: item.inspection?.recentCommits.map((c) => c.message) || [],
    readmeExcerpt: item.inspection?.readmeExcerpt?.slice(0, 500) || null,
  }));

  const payload = {
    role: report.roleName,
    candidate: {
      login: bundle.user.login,
      name: bundle.user.name,
      bio: bundle.user.bio,
      location: bundle.user.location,
      accountCreated: bundle.user.created_at.slice(0, 10),
      originalRepos: report.hygiene.originalRepoCount,
      forks: report.hygiene.forkRepoCount,
      activeLast90Days: report.hygiene.activeLast90Days,
      externalReposContributed: bundle.externalActivity.externalReposContributed,
    },
    rubric: report.assessments.map((a) => ({
      id: a.criterion.id,
      label: a.criterion.label,
      weight: a.criterion.weight,
      description: a.criterion.description,
      deterministicStatus: a.status,
      citedRepos: a.citations.map((c) => c.repoName),
    })),
    inspectedRepos: repoDigest,
  };

  return `You are a sharp technical recruiting researcher writing an evidence-first GitHub ProofCard for a hiring manager.

STRICT RULES:
1. Cite ONLY repositories, files, dependencies, and commits present in the JSON evidence below.
2. Never invent private-job experience or claim someone lacks a skill just because it is missing publicly.
3. For each rubric criterion, set status strictly to "verified", "partial", or "not_visible".
4. Write in plain, direct, human prose. Do NOT use em dashes. Avoid hype words.
5. Return ONLY valid JSON matching this schema (no markdown fences):
{
  "executiveSummary": "2-3 concrete sentences summarizing public engineering signal and main blind spots.",
  "criteriaUpdates": [
    { "id": "<criterion id>", "status": "verified|partial|not_visible", "summary": "1-2 specific sentences citing actual repos/files.", "probeQuestion": "1 targeted screen question." }
  ],
  "watchouts": ["up to 4 candid, constructive blind spots or things to probe"],
  "screenQuestions": [
    { "topic": "short label", "question": "specific technical screen question anchored in a real repo or gap", "grounding": "which repo/file/gap this comes from" }
  ]
}

EVIDENCE JSON:
${JSON.stringify(payload, null, 2)}`;
}

function extractJsonObject(raw: string): LlmUpgradePayload {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error('Model response did not contain a JSON object.');
  }
  return JSON.parse(trimmed.slice(start, end + 1)) as LlmUpgradePayload;
}

async function callGemini(prompt: string, apiKey: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini returned an empty response.');
  return text;
}

async function callAnthropic(prompt: string, apiKey: string): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey.trim(),
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1800,
      temperature: 0.2,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Anthropic API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  const text = data.content?.find((c) => c.type === 'text')?.text;
  if (!text) throw new Error('Anthropic returned an empty response.');
  return text;
}

export async function enhanceReportWithLlm(
  baseReport: ProofCardReport,
  settings: ByokSettings,
): Promise<ProofCardReport> {
  if (settings.provider === 'none' || !settings.apiKey.trim()) {
    return baseReport;
  }

  const prompt = buildCompactEvidencePrompt(baseReport);
  const raw =
    settings.provider === 'gemini'
      ? await callGemini(prompt, settings.apiKey)
      : await callAnthropic(prompt, settings.apiKey);

  const parsed = extractJsonObject(raw);
  const updatesById = new Map(
    (parsed.criteriaUpdates || []).map((item) => [item.id, item]),
  );

  const mergedAssessments = baseReport.assessments.map((existing) => {
    const upd = updatesById.get(existing.criterion.id);
    if (!upd) return existing;
    const validStatus: EvidenceStatus =
      upd.status === 'verified' || upd.status === 'partial' || upd.status === 'not_visible'
        ? upd.status
        : existing.status;
    return {
      ...existing,
      status: validStatus,
      summary: upd.summary?.trim() || existing.summary,
      probeQuestion: upd.probeQuestion?.trim() || existing.probeQuestion,
    };
  });

  const repoUrlByName = new Map(
    baseReport.bundle.repos.map((r) => [r.name.toLowerCase(), r.html_url]),
  );

  const mergedQuestions =
    Array.isArray(parsed.screenQuestions) && parsed.screenQuestions.length > 0
      ? parsed.screenQuestions.slice(0, 5).map((q) => {
          const matchRepo = Array.from(repoUrlByName.entries()).find(([name]) =>
            `${q.grounding} ${q.question}`.toLowerCase().includes(name),
          );
          return {
            topic: q.topic,
            question: q.question,
            grounding: q.grounding,
            repoUrl: matchRepo?.[1],
          };
        })
      : baseReport.screenQuestions;

  return {
    ...baseReport,
    executiveSummary: parsed.executiveSummary?.trim() || baseReport.executiveSummary,
    assessments: mergedAssessments,
    watchouts:
      Array.isArray(parsed.watchouts) && parsed.watchouts.length > 0
        ? parsed.watchouts.slice(0, 5)
        : baseReport.watchouts,
    screenQuestions: mergedQuestions,
    analysisMode: 'llm',
    llmProviderLabel: settings.provider === 'gemini' ? 'Gemini 2.5 Flash (BYOK)' : 'Claude Sonnet (BYOK)',
  };
}
