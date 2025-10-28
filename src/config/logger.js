const winston = require('winston');
const path = require('path');
const fs = require('fs');

const logDir = '/var/log/webapp';

// Ensures directory exists (for local development)
if (!fs.existsSync(logDir)) {
  try {
    fs.mkdirSync(logDir, { recursive: true, mode: 0o755 });
  } catch (err) {
    console.error('Failed to create log directory:', err);
  }
}

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({
      format: 'YYYY-MM-DDTHH:mm:ss.SSSZ'
    }),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { 
    service: 'csye6225-webapp',
    environment: process.env.NODE_ENV || 'development'
  },
  transports: []
});

// file transport (CloudWatch reads from this)
try {
  logger.add(new winston.transports.File({ 
    filename: path.join(logDir, 'app.log'),
    maxsize: 10485760, // 10MB
    maxFiles: 5,
    tailable: true
  }));
  console.log(` Logger writing to: ${path.join(logDir, 'app.log')}`);
} catch (err) {
  console.error('Failed to add file transport:', err);
}

// Console logging for development
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }));
}

module.exports = logger;