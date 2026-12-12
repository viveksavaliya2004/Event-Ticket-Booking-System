import { env } from './config/env.js';
import { createApp } from './app.js';
import { prisma } from './repositories/prisma.js';

async function start(): Promise<void> {
  await prisma.$connect();
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.info(`Backend server listening on port ${String(env.PORT)}`);
  });

  const shutdown = async (): Promise<void> => {
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown();
  });
  process.on('SIGTERM', () => {
    void shutdown();
  });
}

start().catch((error: unknown) => {
  console.error(
    'Failed to start server:',
    error instanceof Error ? error.message : 'Unknown error',
  );
  process.exit(1);
});
