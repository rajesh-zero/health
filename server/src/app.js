import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { createAuthenticateMiddleware, requireSessionAuth } from './middleware/authenticate.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createApiKeyRoutes } from './routes/apiKeyRoutes.js';
import { createAuthRoutes } from './routes/authRoutes.js';
import { createBackupRoutes } from './routes/backupRoutes.js';
import { createHealthRoutes } from './routes/healthRoutes.js';
import { createLogRoutes } from './routes/logRoutes.js';
import { createPlannerRoutes } from './routes/plannerRoutes.js';
import { createShortcutsV1Routes } from './routes/shortcutsV1Routes.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const defaultClientDistDir = path.resolve(currentDir, '../../client/dist');

export function createApp({
  config,
  checkDatabase,
  userRepository,
  apiKeyRepository = null,
  plannerRepository,
  fieldRepository,
  logRepository,
  authService,
  plannerService,
  logService,
  insightsService,
  csvService,
  backupService = null,
  clientDistDir = defaultClientDistDir
}) {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      hsts: config.cookieSecure ? undefined : false,
      crossOriginOpenerPolicy: config.cookieSecure ? undefined : false,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          upgradeInsecureRequests: config.cookieSecure ? [] : null
        }
      }
    })
  );

  if (config.clientOrigin) {
    app.use(
      cors({
        origin: config.clientOrigin,
        credentials: true
      })
    );
  }

  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false
  });
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again in 15 minutes.' }
  });
  app.use('/api', apiLimiter);

  const authenticate = createAuthenticateMiddleware(config.jwtSecret, apiKeyRepository);

  app.use('/api', createHealthRoutes({ checkDatabase }));
  app.use(
    '/api/auth',
    createAuthRoutes({
      authService,
      userRepository,
      authenticate,
      cookieSecure: config.cookieSecure,
      allowRegistration: config.allowRegistration !== false,
      authLimiter
    })
  );

  if (apiKeyRepository) {
    app.use('/api/api-keys', authenticate, requireSessionAuth, createApiKeyRoutes({ apiKeyRepository }));
  }

  if (backupService) {
    app.use('/api/backup', authenticate, requireSessionAuth, createBackupRoutes({ backupService }));
  }

  app.use(
    '/api/planners',
    authenticate,
    createPlannerRoutes({ plannerRepository, fieldRepository, plannerService }),
    createLogRoutes({ logService, logRepository, insightsService, csvService })
  );

  app.use(
    '/api/v1',
    authenticate,
    createShortcutsV1Routes({ userRepository, plannerRepository, fieldRepository, logService })
  );

  app.use('/api', notFoundHandler);

  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      return res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
