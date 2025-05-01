const diskonModel = require(`../models/index`).diskon

/** load Operation from  Sequelize  */
const Op = require(`sequelize`).Op
exports.getAlldiskon = async (request, response) => {
    /** call findAll() to get all data */
    let diskons = await diskonModel.findAll()
    return response.json({
        success: true,
        data: diskons,
        message: `All diskons have been loaded`
    })
}

exports.finddiskon = async (request, response) => {
    try{
    let keyword = request.params.keyword

    let diskons = await diskonModel.findAll({
        where: {
            [Op.or]: [
                { id: { [Op.substring]: keyword } },
                { nama_diskon: { [Op.substring]: keyword } },
                { presentase_diskon: { [Op.substring]: keyword } },
                { tanggal_awal: { [Op.substring]: keyword } },
                { tanggal_akhir: { [Op.substring]: keyword } },
                { id_stan: { [Op.substring]: keyword } }
            ]
        }
    })
    if (diskons.length === 0) {
        return response.status(404).json({
          success: false,
          message: `No diskon found with keyword "${keyword}"`,
        });
      }
  
      /** Jika data ditemukan */
      return response.json({ 
        success: true,
        data: diskons,
        message: `All diskon have been loaded`
      });
    } catch (error) {
      return response.status(500).json({
        success: false,
        message: `Server error: ${error.message}`,
      });
    }
}



exports.adddiskon = (request, response) => {
    const { nama_diskon, presentase_diskon, tanggal_awal, tanggal_akhir, id_stan } = request.body;

    // Validasi: semua field wajib diisi
    if (!nama_diskon || !presentase_diskon || !tanggal_awal || !tanggal_akhir || !id_stan) {
        return response.status(400).json({
            success: false,
            message: `Semua field (nama_diskon, presentase_diskon, tanggal_awal, tanggal_akhir, id_stan) wajib diisi`
        });
    }

    // Validasi: presentase_diskon harus di antara 0 dan 1
    if (isNaN(presentase_diskon) || presentase_diskon < 0 || presentase_diskon > 1) {
        return response.status(400).json({
            success: false,
            message: `Presentase diskon harus berupa angka antara 0 dan 1 (contoh: 0.1 untuk 10%)`
        });
    }

    // Validasi: tanggal_awal harus lebih kecil dari tanggal_akhir
    const startDate = new Date(tanggal_awal);
    const endDate = new Date(tanggal_akhir);
    if (startDate >= endDate) {
        return response.status(400).json({
            success: false,
            message: `Tanggal awal harus lebih kecil dari tanggal akhir`
        });
    }

    // Kalau semua validasi lolos, baru buat data baru
    let newdiskon = {
        nama_diskon,
        presentase_diskon,
        tanggal_awal,
        tanggal_akhir,
        id_stan
    };

    diskonModel.create(newdiskon)
        .then(result => {
            return response.json({
                success: true,
                data: result,
                message: `New diskon has been inserted`
            });
        })
        .catch(error => {
            return response.status(500).json({
                success: false,
                message: error.message
            });
        });
}

exports.updatediskon = async (request, response) => {
    try {
        let id = request.params.id;

        // Cek apakah diskon dengan ID itu ada
        const existingDiskon = await diskonModel.findOne({ where: { id: id } });
        if (!existingDiskon) {
            return response.status(404).json({
                success: false,
                message: `Diskon dengan ID ${id} tidak ditemukan`
            });
        }

        const { nama_diskon, presentase_diskon, tanggal_awal, tanggal_akhir, id_stan } = request.body;

        // Validasi semua field harus diisi
        if (!nama_diskon || !presentase_diskon || !tanggal_awal || !tanggal_akhir || !id_stan) {
            return response.status(400).json({
                success: false,
                message: "Semua field wajib diisi: nama_diskon, presentase_diskon, tanggal_awal, tanggal_akhir, id_stan"
            });
        }

        // Validasi presentase_diskon harus antara 0 dan 1
        if (presentase_diskon < 0 || presentase_diskon > 1) {
            return response.status(400).json({
                success: false,
                message: "Presentase diskon harus di antara 0 dan 1 (contoh: 0.1 untuk 10%)"
            });
        }

        // Validasi tanggal_awal harus sebelum tanggal_akhir
        const tanggalAwal = new Date(tanggal_awal);
        const tanggalAkhir = new Date(tanggal_akhir);

        if (tanggalAwal >= tanggalAkhir) {
            return response.status(400).json({
                success: false,
                message: "Tanggal awal harus lebih kecil dari tanggal akhir"
            });
        }

        // Data yang akan diupdate
        let datadiskon = {
            nama_diskon,
            presentase_diskon,
            tanggal_awal,
            tanggal_akhir,
            id_stan
        };

        await diskonModel.update(datadiskon, { where: { id: id } });

        return response.json({
            success: true,
            data: datadiskon,
            message: `Data diskon dengan ID ${id} berhasil diperbarui`
        });

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: error.message
        });
    }
}

exports.getDiskonAktif = async (request, response) => {
    try {
        const today = new Date();
        const diskons = await diskonModel.findAll({
            where: {
                tanggal_awal: { [Op.lte]: today },
                tanggal_akhir: { [Op.gte]: today }
            }
        });

        if (diskons.length === 0) {
            return response.status(404).json({
                success: false,
                message: "Tidak ada diskon aktif saat ini"
            });
        }

        return response.json({
            success: true,
            data: diskons,
            message: "Diskon yang sedang aktif berhasil diambil"
        });

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: error.message
        });
    }
}

exports.deletediskon = async (request, response) => {
    try {
        let id = request.params.id;

        // Cek apakah diskon dengan ID tersebut ada
        const existingDiskon = await diskonModel.findOne({ where: { id: id } });
        if (!existingDiskon) {
            return response.status(404).json({
                success: false,
                message: `Diskon dengan ID ${id} tidak ditemukan`
            });
        }

        // Hapus data
        await diskonModel.destroy({ where: { id: id } });

        return response.json({
            success: true,
            message: `Data diskon dengan ID ${id} berhasil dihapus`
        });

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: error.message
        });
    }
}