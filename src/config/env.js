require('dotenv').config();

function must(name) {
  const v = process.env[name];
  if (v === undefined || v === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return v;
}

// parse integer with default + validation
function int(name, def) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return def;
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`Invalid number for ${name}: "${raw}"`);
  }
  return n;
}

// string with default
function opt(name, def = undefined) {
  const v = process.env[name];
  return (v === undefined || v === '') ? def : v;
}

const dialect = must('DB_DIALECT').toLowerCase();
if (!['mysql', 'postgres', 'mariadb', 'sqlite', 'mssql'].includes(dialect)) {
  throw new Error(`Unsupported DB_DIALECT: ${dialect}`);
}

module.exports = {
  nodeEnv: opt('NODE_ENV', 'development'),
  port: int('PORT', 8080),

  db: {
    dialect,                              // mysql
    host: must('DB_HOST'),
    port: int('DB_PORT', dialect === 'mysql' ? 3306 : 5432),
    name: must('DB_NAME'),
    user: must('DB_USER'),
    password: must('DB_PASSWORD'),
    pool: {
      max: int('DB_CONNECTION_POOL_MAX', 10),
      min: int('DB_CONNECTION_POOL_MIN', 0),
      acquire: int('DB_ACQUIRE_TIMEOUT', 30000),
      idle: int('DB_IDLE_TIMEOUT', 10000),
    },
  },

  aws: {
    region: opt('AWS_REGION', 'us-east-1'),
    s3BucketName: opt('S3_BUCKET_NAME', opt('S3_BUCKET', '')),
    snsTopicArn: opt('SNS_TOPIC_ARN', ''),
  },

  // Security (required for bcrypt)
  bcryptCost: int('BCRYPT_COST', 12),

  // Health-check 
  tableName: opt('HEALTH_CHECK_TABLE_NAME', 'health_checks'),

  // headers 
  headers: {
    cacheControl: opt('CACHE_CONTROL_HEADER'),         // no-cache, no-store, must-revalidate
    pragma: opt('PRAGMA_HEADER'),
    xcto: opt('CONTENT_TYPE_OPTIONS_HEADER'),          // nosniff
    allow: opt('ALLOW_HEADER'),                        
  },
};
