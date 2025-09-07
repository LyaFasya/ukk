const menuModel = require(`../models/index`).menu
const stanModel = require(`../models/index`).stan
const menu_diskonModel = require(`../models/index`).menu_diskon
const diskonModel = require(`../models/index`).diskon
const Op = require(`sequelize`).Op
const path = require(`path`)
const fs = require(`fs`)
const upload = require('./upload-foto').single(`foto`)

const jwt = require("jsonwebtoken");
const secret = process.env.JWT_SECRET;

exports.getAllMenuBySiswa = async (request, response) => {
  try {
    const page = parseInt(request.query.page) || 1;
    const size = parseInt(request.query.size) || 10;
    const offset = (page - 1) * size;

    const { count, rows: menus } = await menuModel.findAndCountAll({
      offset,
      limit: size,
      include: [
        {
          model: stanModel,
          attributes: ['id', 'nama_stan']
        },
        {
          model: menu_diskonModel,
          include: [
            {
              model: diskonModel,
              where: {
                tanggal_awal: { [Op.lte]: new Date() },
                tanggal_akhir: { [Op.gte]: new Date() }
              },
              required: false // Penting: agar tetap tampil meski tidak ada diskon
            }
          ],
          required: false
        }
      ]
    });

    // Format ulang output sesuai permintaan
    const formattedMenus = menus.map(menu => {
      const diskonAktif = menu.menu_diskons?.[0]?.diskon;

      const harga = menu.harga;
      let hargaSetelahDiskon = null;
      let infoDiskon = null;

      if (diskonAktif) {
        const presentase = diskonAktif.presentase_diskon;
        hargaSetelahDiskon = parseFloat((harga * (1 - presentase)).toFixed(2));
        infoDiskon = {
          nama_diskon: diskonAktif.nama_diskon,
          presentase_diskon: presentase,
          tanggal_awal: diskonAktif.tanggal_awal,
          tanggal_akhir: diskonAktif.tanggal_akhir,
          harga_setelah_diskon: hargaSetelahDiskon
        };
      }

      return {
        id: menu.id,
        nama_menu: menu.nama_menu,
        harga,
        stan: menu.stan,
        ...(infoDiskon ? { diskon: infoDiskon } : {}) // hanya tambahkan jika ada
      };
    });

    return response.json({
      success: true,
      currentPage: page,
      totalItems: count,
      totalPages: Math.ceil(count / size),
      data: formattedMenus,
      message: `Menu berhasil dimuat dengan pagination dan info diskon`
    });

  } catch (error) {
    return response.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.getAllMenuByStan = async (request, response) => {
  try {
    const token = request.headers.authorization?.split(" ")[1];
    if (!token) {
      return response.status(401).json({ success: false, message: "Token tidak ditemukan" });
    }

    const decoded = jwt.verify(token, secret);
    const id_user = decoded.id;

    const dataStan = await stanModel.findOne({ where: { id_user } });
    if (!dataStan) {
      return response.status(404).json({ success: false, message: "Stan tidak ditemukan untuk user ini" });
    }

    const id_stan = dataStan.id;
    const page = parseInt(request.query.page) || 1;
    const size = parseInt(request.query.size) || 10;
    const offset = (page - 1) * size;

    const { count, rows: menus } = await menuModel.findAndCountAll({
      where: { id_stan },
      offset,
      limit: size,
      include: [
        {
          model: stanModel,
          attributes: ['id', 'nama_stan']
        }
      ]
    });

    return response.json({
      success: true,
      currentPage: page,
      totalItems: count,
      totalPages: Math.ceil(count / size),
      data: {
        id_stan,
        nama_stan: dataStan.nama_stan,
        menus
      },
      message: `Menu berhasil dimuat dengan pagination`
    });

  } catch (error) {
    return response.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.getMenubyid = async (request, response) => {
  try {
    const token = request.headers.authorization?.split(" ")[1];
    if (!token) {
      return response.status(401).json({ success: false, message: "Token tidak ditemukan" });
    }

    const decoded = jwt.verify(token, secret);
    const id_user = decoded.id;

    // Ambil data stan berdasarkan user
    const dataStan = await stanModel.findOne({ where: { id_user } });
    if (!dataStan) {
      return response.status(404).json({ success: false, message: "Stan tidak ditemukan untuk user ini" });
    }

    const id_stan = dataStan.id;

    // Ambil id menu dari parameter
    const id = request.params.id;

    // Cari menu berdasarkan id dan pastikan milik stan yang sama
    const menu = await menuModel.findOne({
      where: {
        id,
        id_stan, // Pastikan hanya menu dari stan user ini
      },
    });

    if (!menu) {
      return response.status(404).json({
        success: false,
        message: `Menu dengan id ${id} tidak ditemukan atau bukan milik stan anda`,
      });
    }

    return response.json({
      success: true,
      data: menu,
      message: `Menu berhasil diambil`,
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
    const token = request.headers.authorization?.split(" ")[1];
    if (!token) {
      return response.status(401).json({ success: false, message: "Token tidak ditemukan" });
    }

    const decoded = jwt.verify(token, secret);
    const id_user = decoded.id;

    // Temukan stan milik user
    const dataStan = await stanModel.findOne({ where: { id_user } });
    if (!dataStan) {
      return response.status(404).json({ success: false, message: "Stan tidak ditemukan untuk user ini" });
    }

    const id_stan = dataStan.id;
    const keyword = request.params.keyword;

    // Cari menu berdasarkan keyword dan id_stan
    const menu = await menuModel.findAll({
      where: {
        id_stan,
        [Op.or]: [
          { nama_menu: { [Op.substring]: keyword } },
          { jenis: { [Op.substring]: keyword } },
          { harga: { [Op.substring]: keyword } }
        ]
      }
    });

    if (menu.length === 0) {
      return response.status(404).json({
        success: false,
        message: `Menu tidak ditemukan atau bukan milik stan Anda`
      });
    }

    return response.json({
      success: true,
      data: menu,
      message: `Menu yang cocok dengan keyword '${keyword}' berhasil diambil`,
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
        });
      }

      if (!request.file) {
        return response.status(400).json({
          success: false,
          message: `Tidak ada file yang diupload`
        });
      }

      const token = request.headers.authorization?.split(" ")[1];
      if (!token) {
        // Hapus file jika tidak ada token
        fs.unlinkSync(path.join(__dirname, '../foto-menu', request.file.filename));
        return response.status(401).json({
          success: false,
          message: "Token tidak ditemukan"
        });
      }

      const decoded = jwt.verify(token, secret);
      const id_user = decoded.id;

      const stanData = await stanModel.findOne({ where: { id_user } });
      if (!stanData) {
        // Hapus file jika stan tidak ditemukan
        fs.unlinkSync(path.join(__dirname, '../foto-menu', request.file.filename));
        return response.status(403).json({
          success: false,
          message: "Stan tidak ditemukan untuk user ini"
        });
      }

      const id_stan = stanData.id;

      const { nama_menu, harga, jenis, deskripsi } = request.body;

      if (!nama_menu || !harga || !jenis || !deskripsi) {
        // Hapus file jika ada field kosong
        fs.unlinkSync(path.join(__dirname, '../foto-menu', request.file.filename));
        return response.status(400).json({
          success: false,
          message: `Semua field wajib diisi`
        });
      }

      let newMenu = {
        nama_menu,
        harga,
        jenis,
        foto: request.file.filename,
        deskripsi,
        id_stan
      };

      const result = await menuModel.create(newMenu);

      return response.status(201).json({
        success: true,
        message: `Menu baru berhasil ditambahkan`,
        data: result
      });

    } catch (err) {
      // Hapus file jika error lainnya
      if (request.file) {
        const pathGambar = path.join(__dirname, '../foto-menu', request.file.filename);
        if (fs.existsSync(pathGambar)) {
          fs.unlinkSync(pathGambar);
        }
      }

      return response.status(500).json({
        success: false,
        message: err.message
      });
    }
  });
};

exports.updateMenu = async (request, response) => {
  upload(request, response, async error => {
    if (error) {
      return response.json({ message: error.message });
    }

    try {
      const token = request.headers.authorization?.split(" ")[1];
      if (!token) {
        return response.status(401).json({ success: false, message: "Token tidak ditemukan" });
      }

      const decoded = jwt.verify(token, secret);
      const id_user = decoded.id;

      // Cari stan yang dimiliki user
      const stanData = await stanModel.findOne({ where: { id_user } });
      if (!stanData) {
        return response.status(403).json({
          success: false,
          message: "Stan tidak ditemukan untuk user ini"
        });
      }

      const id_stan_user = stanData.id;
      const id = request.params.id;

      // Ambil menu berdasarkan ID
      const selectedMenu = await menuModel.findOne({ where: { id } });

      if (!selectedMenu) {
        return response.status(404).json({
          success: false,
          message: `Menu dengan ID ${id} tidak ditemukan`
        });
      }

      // Cek apakah menu ini milik stan yang sesuai
      if (selectedMenu.id_stan !== id_stan_user) {
        return response.status(403).json({
          success: false,
          message: `Anda tidak memiliki akses untuk mengubah menu ini`
        });
      }

      // Data update
      let menu = {
        nama_menu: request.body.nama_menu,
        harga: request.body.harga,
        jenis: request.body.jenis,
        deskripsi: request.body.deskripsi
      };

      // Jika ada file baru, hapus yang lama
      if (request.file) {
        const oldPhoto = selectedMenu.foto;
        const pathGambar = path.join(__dirname, '../foto-menu', oldPhoto);
        if (fs.existsSync(pathGambar)) {
          fs.unlinkSync(pathGambar);
        }

        menu.foto = request.file.filename;
      }

      // Update menu
      await menuModel.update(menu, { where: { id } });

      // Ambil data menu yang sudah terupdate
      const updatedMenu = await menuModel.findOne({ where: { id } });

      return response.json({
        success: true,
        message: `Menu berhasil diupdate`,
        data:  {
          id: updatedMenu.id,
          nama_menu: updatedMenu.nama_menu,
          harga: updatedMenu.harga,
          jenis: updatedMenu.jenis,
          deskripsi: updatedMenu.deskripsi,
          foto: updatedMenu.foto,
          createdAt: updatedMenu.createdAt,
          updatedAt: updatedMenu.updatedAt
        }
      });

    } catch (error) {
      return response.status(500).json({
        success: false,
        message: error.message
      });
    }
  });
};

exports.deleteMenu = async (request, response) => {
  try {
    const id = request.params.id;

    // Validasi awal: apakah ID menu ada di URL
    if (!id) {
      return response.status(400).json({
        success: false,
        message: "Parameter ID menu wajib disertakan di URL"
      });
    }

    const token = request.headers.authorization?.split(" ")[1];
    if (!token) {
      return response.status(401).json({
        success: false,
        message: "Token tidak ditemukan"
      });
    }

    const decoded = jwt.verify(token, secret);
    const id_user = decoded.id;

    // Cari stan milik user
    const stanData = await stanModel.findOne({ where: { id_user } });
    if (!stanData) {
      return response.status(403).json({
        success: false,
        message: "Stan tidak ditemukan untuk user ini"
      });
    }

    const id_stan_user = stanData.id;

    // Cari menu berdasarkan ID
    const menu = await menuModel.findOne({ where: { id } });
    if (!menu) {
      return response.status(404).json({
        success: false,
        message: `Menu dengan ID ${id} tidak ditemukan`
      });
    }

    // Cek apakah menu milik stan ini
    if (menu.id_stan !== id_stan_user) {
      return response.status(403).json({
        success: false,
        message: `Anda tidak memiliki akses untuk menghapus menu ini`
      });
    }

    // Hapus gambar kalau ada
    const pathGambar = path.join(__dirname, '../foto', menu.foto);
    if (fs.existsSync(pathGambar)) {
      fs.unlinkSync(pathGambar);
    }

    // Hapus data menu
    await menuModel.destroy({ where: { id } });

    return response.json({
      success: true,
      message: 'Data menu berhasil dihapus'
    });

  } catch (error) {
    return response.status(500).json({
      success: false,
      message: error.message
    });
  }
};