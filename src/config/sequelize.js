const { Sequelize } = require('sequelize');
const cfg = require('./env');

const sequelize = new Sequelize(
  cfg.db.name,
  cfg.db.user,
  cfg.db.password,
  {
    host: cfg.db.host,
    port: Number(cfg.db.port || 3306),
    dialect: cfg.db.dialect,            // 'mysql'
    logging: cfg.nodeEnv !== 'production' ? false : false,  // flip to console.log for debug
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
      // Set timestamps ON globally so audit fields are auto-managed.
      timestamps: true,
      // We'll name timestamp columns explicitly in each model.
      freezeTableName: true
    }
  }
);

sequelize.addHook('afterConnect', async (conn) => {
  // Force UTC at connection level (good for DATETIME/TIMESTAMP).
  if (cfg.db.dialect === 'mysql') {
    if (typeof conn.promise === 'function') {
      await conn.promise().query("SET time_zone = '+00:00';");
    } else {
      await new Promise((resolve, reject) =>
        conn.query("SET time_zone = '+00:00';", (err) => err ? reject(err) : resolve())
      );
    }
  } else if (cfg.db.dialect === 'postgres') {
    await conn.query("SET TIME ZONE 'UTC';");
  }
});

async function initDatabase() {
  await sequelize.authenticate();
  // Also set UTC at session level (belt & suspenders)
  if (cfg.db.dialect === 'mysql') {
    await sequelize.query("SET time_zone = '+00:00';");
  } else if (cfg.db.dialect === 'postgres') {
    await sequelize.query("SET TIME ZONE 'UTC';");
  }

  // OK for the assignment; avoid in real prod.
  await sequelize.sync({ alter: true });
  return sequelize;
}

module.exports = { sequelize, initDatabase };
