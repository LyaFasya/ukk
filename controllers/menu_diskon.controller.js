const menu_diskonModel = require(`../models/index`).menu_diskon

const {menu, diskon, stan } = require('../models')

const jwt = require("jsonwebtoken");
const secret = process.env.JWT_SECRET;

/** load Operation from  Sequelize  */
const Op = require(`sequelize`).Op

exports.getAllmenu_diskonBySiswa = async (req, res) => {
    try {
        // Ambil query page dan size (atau pakai default)
        const page = parseInt(req.query.page) || 1;
        const size = parseInt(req.query.size) || 10;

        const offset = (page - 1) * size;
        const limit = size;

        const { count, rows: menu_diskons } = await menu_diskonModel.findAndCountAll({
            limit,
            offset,
            include: [
                {
                    model: diskon,
                    required: true,
                    attributes: ['id', 'nama_diskon', 'tanggal_awal', 'tanggal_akhir', 'presentase_diskon'],
                    include: [{
                        model: stan,
                        attributes: ['id', 'nama_stan']
                    }]
                },
                {
                    model: menu,
                    attributes: ['nama_menu', 'harga']
                }
            ]
        });

        if (menu_diskons.length === 0) {
            return res.status(404).json({
                success: false,
                message: `Belum ada menu diskon tersedia.`,
            });
        }

        // Group by diskon ID
        const grouped = menu_diskons.reduce((acc, md) => {
            const d = md.diskon;
            const m = md.menu;
            if (!d || !m) return acc;

            if (!acc[d.id]) {
                acc[d.id] = {
                    id_stan: d.stan?.id,
                    nama_stan: d.stan?.nama_stan || "Stan tidak ditemukan",
                    nama_diskon: d.nama_diskon,
                    tanggal_awal: d.tanggal_awal,
                    tanggal_akhir: d.tanggal_akhir,
                    presentase_diskon: d.presentase_diskon,
                    menus: []
                };
            }

            acc[d.id].menus.push({
                nama_menu: m.nama_menu,
                harga_awal: m.harga,
                harga_setelah_diskon: parseFloat((m.harga * (1 - d.presentase_diskon)).toFixed(2))
            });

            return acc;
        }, {});

        return res.json({
            success: true,
            currentPage: page,
            totalItems: count,
            totalPages: Math.ceil(count / size),
            data: Object.values(grouped),
            message: "Data menu diskon berhasil dimuat"
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Terjadi kesalahan pada server",
            error: error.message
        });
    }
};

exports.getAllmenu_diskonByStan = async (req, res) => {
    try {
        const token = req.headers.authorization?.split(" ")[1];
        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Token tidak tersedia",
            });
        }

        const decoded = jwt.verify(token, secret);
        const { id: id_user, role } = decoded;

        const stanData = await stan.findOne({ where: { id_user } });
        if (!stanData) {
            return res.status(404).json({
                success: false,
                message: "Stan tidak ditemukan",
            });
        }

        const id_stan = stanData.id;
        const namaStan = stanData.nama_stan;

        // Ambil query params pagination
        const page = parseInt(req.query.page) || 1;
        const size = parseInt(req.query.size) || 5;
        const offset = (page - 1) * size;

        // Ambil semua menu_diskon untuk stan terkait (tanpa group dulu)
        const { count, rows: menu_diskons } = await menu_diskonModel.findAndCountAll({
            offset,
            limit: size,
            include: [
                {
                    model: diskon,
                    required: true,
                    where: { id_stan },
                    attributes: ['id', 'nama_diskon', 'tanggal_awal', 'tanggal_akhir', 'presentase_diskon'],
                    include: [{
                        model: stan,
                        attributes: ['nama_stan']
                    }]
                },
                {
                    model: menu,
                    attributes: ['nama_menu', 'harga']
                }
            ]
        });

        if (menu_diskons.length === 0) {
            return res.status(404).json({
                success: false,
                message: `Stan "${namaStan}" belum memiliki menu diskon.`,
            });
        }

        // Grouping by diskon ID
        const grouped = menu_diskons.reduce((acc, md) => {
            const d = md.diskon;
            const m = md.menu;
            if (!d || !m) return acc;

            if (!acc[d.id]) {
                acc[d.id] = {
                    id_stan,
                    nama_stan: d.stan?.nama_stan || "Stan tidak ditemukan",
                    nama_diskon: d.nama_diskon,
                    tanggal_awal: d.tanggal_awal,
                    tanggal_akhir: d.tanggal_akhir,
                    presentase_diskon: d.presentase_diskon,
                    menus: []
                };
            }

            acc[d.id].menus.push({
                nama_menu: m.nama_menu,
                harga_awal: m.harga,
                harga_setelah_diskon: parseFloat((m.harga * (1 - d.presentase_diskon)).toFixed(2))
            });

            return acc;
        }, {});

        return res.json({
            success: true,
            currentPage: page,
            totalItems: count,
            totalPages: Math.ceil(count / size),
            data: Object.values(grouped),
            message: "Menu diskon berhasil diambil"
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Terjadi kesalahan pada server",
            error: error.message
        });
    }
};


// exports.findmenu_diskon = async (request, response) => {
//     let keyword = request.params.key

