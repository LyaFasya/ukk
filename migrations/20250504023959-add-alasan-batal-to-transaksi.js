'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.addColumn('transaksis', 'alasan_batal', {
      type: Sequelize.STRING,  // Bisa juga menggunakan Sequelize.TEXT jika alasan panjang
      allowNull: true,         // AllowNull true karena tidak semua transaksi perlu dibatalkan
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeColumn('transaksis', 'alasan_batal');
  }
};
