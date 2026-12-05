import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import express from 'express';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname);
const PORT = Number(process.env.PORT) || 3000;

interface GithubSession {
  accessToken: string;
  login: string;
  name: string;
  avatarUrl: string;
  createdAt: number;
}

interface PendingOAuthState {
  createdAt: number;
  redirectUri: string;
}

const sessions = new Map<string, GithubSession>();
const pendingStates = new Map<string, PendingOAuthState>();
const SESSION_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const STATE_TTL_MS = 1000 * 60 * 10; // 10 minutes

const SAFE_OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const SAFE_REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;
const SAFE_BRANCH_RE = /^[A-Za-z0-9._/-]{1,120}$/;

function pruneExpired(): void {
  const now = Date.now();
  for (const [k, v] of pendingStates.entries()) {
    if (now - v.createdAt > STATE_TTL_MS) pendingStates.delete(k);
  }
  for (const [k, v] of sessions.entries()) {
    if (now - v.createdAt > SESSION_TTL_MS) sessions.delete(k);
  }
}

function getGithubOAuthConfig(): { clientId: string; clientSecret: string; configured: boolean } {
  const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
  return {
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret),
  };
}

function getBaseAppUrl(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && envUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(envUrl)) {
    return envUrl;
  }
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function getSessionFromReq(req: Request): GithubSession | null {
  pruneExpired();
  const authHeader = req.headers.authorization || '';
  const match = /^Bearer\s+([a-f0-9]{64})$/i.exec(authHeader.trim());
  if (!match) return null;
  const session = sessions.get(match[1]);
  if (!session) return null;
  return session;
}

async function githubFetch(
  accessToken: string,
  apiPath: string,
  init?: RequestInit,
): Promise<globalThis.Response> {
  const url = `https://api.github.com${apiPath}`;
  return fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${accessToken}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'LG-Service-Remote-Builder',
      ...(init?.headers || {}),
    },
  });
}

// Strict workspace file allowlist for safe GitHub push and ZIP export
const ALLOWED_ROOT_FILES = new Set([
  'index.html',
  'metadata.json',
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  '.env.example',
  '.gitignore',
  'README.md',
  'server.ts',
]);

const ALLOWED_ROOT_DIRS = new Set(['src', 'android', '.github']);

const SKIP_DIR_NAMES = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.gradle',
  '.idea',
  'coverage',
]);

interface WorkspaceFile {
  relPath: string;
  content: Buffer;
}

function collectWorkspaceFiles(): WorkspaceFile[] {
  const files: WorkspaceFile[] = [];

  const addFileIfSafe = (absPath: string, relPath: string) => {
    const resolved = path.resolve(absPath);
    if (!resolved.startsWith(ROOT_DIR + path.sep)) return;
    if (!fs.existsSync(resolved)) return;
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) return;
    // Skip local secrets and oversized binary caches
    const base = path.basename(resolved);
    if (base.startsWith('.env') && base !== '.env.example') return;
    if (base === 'local.properties' || base.endsWith('.iml') || base === '.DS_Store') return;
    if (stat.size > 4 * 1024 * 1024) return;
    files.push({
      relPath: relPath.split(path.sep).join('/'),
      content: fs.readFileSync(resolved),
    });
  };

  for (const name of ALLOWED_ROOT_FILES) {
    addFileIfSafe(path.join(ROOT_DIR, name), name);
  }

  const walk = (dirAbs: string, relBase: string) => {
    const resolvedDir = path.resolve(dirAbs);
    if (!resolvedDir.startsWith(ROOT_DIR + path.sep)) return;
    if (!fs.existsSync(resolvedDir)) return;

    const entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      if (SKIP_DIR_NAMES.has(entry.name)) continue;

      const childAbs = path.join(resolvedDir, entry.name);
      const childRel = path.posix.join(relBase, entry.name);

      if (entry.isDirectory()) {
        walk(childAbs, childRel);
      } else if (entry.isFile()) {
        addFileIfSafe(childAbs, childRel);
      }
    }
  };

  for (const dirName of ALLOWED_ROOT_DIRS) {
    walk(path.join(ROOT_DIR, dirName), dirName);
  }

  files.sort((a, b) => a.relPath.localeCompare(b.relPath));
  return files;
}

