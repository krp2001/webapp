const express = require('express');
const requestLogger = require('./middleware/requestLogger');
const errorHandler = require('./middleware/errorHandler');
const healthCheckRouter = require('./routers/healthCheckRouter');

const app = express();

// Access logging is applied globally
app.use(requestLogger);


app.use('/healthz', healthCheckRouter);

// Minimal service probe 
app.get('/', (_req, res) => {
  res.json({ service: 'health-check-api', status: 'running' });
});

// JSON 404 for all other paths
app.use((req, res) => res.status(404).json({ error: 'Not Found' }));

// Centralized error handling
app.use(errorHandler);

module.exports = app;