//     let menu_diskons = await menu_diskonModel.findAll({
//         where: {
//             [Op.or]: [
//                 { id: { [Op.substring]: keyword } },
//                 { id_menu: { [Op.substring]: keyword } },
//                 { id_diskon: { [Op.substring]: keyword } }
//             ]
//         }
//     })
//     return response.json({
//         success: true,
//         data: menu_diskons,
//         message: `All menu diskon have been loaded`
//     })
// }

exports.addmenu_diskon = async (request, response) => {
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

        const stanData = await stan.findOne({ where: { id_user } });
        if (!stanData) {
            return response.status(403).json({
                success: false,
                message: "Stan tidak ditemukan untuk user ini",
            });
        }

        const { id_menu, id_diskon } = request.body;

        if (!id_menu || !id_diskon) {
            return response.status(400).json({
                success: false,
                message: "Field id_menu dan id_diskon tidak boleh kosong"
            });
        }

        const diskonData = await diskon.findByPk(id_diskon);
        const menuData = await menu.findByPk(id_menu);

        if (!diskonData) {
            return response.status(404).json({
                success: false,
                message: `Diskon dengan ID ${id_diskon} tidak ditemukan`
            });
        }

        if (!menuData) {
            return response.status(404).json({
                success: false,
                message: `Menu dengan ID ${id_menu} tidak ditemukan`
            });
        }

        // Pastikan keduanya berasal dari stan yang login
        if (diskonData.id_stan !== stanData.id || menuData.id_stan !== stanData.id) {
            return response.status(403).json({
                success: false,
                message: "Diskon dan menu harus berasal dari stan anda sendiri"
            });
        }

        // Cek apakah kombinasi sudah ada
        const existing = await menu_diskonModel.findOne({ where: { id_menu, id_diskon } });
        if (existing) {
            return response.status(400).json({
                success: false,
                message: `Menu ini sudah memiliki diskon tersebut`
            });
        }

        const result = await menu_diskonModel.create({ id_menu, id_diskon });

        return response.json({
            success: true,
            data: result,
            message: `Menu "${menuData.nama_menu}" berhasil ditambahkan ke diskon "${diskonData.nama_diskon}"`
        });

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: error.message
        });
    }
};

exports.updatemenu_diskon = async (request, response) => {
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
        const stanData = await stan.findOne({ where: { id_user } });
        if (!stanData) {
            return response.status(403).json({
                success: false,
                message: "Stan tidak ditemukan untuk user ini",
            });
        }

        const id_menu_diskon = request.params.id;
        const { id_menu, id_diskon } = request.body;

        if (!id_menu || !id_diskon) {
            return response.status(400).json({
                success: false,
                message: `Field id_menu dan id_diskon wajib diisi`
            });
        }

        // Validasi data menu_diskon yang lama
        const existing = await menu_diskonModel.findOne({ where: { id: id_menu_diskon } });
        if (!existing) {
            return response.status(404).json({
                success: false,
                message: `Data menu_diskon dengan ID ${id_menu_diskon} tidak ditemukan`,
            });
        }

        // Pastikan menu dan diskon yang baru tetap milik stan ini
        const menuData = await menu.findOne({ where: { id: id_menu, id_stan: stanData.id } });
        const diskonData = await diskon.findOne({ where: { id: id_diskon, id_stan: stanData.id } });

        if (!menuData || !diskonData) {
            return response.status(403).json({
                success: false,
                message: `Menu atau diskon bukan milik stan Anda`,
            });
        }

        // Update data
        const datamenu_diskon = { id_menu, id_diskon };

        await menu_diskonModel.update(datamenu_diskon, { where: { id: id_menu_diskon } });

        return response.json({
            success: true,
            data: {
                id: id_menu_diskon,
                menu: menuData.nama_menu,
                diskon: diskonData.nama_diskon
            },
            message: `Data menu_diskon berhasil diperbarui`
        });

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: error.message
        });
    }
};

exports.deletemenu_diskon = async (request, response) => {
    try {
        // Ambil token dari header Authorization
        const token = request.headers.authorization?.split(" ")[1];
        if (!token) {
            return response.status(401).json({
                success: false,
                message: "Token tidak tersedia",
            });
        }

        // Verifikasi token
        const decoded = jwt.verify(token, secret);
        const id_user = decoded.id;

        // Cari stan berdasarkan id_user
        const dataStan = await stan.findOne({ where: { id_user } });
        if (!dataStan) {
            return response.status(403).json({
                success: false,
                message: "User tidak memiliki akses sebagai stan",
            });
        }

        const id_stan = dataStan.id;
        const id = request.params.id;

        // Cek apakah menu_diskon itu ada dan milik stan yang login
        const existingMenuDiskon = await menu_diskonModel.findOne({
            where: { id },
            include: {
                model: diskon,
                where: { id_stan }
            }
        });
        if (!existingMenuDiskon) {
            return response.status(404).json({
                success: false,
                message: `Menu diskon dengan ID ${id} tidak ditemukan atau bukan milik stan anda`,
            });
        }

        // Hapus menu_diskon
        await menu_diskonModel.destroy({ where: { id } });

        return response.json({
            success: true,
            message: `Data menu_diskon dengan ID ${id} berhasil dihapus`
        });

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: error.message
        });
    }
};