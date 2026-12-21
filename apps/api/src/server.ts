import dotenv from 'dotenv';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { openDatabase } from './db.js';
import { ProviderRegistry } from './providers/registry.js';

dotenv.config();
dotenv.config({ path: '../../.env' });

const config = loadConfig();
const db = openDatabase(config.dbPath);
const providers = new ProviderRegistry(config);
const app = buildApp({ config, db, providers });

const server = app.listen(config.port, '0.0.0.0', () => {
  const configured = providers
    .list()
    .filter((provider) => provider.configured)
    .map((provider) => provider.id)
    .join(', ');
  console.log(`[rifd] API listening on http://0.0.0.0:${config.port}`);
  console.log(`[rifd] providers configured: ${configured || 'none'}`);
  console.log(`[rifd] database: ${config.dbPath}`);
});

function shutdown(signal: string): void {
  console.log(`[rifd] ${signal} received, shutting down`);
  server.close(() => {
    try {
      db.close();
    } catch {
      // ignore
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
