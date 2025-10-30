const logger = require('../config/logger');
const { trackAPICall } = require('../config/metrics');

module.exports = (req, res, next) => {
  if (process.env.NODE_ENV === 'test') return next();

  const start = Date.now();
  req.startTime = start;

  // Log incoming request
  logger.info('Incoming request', {
    method: req.method,
    path: req.originalUrl,
    ip: req.ip,
    userAgent: req.headers['user-agent'] || 'unknown'
  });

  res.on('finish', () => {
    const ms = Date.now() - start;
    
    // Log completed request
    const logData = {
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      duration: `${ms}ms`,
      userAgent: req.headers['user-agent'] || 'unknown'
    };

    // stack trace for error responses
    if (res.statusCode >= 400) {
      const err = new Error(`${res.statusCode} ${req.method} ${req.originalUrl}`);
      logData.stack = err.stack;
      
      if (res.statusCode >= 500) {
        logger.error('Request completed', logData);
      } else {
        logger.warn('Request completed', logData);
      }
    } else {
      logger.info('Request completed', logData);
    }
    
    // Track metrics
    const endpoint = `${req.method}_${req.originalUrl}`.replace(/[^a-zA-Z0-9._-]/g, '_');
    trackAPICall(endpoint, ms);
  });
  
  next();
};