module.exports = (req, res, next) => {

    if (process.env.NODE_ENV === 'test') return next();

  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(JSON.stringify({
      level: 'info',
      ts: new Date().toISOString(),
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      ms: Date.now() - start,
      ua: req.headers['user-agent'] || 'unknown'
    }));
  });
  next();
};
