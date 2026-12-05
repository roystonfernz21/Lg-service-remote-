import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Upload,
} from 'lucide-react';

interface GithubUser {
  login: string;
  name: string;
  avatarUrl: string;
}

interface GithubRepo {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  isPrivate: boolean;
  defaultBranch: string;
  htmlUrl: string;
  updatedAt: string;
}

interface PushResult {
  fileCount: number;
  commitSha: string;
  commitUrl: string;
  actionsUrl: string;
  repoUrl: string;
  owner: string;
  repo: string;
  branch: string;
}

interface WorkflowRunInfo {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  htmlUrl: string;
  headSha: string;
  updatedAt: string;
  artifact: {
    id: number;
    name: string;
    sizeInBytes: number;
  } | null;
}

interface GithubApkPanelProps {
  isAndroidApk: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const GithubApkPanel: React.FC<GithubApkPanelProps> = ({ isAndroidApk }) => {
  // OAuth & backend availability state (sessionToken held strictly in React memory)
  const [backendAvailable, setBackendAvailable] = useState(true);
  const [oauthConfigured, setOauthConfigured] = useState<boolean | null>(null);
  const [callbackUrl, setCallbackUrl] = useState<string>(
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '/auth/callback',
  );
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [user, setUser] = useState<GithubUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  // Repository selection (defaults to pushing into an existing repository per user preference)
  const [repoMode, setRepoMode] = useState<'existing' | 'create'>('existing');
  const [repos, setRepos] = useState<GithubRepo[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [repoSearch, setRepoSearch] = useState('');
  const [selectedRepo, setSelectedRepo] = useState<GithubRepo | null>(null);
  const [branchInput, setBranchInput] = useState('main');

  // Create new repository state (defaults to Public per user preference)
  const [newRepoName, setNewRepoName] = useState('lg-service-remote-apk');
  const [newRepoPrivate, setNewRepoPrivate] = useState(false);
  const [creatingRepo, setCreatingRepo] = useState(false);

  // Push & live Actions build state
  const [pushing, setPushing] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [pushResult, setPushResult] = useState<PushResult | null>(null);
  const [runInfo, setRunInfo] = useState<WorkflowRunInfo | null>(null);
  const [pollingRun, setPollingRun] = useState(false);
  const [downloadingApk, setDownloadingApk] = useState(false);

  // ZIP & clipboard UI helpers
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Check backend OAuth readiness on mount
  const fetchAuthStatus = useCallback(async (token?: string | null) => {
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch('/api/auth/status', { headers });
      if (!res.ok) {
        setBackendAvailable(false);
        return;
      }
      const data = (await res.json()) as {
        configured: boolean;
        authenticated: boolean;
        callbackUrl?: string;
        user?: GithubUser | null;
      };
      setBackendAvailable(true);
      setOauthConfigured(Boolean(data.configured));
      if (data.callbackUrl) setCallbackUrl(data.callbackUrl);
      if (data.authenticated && data.user) {
        setUser(data.user);
      }
    } catch {
      setBackendAvailable(false);
    }
  }, []);

  useEffect(() => {
    if (!isAndroidApk) {
      void fetchAuthStatus(sessionToken);
    }
  }, [fetchAuthStatus, isAndroidApk, sessionToken]);

  // Load writable repositories once signed in
  const loadRepos = useCallback(async (token: string) => {
    setLoadingRepos(true);
    setPushError(null);
    try {
      const res = await fetch('/api/github/repos', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as { repos?: GithubRepo[]; error?: string };
      if (!res.ok) {
        setPushError(data.error || 'Could not load repositories.');
        return;
      }
      const list = data.repos || [];
      setRepos(list);
      if (list.length > 0 && !selectedRepo) {
        setSelectedRepo(list[0]);
        setBranchInput(list[0].defaultBranch || 'main');
      }
    } catch {
      setPushError('Network error loading GitHub repositories.');
    } finally {
      setLoadingRepos(false);
    }
  }, [selectedRepo]);

  // Listen for OAuth popup postMessage completion
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const origin = event.origin;
      const validOrigin =
        origin === window.location.origin ||
        origin.endsWith('.run.app') ||
        origin.includes('localhost');
      if (!validOrigin) return;

      const payload = event.data as
        | { type?: string; token?: string; user?: GithubUser; error?: string }
        | undefined;
      if (!payload || typeof payload !== 'object') return;

      if (payload.type === 'GITHUB_OAUTH_SUCCESS' && payload.token && payload.user) {
        setConnecting(false);
        setAuthError(null);
        setSessionToken(payload.token);
        setUser(payload.user);
        void loadRepos(payload.token);
      } else if (payload.type === 'GITHUB_OAUTH_ERROR') {
        setConnecting(false);
        setAuthError(payload.error || 'GitHub authorization failed.');
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [loadRepos]);

  // Poll GitHub Actions APK build status after push
  const fetchBuildStatus = useCallback(
    async (owner: string, repo: string, token: string) => {
      setPollingRun(true);
      try {
        const params = new URLSearchParams({ owner, repo });
        const res = await fetch(`/api/github/runs?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { run: WorkflowRunInfo | null };
        setRunInfo(data.run);
      } catch {
        // Ignore transient polling errors
      } finally {
        setPollingRun(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!pushResult || !sessionToken) return;
    void fetchBuildStatus(pushResult.owner, pushResult.repo, sessionToken);

    if (runInfo?.status === 'completed') return;
    const interval = window.setInterval(() => {
      void fetchBuildStatus(pushResult.owner, pushResult.repo, sessionToken);
    }, 8000);

    return () => window.clearInterval(interval);
  }, [fetchBuildStatus, pushResult, runInfo?.status, sessionToken]);

  const handleConnectGithub = async () => {
    setAuthError(null);
    setConnecting(true);
    try {
      const res = await fetch('/api/auth/github/url');
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setConnecting(false);
        setAuthError(data.error || 'GitHub OAuth is not configured on the server yet.');
        return;
      }

      const popup = window.open(
        data.url,
        'github_oauth_popup',
        'width=600,height=720,menubar=no,toolbar=no,status=no',
      );
      if (!popup) {
        setConnecting(false);
        setAuthError('Popup was blocked by your browser. Please allow popups for this site and click Connect GitHub again.');
      }
    } catch {
      setConnecting(false);
      setAuthError('Unable to reach server to start GitHub OAuth.');
    }
  };

  const handleSignOut = async () => {
    if (sessionToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      }).catch(() => undefined);
    }
    setSessionToken(null);
    setUser(null);
    setRepos([]);
    setSelectedRepo(null);
    setPushResult(null);
    setRunInfo(null);
    setPushError(null);
  };

  const executePush = async (owner: string, repo: string, branch: string) => {
    if (!sessionToken) return;
    setPushing(true);
    setPushError(null);
    setRunInfo(null);
    try {
      const res = await fetch('/api/github/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ owner, repo, branch }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        fileCount?: number;
        commitSha?: string;
        commitUrl?: string;
        actionsUrl?: string;
        repoUrl?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setPushError(data.error || 'Upload to GitHub failed.');
        return;
      }

      setPushResult({
        fileCount: data.fileCount || 0,
        commitSha: (data.commitSha || '').slice(0, 7),
        commitUrl: data.commitUrl || '',
        actionsUrl: data.actionsUrl || '',
        repoUrl: data.repoUrl || '',
        owner,
        repo,
        branch,
      });
    } catch {
      setPushError('Network error while uploading project files to GitHub.');
    } finally {
      setPushing(false);
    }
  };

  const handlePushExisting = async () => {
    if (!selectedRepo) {
      setPushError('Select a repository from the list first.');
      return;
    }
    const targetBranch = branchInput.trim() || selectedRepo.defaultBranch || 'main';
    await executePush(selectedRepo.owner, selectedRepo.name, targetBranch);
  };

  const handleCreateAndPush = async () => {
    if (!sessionToken) return;
    const cleanedName = newRepoName.trim();
    if (!cleanedName) {
      setPushError('Enter a repository name.');
      return;
    }

    setCreatingRepo(true);
    setPushError(null);
    try {
      const res = await fetch('/api/github/repos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          name: cleanedName,
          isPrivate: newRepoPrivate,
        }),
      });
      const data = (await res.json()) as { repo?: GithubRepo; error?: string };
      if (!res.ok || !data.repo) {
        setPushError(data.error || 'Could not create repository.');
        return;
      }

      const created = data.repo;
      setRepos((prev) => [created, ...prev]);
      setSelectedRepo(created);
      setBranchInput(created.defaultBranch || 'main');
      setRepoMode('existing');
      setCreatingRepo(false);

      await executePush(created.owner, created.name, created.defaultBranch || 'main');
    } catch {
      setPushError('Network error creating GitHub repository.');
    } finally {
      setCreatingRepo(false);
    }
  };

  const handleDownloadApkArtifact = async () => {
    if (!sessionToken || !pushResult || !runInfo?.artifact) return;
    setDownloadingApk(true);
    try {
      const params = new URLSearchParams({
        owner: pushResult.owner,
        repo: pushResult.repo,
        artifactId: String(runInfo.artifact.id),
      });
      const res = await fetch(`/api/github/artifact?${params.toString()}`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (!res.ok) {
        setPushError('Could not download APK artifact. You can also download it directly from the Actions tab.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'LG-Service-Remote-MKJ39170828-apk.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setPushError('Failed to download compiled APK artifact.');
    } finally {
      setDownloadingApk(false);
    }
  };

  const handleDownloadProjectZip = async () => {
    setDownloadingZip(true);
    setZipError(null);
    try {
      const res = await fetch('/api/export/zip');
      if (!res.ok) {
        setZipError('Could not generate project ZIP archive.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'lg-service-remote-android-project.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setZipError('Unable to reach server to download project ZIP.');
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleCopyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(id);
      window.setTimeout(() => setCopiedKey((prev) => (prev === id ? null : prev)), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const filteredRepos = useMemo(() => {
    const q = repoSearch.trim().toLowerCase();
    if (!q) return repos;
    return repos.filter((r) => r.fullName.toLowerCase().includes(q));
  }, [repos, repoSearch]);

  if (isAndroidApk) {
    return (
      <section className="rounded-2xl bg-[#14171D] border border-white/[0.07] p-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#34D399] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-semibold text-[#F1F4F8]">
              Running Native Android APK
            </h2>
            <p className="text-xs text-[#9BA6B8] mt-1 leading-relaxed">
              This device is already running the compiled LG Service Remote Android APK with native{' '}
              <span className="font-mono text-[#E6EBF2]">ConsumerIrManager</span> support. Use the
              web workspace in AI Studio whenever you want to push updates to GitHub or export a new
              project ZIP.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Section 1: GitHub OAuth & Push to Repository */}
      <section className="rounded-2xl bg-[#14171D] border border-white/[0.07] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#F1F4F8]">
              Push to GitHub &amp; Build APK
            </h2>
            <p className="text-xs text-[#8A94A6] mt-0.5">
              Connect your GitHub account to upload the full Android project and compile the APK automatically in GitHub Actions.
            </p>
          </div>

          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-[#1D212A] hover:bg-[#252B36] text-xs font-medium text-[#D2D9E3] border border-white/[0.06] whitespace-nowrap transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 text-[#8A94A6]" />
              <span>Sign Out</span>
            </button>
          )}
        </div>

        {!backendAvailable ? (
          <div className="rounded-xl bg-[#1F1810] border border-[#D97706]/35 p-3.5 text-xs text-[#DFC49C] leading-relaxed">
            Backend server routes are unavailable in this static preview. Restart the dev server to
            enable GitHub OAuth and ZIP downloads.
          </div>
        ) : !user ? (
          <div className="space-y-4 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleConnectGithub}
                disabled={connecting}
                className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-[#A50034] hover:bg-[#BE0942] disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap transition-colors"
              >
                {connecting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FolderGit2 className="w-4 h-4" />
                )}
                <span>{connecting ? 'Waiting for GitHub…' : 'Connect GitHub Account'}</span>
              </button>

              <span className="text-xs text-[#8A94A6]">
                {oauthConfigured === true
                  ? 'OAuth credentials detected · Ready to sign in'
                  : oauthConfigured === false
                    ? 'Add GitHub OAuth credentials in AI Studio Secrets first'
                    : 'Checking OAuth configuration…'}
              </span>
            </div>

            {authError && (
              <div className="rounded-xl bg-[#261419] border border-[#E12D63]/40 p-3 flex items-start gap-2.5 text-xs text-[#FFC7D5]">
                <AlertCircle className="w-4 h-4 text-[#E12D63] shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            {/* Clean Setup Reference for GitHub OAuth App */}
            <div className="rounded-xl bg-[#0E1116] border border-white/[0.06] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#E6EBF2]">
                  One-time GitHub OAuth App Setup
                </span>
                <a
                  href="https://github.com/settings/developers"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-[#F47295] hover:underline whitespace-nowrap"
                >
                  <span>GitHub Developer Settings</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <ol className="text-xs text-[#9BA6B8] space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  Create a <span className="text-[#E6EBF2]">New OAuth App</span> in GitHub Settings
                  and set the <span className="text-[#E6EBF2]">Authorization callback URL</span>:
                </li>
              </ol>

              <div className="flex items-center gap-2 rounded-lg bg-[#090B0E] border border-white/[0.06] px-3 py-2">
                <code className="text-[11px] font-mono text-[#D6DCE5] truncate flex-1">
                  {callbackUrl}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyText('cb', callbackUrl)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded-md bg-[#1B2029] hover:bg-[#242A36] text-[11px] font-medium text-[#E6EBF2] whitespace-nowrap shrink-0 transition-colors"
                >
                  {copiedKey === 'cb' ? (
                    <>
                      <Check className="w-3 h-3 text-[#34D399]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-[#8A94A6]" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <p className="text-xs text-[#9BA6B8] leading-relaxed">
                2. In AI Studio <span className="text-[#E6EBF2]">Settings → Secrets</span>, add{' '}
                <span className="font-mono text-[#E6EBF2]">GITHUB_CLIENT_ID</span> and{' '}
                <span className="font-mono text-[#E6EBF2]">GITHUB_CLIENT_SECRET</span>, then click{' '}
                <span className="text-[#E6EBF2]">Connect GitHub Account</span> above.
              </p>
            </div>
          </div>
        ) : (
          /* Authenticated GitHub Publisher UI */
          <div className="space-y-4 pt-1">
            {/* Signed-in Identity Bar */}
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0E1116] border border-white/[0.06] px-3.5 py-2.5">
              <div className="flex items-center gap-3 min-w-0">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.login}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full border border-white/10 shrink-0 object-cover"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#242934] flex items-center justify-center text-xs font-semibold text-white shrink-0">
                    {user.login.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F1F4F8] truncate">{user.name}</div>
                  <div className="text-xs font-mono text-[#8A94A6] truncate">@{user.login}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => sessionToken && void loadRepos(sessionToken)}
                disabled={loadingRepos}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-[#1D212A] hover:bg-[#252B36] text-xs font-medium text-[#D2D9E3] border border-white/[0.06] whitespace-nowrap transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingRepos ? 'animate-spin' : ''}`} />
                <span>Refresh Repos</span>
              </button>
            </div>

            {/* Segmented Mode Toggle: Existing Repo (default) vs Create New Public Repo */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0C0E12] border border-white/[0.06]">
              <button
                type="button"
                onClick={() => setRepoMode('existing')}
                className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  repoMode === 'existing'
                    ? 'bg-[#242934] text-white'
                    : 'text-[#8A94A6] hover:text-[#D7DEE8]'
                }`}
              >
                Existing Repository
              </button>
              <button
                type="button"
                onClick={() => setRepoMode('create')}
                className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  repoMode === 'create'
                    ? 'bg-[#242934] text-white'
                    : 'text-[#8A94A6] hover:text-[#D7DEE8]'
                }`}
              >
                New Public Repository
              </button>
            </div>

            {repoMode === 'existing' ? (
              <div className="space-y-3">
                {/* Search input */}
                <div className="relative">
                  <Search className="w-4 h-4 text-[#6E7889] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={repoSearch}
                    onChange={(e) => setRepoSearch(e.target.value)}
                    placeholder="Filter your GitHub repositories…"
                    aria-label="Filter GitHub repositories"
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#0C0E12] border border-white/[0.09] text-sm text-[#F1F4F8] placeholder:text-[#626C7D] focus:outline-none focus:border-[#E12D63]"
                  />
                </div>

                {/* Scrollable Repo Picker */}
                <div className="rounded-xl bg-[#0C0E12] border border-white/[0.07] max-h-[210px] overflow-y-auto divide-y divide-white/[0.05]">
                  {loadingRepos ? (
                    <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#8A94A6]">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading repositories…</span>
                    </div>
                  ) : filteredRepos.length === 0 ? (
                    <div className="py-8 px-4 text-center text-xs text-[#8A94A6]">
                      No matching repositories found. Switch to{' '}
                      <button
                        type="button"
                        onClick={() => setRepoMode('create')}
                        className="text-[#F47295] hover:underline font-medium"
                      >
                        New Public Repository
                      </button>{' '}
                      to create one.
                    </div>
                  ) : (
                    filteredRepos.map((repo) => {
                      const active = selectedRepo?.id === repo.id;
                      return (
                        <button
                          key={repo.id}
                          type="button"
                          onClick={() => {
                            setSelectedRepo(repo);
                            setBranchInput(repo.defaultBranch || 'main');
                          }}
                          className={`w-full min-h-[50px] px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors ${
                            active ? 'bg-[#211820]' : 'hover:bg-[#151921]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#F1F4F8] font-mono truncate">
                              {repo.fullName}
                            </div>
                            <div className="text-[11px] text-[#8A94A6] mt-0.5 flex items-center gap-1.5">
                              <span>{repo.isPrivate ? 'Private' : 'Public'}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">{repo.defaultBranch}</span>
                            </div>
                          </div>
                          {active && <Check className="w-4 h-4 text-[#E12D63] shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Branch + Push Action */}
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <div className="relative sm:w-44">
                    <GitBranch className="w-3.5 h-3.5 text-[#6E7889] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={branchInput}
                      onChange={(e) => setBranchInput(e.target.value)}
                      placeholder="main"
                      aria-label="Target branch"
                      className="w-full min-h-[44px] pl-8 pr-3 rounded-xl bg-[#0C0E12] border border-white/[0.09] text-xs font-mono text-[#F1F4F8] focus:outline-none focus:border-[#E12D63]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handlePushExisting}
                    disabled={pushing || !selectedRepo}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-[#A50034] hover:bg-[#BE0942] disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap transition-colors"
                  >
                    {pushing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>
                      {pushing
                        ? 'Uploading Project…'
                        : selectedRepo
                          ? `Upload to ${selectedRepo.name} & Build APK`
                          : 'Select a Repository'}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              /* Create New Public Repository Mode */
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="new-repo-name"
                    className="block text-xs font-medium text-[#C8D0DC] mb-1.5"
                  >
                    Repository Name
                  </label>
                  <input
                    id="new-repo-name"
                    type="text"
                    value={newRepoName}
                    onChange={(e) => setNewRepoName(e.target.value)}
                    placeholder="lg-service-remote-apk"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0C0E12] border border-white/[0.09] text-sm font-mono text-[#F1F4F8] focus:outline-none focus:border-[#E12D63]"
                  />
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-[#9BA6B8]">Repository visibility</span>
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0C0E12] border border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setNewRepoPrivate(false)}
                      className={`px-3 py-1.5 min-h-[32px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        !newRepoPrivate
                          ? 'bg-[#242934] text-white'
                          : 'text-[#8A94A6] hover:text-[#D5DCE6]'
                      }`}
                    >
                      Public
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewRepoPrivate(true)}
                      className={`px-3 py-1.5 min-h-[32px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        newRepoPrivate
                          ? 'bg-[#242934] text-white'
                          : 'text-[#8A94A6] hover:text-[#D5DCE6]'
                      }`}
                    >
                      Private
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCreateAndPush}
                  disabled={creatingRepo || pushing}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-[#A50034] hover:bg-[#BE0942] disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap transition-colors"
                >
                  {creatingRepo || pushing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  <span>
                    {creatingRepo
                      ? 'Creating Repository…'
                      : pushing
                        ? 'Uploading Project…'
                        : `Create ${newRepoPrivate ? 'Private' : 'Public'} Repo & Build APK`}
                  </span>
                </button>
              </div>
            )}

            {pushError && (
              <div className="rounded-xl bg-[#261419] border border-[#E12D63]/40 p-3 flex items-start gap-2.5 text-xs text-[#FFC7D5]">
                <AlertCircle className="w-4 h-4 text-[#E12D63] shrink-0 mt-0.5" />
                <span>{pushError}</span>
              </div>
            )}

            {/* Live Push Confirmation & GitHub Actions APK Build Tracker */}
            {pushResult && (
              <div className="rounded-xl bg-[#0E1116] border border-white/[0.08] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#F1F4F8]">
                    <CheckCircle2 className="w-4 h-4 text-[#34D399]" />
                    <span>
                      Uploaded {pushResult.fileCount} files · Commit{' '}
                      <span className="font-mono">{pushResult.commitSha}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <a
                      href={pushResult.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#9BA6B8] hover:text-white inline-flex items-center gap-1"
                    >
                      <span>Repo</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={pushResult.actionsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#F47295] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Actions Tab</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                {/* Live Build Status Row */}
                <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#E6EBF2]">
                      {!runInfo
                        ? 'Waiting for GitHub Actions to start Build Android APK…'
                        : runInfo.status !== 'completed'
                          ? `GitHub Actions: ${runInfo.status === 'in_progress' ? 'Building Android APK…' : 'Queued for build…'}`
                          : runInfo.conclusion === 'success'
                            ? 'Android APK build succeeded'
                            : `APK build finished (${runInfo.conclusion || 'check logs'})`}
                    </div>
                    <div className="text-[11px] font-mono text-[#8A94A6] mt-0.5 tabular-nums">
                      {pushResult.owner}/{pushResult.repo} · {pushResult.branch}
                      {runInfo?.artifact
                        ? ` · ${formatBytes(runInfo.artifact.sizeInBytes)}`
                        : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {runInfo?.status === 'completed' && runInfo.artifact ? (
                      <button
                        type="button"
                        onClick={handleDownloadApkArtifact}
                        disabled={downloadingApk}
                        className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-[#A50034] hover:bg-[#BE0942] disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap transition-colors"
                      >
                        {downloadingApk ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>Download APK</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          sessionToken &&
                          void fetchBuildStatus(pushResult.owner, pushResult.repo, sessionToken)
                        }
                        disabled={pollingRun}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg bg-[#1E232C] hover:bg-[#272D38] text-xs font-medium text-[#E6EBF2] border border-white/[0.06] whitespace-nowrap transition-colors"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${pollingRun ? 'animate-spin' : ''}`} />
                        <span>Check Status</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Section 2: Instant Zero-Setup Project ZIP Download */}
      <section className="rounded-2xl bg-[#14171D] border border-white/[0.07] p-5 space-y-3.5">
        <div>
          <h2 className="text-base font-semibold text-[#F1F4F8]">
            Download Ready-to-Build Project ZIP
          </h2>
          <p className="text-xs text-[#8A94A6] mt-0.5 leading-relaxed">
            No OAuth setup required. Downloads the clean React UI, native Kotlin{' '}
            <span className="font-mono text-[#C8D0DC]">ConsumerIrManager</span> Android Gradle
            project, and GitHub Actions APK workflow—ready to push to any Git repo or open directly
            in Android Studio.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs font-mono text-[#8A94A6]">
            Includes android/ · src/ · .github/workflows/build-apk.yml
          </div>
          <button
            type="button"
            onClick={handleDownloadProjectZip}
            disabled={downloadingZip || !backendAvailable}
            className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-[#222731] hover:bg-[#2B313E] disabled:opacity-50 text-xs font-semibold text-[#F1F4F8] border border-white/[0.08] whitespace-nowrap transition-colors"
          >
            {downloadingZip ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4 text-[#E12D63]" />
            )}
            <span>{downloadingZip ? 'Packaging ZIP…' : 'Download Project ZIP'}</span>
          </button>
        </div>

        {zipError && (
          <div className="rounded-xl bg-[#261419] border border-[#E12D63]/40 p-3 text-xs text-[#FFC7D5]">
            {zipError}
          </div>
        )}
      </section>
    </div>
  );
};
