const { DataTypes, Sequelize } = require('sequelize');
const { sequelize } = require('../config/sequelize');
const cfg = require('../config/env');

const HealthCheck = sequelize.define(
  'HealthCheck',
  {
    check_id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false
    },
    check_datetime: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
    }
  },
  {
    tableName: cfg.tableName,
    timestamps: false,
    freezeTableName: true,
    indexes: [{ name: 'idx_health_checks_check_datetime', fields: ['check_datetime'] }]
  }
);

module.exports = HealthCheck;
