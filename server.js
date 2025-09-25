const app = require('./src/app');
const { initDatabase } = require('./src/config/sequelize');
const cfg = require('./src/config/env');
require('./src/models/healthCheckModel'); 
require('./src/models/user'); 
require('./src/models/product');

(async () => {
  try {
    await initDatabase(); 
    app.listen(cfg.port, () => {
      console.log(JSON.stringify({
        level: 'info',
        ts: new Date().toISOString(),
        msg: `Server listening on :${cfg.port}`,
        env: cfg.nodeEnv,
        db: { host: cfg.db.host, dialect: cfg.db.dialect }
      }));
    });
  } catch (err) {
    console.error(JSON.stringify({
      level: 'fatal',
      ts: new Date().toISOString(),
      msg: 'Startup failed',
      error: err.message,
      stack: err.stack
    }));
    process.exit(1);
  }
})();
