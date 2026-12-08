import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { initDatabase } from './server/db.ts';
import authRoutes from './server/routes/auth.ts';
import clientRoutes from './server/routes/clients.ts';
import planRoutes from './server/routes/plans.ts';
import paymentRoutes from './server/routes/payments.ts';
import notificationRoutes from './server/routes/notifications.ts';
import dashboardRoutes from './server/routes/dashboard.ts';
import reportRoutes from './server/routes/reports.ts';
import renewalRoutes from './server/routes/renewals.ts';
import { syncExpiryNotifications } from './server/services/notificationSync.ts';

const apiOnly = process.argv.includes('--api-only');
const PORT = apiOnly
  ? Number(process.env.BACKEND_PORT || 5000)
  : Number(process.env.PORT || 3000);

async function bootstrap() {
  const dbReadyPromise = initDatabase();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '3mb' }));

  // Basic security headers (compatible with iframe preview)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Ensure DB initialization completes before serving API data routes
  app.use('/api', async (_req: Request, _res: Response, next: NextFunction) => {
    try {
      await dbReadyPromise;
      next();
    } catch (err) {
      next(err);
    }
  });

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/clients', clientRoutes);
  app.use('/api/plans', planRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/renewals', renewalRoutes);

  app.use('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Server error:', err.message);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  const httpServer = http.createServer(app);

  if (!apiOnly) {
    const distDir = path.resolve(process.cwd(), 'dist');
    const isProd =
      process.env.NODE_ENV === 'production' ||
      process.env.npm_lifecycle_event === 'start' ||
      (process.env.NODE_ENV !== 'development' &&
        process.env.npm_lifecycle_event !== 'dev' &&
        fs.existsSync(distDir));

    if (!isProd || !fs.existsSync(distDir)) {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          ws: { server: httpServer },
        },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  await new Promise<void>((resolve) => {
    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`F and F Gym Admin Server listening on http://0.0.0.0:${PORT}`);
      resolve();
    });
  });

  // Run initial expiry notification sync non-blocking after the port is open
  dbReadyPromise
    .then(() => syncExpiryNotifications())
    .catch((err) => {
      console.error('Initial expiry alert check failed:', err);
    });

  // Automatically check and dispatch once-only 15-day and 5-day expiry SMS & Email alerts every 30 minutes
  setInterval(() => {
    dbReadyPromise
      .then(() => syncExpiryNotifications())
      .catch((err) => {
        console.error('Background expiry alert check failed:', err);
      });
  }, 30 * 60 * 1000).unref();
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
