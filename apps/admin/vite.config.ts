import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function devAccountSyncPlugin(): Plugin {
  const statePath = resolve(__dirname, '../../.dev-account-state.json');

  return {
    name: 'ramp-flow-dev-account-sync',
    configureServer(server) {
      server.middlewares.use('/__dev_status', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method === 'GET') {
          const data = existsSync(statePath) ? readFileSync(statePath, 'utf8') : '{}';
          res.end(data);
          return;
        }
        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += String(chunk);
          });
          req.on('end', () => {
            try {
              const incoming = JSON.parse(body) as {
                walletName: string;
                accountStatus: string;
                statusReason: string | null;
              };
              const current = existsSync(statePath)
                ? (JSON.parse(readFileSync(statePath, 'utf8')) as Record<string, unknown>)
                : {};
              current[incoming.walletName] = {
                accountStatus: incoming.accountStatus,
                statusReason: incoming.statusReason,
              };
              writeFileSync(statePath, JSON.stringify(current, null, 2));
              res.end(JSON.stringify({ ok: true }));
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false }));
            }
          });
          return;
        }
        res.statusCode = 405;
        res.end('{}');
      });

      server.middlewares.use('/__dev_disputes', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method === 'GET') {
          try {
            const raw = existsSync(statePath) ? readFileSync(statePath, 'utf8') : '{}';
            const parsed = JSON.parse(raw);
            res.end(JSON.stringify(parsed.__disputes__ || {}));
          } catch {
            res.end('{}');
          }
          return;
        }
        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += String(chunk);
          });
          req.on('end', () => {
            try {
              const incoming = JSON.parse(body);
              const current = existsSync(statePath)
                ? (JSON.parse(readFileSync(statePath, 'utf8')) as Record<string, unknown>)
                : {};
              const disputes = (current.__disputes__ as Record<string, unknown>) || {};
              disputes[incoming.id || 'DISP-2024-001'] = incoming;
              current.__disputes__ = disputes;
              writeFileSync(statePath, JSON.stringify(current, null, 2));
              res.end(JSON.stringify({ ok: true, dispute: incoming }));
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false }));
            }
          });
          return;
        }
        res.statusCode = 405;
        res.end('{}');
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), devAccountSyncPlugin()],
});
