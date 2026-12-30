import express from 'express';
import compression from 'compression';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = Number(process.env.PORT) || 8080;
const distDir = path.join(__dirname, 'dist');
const refDir = path.join(__dirname, 'references');

app.use(compression());

app.get('/healthz', (_req, res) => {
  res.status(200).json({ ok: true, community: '深铁熙府A地块', timestamp: new Date().toISOString() });
});

app.use('/references', express.static(refDir, { maxAge: '7d' }));
app.use(express.static(distDir, { maxAge: '1h' }));

app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(port, '0.0.0.0', () => {
  console.log(`[shentie-xifu-3d] Listening on http://0.0.0.0:${port}`);
});
