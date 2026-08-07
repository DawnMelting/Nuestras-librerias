import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const DEFAULT_SPREADSHEET_ID = '12tJ-30jLzlGRlBqpBobMwmiZUdSAKj16';

async function startServer() {
  const app = express();
  app.use(express.json());

  // API Route: Google Sheet Proxy Endpoint
  app.get('/api/google-sheet', async (req, res) => {
    try {
      const spreadsheetId = (req.query.spreadsheetId as string) || DEFAULT_SPREADSHEET_ID;
      const sheetName = (req.query.sheet as string) || (req.query.persona as string) || '';
      const gid = (req.query.gid as string) || '';
      const timestamp = Date.now();

      // Ensure response is never cached by browser or proxy
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');

      // Try multiple fetch URLs provided by Google Sheets
      const urlsToTry: string[] = [];

      if (sheetName) {
        urlsToTry.push(
          `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}&_t=${timestamp}`,
          `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&sheet=${encodeURIComponent(sheetName)}&_t=${timestamp}`
        );
      }

      if (gid) {
        urlsToTry.push(
          `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&gid=${gid}&_t=${timestamp}`,
          `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}&_t=${timestamp}`
        );
      }

      // Default fallback URL without specific sheet/gid (fetches first sheet)
      urlsToTry.push(
        `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&_t=${timestamp}`,
        `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&_t=${timestamp}`
      );

      let fetchedCsv = '';
      let lastStatus = 0;
      let isPrivate = false;

      for (const targetUrl of urlsToTry) {
        try {
          const response = await fetch(targetUrl, {
            cache: 'no-store',
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              Accept: 'text/csv,text/plain,*/*',
              'Cache-Control': 'no-cache',
            },
          });

          lastStatus = response.status;
          const text = await response.text();

          // Check if response is HTML (Google Sign-In / Permissions required)
          if (text.trim().startsWith('<!DOCTYPE html') || text.includes('Sign in') || text.includes('accounts.google.com')) {
            isPrivate = true;
            continue;
          }

          if (response.ok && text.trim().length > 0) {
            fetchedCsv = text;
            isPrivate = false;
            break;
          }
        } catch (e) {
          console.warn(`Failed to fetch from ${targetUrl}:`, e);
        }
      }

      if (fetchedCsv) {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        return res.status(200).send(fetchedCsv);
      }

      if (isPrivate) {
        return res.status(403).json({
          success: false,
          error: 'PRIVATE_SPREADSHEET',
          message:
            'El documento de Google Sheets requiere permisos de acceso público ("Cualquier persona con el enlace puede ver").',
          spreadsheetId,
          sheet: sheetName || gid,
        });
      }

      return res.status(404).json({
        success: false,
        error: 'NOT_FOUND',
        message: 'No se pudo obtener el contenido del Google Sheet.',
        spreadsheetId,
      });
    } catch (err: any) {
      console.error('Error fetching Google Sheet:', err);
      return res.status(500).json({
        success: false,
        error: 'SERVER_ERROR',
        message: err.message || 'Error interno al consultar Google Sheets.',
      });
    }
  });

  // Healthcheck endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // Vite middleware for development vs static serve for production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
