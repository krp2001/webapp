const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/sequelize');
const User = require('./user');

class Product extends Model {}

Product.init({
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },

  owner_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },

  name: { type: DataTypes.STRING(255), allowNull: false },

  description: { type: DataTypes.TEXT, allowNull: true },

  quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, validate: { min: 0 } },

  // optional but handy; remove if your Swagger forbids it
  price: { type: DataTypes.DECIMAL(12, 2), allowNull: true },

  created_at: { type: DataTypes.DATE(6), defaultValue: DataTypes.NOW },
  updated_at: { type: DataTypes.DATE(6), defaultValue: DataTypes.NOW }
}, {
  sequelize,
  tableName: 'products',
  modelName: 'Product',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

// relationships (not strictly required, but nice)
Product.belongsTo(User, { foreignKey: 'owner_id', as: 'owner', onDelete: 'CASCADE' });
User.hasMany(Product, { foreignKey: 'owner_id', as: 'products' });

module.exports = Product;
