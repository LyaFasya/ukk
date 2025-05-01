'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class stan extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
      this.hasMany(models.transaksi,{foreignKey: "id_stan"})
      this.hasMany(models.menu,{foreignKey: "id_stan"})
      this.hasMany(models.diskon,{foreignKey: "id_stan"})
      this.belongsTo(models.users, { foreignKey: 'id_user' });
    }
  }
  stan.init({
    id: {
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
      type: DataTypes.INTEGER
    },
    nama_stan: DataTypes.STRING,
    nama_pemilik: DataTypes.STRING,
    telp: DataTypes.STRING,
    id_user: DataTypes.INTEGER
  }, {
    sequelize,
    modelName: 'stan',
  });
  return stan;
};