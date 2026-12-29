import app from './app.js';
import { port } from './config.js';
import { initializeUsers } from './services/dataStore.js';
import { assertSessionSecretConfigured } from './services/sessionService.js';

async function start() {
  assertSessionSecretConfigured();
  await initializeUsers();

  app.listen(port, '127.0.0.1', () => {
    console.log(`API listening on http://127.0.0.1:${port}`);
  });
}

start().catch((error) => {
  console.error('Unable to start API:', error);
  process.exitCode = 1;
});
