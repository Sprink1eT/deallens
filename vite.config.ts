import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { handler } from './functions/handler';

/** 本地开发时，把 /functions/v1/app/* 交给和线上同一份 handler 处理。 */
function sitesFunctionsDev(): Plugin {
  return {
    name: 'qoder-sites-functions-dev',
    configureServer(server) {
      for (const file of ['.env', '.env.local']) {
        const p = path.join(server.config.root, file);
        if (!fs.existsSync(p)) continue;
        for (const line of fs.readFileSync(p, 'utf-8').split(/\r?\n/)) {
          const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
          if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
        }
      }
      server.middlewares.use('/functions/v1/app', async (req: IncomingMessage, res) => {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const request = new Request(`http://localhost/functions/v1/app${req.url}`, {
          method: req.method,
          headers: req.headers as Record<string, string>,
          body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
        });
        const response = await handler(request);
        res.statusCode = response.status;
        response.headers.forEach((v, k) => res.setHeader(k, v));
        res.end(Buffer.from(await response.arrayBuffer()));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), sitesFunctionsDev()],
  build: { outDir: 'dist', assetsInlineLimit: 0 },
});
