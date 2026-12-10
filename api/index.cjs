let cachedApp = null;
let loadError = null;

function getExpressApp() {
  if (cachedApp) return cachedApp;
  if (loadError) throw loadError;
  try {
    const mod = require('./_serverBundle.cjs');
    const resolved = mod && mod.app ? mod.app : mod && mod.default ? mod.default : null;
    if (typeof resolved !== 'function') {
      throw new Error('Bundled Express application export was not found.');
    }
    cachedApp = resolved;
    return cachedApp;
  } catch (err) {
    loadError = err instanceof Error ? err : new Error(String(err));
    throw loadError;
  }
}

module.exports = async function handler(req, res) {
  try {
    const rawUrl = req.url || '/';
    const parsed = new URL(rawUrl, 'http://localhost');
    const rewrittenRoute = parsed.searchParams.get('__nexora_route');
    if (rewrittenRoute) {
      parsed.searchParams.delete('__nexora_route');
      const normalizedPath = rewrittenRoute.startsWith('/')
        ? rewrittenRoute
        : `/${rewrittenRoute}`;
      const remainingQs = parsed.searchParams.toString();
      const targetUrl = remainingQs ? `${normalizedPath}?${remainingQs}` : normalizedPath;
      req.url = targetUrl;
      req.originalUrl = targetUrl;
    }

    const app = getExpressApp();

    await new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      res.once('finish', finish);
      res.once('close', finish);
      res.once('error', finish);
      try {
        app(req, res);
      } catch (err) {
        if (!res.headersSent) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'Serverless request dispatch failed.',
            })
          );
        }
        finish();
      }
    });
  } catch (err) {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error: err instanceof Error ? err.message : 'Serverless API initialization failed.',
        })
      );
    }
  }
};
