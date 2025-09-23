const { Sequelize } = require('sequelize');
const cfg = require('./env');

//centralized sequelized instance
const sequelize = new Sequelize(
  cfg.db.name,
  cfg.db.user,
  cfg.db.password,
  {
    host: cfg.db.host,
    port: cfg.db.port,
    dialect: cfg.db.dialect,
    logging: false,
    timezone: '+00:00',            
    dialectOptions: { connectTimeout: 60000 },
    pool: cfg.db.pool,
    define: {
      charset: 'utf8mb4',
      collate: 'utf8mb4_general_ci',
      timestamps: false,
      freezeTableName: true
    }
  }
);

sequelize.addHook('afterConnect', async (conn) => {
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

//connection ans synchronized schema 
async function initDatabase() {
  await sequelize.authenticate();

  if (cfg.db.dialect === 'mysql') {
    await sequelize.query("SET time_zone = '+00:00';");
  } else if (cfg.db.dialect === 'postgres') {
    await sequelize.query("SET TIME ZONE 'UTC';");
  }

  await sequelize.sync({ alter: true });
  return sequelize;
}

module.exports = { sequelize, initDatabase };
