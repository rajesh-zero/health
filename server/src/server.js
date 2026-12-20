import { createApp } from './app.js';
import { createPool, initializeSchema } from './config/database.js';
import { loadConfig } from './config/env.js';
import { createApiKeyRepository } from './repositories/apiKeyRepository.js';
import { createFieldRepository } from './repositories/fieldRepository.js';
import { createLogRepository } from './repositories/logRepository.js';
import { createPlannerRepository } from './repositories/plannerRepository.js';
import { createUserRepository } from './repositories/userRepository.js';
import { createAuthService } from './services/authService.js';
import { createBackupService } from './services/backupService.js';
import { createCsvService } from './services/csvService.js';
import { createInsightsService } from './services/insightsService.js';
import { createLogService } from './services/logService.js';
import { createPlannerService } from './services/plannerService.js';

async function start() {
  const config = loadConfig();
  const pool = createPool(config.db);

  if (config.autoInitSchema) {
    await initializeSchema(pool);
  }

  const userRepository = createUserRepository(pool);
  const apiKeyRepository = createApiKeyRepository(pool);
  const plannerRepository = createPlannerRepository(pool);
  const fieldRepository = createFieldRepository(pool);
  const logRepository = createLogRepository(pool);

  const plannerService = createPlannerService({ plannerRepository, fieldRepository, logRepository });
  const authService = createAuthService({
    userRepository,
    plannerService,
    jwtSecret: config.jwtSecret,
    jwtExpiresIn: config.jwtExpiresIn
  });
  const logService = createLogService({ userRepository, plannerRepository, fieldRepository, logRepository });
  const insightsService = createInsightsService({ userRepository, plannerRepository, fieldRepository, logRepository });
  const csvService = createCsvService({ plannerRepository, fieldRepository, logRepository });
  const backupService = createBackupService({ userRepository, plannerRepository, fieldRepository, logRepository });

  const app = createApp({
    config,
    checkDatabase: async () => {
      await pool.query('SELECT 1');
    },
    userRepository,
    apiKeyRepository,
    plannerRepository,
    fieldRepository,
    logRepository,
    authService,
    plannerService,
    logService,
    insightsService,
    csvService,
    backupService
  });

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`Healthy server listening on port ${config.port} (${config.nodeEnv})`);
  });

  const shutdown = () => {
    server.close(async () => {
      await pool.end().catch(() => {});
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((err) => {
  console.error('Failed to start Healthy server:', err.message);
  process.exit(1);
});
