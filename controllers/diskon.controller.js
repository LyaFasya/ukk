const diskonModel = require(`../models/index`).diskon
const stanModel = require(`../models/index`).stan

/** load Operation from  Sequelize  */
const Op = require(`sequelize`).Op

const jwt = require("jsonwebtoken");
const secret = process.env.JWT_SECRET;

exports.getAlldiskon = async (request, response) => {
    try {
        const token = request.headers.authorization?.split(" ")[1];

        if (!token) {
            return response.status(401).json({
                success: false,
                message: "Token tidak tersedia",
            });
        }

        const decoded = jwt.verify(token, secret);
        const id_user = decoded.id;

        // Cari stan berdasarkan user (admin stan)
        const stan = await stanModel.findOne({ where: { id_user } });

        if (!stan) {
            return response.status(403).json({
                success: false,
                message: "Anda tidak memiliki akses ke data diskon",
            });
        }

        // Ambil query params untuk pagination
        const page = parseInt(request.query.page) || 1;
        const size = parseInt(request.query.size) || 5;
        const offset = (page - 1) * size;

        // Dapatkan data diskon dengan pagination
        const { count, rows: diskons } = await diskonModel.findAndCountAll({
            where: { id_stan: stan.id },
            offset,
            limit: size
        });

        if (diskons.length === 0) {
            return response.status(404).json({
                success: false,
                message: `Belum ada diskon yang terdaftar untuk stan '${stan.nama_stan}'`,
            });
        }

        return response.json({
            success: true,
            currentPage: page,
            totalItems: count,
            totalPages: Math.ceil(count / size),
            data: diskons,
            message: `Semua diskon untuk stan '${stan.nama_stan}' telah dimuat`,
        });

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

exports.finddiskon = async (request, response) => {
    try {
        const token = request.headers.authorization?.split(" ")[1];

        if (!token) {
            return response.status(401).json({
                success: false,
                message: "Token tidak tersedia",
            });
        }

        const decoded = jwt.verify(token, secret);
        const id_user = decoded.id;

        // Cari stan berdasarkan user (admin stan)
        const stan = await stanModel.findOne({ where: { id_user } });

        if (!stan) {
            return response.status(403).json({
                success: false,
                message: "Anda tidak memiliki akses ke data diskon",
            });
        }

        const keyword = request.params.keyword;

        const diskons = await diskonModel.findAll({
            where: {
                id_stan: stan.id,
                [Op.or]: [
                    { id: { [Op.substring]: keyword } },
                    { nama_diskon: { [Op.substring]: keyword } },
                    { presentase_diskon: { [Op.substring]: keyword } },
                    // { tanggal_awal: { [Op.substring]: keyword } },
                    // { tanggal_akhir: { [Op.substring]: keyword } }
                ]
            }
        });

        if (diskons.length === 0) {
            return response.status(404).json({
                success: false,
                message: `Tidak ada diskon ditemukan dengan keyword "${keyword}" di stan Anda`,
            });
        }

        return response.json({
            success: true,
            data: diskons,
            message: `Diskon yang sesuai dengan keyword "${keyword}" telah dimuat`,
        });

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: `Server error: ${error.message}`,
        });
    }
};



exports.adddiskon = async (request, response) => {
    try {
        const token = request.headers.authorization?.split(" ")[1];
        if (!token) {
            return response.status(401).json({
                success: false,
                message: "Token tidak tersedia",
            });
        }

        const decoded = jwt.verify(token, secret);
        const id_user = decoded.id;

        // Temukan stan milik user
        const stan = await stanModel.findOne({ where: { id_user } });
        if (!stan) {
            return response.status(403).json({
                success: false,
                message: "Anda tidak memiliki stan untuk menambahkan diskon",
            });
        }

        const { nama_diskon, presentase_diskon, tanggal_awal, tanggal_akhir } = request.body;

        // Validasi input
        if (!nama_diskon || !presentase_diskon || !tanggal_awal || !tanggal_akhir) {
            return response.status(400).json({
                success: false,
                message: `Field nama_diskon, presentase_diskon, tanggal_awal, dan tanggal_akhir wajib diisi`,
            });
        }

        if (isNaN(presentase_diskon) || presentase_diskon < 0 || presentase_diskon > 0.9) {
            return response.status(400).json({
                success: false,
                message: `Presentase diskon harus berupa angka antara 0 dan 1 (contoh: 0.1 untuk 10%)`,
            });
        }

        const startDate = new Date(tanggal_awal);
        const endDate = new Date(tanggal_akhir);
        if (startDate >= endDate) {
            return response.status(400).json({
                success: false,
                message: `Tanggal awal harus lebih kecil dari tanggal akhir`,
            });
        }

        // Buat diskon
        const newDiskon = await diskonModel.create({
            nama_diskon,
            presentase_diskon,
            tanggal_awal,
            tanggal_akhir,
            id_stan: stan.id
        });

        return response.json({
            success: true,
            data: newDiskon,
            message: `Diskon berhasil ditambahkan untuk stan ${stan.nama_stan}`,
        });

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: `Server error: ${error.message}`,
        });
    }
};

