const StatsD = require('node-statsd');

const statsd = new StatsD({
  host: 'localhost',
  port: 8125,
  prefix: 'webapp.',
  cacheDns: true,
  // Mock in development if StatsD daemon not running
  mock: process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test',
  errorHandler: (error) => {
    console.error('StatsD Error:', error.message);
  }
});

statsd.socket.on('error', (error) => {
  console.error('StatsD Socket Error:', error.message);
});

// Track API call count and duration
function trackAPICall(apiName, duration) {
  try {
    const sanitized = apiName.replace(/[^a-zA-Z0-9._-]/g, '_');
    statsd.increment(`api.${sanitized}.count`);
    statsd.timing(`api.${sanitized}.response_time`, duration);
  } catch (error) {
    console.error('Error tracking API call:', error);
  }
}

// Track database query duration
function trackDBQuery(queryName, duration) {
  try {
    const sanitized = queryName.replace(/[^a-zA-Z0-9._-]/g, '_');
    statsd.timing(`db.${sanitized}.query_time`, duration);
    statsd.increment(`db.${sanitized}.count`);
  } catch (error) {
    console.error('Error tracking DB query:', error);
  }
}

// Track S3 operation duration
function trackS3Operation(operation, duration) {
  try {
    statsd.timing(`s3.${operation}.duration`, duration);
    statsd.increment(`s3.${operation}.count`);
  } catch (error) {
    console.error('Error tracking S3 operation:', error);
  }
}

module.exports = {
  statsd,
  trackAPICall,
  trackDBQuery,
  trackS3Operation
};