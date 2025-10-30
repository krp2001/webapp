const { insertHealthCheck } = require('../services/healthCheckService');
const cfg = require('../config/env');
const logger = require('../config/logger');
const { trackDBQuery } = require('../config/metrics');

function setNoCache(res) {
  res.set('Cache-Control', cfg.headers.cacheControl);
  res.set('Pragma', cfg.headers.pragma);
  res.set('X-Content-Type-Options', cfg.headers.xcto);
}

// Detect query parameters
function hasQuery(req) {
  return req && req.query && Object.keys(req.query).length > 0;
}

//Detect payload presence via content-length or transfer-encoding
function hasBody(req) {
  const contentLength = Number(req.headers['content-length'] || 0);
  const hasTE = typeof req.headers['transfer-encoding'] !== 'undefined';
  return contentLength > 0 || hasTE;
}

//Reject any payload or query string
async function healthz(req, res) {
  if (req.method === 'HEAD') {
    return methodNotAllowed(req, res);
  }

  const contentLength = Number(req.headers['content-length'] || 0);
  const hasAuth = req.headers.authorization !== undefined;

if (contentLength > 0 || hasQuery(req) || hasAuth) {
  const error = new Error('Bad Request: Health check does not accept query parameters, request body, or authorization');
  error.status = 400;
  throw error;
}

  try {
    logger.info('Health check requested');
    
    const dbStart = Date.now();
    await insertHealthCheck();
    const dbDuration = Date.now() - dbStart;
    trackDBQuery('health_check_insert', dbDuration);
    
    logger.info('Health check passed', {
      dbResponseTime: `${dbDuration}ms`
    });
    
    setNoCache(res);
    return res.status(200).end();
  } catch (err) {
    logger.error('Health check failed - database error', {
      error: err.message,
      stack: err.stack
    });
    
    setNoCache(res);
    return res.status(503).end();
  }
}

function methodNotAllowed(_req, res) {
  const error = new Error('Method Not Allowed: Only GET requests are allowed for health check');
  error.status = 405;
  throw error;    // non-GET method
}

module.exports = { healthz, methodNotAllowed };
