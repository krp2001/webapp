require('dotenv').config();

//Retrieve a required environment variable
function req(name) {
  const v = process.env[name];
  if (v === undefined || v === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return v;
}

module.exports = {
  nodeEnv: req('NODE_ENV'),
  port: Number(req('PORT')),

// Database connection and pool 
  db: {
    dialect: req('DB_DIALECT'),  //mysql
    host: req('DB_HOST'),
    port: Number(req('DB_PORT')),
    name: req('DB_NAME'),
    user: req('DB_USER'),
    password: req('DB_PASSWORD'),
    pool: {
      max: Number(req('DB_CONNECTION_POOL_MAX')),
      min: Number(req('DB_CONNECTION_POOL_MIN')),
      acquire: Number(req('DB_ACQUIRE_TIMEOUT')),
      idle: Number(req('DB_IDLE_TIMEOUT'))
    }
  },

  tableName: req('HEALTH_CHECK_TABLE_NAME'),

  //cache headers
  headers: {
    cacheControl: req('CACHE_CONTROL_HEADER'),
    pragma: req('PRAGMA_HEADER'),
    xcto: req('CONTENT_TYPE_OPTIONS_HEADER'),
    allow: req('ALLOW_HEADER')
  }
};
