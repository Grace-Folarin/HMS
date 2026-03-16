import { config } from './config/env';
import { testConnection } from './config/database';
import app from './app';

async function startServer() {
  try {
    await testConnection();
    app.listen(config.port, () => {
      console.log(`
╔═══════════════════════════════════════════╗
║         HMS Portal Backend API            ║
╠═══════════════════════════════════════════╣
║  Status  : Running                        ║
║  Port    : ${String(config.port).padEnd(32)}║
║  Env     : ${config.env.padEnd(32)}║
║  Base    : /api/${config.apiVersion.padEnd(27)}║
╚═══════════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
