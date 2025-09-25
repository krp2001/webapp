// module.exports = (err, _req, res, _next) => {
//   console.error(JSON.stringify({
//     level: 'error',
//     ts: new Date().toISOString(),
//     msg: err.message
//   }));
//   res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
//   res.set('Pragma', 'no-cache');
//   res.status(400).end();  // returns 400 with an empty body for unexpected errors 
// };

// src/middleware/errorHandler.js
module.exports = (err, _req, res, _next) => {
  if (res.headersSent) return; // already replied

  // Detect DB connectivity / pool issues from Sequelize & mysql2
  const isDbConnError =
    (err.name && (
      err.name.startsWith('SequelizeConnection') ||       // SequelizeConnectionError, ...RefusedError, ...TimedOutError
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

  // Keep body empty per your API style (only the code matters)
  res.status(status).end();
};
