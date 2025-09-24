const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/sequelize');

class User extends Model {
  toJSON() {
    const values = { ...this.get() };
    delete values.password_hash; // never expose password hash
    return values;
  }
}

User.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    username: {
      type: DataTypes.STRING(320),
      allowNull: false,
      unique: true,
      validate: { isEmail: true }
    },
    password_hash: { type: DataTypes.STRING(100), allowNull: false },
    first_name: { type: DataTypes.STRING(100), allowNull: false },
    last_name: { type: DataTypes.STRING(100), allowNull: false },
    account_created: { type: DataTypes.DATE(6), defaultValue: DataTypes.NOW },
    account_updated: { type: DataTypes.DATE(6), defaultValue: DataTypes.NOW }
  },
  {
    sequelize,
    modelName: 'User',
    tableName: 'users',
    timestamps: true,
    createdAt: 'account_created',
    updatedAt: 'account_updated'
  }
);

module.exports = User;
