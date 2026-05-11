import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createNewApiProxyHandler } from './server/newApiProxyCore.mjs';

const createDevMediaProxyPlugin = (): Plugin => ({
  name: 'dev-media-proxy',
  configureServer(server) {
    const handler = async (req: any, res: any) => {
      try {
        const requestUrl = new URL(req.url || '', 'http://localhost');
        const target = requestUrl.searchParams.get('url');

        if (!target) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Missing url query parameter.' }));
          return;
        }

        let targetUrl: URL;
        try {
          targetUrl = new URL(target);
        } catch {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Invalid url value.' }));
          return;
        }

        if (!['http:', 'https:'].includes(targetUrl.protocol)) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Only http/https URLs are allowed.' }));
          return;
        }

        const upstream = await fetch(targetUrl.toString(), {
          method: 'GET',
          headers: req.headers.range ? { range: String(req.headers.range) } : undefined,
          redirect: 'follow',
        });

        res.statusCode = upstream.status;
        const passthroughHeaders = [
          'content-type',
          'content-length',
          'content-range',
          'accept-ranges',
          'cache-control',
          'etag',
          'last-modified',
          'expires',
        ];

        passthroughHeaders.forEach((key) => {
          const value = upstream.headers.get(key);
          if (value) {
            res.setHeader(key, value);
          }
        });

        const buffer = Buffer.from(await upstream.arrayBuffer());
        res.end(buffer);
      } catch (error: any) {
        res.statusCode = 502;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            error: 'Media proxy failed.',
            detail: error?.message || String(error),
          })
        );
      }
    };

    server.middlewares.use('/api/media-proxy', handler);
  },
});

const createDevModelProxyPlugin = (): Plugin => ({
  name: 'dev-model-proxy',
  configureServer(server) {
    const readRequestBodyBuffer = async (req: any): Promise<Buffer> =>
      new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];

        req.on('data', (chunk: Buffer | string) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        req.on('end', () => resolve(Buffer.concat(chunks)));
        req.on('error', reject);
      });

    const extractUpstreamErrorMessage = (rawBody: string): string => {
      const trimmed = rawBody.trim();
      if (!trimmed) {
        return '';
      }

      try {
        const parsed = JSON.parse(trimmed);
        return (
          parsed?.error?.message ||
          parsed?.error ||
          parsed?.message ||
          parsed?.detail ||
          trimmed
        );
      } catch {
        return trimmed;
      }
    };

    const handler = async (req: any, res: any) => {
      try {
        const requestUrl = new URL(req.url || '', 'http://localhost');
        const base = requestUrl.searchParams.get('base');
        const endpoint = requestUrl.searchParams.get('endpoint');

        if (!base || !endpoint) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Missing base or endpoint query parameter.' }));
          return;
        }

        let baseUrl: URL;
        try {
          baseUrl = new URL(base);
        } catch {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Invalid base URL.' }));
          return;
        }

        if (!['http:', 'https:'].includes(baseUrl.protocol)) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Only http/https upstream URLs are allowed.' }));
          return;
        }

        const upstreamUrl = new URL(endpoint, `${baseUrl.toString().replace(/\/+$/, '')}/`);
        const method = String(req.method || 'GET').toUpperCase();
        const hasBody = method !== 'GET' && method !== 'HEAD';
        const requestBody = hasBody ? await readRequestBodyBuffer(req) : undefined;
        const headers = new Headers();
        const hopByHopHeaders = new Set([
          'host',
          'connection',
          'origin',
          'referer',
          'content-length',
          'transfer-encoding',
          'expect',
        ]);

        Object.entries(req.headers || {}).forEach(([key, value]) => {
          if (!value || hopByHopHeaders.has(key.toLowerCase())) return;
          headers.set(key, Array.isArray(value) ? value.join(', ') : String(value));
        });

        const upstream = await fetch(upstreamUrl.toString(), {
          method,
          headers,
          body: requestBody,
          redirect: 'follow',
          signal: AbortSignal.timeout(5 * 60 * 1000),
        } as any);

        const buffer = Buffer.from(await upstream.arrayBuffer());
        const contentType = upstream.headers.get('content-type') || 'application/octet-stream';

        if (!upstream.ok) {
          const rawBody = buffer.toString('utf-8');
          const detail = extractUpstreamErrorMessage(rawBody) || `HTTP error: ${upstream.status}`;
          console.error(
            `[dev-model-proxy] ${method} ${upstreamUrl.toString()} -> ${upstream.status}. ${detail}`
          );

          res.statusCode = upstream.status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              error: {
                message: detail,
              },
              upstreamStatus: upstream.status,
            })
          );
          return;
        }

        res.statusCode = upstream.status;
        ['content-type', 'cache-control'].forEach((key) => {
          const value = upstream.headers.get(key);
          if (value) {
            res.setHeader(key, value);
          }
        });
        if (!upstream.headers.get('content-type')) {
          res.setHeader('content-type', contentType);
        }

        res.end(buffer);
      } catch (error: any) {
        const timedOut = error?.name === 'TimeoutError';
        const causeDetail = error?.cause?.message || error?.cause?.code || '';
        const detail = [error?.message || String(error), causeDetail].filter(Boolean).join(' | ');
        console.error(
          `[dev-model-proxy] ${timedOut ? 'timeout' : 'failure'} for ${req.method || 'GET'} ${req.url || ''}: ${detail}`
        );
        res.statusCode = timedOut ? 504 : 502;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            error: {
              message: timedOut ? `Model proxy timed out: ${detail}` : `Model proxy failed: ${detail}`,
            },
          })
        );
      }
    };

    server.middlewares.use('/api/model-proxy', handler);
  },
});

const createDevNewApiProxyPlugin = (): Plugin => ({
  name: 'dev-new-api-proxy',
  configureServer(server) {
    const handler = createNewApiProxyHandler();
    server.middlewares.use(handler as any);
  },
});

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    const genericApiKey = env.API_KEY || '';
    const antskApiKey = env.ANTSK_API_KEY || '';
    const ximaApiKey = env.XIMA_API_KEY || '';
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react(), createDevMediaProxyPlugin(), createDevModelProxyPlugin(), createDevNewApiProxyPlugin()],
      define: {
        'process.env.API_KEY': JSON.stringify(genericApiKey),
        'process.env.ANTSK_API_KEY': JSON.stringify(antskApiKey),
        'process.env.XIMA_API_KEY': JSON.stringify(ximaApiKey)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      build: {
        chunkSizeWarningLimit: 1024,
        rollupOptions: {
          output: {
            manualChunks: {
              react: ['react', 'react-dom'],
              icons: ['lucide-react'],
              zip: ['jszip'],
            },
          },
        },
      }
    };
});
