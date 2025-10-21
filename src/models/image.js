const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/sequelize');

const Image = sequelize.define('images', {
  id:             { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true }, // image_id
  product_id:     { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
  owner_user_id:  { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
  file_name:      { type: DataTypes.STRING(255), allowNull: false },
  s3_bucket:      { type: DataTypes.STRING(128), allowNull: false },
  s3_key:         { type: DataTypes.STRING(512), allowNull: false },
  content_type:   { type: DataTypes.STRING(64),  allowNull: false },
  size_bytes:     { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  created_at:     { type: DataTypes.DATE, defaultValue: DataTypes.NOW }, // date_created
}, { timestamps: false, freezeTableName: true });

Image.prototype.toJSON = function () {
  return {
    image_id: Number(this.id),
    product_id: Number(this.product_id),
    file_name: this.file_name,
    date_created: this.created_at,
    s3_bucket_path: `s3://${this.s3_bucket}/${this.s3_key}`,
  };
};

module.exports = Image;
