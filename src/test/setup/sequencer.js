const Sequencer = require('@jest/test-sequencer').default;

// Order files so the outage test runs BETWEEN others.
const weights = {
  'healthz.test.js': 10,
  'user.test.js': 20,
  'healthz.503.test.js': 30, // outage happens here
  'product.test.js': 40,
};

class CustomSequencer extends Sequencer {
  sort(tests) {
    return tests.sort((a, b) => {
      const an = a.path.split(/[\\/]/).pop();
      const bn = b.path.split(/[\\/]/).pop();
      const aw = weights[an] ?? 9999;
      const bw = weights[bn] ?? 9999;
      if (aw !== bw) return aw - bw;
      return a.path.localeCompare(b.path);
    });
  }
}

module.exports = CustomSequencer;
