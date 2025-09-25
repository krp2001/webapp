const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/sequelize');
const User = require('./user');

class Product extends Model {}

Product.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },

    name: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },

    sku: { type: DataTypes.STRING(100), allowNull: false, unique: true }, 
    manufacturer: { type: DataTypes.STRING(255), allowNull: false },

    quantity: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 0 } },

    owner_user_id: {                        
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    }
  },
  {
    sequelize,
    modelName: 'Product',
    tableName: 'products',
    timestamps: true,                        
    createdAt: 'date_added',                 
    updatedAt: 'date_last_updated'
  }
);

Product.belongsTo(User, { foreignKey: 'owner_user_id', as: 'owner' });

module.exports = Product;
