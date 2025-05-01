'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class menu extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
      this.hasMany(models.menu_diskon,{foreignKey: "id_menu"})
      this.hasMany(models.detail_transaksi,{foreignKey: "id_menu"})
      this.belongsTo(models.stan, { foreignKey: 'id_stan' });
    }
  }
  menu.init({
    id: {
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
      type: DataTypes.INTEGER
    },
    nama_menu: DataTypes.STRING,
    harga: DataTypes.DOUBLE,
    jenis: DataTypes.INTEGER,
    foto: DataTypes.STRING,
    deskripsi: DataTypes.STRING,
    id_stan: DataTypes.INTEGER
  }, {
    sequelize,
    modelName: 'menu',
  });
  return menu;
};