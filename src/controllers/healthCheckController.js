const { insertHealthCheck } = require('../services/healthCheckService');
const cfg = require('../config/env');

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
  const hasAuth = req.headers.authorization !== undefined;  if (contentLength > 0 || hasQuery(req) || hasAuth) {
    setNoCache(res);
    return res.status(400).end();   
  }

  try {
    await insertHealthCheck();      
    setNoCache(res);
    return res.status(200).end();   //Insert one row to verify DB connectivity
  } catch {
    setNoCache(res);
    return res.status(503).end();   //DB failure
  }
}

function methodNotAllowed(_req, res) {
  setNoCache(res);
  res.set('Allow', cfg.headers.allow);
  return res.status(405).end();     // non-GET method
}

module.exports = { healthz, methodNotAllowed };
