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
    
    // Determine log level based on status
    const level = res.statusCode >= 500 ? 'error' : 
                  res.statusCode >= 400 ? 'warn' : 'info';
    
    // Log completed request 
    logger[level]('Request completed', {
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      duration: `${ms}ms`,
      userAgent: req.headers['user-agent'] || 'unknown'
    });
    
    // Track metrics
    const endpoint = `${req.method}_${req.originalUrl}`.replace(/[^a-zA-Z0-9._-]/g, '_');
    trackAPICall(endpoint, ms);
  });
  
  next();
};