exports.updatediskon = async (request, response) => {
    try {
        const token = request.headers.authorization?.split(" ")[1];
        if (!token) {
            return response.status(401).json({
                success: false,
                message: "Token tidak tersedia"
            });
        }

        const decoded = jwt.verify(token, secret);
        const id_user = decoded.id;

        // Ambil stan yang login berdasarkan id_user
        const stanData = await stanModel.findOne({ where: { id_user } });
        if (!stanData) {
            return response.status(403).json({
                success: false,
                message: "Stan tidak ditemukan atau tidak valid"
            });
        }

        const id_stan_login = stanData.id;
        const id = request.params.id;

        // Cek apakah diskon ada dan milik stan login
        const existingDiskon = await diskonModel.findOne({
            where: { id: id, id_stan: id_stan_login }
        });

        if (!existingDiskon) {
            return response.status(403).json({
                success: false,
                message: `Diskon dengan ID ${id} tidak ditemukan atau bukan milik stan ini`
            });
        }

        const { nama_diskon, presentase_diskon, tanggal_awal, tanggal_akhir } = request.body;

        // Validasi input
        if (!nama_diskon || !presentase_diskon || !tanggal_awal || !tanggal_akhir) {
            return response.status(400).json({
                success: false,
                message: "Semua field wajib diisi: nama_diskon, presentase_diskon, tanggal_awal, tanggal_akhir"
            });
        }

        if (presentase_diskon < 0 || presentase_diskon > 1) {
            return response.status(400).json({
                success: false,
                message: "Presentase diskon harus di antara 0 dan 1 (contoh: 0.1 untuk 10%)"
            });
        }

        const tanggalAwal = new Date(tanggal_awal);
        const tanggalAkhir = new Date(tanggal_akhir);

        if (tanggalAwal >= tanggalAkhir) {
            return response.status(400).json({
                success: false,
                message: "Tanggal awal harus lebih kecil dari tanggal akhir"
            });
        }

        // Update data
        const datadiskon = {
            nama_diskon,
            presentase_diskon,
            tanggal_awal,
            tanggal_akhir,
            id_stan: id_stan_login
        };

        await diskonModel.update(datadiskon, { where: { id } });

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
};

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
        // Ambil token dari header Authorization
        const token = request.headers.authorization?.split(" ")[1];
        if (!token) {
            return response.status(401).json({
                success: false,
                message: "Token tidak tersedia",
            });
        }

        const decoded = jwt.verify(token, secret);
        const id_user = decoded.id;

        // Cari stan berdasarkan id_user
        const dataStan = await stanModel.findOne({ where: { id_user } });
        if (!dataStan) {
            return response.status(403).json({
                success: false,
                message: "User tidak memiliki akses sebagai stan",
            });
        }

        const id_stan = dataStan.id;
        const id = request.params.id;

        // Cek apakah diskon itu ada dan milik stan yang login
        const existingDiskon = await diskonModel.findOne({ where: { id, id_stan } });
        if (!existingDiskon) {
            return response.status(404).json({
                success: false,
                message: `Diskon dengan ID ${id} tidak ditemukan atau bukan milik stan anda`,
            });
        }

        // Hapus diskon
        await diskonModel.destroy({ where: { id } });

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
};