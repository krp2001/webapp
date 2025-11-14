const express = require('express');
const requestLogger = require('./middleware/requestLogger');
const errorHandler = require('./middleware/errorHandler');
const healthCheckRouter = require('./routers/healthCheckRouter');
const userRouter = require('./routers/userRouter');
const productRouter = require('./routers/productRouter');
const imageRouter = require('./routers/imageRouter');
const app = express();

// Access logging is applied globally
app.use(requestLogger);

// JSON parser ONLY for non-multipart requests
app.use((req, res, next) => {
  const ct = (req.headers['content-type'] || '').toLowerCase();

  if (ct.includes('multipart/form-data')) {
    return next();
  }

  express.json({ limit: '1mb' })(req, res, next);
});

app.use((req, res, next) => {
  // Skip body validation for healthz endpoint
  if (req.path === '/healthz') {
    return next();
  }
  
  // Skip multipart (file uploads)
  const ct = (req.headers['content-type'] || '').toLowerCase();

  if (ct.includes('multipart/form-data')) {
    return next();
  }


  // For methods that require a body
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    if (!req.body || (typeof req.body === 'object' && Object.keys(req.body).length === 0)) {
      return res.status(400).end();
    }
  }
  next();
});

app.use('/healthz', healthCheckRouter);
// Minimal service probe 
app.get('/', (_req, res) => {
  res.json({ service: 'health-check-api', status: 'running' });
});

app.use(imageRouter);
app.use(productRouter);
app.use(userRouter);

// JSON 404 for all other paths
app.use((req, res) => res.status(404).end());

// Centralized error handling
app.use(errorHandler);

module.exports = app;
