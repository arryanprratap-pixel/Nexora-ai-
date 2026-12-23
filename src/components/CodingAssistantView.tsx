import React, { useMemo, useState } from 'react';
import { Code2, Eye, Globe, Loader2, Play, Terminal } from 'lucide-react';
import { MarkdownRenderer } from './MarkdownRenderer';
import { PublishGithubModal } from './PublishGithubModal';
import { runCodingAssistant } from '../utils/apiClient';
import { saveCodingToHistory } from '../utils/creationHistory';
import { extractDirectTypedCode } from '../utils/directCodeRunner';
import {
  PYTHON_NUMPY_PANDAS_STARTER,
  extractRunnablePythonCode,
  looksLikePythonCode,
  runPythonWithNumpyPandas,
  type PythonRunResult,
} from '../utils/pyodideRunner';
import {
  deriveSessionTitle,
  getModelSpec,
  injectPreviewSafetyWrapper,
} from '../utils/nexoraLogic';
import { formatCredits, getToolCreditCostTenths } from '../utils/creditsConfig';
import type { AppLanguage, CodingLanguage, CodingMode } from '../types/nexora';

interface CodingAssistantViewProps {
  outputLanguage: AppLanguage;
  isUnlimited?: boolean;
}

const LANGUAGES: CodingLanguage[] = [
  'HTML/CSS/JS',
  'Python',
  'JavaScript',
  'TypeScript',
  'Lua',
  'C++',
  'Java',
  'SQL',
];

const MODES: CodingMode[] = [
  'Generate Code',
  'Explain Code',
  'Fix Errors',
  'Complete Website',
  'Game Script',
];

function extractFirstHtmlBlock(markdown: string): string {
  const direct = extractDirectTypedCode(markdown);
  if (direct.detected && direct.html) {
    return direct.html;
  }
  const htmlFence = markdown.match(/```html\s*([\s\S]*?)```/i);
  if (htmlFence?.[1] && /<html|<!doctype/i.test(htmlFence[1])) {
    return htmlFence[1].trim();
  }
  const anyHtml = markdown.match(/(<!doctype\s+html[\s\S]*<\/html>)/i);
  return anyHtml ? anyHtml[1].trim() : '';
}

const CODING_MODEL_IDS = [
  'claude-sonnet-4-20250514',
  'gpt-4o',
  'atomos-flagship',
  'muranyi-fast',
  'kimi-k2',
  'fable-5',
  'gemini-4-hydrogen',
] as const;

