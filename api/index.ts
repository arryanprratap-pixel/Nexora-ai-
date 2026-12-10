import type { IncomingMessage, ServerResponse } from 'node:http';
import { app } from '../serverApp.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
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
    (req as IncomingMessage & { originalUrl?: string }).originalUrl = targetUrl;
  }

  await new Promise<void>((resolve) => {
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
      app(
        req as unknown as Parameters<typeof app>[0],
        res as unknown as Parameters<typeof app>[1]
      );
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
}
