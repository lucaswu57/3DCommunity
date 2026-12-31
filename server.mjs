import express from 'express';
import compression from 'compression';
import multer from 'multer';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = Number(process.env.PORT) || 8080;
const distDir = path.join(__dirname, 'dist');
const refDir = path.join(__dirname, 'references');

const uploadBaseDir = path.join(__dirname, 'data', 'user-uploads');
const uploadFilesDir = path.join(uploadBaseDir, 'files');
const manifestPath = path.join(uploadBaseDir, 'submissions.json');
const visitorStatsPath = path.join(uploadBaseDir, 'visitor-stats.json');

fs.mkdirSync(uploadFilesDir, { recursive: true });

// Dual-persistence: local disk + automatic Cloud Storage sync when running on Google Cloud Run
const isCloudRun = Boolean(process.env.K_SERVICE);
const GCS_BUCKET =
  process.env.UPLOAD_GCS_BUCKET ||
  (isCloudRun ? 'run-sources-project-46aaa703-1c55-47ef-952-asia-east2' : '');
const GCS_PREFIX = 'shentie-xifu-user-uploads';

let cachedGcsToken = null;
let cachedGcsExpiry = 0;
let gcsAvailable = false;

async function getGcsAccessToken() {
  if (!GCS_BUCKET) return null;
  const now = Date.now();
  if (cachedGcsToken && now < cachedGcsExpiry - 60_000) {
    return cachedGcsToken;
  }
  try {
    const resp = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      { headers: { 'Metadata-Flavor': 'Google' }, signal: AbortSignal.timeout(2500) }
    );
    if (!resp.ok) return null;
    const data = await resp.json();
    cachedGcsToken = data.access_token;
    cachedGcsExpiry = now + (Number(data.expires_in) || 3000) * 1000;
    gcsAvailable = true;
    return cachedGcsToken;
  } catch {
    return null;
  }
}

async function gcsUploadObject(objectRelPath, buffer, contentType) {
  const token = await getGcsAccessToken();
  if (!token) return false;
  const objName = `${GCS_PREFIX}/${objectRelPath}`;
  const url = `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(
    GCS_BUCKET
  )}/o?uploadType=media&name=${encodeURIComponent(objName)}`;
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': contentType || 'application/octet-stream',
      },
      body: buffer,
      signal: AbortSignal.timeout(15_000),
    });
    return resp.ok;
  } catch (err) {
    console.warn('[gcs-sync] upload warning:', err?.message || err);
    return false;
  }
}

async function gcsDownloadObject(objectRelPath) {
  const token = await getGcsAccessToken();
  if (!token) return null;
  const objName = `${GCS_PREFIX}/${objectRelPath}`;
  const url = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(
    GCS_BUCKET
  )}/o/${encodeURIComponent(objName)}?alt=media`;
  try {
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(12_000),
    });
    if (!resp.ok) return null;
    const ab = await resp.arrayBuffer();
    return {
      buffer: Buffer.from(ab),
      contentType: resp.headers.get('content-type') || 'application/octet-stream',
    };
  } catch {
    return null;
  }
}

async function gcsDeleteObject(objectRelPath) {
  const token = await getGcsAccessToken();
  if (!token) return;
  const objName = `${GCS_PREFIX}/${objectRelPath}`;
  const url = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(
    GCS_BUCKET
  )}/o/${encodeURIComponent(objName)}`;
  try {
    await fetch(url, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    // ignore missing object
  }
}

let submissionsCache = null;

async function loadSubmissions() {
  if (submissionsCache !== null) return submissionsCache;
  try {
    if (fs.existsSync(manifestPath)) {
      const raw = await fsp.readFile(manifestPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        submissionsCache = parsed;
        return submissionsCache;
      }
    }
  } catch {
    // fallback to GCS check
  }

  const remote = await gcsDownloadObject('submissions.json');
  if (remote) {
    try {
      const parsed = JSON.parse(remote.buffer.toString('utf8'));
      if (Array.isArray(parsed)) {
        submissionsCache = parsed;
        await fsp.writeFile(manifestPath, JSON.stringify(parsed, null, 2), 'utf8');
        return submissionsCache;
      }
    } catch {
      // ignore malformed remote json
    }
  }

  submissionsCache = [];
  return submissionsCache;
}

