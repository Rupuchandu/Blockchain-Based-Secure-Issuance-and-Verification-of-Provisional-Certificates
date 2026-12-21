const app = require('./app');
const { env } = require('./config/env');
const { checkDatabaseHealth } = require('./config/db');

async function startServer() {
  const dbStatus = await checkDatabaseHealth();
  if (!dbStatus.available) {
    console.warn('WARNING: PostgreSQL is not reachable at startup:', dbStatus.error);
  } else {
    console.log('PostgreSQL connection pool verified.');
  }

  app.listen(env.port, () => {
    console.log(
      `CertVerify API listening on port ${env.port} (${env.nodeEnv}, integration=${env.credentialIntegrationMode})`
    );
  });
}

startServer();
