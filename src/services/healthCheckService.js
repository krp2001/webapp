const HealthCheck = require('../models/healthCheckModel');

async function insertHealthCheck() {
  try {
    await HealthCheck.create({}, { returning: false });
  } catch (err) {
    const code = err?.original?.code || err?.name || '';
    const message = String(err?.original?.message || err?.message || '');

    const missingTable =
      code === 'ER_NO_SUCH_TABLE' ||        // MySQL
      message.includes('no such table');    

    if (missingTable) {
      await HealthCheck.sync({ alter: true });
      await HealthCheck.create({}, { returning: false });
      return; // success after self-heal
    }

    throw err;
  }
}

module.exports = { insertHealthCheck };
