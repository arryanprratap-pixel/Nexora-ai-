import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  GitBranch,
  Globe,
  KeyRound,
  Loader2,
  LogOut,
  X,
} from 'lucide-react';
import {
  fetchGithubOAuthUrl,
  fetchGithubStatus,
  logoutGithub,
  publishProjectToGithub,
  type GithubStatusResponse,
} from '../utils/apiClient';
import { savePublishedSiteToHistory } from '../utils/creationHistory';
import {
  buildGithubPagesUrl,
  getEngineSpec,
  sanitizeGithubRepoName,
} from '../utils/nexoraLogic';
import type {
  GameTargetEngine,
  PublishedGithubSite,
  StudioCreationMode,
  StudioScriptFile,
} from '../types/nexora';

interface PublishGithubModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  engine: GameTargetEngine;
  creationKind: StudioCreationMode;
  html?: string;
  files?: StudioScriptFile[];
  setupGuide?: string;
  sourceProjectId?: string;
  onPublished?: (site: PublishedGithubSite) => void;
}

export const PublishGithubModal: React.FC<PublishGithubModalProps> = ({
  open,
  onClose,
  title,
  description,
  engine,
  creationKind,
  html,
  files,
  setupGuide,
  sourceProjectId,
  onPublished,
}) => {
  const [status, setStatus] = useState<GithubStatusResponse | null>(null);
  const [sessionToken, setSessionToken] = useState<string>('');
  const [repoName, setRepoName] = useState('');
  const [personalToken, setPersonalToken] = useState('');
  const [showPatInput, setShowPatInput] = useState(false);

  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [isAuthorizing, setIsAuthorizing] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishedResult, setPublishedResult] = useState<{
    owner: string;
    repoName: string;
    repoUrl: string;
    pagesUrl: string;
    deployedFiles: string[];
  } | null>(null);

  const engineSpec = getEngineSpec(engine);
  const safeRepoPreview = useMemo(
    () => sanitizeGithubRepoName(repoName || title || 'nexora-site'),
    [repoName, title]
  );

  useEffect(() => {
    if (!open) return;
    setRepoName(sanitizeGithubRepoName(title || 'nexora-3d-site'));
    setPublishedResult(null);
    setError(null);
    setIsLoadingStatus(true);
    fetchGithubStatus(sessionToken)
      .then((res) => {
        setStatus(res);
        if (!res.oauthConfigured && !res.connected) {
          setShowPatInput(true);
        }
      })
      .catch(() => {})
      .finally(() => setIsLoadingStatus(false));
  }, [open, title]);

  useEffect(() => {
    if (!open) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        login?: string;
        name?: string;
        avatarUrl?: string;
        sessionToken?: string;
        error?: string;
      } | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'GITHUB_OAUTH_SUCCESS') {
        setIsAuthorizing(false);
        setError(null);
        const token = typeof data.sessionToken === 'string' ? data.sessionToken : '';
        if (token) setSessionToken(token);
        setShowPatInput(false);
        setStatus((prev) => ({
          oauthConfigured: prev?.oauthConfigured ?? true,
          connected: true,
          callbackUrl: prev?.callbackUrl || '',
          user: {
            login: data.login || 'github-user',
            name: data.name || data.login || 'GitHub User',
            avatarUrl: data.avatarUrl || '',
          },
        }));
      } else if (data.type === 'GITHUB_OAUTH_ERROR') {
        setIsAuthorizing(false);
        setError(data.error || 'GitHub sign-in was cancelled or failed.');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [open]);

  if (!open) return null;

  const handleConnectGithub = async () => {
    setError(null);
    setIsAuthorizing(true);
    try {
      const res = await fetchGithubOAuthUrl();
      if (!res.configured || !res.url) {
        setIsAuthorizing(false);
        setShowPatInput(true);
        setError(
          'GitHub OAuth Client ID/Secret are not set on the server yet. Paste a GitHub Personal Access Token below to publish right now.'
        );
        return;
      }
      const popup = window.open(
        res.url,
        'nexora_github_oauth',
        'width=620,height=720,menubar=no,toolbar=no,status=no'
      );
      if (!popup) {
        setIsAuthorizing(false);
        setError('Popup was blocked. Please allow popups or publish with a GitHub Token below.');
        setShowPatInput(true);
      }
    } catch (err) {
      setIsAuthorizing(false);
      setError(err instanceof Error ? err.message : 'Unable to start GitHub connection.');
    }
  };

  const handleLogout = async () => {
    await logoutGithub(sessionToken).catch(() => {});
    setSessionToken('');
    setStatus((prev) => (prev ? { ...prev, connected: false, user: null } : null));
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPublishing) return;

    const hasPat = Boolean(personalToken.trim());
    if (!status?.connected && !hasPat) {
      setError('Connect your GitHub account or enter a GitHub Token (public_repo scope) first.');
      setShowPatInput(true);
      return;
    }

    setError(null);
    setIsPublishing(true);
    try {
      const res = await publishProjectToGithub(
        {
          repoName: safeRepoPreview,
          title,
          description: description || `${title} — Built in NEXORA AI`,
          engine,
          creationKind,
          html,
          files,
          setupGuide,
          githubToken: hasPat ? personalToken.trim() : undefined,
        },
        sessionToken
      );

      setPublishedResult({
        owner: res.owner,
        repoName: res.repoName,
        repoUrl: res.repoUrl,
        pagesUrl: res.pagesUrl,
        deployedFiles: res.deployedFiles,
      });

      const siteRecord: PublishedGithubSite = {
        id: `gh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        repoName: res.repoName,
        owner: res.owner,
        title: title || res.repoName,
        engine,
        creationKind,
        repoUrl: res.repoUrl,
        pagesUrl: res.pagesUrl,
        sourceProjectId,
        deployedFiles: res.deployedFiles,
        createdAt: Date.now(),
      };
      savePublishedSiteToHistory(siteRecord);
      onPublished?.(siteRecord);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish website to GitHub Pages.');
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-github-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#101726]">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h2
              id="publish-github-title"
              className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white"
            >
              <Globe className="h-4 w-4 text-cyan-500" />
              <span>Publish Website via GitHub</span>
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {engineSpec.shortLabel} ·{' '}
              {creationKind === 'video3d'
                ? '3D Video / Showcase'
                : creationKind === 'webapp'
                  ? 'Functional Web App'
                  : 'Playable Website'}{' '}
              · Auto-enables GitHub Pages
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close publish dialog"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handlePublish} className="mt-5 space-y-4">
          {/* GitHub Account Connection */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  GitHub Account
                </p>
                {isLoadingStatus ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Checking connection...
                  </p>
                ) : status?.connected && status.user ? (
                  <div className="mt-1 flex items-center gap-2">
                    {status.user.avatarUrl && (
                      <img
                        src={status.user.avatarUrl}
                        alt={status.user.login}
                        className="h-5 w-5 rounded-full object-cover"
                      />
                    )}
                    <span className="truncate text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      Connected as @{status.user.login}
                    </span>
                  </div>
                ) : (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Sign in with GitHub or use a Personal Access Token
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {status?.connected ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Disconnect</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleConnectGithub}
                    disabled={isAuthorizing}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap"
                  >
                    {isAuthorizing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <GitBranch className="h-3.5 w-3.5" />
                    )}
                    <span>Connect GitHub</span>
                  </button>
                )}
              </div>
            </div>

            {!status?.connected && (
              <div className="mt-2.5 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowPatInput((s) => !s)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline dark:text-cyan-400"
                >
                  <KeyRound className="h-3 w-3" />
                  <span>
                    {showPatInput ? 'Hide GitHub Token input' : 'Or publish directly with GitHub Token (PAT)'}
                  </span>
                </button>
                {showPatInput && (
                  <div className="mt-2">
                    <input
                      type="password"
                      value={personalToken}
                      onChange={(e) => setPersonalToken(e.target.value)}
                      placeholder="ghp_... (GitHub Token with public_repo / repo permission)"
                      aria-label="GitHub Personal Access Token"
                      autoComplete="off"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Used only for this request to push your repo and enable GitHub Pages; never saved in browser storage.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Repository Name */}
          <div>
            <label
              htmlFor="gh-repo-name"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              GitHub Repository & Website Slug
            </label>
            <input
              id="gh-repo-name"
              type="text"
              value={repoName}
              onChange={(e) => setRepoName(e.target.value)}
              placeholder="my-nexora-3d-game"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Live URL:{' '}
              <span className="font-mono text-slate-700 dark:text-cyan-300">
                {buildGithubPagesUrl(status?.user?.login || 'your-username', safeRepoPreview)}
              </span>
            </p>
          </div>

          {engine !== 'threejs' && engine !== 'canvas2d' && engine !== 'webapp' && (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              This {engineSpec.shortLabel} project will push all generated scripts plus an interactive website viewer (<span className="font-mono">index.html</span>) directly to GitHub Pages.
            </p>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          {publishedResult && (
            <div className="space-y-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <Check className="h-4 w-4" />
                <span>
                  Deployed {publishedResult.deployedFiles.length} files to {publishedResult.owner}/{publishedResult.repoName}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                GitHub Pages builds in ~20–60 seconds on first deploy. Saved to your Creation History.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href={publishedResult.pagesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Open Live Website</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={publishedResult.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  <span>View GitHub Repo</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={isPublishing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-50 whitespace-nowrap"
            >
              {isPublishing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Publishing to GitHub...</span>
                </>
              ) : (
                <>
                  <Globe className="h-3.5 w-3.5" />
                  <span>{publishedResult ? 'Republish Update' : 'Publish Website'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