async function saveSubmissions(list) {
  submissionsCache = list;
  const payload = JSON.stringify(list, null, 2);
  await fsp.writeFile(manifestPath, payload, 'utf8');
  await gcsUploadObject('submissions.json', Buffer.from(payload, 'utf8'), 'application/json');
}

// ============================================================================
// Persistent Unique Visitor Analytics (今日访问人数 & 历史访问总人数, UTC+8)
// ============================================================================

function getShanghaiDateKey() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

let visitorStatsCache = null;
let visitorGcsFlushTimer = null;

function normalizeVisitorStats(raw) {
  return {
    totalVisitors: Math.max(0, Number(raw?.totalVisitors) || 0),
    allVisitorHashes: Array.isArray(raw?.allVisitorHashes) ? raw.allVisitorHashes : [],
    dailyCounts: raw?.dailyCounts && typeof raw.dailyCounts === 'object' ? raw.dailyCounts : {},
    dailyHashes: raw?.dailyHashes && typeof raw.dailyHashes === 'object' ? raw.dailyHashes : {},
  };
}

async function loadVisitorStats() {
  if (visitorStatsCache !== null) return visitorStatsCache;

  try {
    if (fs.existsSync(visitorStatsPath)) {
      const raw = await fsp.readFile(visitorStatsPath, 'utf8');
      visitorStatsCache = normalizeVisitorStats(JSON.parse(raw));
      return visitorStatsCache;
    }
  } catch {
    // fallback to GCS check
  }

  const remote = await gcsDownloadObject('visitor-stats.json');
  if (remote) {
    try {
      visitorStatsCache = normalizeVisitorStats(JSON.parse(remote.buffer.toString('utf8')));
      await fsp
        .writeFile(visitorStatsPath, JSON.stringify(visitorStatsCache, null, 2), 'utf8')
        .catch(() => {});
      return visitorStatsCache;
    } catch {
      // ignore malformed remote json
    }
  }

  visitorStatsCache = normalizeVisitorStats({});
  return visitorStatsCache;
}

async function persistVisitorStats(stats) {
  visitorStatsCache = stats;
  const payload = JSON.stringify(stats, null, 2);
  await fsp.writeFile(visitorStatsPath, payload, 'utf8').catch(() => {});

  if (visitorGcsFlushTimer) clearTimeout(visitorGcsFlushTimer);
  visitorGcsFlushTimer = setTimeout(() => {
    visitorGcsFlushTimer = null;
    gcsUploadObject('visitor-stats.json', Buffer.from(payload, 'utf8'), 'application/json').catch(
      () => {}
    );
  }, 1200);
}

const MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
};

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB per photo
    files: 6,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const okMime = (file.mimetype || '').startsWith('image/');
    const okExt = Boolean(MIME_BY_EXT[ext]);
    if (okMime || okExt) {
      cb(null, true);
    } else {
      cb(new Error('仅支持上传 JPG、PNG、WEBP 或 HEIC 格式的实景图片'));
    }
  },
});

app.use(compression());
app.use(express.json({ limit: '2mb' }));

app.get('/healthz', (_req, res) => {
  res.status(200).json({ ok: true, community: '深铁熙府A地块', timestamp: new Date().toISOString() });
});

// Read-only visitor statistics (今日访问人数 & 历史访问总人数)
app.get('/api/visitors', async (_req, res) => {
  try {
    const stats = await loadVisitorStats();
    const today = getShanghaiDateKey();
    const todayList = Array.isArray(stats.dailyHashes[today]) ? stats.dailyHashes[today] : [];
    const todayVisitors = Math.max(Number(stats.dailyCounts[today]) || 0, todayList.length);
    res.json({
      ok: true,
      date: today,
      todayVisitors,
      totalVisitors: Math.max(stats.totalVisitors, todayVisitors),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err?.message || '读取访客统计失败' });
  }
});

