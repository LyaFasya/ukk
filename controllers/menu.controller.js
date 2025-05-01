const menuModel = require(`../models/index`).menu
const stanModel = require(`../models/index`).stan
const Op = require(`sequelize`).Op
const path = require(`path`)
const fs = require(`fs`)
const upload = require('./upload-foto').single(`foto`)


exports.getAllMenu = async (request, response) => {
  try {
      // Ambil menu lengkap dengan relasi stan
      const menus = await menuModel.findAll({
          include: [
              {
                  model: stanModel,
                  attributes: ['id', 'nama_stan']
              }
          ]
      });

      // Kelompokkan berdasarkan id_stan
      const groupedMenus = {};

      menus.forEach(menu => {
          const stanId = menu.id_stan;
          const stanName = menu.stan?.nama_stan || 'Unknown Stan';

          if (!groupedMenus[stanId]) {
              groupedMenus[stanId] = {
                  id_stan: stanId,
                  nama_stan: stanName,
                  menus: []
              };
          }

          groupedMenus[stanId].menus.push(menu);
      });

      return response.json({
          success: true,
          data: Object.values(groupedMenus), // ubah dari objek ke array
          message: `All menus grouped by id_stan with stan names have been loaded`
      });
  } catch (error) {
      return response.status(500).json({
          success: false,
          message: error.message
      });
  }
}

exports.getMenubyid = async (request, response) => {
    try {
      /** Mengambil id dari parameter */
      let id = request.params.id;
  
      /** Mencari data menu berdasarkan id */
      let menu = await menuModel.findOne({
        where: {
          id: id,
        },
      });
  
      /** Jika data tidak ditemukan */
      if (!menu) {
        return response.status(404).json({
          success: false,
          message: `Menu with id ${id} not found`,
        });
      }
  
      /** Jika data ditemukan */
      return response.json({
        success: true,
        data: menu,
        message: `Menu has been retrieved`,
      });
    } catch (error) {
      return response.status(500).json({
        success: false,
        message: `Server error: ${error.message}`,
      });
    }
  };
  

  exports.findMenu = async (request, response) => {
    try {
      /** Mengambil keyword dari parameter */
      let keyword = request.params.keyword;
  
      /** Mencari data menu berdasarkan keyword */
      let menu = await menuModel.findAll({
        where: {
          [Op.or]: [
            { nama_menu: { [Op.substring]: keyword } },
            { jenis: { [Op.substring]: keyword } },
            { harga: { [Op.substring]: keyword } }
          ]
        }
      });
  
      /** Jika tidak ada data yang ditemukan */
      if (menu.length === 0) {
        return response.status(404).json({
          success: false,
          message: `No menus found with keyword "${keyword}"`,
        });
      }
  
      /** Jika data ditemukan */
      return response.json({ 
        success: true,
        data: menu,
        message: `All menus have been loaded`
      });
    } catch (error) {
      return response.status(500).json({
        success: false,
        message: `Server error: ${error.message}`,
      });
    }
  };
  

  exports.addMenu = (request, response) => {
    upload(request, response, async error => {
        try {
            if (error) {
                return response.status(400).json({ 
                    success: false, 
                    message: error.message || "Upload error" 
                })
            }

            if (!request.file) {
                return response.status(400).json({ 
                    success: false, 
                    message: `Tidak ada file yang diupload` 
                })
            }

            const { nama_menu, harga, jenis, deskripsi, id_stan } = request.body

            if (!nama_menu || !harga || !jenis || !deskripsi || !id_stan) {
                return response.status(400).json({
                    success: false,
                    message: `Semua field wajib diisi`
                })
            }

            let newMenu = {
                nama_menu,
                harga,
                jenis,
                foto: request.file.filename,
                deskripsi,
                id_stan
            }

            const result = await menuModel.create(newMenu)

            return response.json({
                success: true,
                data: result,
                message: `Menu baru berhasil ditambahkan`
            })

        } catch (err) {
            return response.status(500).json({
                success: false,
                message: err.message
            })
        }
    })
}

exports.updateMenu = async (request, response) => {
  upload(request, response, async error => {
      if (error) {
          return response.json({ message: error.message })
      }
      try {
          let id = request.params.id

          // Cari menu berdasarkan ID
          const selectedMenu = await menuModel.findOne({ where: { id: id } })
          if (!selectedMenu) {
              return response.status(404).json({
                  success: false,
                  message: `Menu dengan ID ${id} tidak ditemukan`
              })
          }

          let menu = {
              nama_menu: request.body.nama_menu,
              harga: request.body.harga,
              jenis: request.body.jenis,
              deskripsi: request.body.deskripsi
          }

          // Kalau upload file baru (foto baru)
          if (request.file) {
              // Hapus foto lama
              const oldMenuPhoto = selectedMenu.foto
              const pathGambar = path.join(__dirname, `../foto-menu`, oldMenuPhoto)
              if (fs.existsSync(pathGambar)) {
                  fs.unlinkSync(pathGambar) // pakai unlinkSync biar sederhana
              }

              // Update dengan foto baru
              menu.foto = request.file.filename
          }

          // Update menu
          await menuModel.update(menu, { where: { id: id } })

          return response.json({
              success: true,
              message: `Menu berhasil diupdate`,
              data: menu
          })

      } catch (error) {
          return response.status(500).json({
              success: false,
              message: error.message
          })
      }
  })
}

exports.deleteMenu = async (request, response) => {
  try {
      const id = request.params.id

      // Cari menu berdasarkan ID
      const menu = await menuModel.findOne({ where: { id: id } })
      if (!menu) {
          return response.status(404).json({
              success: false,
              message: `Menu dengan ID ${id} tidak ditemukan`
          })
      }

      // Hapus gambar kalau ada
      const pathGambar = path.join(__dirname, '../foto', menu.foto)
      if (fs.existsSync(pathGambar)) {
          fs.unlinkSync(pathGambar) // pakai unlinkSync biar lebih sederhana
      }

      // Hapus data menu
      await menuModel.destroy({ where: { id: id } })

      return response.json({
          success: true,
          message: 'Data menu berhasil dihapus'
      })

  } catch (error) {
      return response.status(500).json({
          success: false,
          message: error.message
      })
  }
}