export const CodingAssistantView: React.FC<CodingAssistantViewProps> = ({
  outputLanguage,
  isUnlimited = false,
}) => {
  const [selectedModelId, setSelectedModelId] = useState<string>('claude-sonnet-4-20250514');
  const [language, setLanguage] = useState<CodingLanguage>('HTML/CSS/JS');
  const [mode, setMode] = useState<CodingMode>('Generate Code');
  const modeCostTenths = getToolCreditCostTenths('coding', { mode });
  const [prompt, setPrompt] = useState('');
  const [existingCode, setExistingCode] = useState('');
  const [result, setResult] = useState('');
  const [liveHtml, setLiveHtml] = useState('');
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [pyRunning, setPyRunning] = useState(false);
  const [pyStatus, setPyStatus] = useState('');
  const [pyOutput, setPyOutput] = useState<PythonRunResult | null>(null);

  const directTypedMatch = useMemo(
    () => extractDirectTypedCode(existingCode.trim() || prompt.trim()),
    [existingCode, prompt]
  );

  const detectedHtml = useMemo(
    () => liveHtml || extractFirstHtmlBlock(result),
    [liveHtml, result]
  );

  const safeLivePreviewHtml = useMemo(
    () => (detectedHtml ? injectPreviewSafetyWrapper(detectedHtml) : ''),
    [detectedHtml]
  );

  const derivedTitle = useMemo(
    () => deriveSessionTitle(prompt || existingCode || `${language} ${mode}`),
    [prompt, existingCode, language, mode]
  );

  const detectedPythonFromResult = useMemo(() => {
    const match = result.match(/```(?:python|py)\s*\n([\s\S]*?)```/i);
    return match?.[1]?.trim() || '';
  }, [result]);

  const activeInputIsPython = useMemo(() => {
    const raw = existingCode.trim() || prompt.trim();
    if (!raw) return language === 'Python';
    if (looksLikePythonCode(raw)) return true;
    return language === 'Python' && !directTypedMatch.html;
  }, [existingCode, prompt, language, directTypedMatch.html]);

  const handleRunPython = async (overrideCode?: string) => {
    const source =
      overrideCode ??
      (existingCode.trim() ||
        (looksLikePythonCode(prompt) ? prompt : '') ||
        detectedPythonFromResult ||
        prompt);
    const codeToRun = extractRunnablePythonCode(source);
    if (!codeToRun || pyRunning) return;
    setError(null);
    setPyRunning(true);
    setPyOutput(null);
    try {
      const res = await runPythonWithNumpyPandas(codeToRun, (status) => setPyStatus(status));
      setPyOutput(res);
      if (!result && !overrideCode) {
        setResult(`### Python (NumPy & Pandas)\n\n\`\`\`python\n${codeToRun}\n\`\`\``);
      }
    } finally {
      setPyRunning(false);
      setPyStatus('');
    }
  };

  const handleRunExactCode = () => {
    const raw = (existingCode.trim() || prompt.trim());
    if (!raw) return;
    if (activeInputIsPython && (looksLikePythonCode(raw) || language === 'Python')) {
      void handleRunPython(raw);
      return;
    }
    setError(null);
    const direct = extractDirectTypedCode(raw);
    const fenceLang =
      direct.kind === 'python_bpy'
        ? 'python'
        : direct.kind === 'lua_roblox'
          ? 'lua'
          : direct.kind === 'csharp_unity'
            ? 'csharp'
            : direct.kind === 'javascript_threejs'
              ? 'javascript'
              : 'html';
    const verbatim = direct.detected ? direct.files[0]?.content || raw : raw;
    setResult(`### Exact Typed Code Output\n\n\`\`\`${fenceLang}\n${verbatim}\n\`\`\``);
    if (direct.html) {
      setLiveHtml(direct.html);
      setShowLivePreview(true);
    } else if (/<[a-z][\s\S]*>/i.test(raw)) {
      const wrapped = extractDirectTypedCode(`<div>${raw}</div>`);
      setLiveHtml(wrapped.html || raw);
      setShowLivePreview(true);
    } else {
      setLiveHtml('');
      setShowLivePreview(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!prompt.trim() && !existingCode.trim()) || isLoading) return;

    // Verbatim rule: if user typed/pasted code directly and isn't asking for prose explanation/debugging, run THAT code directly with zero substitution.
    if (directTypedMatch.detected && mode !== 'Explain Code' && mode !== 'Fix Errors') {
      handleRunExactCode();
      return;
    }

    const isExplicitFreshStart =
      /\b(new game|another game|new app|another app|new website|start over|from scratch|instead of this)\b/i.test(
        prompt
      );
    const activeCodeContext =
      existingCode.trim() ||
      (!isExplicitFreshStart && (liveHtml.trim() || result.trim())
        ? (liveHtml.trim() || result.trim()).slice(0, 42000)
        : '');

    setIsLoading(true);
    setError(null);
    try {
      const modelSpec = getModelSpec(selectedModelId);
      const response = await runCodingAssistant({
        language,
        mode,
        prompt,
        code: activeCodeContext,
        outputLanguage,
        modelId: modelSpec.id,
        provider: modelSpec.provider,
      });
      setResult(response);
      const htmlBlock = extractFirstHtmlBlock(response);
      setLiveHtml(htmlBlock);
      if (htmlBlock) setShowLivePreview(true);
      saveCodingToHistory({
        id: `code_${Date.now()}`,
        title: deriveSessionTitle(prompt || `${language} ${mode}`),
        language,
        mode,
        prompt: prompt.trim(),
        result: response,
        createdAt: Date.now(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/credit|suspended|banned|insufficient|purchase|sign in/i.test(msg)) {
        setError(msg || 'Credits required to generate this build.');
        return;
      }
      const raw = existingCode.trim() || prompt.trim();
      const direct = extractDirectTypedCode(raw);
      if (direct.detected) {
        handleRunExactCode();
      } else {
        setError(msg || 'AI generation failed. Any deducted credits were refunded.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            AI Coding Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Paste any HTML/CSS/JS, Three.js, Python, or Lua code to run your exact code verbatim live, or build & publish websites directly to GitHub Pages.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#101726] lg:col-span-5"
          >
            <div>
              <label
                htmlFor="coding-model-select"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                AI Coding Model
              </label>
              <select
                id="coding-model-select"
                value={selectedModelId}
                onChange={(e) => setSelectedModelId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              >
                {CODING_MODEL_IDS.map((id) => {
                  const spec = getModelSpec(id);
                  return (
                    <option key={spec.id} value={spec.id}>
                      {spec.label} ({spec.providerName}) — {spec.tagline}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Programming Language
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      language === lang
                        ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-cyan-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Task Mode
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      mode === m
                        ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-cyan-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="coding-prompt"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Prompt or Exact Code to Run Verbatim
                </label>
                {language === 'Python' && (
                  <button
                    type="button"
                    onClick={() => {
                      setPrompt(PYTHON_NUMPY_PANDAS_STARTER);
                      setError(null);
                    }}
                    className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap"
                  >
                    Load NumPy &amp; Pandas Starter
                  </button>
                )}
              </div>
              <textarea
                id="coding-prompt"
                rows={language === 'Python' ? 7 : 5}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  language === 'Python'
                    ? 'Paste Python code with numpy & pandas, or describe a script to generate...'
                    : 'Paste your exact HTML/CSS/JS/Three.js code to run verbatim, or describe what script you want...'
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            {(mode === 'Explain Code' || mode === 'Fix Errors') && (
              <div>
                <label
                  htmlFor="coding-existing"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Paste Existing Code / Error Traceback
                </label>
                <textarea
                  id="coding-existing"
                  rows={5}
                  value={existingCode}
                  onChange={(e) => setExistingCode(e.target.value)}
                  placeholder="Paste your code or error message here..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                {error}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={(!prompt.trim() && !existingCode.trim()) || isLoading}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:opacity-95 disabled:opacity-45"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Running...</span>
                  </>
                ) : (
                  <>
                    <Code2 className="h-4 w-4" />
                    <span>
                      {directTypedMatch.detected
                        ? 'Run Exact Code'
                        : isUnlimited
                          ? 'Run Coding Assistant'
                          : `Run Coding Assistant · ${formatCredits(modeCostTenths)} Cr`}
                    </span>
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={(!prompt.trim() && !existingCode.trim()) || pyRunning}
                onClick={handleRunExactCode}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2.5 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 disabled:opacity-40 dark:text-cyan-300 whitespace-nowrap"
              >
                {pyRunning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                <span>
                  {pyRunning
                    ? 'Running Python...'
                    : activeInputIsPython && (looksLikePythonCode(existingCode || prompt) || language === 'Python')
                      ? 'Run Python'
                      : 'Run Live'}
                </span>
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#101726] lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Code & Live Output
              </h2>
              <div className="flex items-center gap-2">
                {detectedPythonFromResult && (
                  <button
                    type="button"
                    disabled={pyRunning}
                    onClick={() => void handleRunPython(detectedPythonFromResult)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-50 dark:text-emerald-300 whitespace-nowrap"
                  >
                    {pyRunning ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Terminal className="h-3.5 w-3.5" />
                    )}
                    <span>{pyRunning ? 'Running...' : 'Run Python'}</span>
                  </button>
                )}
                {safeLivePreviewHtml && (
                  <button
                    type="button"
                    onClick={() => setShowLivePreview((p) => !p)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                      showLivePreview
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{showLivePreview ? 'Hide Preview' : 'Show Live Preview'}</span>
                  </button>
                )}
                {(result || pyOutput) && (
                  <button
                    type="button"
                    onClick={() => {
                      setResult('');
                      setLiveHtml('');
                      setShowLivePreview(false);
                      setPyOutput(null);
                      setPyStatus('');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <span>New / Clear</span>
                  </button>
                )}
                {result && (
                  <button
                    type="button"
                    onClick={() => setPublishOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>Publish Website</span>
                  </button>
                )}
              </div>
            </div>
            <div className="mt-4 space-y-4">
              {(pyRunning || pyOutput) && (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#090D16] dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-3.5 py-2 text-[11px] font-medium text-slate-300">
                    <div className="flex items-center gap-2">
                      <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                      <span>
                        {pyRunning
                          ? pyStatus || 'Running Python...'
                          : pyOutput
                            ? `Python ${pyOutput.pythonVersion || '3.12'} · NumPy ${pyOutput.numpyVersion || '2.0'} · Pandas ${pyOutput.pandasVersion || '2.2'}`
                            : 'Python Console'}
                      </span>
                    </div>
                    {pyOutput && !pyRunning && (
                      <span className={pyOutput.ok ? 'text-emerald-400' : 'text-red-400'}>
                        {pyOutput.ok ? `Completed in ${pyOutput.durationMs}ms` : `Error (${pyOutput.durationMs}ms)`}
                      </span>
                    )}
                  </div>
                  <div className="max-h-72 overflow-auto p-3.5 font-mono text-xs leading-relaxed">
                    {pyRunning ? (
                      <div className="flex items-center gap-2 text-cyan-300">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>{pyStatus || 'Preparing Python, NumPy, and Pandas...'}</span>
                      </div>
                    ) : (
                      <>
                        {pyOutput?.stdout && (
                          <pre className="whitespace-pre-wrap text-emerald-200">{pyOutput.stdout}</pre>
                        )}
                        {pyOutput?.stderr && (
                          <pre className="mt-2 whitespace-pre-wrap text-red-300">{pyOutput.stderr}</pre>
                        )}
                        {!pyOutput?.stdout && !pyOutput?.stderr && (
                          <span className="text-slate-400">Finished with no output. Use print(...) to display values.</span>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              {showLivePreview && safeLivePreviewHtml && (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#090D16] dark:border-slate-800">
                  <iframe
                    title="Coding Assistant Live Preview"
                    srcDoc={safeLivePreviewHtml}
                    sandbox="allow-scripts allow-pointer-lock allow-forms"
                    className="h-80 w-full border-0 bg-[#090D16]"
                  />
                </div>
              )}

              {result ? (
                <MarkdownRenderer content={result} />
              ) : (
                <div className="flex min-h-[340px] flex-col items-center justify-center text-center">
                  <Code2 className="h-10 w-10 text-slate-400 dark:text-slate-600" />
                  <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {language} · {mode}
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                    Paste HTML, CSS/JS, or Three.js to run it verbatim with zero modification, or write any script.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {result && (
        <PublishGithubModal
          open={publishOpen}
          onClose={() => setPublishOpen(false)}
          title={derivedTitle}
          description={`${language} · ${mode}`}
          engine="threejs"
          creationKind="game"
          html={detectedHtml}
          files={
            detectedHtml
              ? [{ path: 'index.html', language: 'html', content: detectedHtml }]
              : [{ path: 'README.md', language: 'markdown', content: result }]
          }
        />
      )}
    </div>
  );
};