// Record unique visitor hit (deduplicated per day & across history)
app.post('/api/visitors/hit', async (req, res) => {
  try {
    const stats = await loadVisitorStats();
    const today = getShanghaiDateKey();

    const clientId = String(req.body?.visitorId || '').trim().slice(0, 64);
    const forwardedIp = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '')
      .split(',')[0]
      .trim();
    const ua = String(req.headers['user-agent'] || '').slice(0, 160);
    const rawIdentity = clientId ? `cid:${clientId}` : `net:${forwardedIp}|${ua}`;
    const vHash = crypto.createHash('sha256').update(rawIdentity).digest('hex').slice(0, 16);

    let changed = false;

    if (!stats.allVisitorHashes.includes(vHash)) {
      stats.allVisitorHashes.push(vHash);
      if (stats.allVisitorHashes.length > 50_000) {
        stats.allVisitorHashes = stats.allVisitorHashes.slice(-50_000);
      }
      stats.totalVisitors += 1;
      changed = true;
    }

    if (!Array.isArray(stats.dailyHashes[today])) {
      stats.dailyHashes[today] = [];
    }
    if (!stats.dailyHashes[today].includes(vHash)) {
      stats.dailyHashes[today].push(vHash);
      stats.dailyCounts[today] = stats.dailyHashes[today].length;
      changed = true;
    } else {
      stats.dailyCounts[today] = Math.max(
        Number(stats.dailyCounts[today]) || 0,
        stats.dailyHashes[today].length
      );
    }

    // Prune daily hash arrays older than 7 days while preserving dailyCounts
    const recentKeys = Object.keys(stats.dailyHashes).sort();
    while (recentKeys.length > 7) {
      const oldKey = recentKeys.shift();
      if (oldKey && oldKey !== today) {
        delete stats.dailyHashes[oldKey];
      }
    }

    stats.totalVisitors = Math.max(stats.totalVisitors, stats.dailyCounts[today] || 0);

    if (changed) {
      await persistVisitorStats(stats);
    }

    res.json({
      ok: true,
      date: today,
      todayVisitors: stats.dailyCounts[today] || 1,
      totalVisitors: stats.totalVisitors || 1,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err?.message || '更新访客统计失败' });
  }
});

// List all user-contributed real-scene photos (used by both frontend gallery & owner backend audit)
app.get('/api/uploads', async (_req, res) => {
  try {
    const items = await loadSubmissions();
    if (isCloudRun && !gcsAvailable) {
      await getGcsAccessToken();
    }
    res.json({
      ok: true,
      storageMode: gcsAvailable ? 'cloud-storage+local' : 'local-disk',
      gcsBucket: gcsAvailable ? `gs://${GCS_BUCKET}/${GCS_PREFIX}` : null,
      localDirectory: 'data/user-uploads/files',
      count: items.length,
      items,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err?.message || '读取实景投稿列表失败' });
  }
});

// Download complete backend manifest JSON with absolute photo URLs for 3D model iteration
app.get('/api/uploads/export.json', async (req, res) => {
  try {
    const items = await loadSubmissions();
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host');
    const origin = `${proto}://${host}`;
    const enriched = items.map((item) => ({
      ...item,
      fullImageUrl: `${origin}${item.url}`,
    }));
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="shentie-xifu-user-photos-manifest.json"'
    );
    res.send(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          totalPhotos: enriched.length,
          items: enriched,
        },
        null,
        2
      )
    );
  } catch (err) {
    res.status(500).json({ ok: false, error: err?.message || '导出清单失败' });
  }
});

