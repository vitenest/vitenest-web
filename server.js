import path from 'node:path';
import { createApp } from './server/app.js';
import { syncBuiltinAdmin } from './server/auth.js';
import { loadConfig } from './server/config.js';
import { connect, migrate } from './server/db.js';
import { startIndexNow } from './server/indexnow.js';
import { listPages } from './server/page.js';

try {
  process.loadEnvFile(path.join(import.meta.dirname, '.env'));
} catch {
  // No .env file: the host provides the settings.
}

try {
  const config = loadConfig();
  for (const warning of config.warnings) console.warn(`WARNING: ${warning}`);

  const db = await connect(config, path.join(import.meta.dirname, '.data'));
  await migrate(db);
  await syncBuiltinAdmin(db, config);
  if (config.generatedPassword) {
    console.log(`Development login: ${config.adminUsername} / ${config.adminPassword} (set ADMIN_PASSWORD in .env to choose your own)`);
  }

  createApp({ db, config }).listen(config.port, '0.0.0.0', () => {
    console.log(`Server is listening on http://localhost:${config.port}`);
    if (config.indexNow) startIndexNow({ db, config, listPages });
  });
} catch (err) {
  console.error('Failed to start server:', err);
  process.exit(1);
}
