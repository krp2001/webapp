module.exports = (err, _req, res, _next) => {
  console.error(JSON.stringify({
    level: 'error',
    ts: new Date().toISOString(),
    msg: err.message
  }));
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.set('Pragma', 'no-cache');
  res.status(400).end();  // returns 400 with an empty body for unexpected errors 
};