// Upload 1..6 user real-scene photos with location category, unit/floor tag & notes
app.post('/api/uploads', (req, res) => {
  uploadMiddleware.array('photos', 6)(req, res, async (err) => {
    if (err) {
      return res.status(400).json({
        ok: false,
        error:
          err.code === 'LIMIT_FILE_SIZE'
            ? '单张照片大小请控制在 15MB 以内'
            : err.message || '图片上传失败',
      });
    }

    try {
      const files = req.files || [];
      if (!Array.isArray(files) || files.length === 0) {
        return res.status(400).json({ ok: false, error: '请至少选择一张现场实景照片' });
      }

      const category = String(req.body?.category || '外立面与园林实景').slice(0, 40).trim();
      const locationNote = String(req.body?.locationNote || '').slice(0, 60).trim();
      const description = String(req.body?.description || '').slice(0, 280).trim();
      const contributor = String(req.body?.contributor || '热心业主').slice(0, 32).trim() || '热心业主';

      const current = await loadSubmissions();
      const createdItems = [];

      for (const file of files) {
        const rawExt = path.extname(file.originalname || '').toLowerCase();
        const ext = MIME_BY_EXT[rawExt] ? rawExt : '.jpg';
        const id = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
        const filename = `xifu_${id}${ext}`;
        const localFilePath = path.join(uploadFilesDir, filename);

        await fsp.writeFile(localFilePath, file.buffer);
        await gcsUploadObject(
          `files/${filename}`,
          file.buffer,
          file.mimetype || MIME_BY_EXT[ext] || 'image/jpeg'
        );

        const record = {
          id,
          filename,
          originalName: String(file.originalname || filename).slice(0, 120),
          url: `/uploads/${filename}`,
          sizeBytes: file.size,
          mimeType: file.mimetype || MIME_BY_EXT[ext] || 'image/jpeg',
          category,
          locationNote,
          description,
          contributor,
          uploadedAt: new Date().toISOString(),
        };
        createdItems.push(record);
      }

      const updated = [...createdItems, ...current].slice(0, 300);
      await saveSubmissions(updated);

      return res.status(201).json({
        ok: true,
        addedCount: createdItems.length,
        created: createdItems,
        totalCount: updated.length,
      });
    } catch (e) {
      return res.status(500).json({ ok: false, error: e?.message || '保存实景照片失败' });
    }
  });
});

// Delete an uploaded item by ID
app.delete('/api/uploads/:id', async (req, res) => {
  try {
    const targetId = String(req.params.id || '');
    const current = await loadSubmissions();
    const match = current.find((it) => it.id === targetId);
    if (!match) {
      return res.status(404).json({ ok: false, error: '未找到该实景照片记录' });
    }
    const next = current.filter((it) => it.id !== targetId);
    await saveSubmissions(next);

    const localFilePath = path.join(uploadFilesDir, path.basename(match.filename));
    await fsp.unlink(localFilePath).catch(() => {});
    await gcsDeleteObject(`files/${path.basename(match.filename)}`);

    return res.json({ ok: true, remainingCount: next.length });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || '删除记录失败' });
  }
});

// Serve uploaded photos (with transparent GCS cold-start hydration on Cloud Run)
app.get('/uploads/:filename', async (req, res) => {
  const safeName = path.basename(String(req.params.filename || ''));
  if (!safeName || safeName.includes('..')) {
    return res.status(400).end();
  }
  const localFilePath = path.join(uploadFilesDir, safeName);
  const ext = path.extname(safeName).toLowerCase();
  const fallbackMime = MIME_BY_EXT[ext] || 'image/jpeg';

  if (fs.existsSync(localFilePath)) {
    res.setHeader('Content-Type', fallbackMime);
    res.setHeader('Cache-Control', 'public, max-age=604800');
    return res.sendFile(localFilePath);
  }

  const remote = await gcsDownloadObject(`files/${safeName}`);
  if (remote) {
    await fsp.writeFile(localFilePath, remote.buffer).catch(() => {});
    res.setHeader('Content-Type', remote.contentType || fallbackMime);
    res.setHeader('Cache-Control', 'public, max-age=604800');
    return res.send(remote.buffer);
  }

  return res.status(404).json({ ok: false, error: '照片文件不存在' });
});

app.use('/references', express.static(path.join(distDir, 'references'), { maxAge: '7d' }));
app.use('/references', express.static(refDir, { maxAge: '7d' }));
app.use(express.static(distDir, { maxAge: '1h' }));

// Return explicit 404 for missing static assets instead of SPA index.html fallback
app.get(['/references/*', '/assets/*', '/uploads/*'], (_req, res) => {
  res.status(404).json({ ok: false, error: 'Static resource not found' });
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

// Pre-warm submissions & visitor statistics on startup
loadSubmissions().catch(() => {});
loadVisitorStats().catch(() => {});

app.listen(port, '0.0.0.0', () => {
  console.log(`[shentie-xifu-3d] Listening on http://0.0.0.0:${port}`);
});