// Pure Node.js standard PKZIP (Deflate + CRC32) builder — zero external dependencies
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createZipBuffer(entries: WorkspaceFile[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.relPath, 'utf8');
    const uncompressed = entry.content;
    const compressed = zlib.deflateRawSync(uncompressed, { level: 6 });
    const checksum = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // Local file header signature
    localHeader.writeUInt16LE(20, 4); // Version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // Deflate compression
    localHeader.writeUInt16LE(0, 10); // Mod time
    localHeader.writeUInt16LE(0, 12); // Mod date
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // Extra length

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // Central directory signature
    centralHeader.writeUInt16LE(20, 4); // Version made by
    centralHeader.writeUInt16LE(20, 6); // Version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // Deflate
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // Extra
    centralHeader.writeUInt16LE(0, 32); // Comment
    centralHeader.writeUInt16LE(0, 34); // Disk number
    centralHeader.writeUInt16LE(0, 36); // Internal attrs
    centralHeader.writeUInt32LE(0, 38); // External attrs
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function renderPopupResultHtml(payload: Record<string, unknown>, message: string): string {
  // Safely JSON-encode payload without breaking out of <script>
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  const safeMessage = message
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>GitHub Authorization</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #0C0E12; color: #E9EDF2; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 24px; text-align: center; }
      p { color: #9BA6B8; font-size: 14px; max-width: 360px; line-height: 1.5; }
    </style>
  </head>
  <body>
    <div>
      <p>${safeMessage}</p>
    </div>
    <script>
      (function () {
        var data = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(data, '*');
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // 1. OAuth Status & Configuration Metadata
  app.get('/api/auth/status', (req: Request, res: Response) => {
    const cfg = getGithubOAuthConfig();
    const session = getSessionFromReq(req);
    const callbackUrl = `${getBaseAppUrl(req)}/auth/callback`;

    res.json({
      configured: cfg.configured,
      authenticated: Boolean(session),
      callbackUrl,
      user: session
        ? {
            login: session.login,
            name: session.name,
            avatarUrl: session.avatarUrl,
          }
        : null,
    });
  });

  // 2. Construct GitHub OAuth Authorization URL (popup opens GitHub directly)
  app.get('/api/auth/github/url', (req: Request, res: Response) => {
    pruneExpired();
    const cfg = getGithubOAuthConfig();
    if (!cfg.configured) {
      res.status(503).json({
        error:
          'GitHub OAuth is not configured yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in AI Studio Secrets.',
      });
      return;
    }

    const state = crypto.randomBytes(24).toString('hex');
    const redirectUri = `${getBaseAppUrl(req)}/auth/callback`;
    pendingStates.set(state, { createdAt: Date.now(), redirectUri });

    const params = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      scope: 'repo workflow read:user',
      state,
    });

    res.json({
      url: `https://github.com/login/oauth/authorize?${params.toString()}`,
    });
  });

  // 3. OAuth Callback Handler (handles with and without trailing slash)
  const handleOAuthCallback = async (req: Request, res: Response) => {
    pruneExpired();
    const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';
    const state = typeof req.query.state === 'string' ? req.query.state.trim() : '';
    const oauthError = typeof req.query.error === 'string' ? req.query.error.trim() : '';

    if (oauthError) {
      res
        .status(400)
        .send(
          renderPopupResultHtml(
            { type: 'GITHUB_OAUTH_ERROR', error: 'GitHub sign-in was cancelled or denied.' },
            'GitHub authorization was cancelled. You can close this window.',
          ),
        );
      return;
    }

    const stateRecord = state ? pendingStates.get(state) : undefined;
    if (!code || !stateRecord) {
      res
        .status(400)
        .send(
          renderPopupResultHtml(
            { type: 'GITHUB_OAUTH_ERROR', error: 'Invalid or expired OAuth state. Please try again.' },
            'Authorization session expired. Please close this window and retry.',
          ),
        );
      return;
    }
    pendingStates.delete(state);

    const cfg = getGithubOAuthConfig();
    if (!cfg.configured) {
      res
        .status(500)
        .send(
          renderPopupResultHtml(
            { type: 'GITHUB_OAUTH_ERROR', error: 'Server missing GitHub OAuth credentials.' },
            'Missing GitHub OAuth configuration on server.',
          ),
        );
      return;
    }

    try {
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          code,
          redirect_uri: stateRecord.redirectUri,
        }),
      });

      const tokenJson = (await tokenRes.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      };

      if (!tokenRes.ok || !tokenJson.access_token) {
        res
          .status(400)
          .send(
            renderPopupResultHtml(
              {
                type: 'GITHUB_OAUTH_ERROR',
                error: tokenJson.error_description || 'Could not exchange GitHub authorization code.',
              },
              'GitHub sign-in failed. You can close this window.',
            ),
          );
        return;
      }

      const userRes = await githubFetch(tokenJson.access_token, '/user');
      if (!userRes.ok) {
        res
          .status(502)
          .send(
            renderPopupResultHtml(
              { type: 'GITHUB_OAUTH_ERROR', error: 'Failed to load GitHub profile.' },
              'Could not load GitHub profile. Please retry.',
            ),
          );
        return;
      }

      const userJson = (await userRes.json()) as {
        login: string;
        name?: string | null;
        avatar_url?: string;
      };

      const sessionToken = crypto.randomBytes(32).toString('hex');
      sessions.set(sessionToken, {
        accessToken: tokenJson.access_token,
        login: userJson.login,
        name: userJson.name || userJson.login,
        avatarUrl: userJson.avatar_url || '',
        createdAt: Date.now(),
      });

      res.send(
        renderPopupResultHtml(
          {
            type: 'GITHUB_OAUTH_SUCCESS',
            token: sessionToken,
            user: {
              login: userJson.login,
              name: userJson.name || userJson.login,
              avatarUrl: userJson.avatar_url || '',
            },
          },
          'GitHub connected. Returning to LG Service Remote…',
        ),
      );
    } catch {
      res
        .status(500)
        .send(
          renderPopupResultHtml(
            { type: 'GITHUB_OAUTH_ERROR', error: 'Network error communicating with GitHub.' },
            'Network error during GitHub sign-in. Please close this window and retry.',
          ),
        );
    }
  };

  app.get(['/auth/callback', '/auth/callback/'], handleOAuthCallback);

  // 4. Sign Out
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    const match = /^Bearer\s+([a-f0-9]{64})$/i.exec(authHeader.trim());
    if (match) {
      sessions.delete(match[1]);
    }
    res.json({ ok: true });
  });

  // 5. List User's Writable GitHub Repositories
  app.get('/api/github/repos', async (req: Request, res: Response) => {
    const session = getSessionFromReq(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with GitHub first.' });
      return;
    }

    try {
      const ghRes = await githubFetch(
        session.accessToken,
        '/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator',
      );
      if (!ghRes.ok) {
        res.status(ghRes.status).json({ error: 'Unable to fetch GitHub repositories.' });
        return;
      }

      const raw = (await ghRes.json()) as Array<{
        id: number;
        name: string;
        full_name: string;
        private: boolean;
        default_branch: string;
        html_url: string;
        updated_at: string;
        owner: { login: string };
        permissions?: { push?: boolean };
      }>;

      const writable = raw
        .filter((r) => r.permissions?.push !== false)
        .map((r) => ({
          id: r.id,
          name: r.name,
          fullName: r.full_name,
          owner: r.owner.login,
          isPrivate: r.private,
          defaultBranch: r.default_branch || 'main',
          htmlUrl: r.html_url,
          updatedAt: r.updated_at,
        }));

      res.json({ repos: writable });
    } catch {
      res.status(500).json({ error: 'Failed to load repositories from GitHub.' });
    }
  });

  // 6. Create a New Repository (defaults to Public per user preference)
  app.post('/api/github/repos', async (req: Request, res: Response) => {
    const session = getSessionFromReq(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with GitHub first.' });
      return;
    }

    const repoName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const isPrivate = Boolean(req.body?.isPrivate === true);

    if (!SAFE_REPO_RE.test(repoName)) {
      res.status(400).json({
        error: 'Repository name may only contain letters, numbers, hyphens, underscores, and dots.',
      });
      return;
    }

    try {
      const ghRes = await githubFetch(session.accessToken, '/user/repos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: repoName,
          description: 'LG Service Remote (MKJ39170828) Android IR Blaster APK & Web App',
          private: isPrivate,
          auto_init: true,
        }),
      });

      const body = (await ghRes.json()) as {
        id?: number;
        name?: string;
        full_name?: string;
        private?: boolean;
        default_branch?: string;
        html_url?: string;
        owner?: { login: string };
        message?: string;
        errors?: Array<{ message?: string }>;
      };

      if (!ghRes.ok || !body.full_name || !body.owner) {
        const reason = body.errors?.[0]?.message || body.message || 'Could not create repository.';
        res.status(ghRes.status).json({ error: reason });
        return;
      }

      res.status(201).json({
        repo: {
          id: body.id,
          name: body.name,
          fullName: body.full_name,
          owner: body.owner.login,
          isPrivate: Boolean(body.private),
          defaultBranch: body.default_branch || 'main',
          htmlUrl: body.html_url,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch {
      res.status(500).json({ error: 'Failed to create GitHub repository.' });
    }
  });

  // 7. Atomic Single-Commit Push of the Entire Project (React UI + Android Gradle + Actions APK Workflow)
  app.post('/api/github/push', async (req: Request, res: Response) => {
    const session = getSessionFromReq(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with GitHub first.' });
      return;
    }

    const owner = typeof req.body?.owner === 'string' ? req.body.owner.trim() : '';
    const repo = typeof req.body?.repo === 'string' ? req.body.repo.trim() : '';
    const branch = typeof req.body?.branch === 'string' && req.body.branch.trim() ? req.body.branch.trim() : 'main';

    if (!SAFE_OWNER_RE.test(owner) || !SAFE_REPO_RE.test(repo) || !SAFE_BRANCH_RE.test(branch)) {
      res.status(400).json({ error: 'Invalid repository owner, name, or branch.' });
      return;
    }

    try {
      const files = collectWorkspaceFiles();
      if (files.length === 0) {
        res.status(500).json({ error: 'No workspace files found to upload.' });
        return;
      }

      // Step A: Resolve target branch ref; if repository is completely empty, bootstrap it via Contents API
      let parentCommitSha: string | null = null;
      let baseTreeSha: string | null = null;

      const refRes = await githubFetch(
        session.accessToken,
        `/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`,
      );

      if (refRes.ok) {
        const refData = (await refRes.json()) as { object: { sha: string } };
        parentCommitSha = refData.object.sha;
        const commitRes = await githubFetch(
          session.accessToken,
          `/repos/${owner}/${repo}/git/commits/${parentCommitSha}`,
        );
        if (commitRes.ok) {
          const commitData = (await commitRes.json()) as { tree: { sha: string } };
          baseTreeSha = commitData.tree.sha;
        }
      } else if (refRes.status === 404 || refRes.status === 409) {
        // Initialize an empty repository so Git Data API blobs/trees are enabled
        const initRes = await githubFetch(
          session.accessToken,
          `/repos/${owner}/${repo}/contents/README.md`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: 'Initialize repository for LG Service Remote',
              content: Buffer.from('# LG Service Remote\n', 'utf8').toString('base64'),
              branch,
            }),
          },
        );

        if (!initRes.ok) {
          const errJson = (await initRes.json().catch(() => ({}))) as { message?: string };
          res.status(initRes.status).json({
            error:
              errJson.message ||
              `Branch "${branch}" could not be initialized. Confirm you have write access to ${owner}/${repo}.`,
          });
          return;
        }

        const initData = (await initRes.json()) as { commit: { sha: string; tree: { sha: string } } };
        parentCommitSha = initData.commit.sha;
        baseTreeSha = initData.commit.tree.sha;
      } else {
        const errJson = (await refRes.json().catch(() => ({}))) as { message?: string };
        res.status(refRes.status).json({
          error: errJson.message || `Could not access ${owner}/${repo} on branch ${branch}.`,
        });
        return;
      }

      // Step B: Create blobs in controlled parallel batches of 6
      const treeEntries: Array<{ path: string; mode: string; type: 'blob'; sha: string }> = [];
      const batchSize = 6;
      for (let i = 0; i < files.length; i += batchSize) {
        const slice = files.slice(i, i + batchSize);
        const batchResults = await Promise.all(
          slice.map(async (file) => {
            const blobRes = await githubFetch(session.accessToken, `/repos/${owner}/${repo}/git/blobs`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                content: file.content.toString('base64'),
                encoding: 'base64',
              }),
            });
            if (!blobRes.ok) {
              const err = (await blobRes.json().catch(() => ({}))) as { message?: string };
              throw new Error(err.message || `Failed to upload ${file.relPath}`);
            }
            const blobData = (await blobRes.json()) as { sha: string };
            return {
              path: file.relPath,
              mode: '100644',
              type: 'blob' as const,
              sha: blobData.sha,
            };
          }),
        );
        treeEntries.push(...batchResults);
      }

      // Step C: Build Git tree
      const treeRes = await githubFetch(session.accessToken, `/repos/${owner}/${repo}/git/trees`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(baseTreeSha ? { base_tree: baseTreeSha } : {}),
          tree: treeEntries,
        }),
      });
      if (!treeRes.ok) {
        const err = (await treeRes.json().catch(() => ({}))) as { message?: string };
        res.status(treeRes.status).json({ error: err.message || 'Failed to create Git tree.' });
        return;
      }
      const treeData = (await treeRes.json()) as { sha: string };

      // Step D: Create single atomic commit
      const newCommitRes = await githubFetch(session.accessToken, `/repos/${owner}/${repo}/git/commits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'Upload LG Service Remote (MKJ39170828) & Android APK GitHub Actions workflow',
          tree: treeData.sha,
          parents: parentCommitSha ? [parentCommitSha] : [],
        }),
      });
      if (!newCommitRes.ok) {
        const err = (await newCommitRes.json().catch(() => ({}))) as { message?: string };
        res.status(newCommitRes.status).json({ error: err.message || 'Failed to create Git commit.' });
        return;
      }
      const newCommitData = (await newCommitRes.json()) as { sha: string; html_url: string };

      // Step E: Fast-forward branch ref to the new commit
      const updateRefRes = await githubFetch(
        session.accessToken,
        `/repos/${owner}/${repo}/git/refs/heads/${encodeURIComponent(branch)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sha: newCommitData.sha, force: false }),
        },
      );
      if (!updateRefRes.ok) {
        const err = (await updateRefRes.json().catch(() => ({}))) as { message?: string };
        res.status(updateRefRes.status).json({
          error:
            err.message ||
            'Failed to update branch reference. Ensure your OAuth app granted workflow scope.',
        });
        return;
      }

      res.json({
        ok: true,
        fileCount: files.length,
        commitSha: newCommitData.sha,
        commitUrl: newCommitData.html_url || `https://github.com/${owner}/${repo}/commit/${newCommitData.sha}`,
        actionsUrl: `https://github.com/${owner}/${repo}/actions`,
        repoUrl: `https://github.com/${owner}/${repo}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected error uploading files to GitHub.';
      res.status(500).json({ error: msg });
    }
  });

  // 8. Poll Latest GitHub Actions APK Build Run & Artifact
  app.get('/api/github/runs', async (req: Request, res: Response) => {
    const session = getSessionFromReq(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with GitHub first.' });
      return;
    }

    const owner = typeof req.query.owner === 'string' ? req.query.owner.trim() : '';
    const repo = typeof req.query.repo === 'string' ? req.query.repo.trim() : '';
    if (!SAFE_OWNER_RE.test(owner) || !SAFE_REPO_RE.test(repo)) {
      res.status(400).json({ error: 'Invalid owner or repository name.' });
      return;
    }

    try {
      const runsRes = await githubFetch(
        session.accessToken,
        `/repos/${owner}/${repo}/actions/runs?per_page=5`,
      );
      if (!runsRes.ok) {
        res.status(runsRes.status).json({ error: 'Could not query GitHub Actions runs.' });
        return;
      }

      const runsData = (await runsRes.json()) as {
        workflow_runs?: Array<{
          id: number;
          name: string;
          status: string;
          conclusion: string | null;
          html_url: string;
          created_at: string;
          updated_at: string;
          head_sha: string;
        }>;
      };

      const latest =
        runsData.workflow_runs?.find((r) => r.name === 'Build Android APK') ||
        runsData.workflow_runs?.[0] ||
        null;

      if (!latest) {
        res.json({ run: null });
        return;
      }

      let artifact: { id: number; name: string; sizeInBytes: number } | null = null;
      if (latest.status === 'completed' && latest.conclusion === 'success') {
        const artRes = await githubFetch(
          session.accessToken,
          `/repos/${owner}/${repo}/actions/runs/${latest.id}/artifacts`,
        );
        if (artRes.ok) {
          const artData = (await artRes.json()) as {
            artifacts?: Array<{ id: number; name: string; size_in_bytes: number; expired: boolean }>;
          };
          const found = artData.artifacts?.find((a) => !a.expired);
          if (found) {
            artifact = {
              id: found.id,
              name: found.name,
              sizeInBytes: found.size_in_bytes,
            };
          }
        }
      }

      res.json({
        run: {
          id: latest.id,
          name: latest.name,
          status: latest.status,
          conclusion: latest.conclusion,
          htmlUrl: latest.html_url,
          headSha: latest.head_sha.slice(0, 7),
          createdAt: latest.created_at,
          updatedAt: latest.updated_at,
          artifact,
        },
      });
    } catch {
      res.status(500).json({ error: 'Failed to inspect GitHub Actions build status.' });
    }
  });

  // 9. Authenticated Proxy Download for the Compiled APK Artifact ZIP
  app.get('/api/github/artifact', async (req: Request, res: Response) => {
    const session = getSessionFromReq(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with GitHub first.' });
      return;
    }

    const owner = typeof req.query.owner === 'string' ? req.query.owner.trim() : '';
    const repo = typeof req.query.repo === 'string' ? req.query.repo.trim() : '';
    const artifactId = typeof req.query.artifactId === 'string' ? req.query.artifactId.trim() : '';

    if (!SAFE_OWNER_RE.test(owner) || !SAFE_REPO_RE.test(repo) || !/^\d+$/.test(artifactId)) {
      res.status(400).json({ error: 'Invalid artifact parameters.' });
      return;
    }

    try {
      const ghRes = await githubFetch(
        session.accessToken,
        `/repos/${owner}/${repo}/actions/artifacts/${artifactId}/zip`,
      );
      if (!ghRes.ok) {
        res.status(ghRes.status).json({ error: 'Could not download APK artifact from GitHub.' });
        return;
      }

      const buf = Buffer.from(await ghRes.arrayBuffer());
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="LG-Service-Remote-MKJ39170828-apk.zip"',
      );
      res.send(buf);
    } catch {
      res.status(500).json({ error: 'Failed to stream APK artifact.' });
    }
  });

  // 10. Instant Zero-Auth Project ZIP Download (Always Available)
  app.get('/api/export/zip', (_req: Request, res: Response) => {
    try {
      const files = collectWorkspaceFiles();
      const zipBuffer = createZipBuffer(files);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="lg-service-remote-android-project.zip"',
      );
      res.send(zipBuffer);
    } catch {
      res.status(500).json({ error: 'Failed to generate project ZIP archive.' });
    }
  });

  // Vite middleware in dev; static dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.join(ROOT_DIR, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LG Service Remote server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
