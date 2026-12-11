import { app } from './_serverBundle.mjs';

export default async function handler(req, res) {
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
          error: err instanceof Error ? err.message : 'Serverless API dispatch failed.',
        })
      );
    }
  }
}
