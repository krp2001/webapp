const logger = require('../config/logger');

module.exports = (err, req, res, next) => {
  if (res.headersSent) return; 

  if (!err.status || err.status === 500) {
    console.error('=== UNEXPECTED 500 ERROR ===');
    console.error('Method:', req.method, 'Path:', req.path);
    console.error('Error:', err.message);
    console.error('Stack:', err.stack);
  }

  // Detect DB connectivity / pool issues from Sequelize & mysql2
  const isDbConnError =
    (err.name && (
      err.name.startsWith('SequelizeConnection') ||       // SequelizeConnectionError, RefusedError, TimedOutError
      err.name === 'SequelizeHostNotFoundError' ||
      err.name === 'SequelizeHostNotReachableError' ||
      err.name === 'SequelizeConnectionAcquireTimeoutError'
    )) ||
    (err.original && (
      err.original.code === 'ECONNREFUSED' ||
      err.original.code === 'ETIMEDOUT' ||
      err.original.code === 'PROTOCOL_CONNECTION_LOST'
    )) ||
    (err.parent && (
      err.parent.code === 'ECONNREFUSED' ||
      err.parent.code === 'ETIMEDOUT' ||
      err.parent.code === 'PROTOCOL_CONNECTION_LOST'
    ));

  const status = isDbConnError ? 503 : (Number.isInteger(err.status) ? err.status : 500);

// Log error with appropriate level
  if (status >= 500) {
    logger.error('Server error', {
      method: req.method,
      path: req.originalUrl || req.path,
      status: status,
      duration: req.startTime ? `${Date.now() - req.startTime}ms` : undefined,
      userAgent: req.headers['user-agent'] || 'unknown',
      error: err.message,
      stack: err.stack,
      errorName: err.name,
      isDbConnError: isDbConnError
    });
  } else {
    logger.error('Client error', {
      method: req.method,
      path: req.originalUrl || req.path,
      status: status,
      duration: req.startTime ? `${Date.now() - req.startTime}ms` : undefined,
      userAgent: req.headers['user-agent'] || 'unknown',
      message: err.message,
      errorName: err.name,
      stack: err.stack
    });
  }
  // Keep body empty
  res.status(status).end();
};
