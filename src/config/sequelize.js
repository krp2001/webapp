const { Sequelize } = require('sequelize');
const cfg = require('./env');

let _sequelize = null;

const STRICT = process.env.STRICT_SEQUELIZE === '1';

function build() {
  const s = new Sequelize(
    cfg.db.name,
    cfg.db.user,
    cfg.db.password,
    {
      host: cfg.db.host,
      port: Number(cfg.db.port || 3306),
      dialect: cfg.db.dialect, // 'mysql'
      logging: false,
      timezone: '+00:00',
      dialectOptions: { connectTimeout: 60000 },
      pool: {
        max: Number(cfg.db.pool?.max ?? 10),
        min: Number(cfg.db.pool?.min ?? 0),
        acquire: Number(cfg.db.pool?.acquire ?? 30000),
        idle: Number(cfg.db.pool?.idle ?? 10000),
      },
      define: {
        charset: 'utf8mb4',
        collate: 'utf8mb4_0900_ai_ci',
        timestamps: true,
        freezeTableName: true,
      },
    }
  );

  // attach hook to each new instance
  s.addHook('afterConnect', async (conn) => {
    if (cfg.db.dialect === 'mysql') {
      if (typeof conn.promise === 'function') {
        await conn.promise().query("SET time_zone = '+00:00';");
      } else {
        await new Promise((resolve, reject) =>
          conn.query("SET time_zone = '+00:00';", (err) => (err ? reject(err) : resolve()))
        );
      }
    } else if (cfg.db.dialect === 'postgres') {
      await conn.query("SET TIME ZONE 'UTC';");
    }
  });

  return s;
}

function isClosed(s) {
  return !s ||
         !s.connectionManager ||
         !s.connectionManager.pool ||
         s.connectionManager.pool._draining === true ||
         s.connectionManager.pool._closed === true;
}

async function initDatabase({ forceSync = false } = {}) {
  if (isClosed(_sequelize)) _sequelize = build();

  // Try authenticate; if it fails because the pool is closed, rebuild and retry once
  try {
    await _sequelize.authenticate();
  } catch (err) {
    const msg = String(err?.message || '');
    if (msg.includes('connection manager was closed')) {
      try { await _sequelize.close().catch(() => {}); } catch {}
      _sequelize = build();
      await _sequelize.authenticate();
    } else {
      throw err; // real error; surface it
    }
  }

    // Session timezone
  if (cfg.db.dialect === 'mysql') {
    await _sequelize.query("SET time_zone = '+00:00';");
  } else if (cfg.db.dialect === 'postgres') {
    await _sequelize.query("SET TIME ZONE 'UTC';");
  }

  await _sequelize.sync({ force: false });
  return _sequelize;
}


// Proxy: intercept `close()` to null out the instance
const sequelize = new Proxy({}, {
  get(_t, prop) {
    if (prop === 'close') {
      return async (...args) => {
        if (!isClosed(_sequelize)) {
          await _sequelize.close(...args);
        }
        // drop reference so initDatabase() always rebuilds
        _sequelize = null;
      };
    }
    if (!_sequelize || isClosed(_sequelize)) {
      if (STRICT) {
        // strict mode → throw; used in outage test so /healthz becomes 503
        throw new Error('Sequelize not initialized. Call initDatabase() first.');
      }
      // non-strict (default for normal tests/app) → lazy build
      _sequelize = build();
    }

    return _sequelize[prop];
  },
});

module.exports = { sequelize, initDatabase };
