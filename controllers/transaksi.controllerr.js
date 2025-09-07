const { transaksi, detail_transaksi, siswa, stan, menu, diskon, menu_diskon } = require('../models')
const { authorize, checkRole } = require("../middleware/auth")
const { Op, fn, col, where } = require('sequelize')
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require(`path`)

const jwt = require("jsonwebtoken");
const secret = process.env.JWT_SECRET;

// ========================= GET ALL TRANSAKSI =========================
// exports.getAllTransaksi = async (request, response) => {
//     try {
        
//         let data = await transaksi.findAll({
//             include: [detail_transaksi, siswa, stan]
//         })

//         let dataWithTotal = data.map(trx => {
//             let totalHarga = trx.detail_transaksis.reduce((sum, item) => {
//                 return sum + item.harga_beli * item.qty
//             }, 0)
//             return {
//                 ...trx.toJSON(),
//                 totalHarga
//             }
//         })

//         return response.json({
//             success: true,
//             data: dataWithTotal,
//             message: `All transactions have been loaded`
//         })
//     } catch (error) {
//         return response.json({
//             success: false,
//             message: error.message
//         })
//     }
// }

exports.getAllRiwayatSiswa = async (req, res) => {
    const token = req.headers.authorization?.split(" ")[1];

    try {
        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Token tidak ditemukan"
            });
        }

        // Verifikasi token untuk ambil id_user
        const decoded = jwt.verify(token, secret);
        const id_user = decoded.id;

        // Cek apakah user adalah siswa
        const dataSiswa = await siswa.findOne({ where: { id_user } });

        if (!dataSiswa) {
            return res.status(403).json({
                success: false,
                message: "Akses ditolak. Hanya siswa yang dapat mengakses riwayat ini"
            });
        }

        const id_siswa = dataSiswa.id;

        // Ambil query parameter untuk pagination
        const page = parseInt(req.query.page) || 1;
        const size = parseInt(req.query.size) || 10;
        const offset = (page - 1) * size;

        // Ambil transaksi berdasarkan pagination
        const { count, rows: transaksiList } = await transaksi.findAndCountAll({
            where: { id_siswa },
            include: [
                {
                    model: detail_transaksi,
                    include: [menu]
                },
                {
                    model: stan
                }
            ],
            order: [['tanggal', 'DESC']],
            offset: offset,
            limit: size
        });

        if (transaksiList.length === 0) {
            return res.status(404).json({
                success: false,
                message: `Tidak ada transaksi ditemukan untuk siswa ini`
            });
        }

        // Hitung total pengeluaran
        let totalPengeluaran = 0;
        const transaksiWithTotal = transaksiList.map(trx => {
            const total = trx.detail_transaksis.reduce((sum, d) => sum + d.harga_beli * d.qty, 0);
            totalPengeluaran += total;
            return {
                ...trx.toJSON(),
                totalBelanja: total
            };
        });

        return res.status(200).json({
            success: true,
            totalPengeluaran,
            currentPage: page,
            totalItems: count,
            totalPages: Math.ceil(count / size),
            transaksiList: transaksiWithTotal
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil semua riwayat transaksi siswa',
            error: error.message
        });
    }
};

exports.getRiwayatSiswaBulanan = async (req, res) => {
    const token = req.headers.authorization?.split(" ")[1];

    try {
        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Token tidak ditemukan"
            });
        }

        // Verifikasi token untuk ambil id_user
        const decoded = jwt.verify(token, secret);
        const id_user = decoded.id;

        // Cek apakah user adalah siswa
        const dataSiswa = await siswa.findOne({ where: { id_user } });

        if (!dataSiswa) {
            return res.status(403).json({
                success: false,
                message: "Akses ditolak. Hanya siswa yang dapat mengakses riwayat ini"
            });
        }

        const id_siswa = dataSiswa.id;
        const { bulan, tahun, page = 1, size = 10 } = req.query;

        // Validasi input bulan dan tahun
        if (!bulan || !tahun) {
            return res.status(400).json({
                success: false,
                message: 'Parameter bulan dan tahun wajib diisi'
            });
        }

        const limit = parseInt(size);
        const offset = (parseInt(page) - 1) * limit;

        // Ambil transaksi dengan pagination
        const { count, rows: transaksiList } = await transaksi.findAndCountAll({
            where: {
                id_siswa,
                tanggal: {
                    [Op.and]: [
                        where(fn('MONTH', col('tanggal')), bulan),
                        where(fn('YEAR', col('tanggal')), tahun)
                    ]
                }
            },
            include: [
                {
                    model: detail_transaksi,
                    include: [menu]
                },
                {
                    model: stan
                }
            ],
            order: [['tanggal', 'ASC']],
            offset,
            limit
        });

        if (transaksiList.length === 0) {
            return res.status(404).json({
                success: false,
                message: `Tidak ada transaksi untuk bulan ${bulan} tahun ${tahun}`
            });
        }

        let totalPengeluaran = 0;
        const transaksiWithTotal = transaksiList.map(trx => {
            const total = trx.detail_transaksis.reduce((sum, d) => sum + d.harga_beli * d.qty, 0);
            totalPengeluaran += total;
            return {
                ...trx.toJSON(),
                totalBelanja: total
            };
        });

        return res.status(200).json({
            success: true,
            currentPage: parseInt(page),
            totalPages: Math.ceil(count / limit),
            totalItems: count,
            totalPengeluaran,
            transaksiList: transaksiWithTotal
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil riwayat transaksi siswa',
            error: error.message
        });
    }
};

// ========================= FIND TRANSAKSI BY KEYWORD =========================
exports.findTransaksi = async (request, response) => {
    const token = request.headers.authorization?.split(" ")[1];

    // Verifikasi token untuk mendapatkan id_user
    const decoded = jwt.verify(token, secret);
    const id_user = decoded.id;

    let siswaId = null;
    let id_stan = null;

    try {
        // Cek apakah user adalah siswa
        const dataSiswa = await siswa.findOne({ where: { id_user } });

        if (dataSiswa) {
            // Jika siswa yang login, ambil id siswa
            siswaId = dataSiswa.dataValues.id;
        } else {
            // Jika bukan siswa (misalnya stan), cek di model stan
            const dataStan = await stan.findOne({ where: { id_user } });
            if (!dataStan) {
                return response.status(403).json({
                    success: false,
                    message: "User tidak memiliki akses sebagai siswa atau stan",
                });
            }
            id_stan = dataStan.id;
        }

        let keyword = request.params.keyword;
        
        // Cek transaksi berdasarkan stan atau siswa
        let data = [];

        if (siswaId) {
            // Jika siswa yang login, cari transaksi berdasarkan siswaId
            data = await transaksi.findAll({
                where: {
                    siswa_id: siswaId,
                    [Op.or]: [
                        { id: { [Op.substring]: keyword } },
                        { status: { [Op.substring]: keyword } }
                    ]
                },
                include: [detail_transaksi, siswa, stan]
            });
        } else if (id_stan) {
            // Jika stan yang login, cari transaksi yang terkait dengan id_stan
            data = await transaksi.findAll({
                where: {
                    id_stan, // Filter transaksi berdasarkan stan yang login
                    [Op.or]: [
                        { id: { [Op.substring]: keyword } },
                        { status: { [Op.substring]: keyword } }
                    ]
                },
                include: [detail_transaksi, siswa, stan]
            });
        }

        // Jika tidak ada transaksi ditemukan
        if (data.length === 0) {
            return response.status(404).json({
                success: false,
                message: `Tidak ada transaksi yang ditemukan untuk stan atau siswa ini dengan kata kunci "${keyword}"`,
            });
        }

        // Proses total harga transaksi
        let dataWithTotal = data.map(trx => {
            let totalHarga = trx.detail_transaksis.reduce((sum, item) => {
                return sum + item.harga_beli * item.qty;
            }, 0);
            return {
                ...trx.toJSON(),
                totalHarga
            };
        });

        return response.json({
            success: true,
            data: dataWithTotal,
            message: `Matching transactions have been loaded`
        });
    } catch (error) {
        return response.json({
            success: false,
            message: error.message
        });
    }
};

// ========================= ADD NEW TRANSAKSI =========================
exports.addTransaksi = async (request, response) => {
    const token = request.headers.authorization?.split(" ")[1]; // Token JWT From header

    const t = await transaksi.sequelize.transaction();
    try {
        const { id_stan, items } = request.body;
        const tanggal = new Date();

        if (!token) {
            return response.status(401).json({
                success: false,
                message: "Token tidak tersedia",
            });
        }

        const decoded = jwt.verify(token, secret);
        const id_user = decoded.id;

        // Find id_siswa with that user_id
        const dataSiswa = await siswa.findOne({ where: { id_user } });
        const id_siswa = dataSiswa?.dataValues?.id;

        // Validasi siswa
        const siswaData = await siswa.findByPk(id_siswa);
        if (!siswaData) {
            return response.status(404).json({
                success: false,
                message: `Siswa dengan ID ${id_siswa} tidak ditemukan`,
            });
        }

        // Validasi stan
        const stanData = await stan.findByPk(id_stan);
        if (!stanData) {
            return response.status(404).json({
                success: false,
                message: `Stan dengan ID ${id_stan} tidak ditemukan`,
            });
        }

        // Cek apakah stan aktif (misalnya dengan atribut is_active atau status = 'aktif')
        // if (stanData.status !== 'aktif') {
        //     return response.status(403).json({
        //         success: false,
        //         message: `Stan dengan ID ${id_stan} tidak aktif atau tidak terbuka untuk transaksi`,
        //     });
        // }

        // Validasi items
        if (!Array.isArray(items) || items.length === 0) {
            return response.status(400).json({
                success: false,
                message: "Items harus berupa array dan tidak boleh kosong",
            });
        }

        // Simpan transaksi utama
        const newTransaksi = await transaksi.create(
            {
                tanggal,
                id_stan,
                id_siswa,
                status: "belum dikonfirm",
            },
            { transaction: t }
        );

        let totalHarga = 0;
        let totalHargaSebelumDiskon = 0;
        let potonganDiskon = 0;
        let namaDiskon = null;
        let presentaseDiskon = 0;
        let adaDiskon = false;

        const detailList = [];

        for (let item of items) {
            if (!item.id_menu || !item.qty || item.qty <= 0) {
                await t.rollback();
                return response.status(400).json({
                    success: false,
                    message: `Qty harus lebih dari 0 dan id_menu harus tersedia`,
                });
            }

            const menuData = await menu.findByPk(item.id_menu);
            if (!menuData) {
                await t.rollback();
                return response.status(404).json({
                    success: false,
                    message: `Menu dengan ID ${item.id_menu} tidak ditemukan`,
                });
            }

            // Tambahkan validasi: menu harus dari stan yang sama
            if (menuData.id_stan !== id_stan) {
                await t.rollback();
                return response.status(403).json({
                    success: false,
                    message: `Menu dengan ID ${item.id_menu} bukan milik stan dengan ID ${id_stan}`,
                });
            }

            const hargaAwal = menuData.harga * item.qty;
            totalHargaSebelumDiskon += hargaAwal;

            // Cek diskon dari menu_diskon
            const menuDiskon = await menu_diskon.findOne({
                where: { id_menu: item.id_menu },
                include: {
                    model: diskon,
                    where: {
                        id_stan: id_stan,
                        tanggal_awal: { [Op.lte]: tanggal },
                        tanggal_akhir: { [Op.gte]: tanggal },
                    },
                },
            });

            let hargaAkhir = hargaAwal;
            let potongan = 0;

            if (menuDiskon && menuDiskon.diskon) {
                adaDiskon = true;
                const persen = menuDiskon.diskon.presentase_diskon;
                potongan = hargaAwal * persen;
                hargaAkhir -= potongan;

                if (!namaDiskon) {
                    namaDiskon = menuDiskon.diskon.nama_diskon;
                    presentaseDiskon = persen;
                }
            }

            potonganDiskon += potongan;
            totalHarga += hargaAkhir;

            detailList.push({
                id_transaksi: newTransaksi.id,
                id_menu: item.id_menu,
                qty: item.qty,
                harga_beli: hargaAkhir,
                menu: menuData,
                potongan,
            });
        }

        const insertedDetails = await detail_transaksi.bulkCreate(
            detailList.map(({ menu, potongan, ...pure }) => pure),
            { returning: true, transaction: t }
        );

        await t.commit();

        const detailWithMenu = detailList.map((detail) => ({
            id_menu: detail.id_menu,
            qty: detail.qty,
            harga_beli: detail.harga_beli,
            potongan: detail.potongan,
            menu: detail.menu,
        }));

        const responseData = {
            newTransaksi,
            items: detailWithMenu,
        };

        if (adaDiskon) {
            responseData.totalHargaSebelumDiskon = totalHargaSebelumDiskon;
            responseData.namaDiskon = namaDiskon;
            responseData.presentaseDiskon = presentaseDiskon;
            responseData.potonganDiskon = potonganDiskon;
            responseData.totalHargaSetelahDiskon = totalHarga;
        } else {
            responseData.totalHarga = totalHarga;
        }

        return response.status(201).json({
            success: true,
            message: `Transaksi berhasil ditambahkan`,
            data: responseData,
        });
    } catch (error) {
        await t.rollback();
        return response.status(500).json({
            success: false,
            message: error.message,
        });
    }
};



// ========================= UPDATE STATUS =========================
exports.updateStatus = async (request, response) => {
    const token = request.headers.authorization?.split(" ")[1];
    if (!token) {
        return response.status(401).json({
            success: false,
            message: "Token tidak tersedia"
        });
    }

    try {
        // Verifikasi token dan ambil id_user
        const decoded = jwt.verify(token, secret);
        const id_user = decoded.id;

        // Cek apakah user adalah stan
        const dataStan = await stan.findOne({ where: { id_user } });
        if (!dataStan) {
            return response.status(403).json({
                success: false,
                message: "User tidak memiliki akses sebagai stan"
            });
        }

        const id_stan = dataStan.id;
        const id = request.params.id;
        const data = { status: request.body.status };

        // Cari transaksi dan pastikan milik stan yang login
        const existingTransaksi = await transaksi.findOne({ where: { id, id_stan } });
        if (!existingTransaksi) {
            return response.status(403).json({
                success: false,
                message: `Transaksi dengan ID ${id} tidak ditemukan atau bukan milik stan Anda`
            });
        }

        // Proteksi jika status sudah dibatalkan
        if (existingTransaksi.status === "dibatalkan") {
            return response.status(400).json({
                success: false,
                message: "Transaksi ini sudah dibatalkan oleh siswa dan tidak bisa diubah lagi"
            });
        }

        // Update status transaksi
        await transaksi.update(data, { where: { id } });

        // Ambil data terbaru setelah update
        const updatedTransaksi = await transaksi.findOne({
            where: { id },
            include: [detail_transaksi, siswa, stan]
        });

        return response.json({
            success: true,
            data: { updatedTransaksi },
            message: `Status transaksi berhasil diperbarui`
        });

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ========================= CANCEL TRANSAKSI =========================
exports.cancelTransaksi = async (req, res) => {
    const token = req.headers.authorization?.split(" ")[1];

    try {
        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Token tidak ditemukan"
            });
        }

        // Verifikasi token dan ambil id_user
        const decoded = jwt.verify(token, secret);
        const id_user = decoded.id;

        // Cek apakah user adalah siswa
        const dataSiswa = await siswa.findOne({ where: { id_user } });
        if (!dataSiswa) {
            return res.status(403).json({
                success: false,
                message: "Hanya siswa yang dapat membatalkan transaksi"
            });
        }

        const id_siswa = dataSiswa.id;
        const { id } = req.params;  // Ambil id_transaksi dari URL params

        // Validasi jika id_transaksi tidak ditemukan
        if (!id) {
            return res.status(400).json({
                success: false,
                message: "ID transaksi tidak ditemukan"
            });
        }

        const { alasan } = req.body;  // Ambil alasan dari request body

        // Validasi alasan, harus diisi
        if (!alasan || alasan.trim().length === 0) {
            return res.status(400).json({
                success: false,
                message: "Alasan pembatalan wajib diisi"
            });
        }

        // Cari transaksi yang milik siswa dan status masih belum dikonfirm
        const transaksiData = await transaksi.findOne({
            where: {
                id: id,
                id_siswa,
                status: "belum dikonfirm"
            }
        });

        // Proteksi tambahan: jika status transaksi bukan "belum dikonfirm", tidak bisa dibatalkan
        if (!transaksiData) {
            return res.status(404).json({
                success: false,
                message: "Transaksi tidak ditemukan, bukan milik Anda, atau sudah dikonfirmasi"
            });
        }

        // Update status menjadi dibatalkan dan simpan alasan_batal
        transaksiData.status = "dibatalkan";
        transaksiData.alasan_batal = alasan;  // Simpan alasan pembatalan
        await transaksiData.save();

        return res.status(200).json({
            success: true,
            message: `Transaksi dengan ID ${id} berhasil dibatalkan`
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Gagal membatalkan transaksi",
            error: error.message
        });
    }
};

exports.deleteTransaksi = async (req, res) => {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
        return res.status(401).json({ success: false, message: "Token tidak tersedia" });
    }

    try {
        const decoded = jwt.verify(token, secret);
        const id_user = decoded.id;
        const role = decoded.role;

        const { id } = req.params;

        // Temukan transaksi yang dimaksud
        const trx = await transaksi.findByPk(id);
        if (!trx) {
            return res.status(404).json({ success: false, message: "Transaksi tidak ditemukan" });
        }

        // Temukan stan dari user jika rolenya adalah 'stan'
        if (role === "stan") {
            const dataStan = await stan.findOne({ where: { id_user } });
            if (!dataStan) {
                return res.status(403).json({ success: false, message: "Akses ditolak: bukan stan yang valid" });
            }

            // Pastikan transaksi tersebut milik stan tersebut
            if (trx.id_stan !== dataStan.id) {
                return res.status(403).json({
                    success: false,
                    message: "Anda tidak memiliki izin untuk menghapus transaksi ini",
                });
            }
        }

        // Hapus semua detail transaksi terkait terlebih dahulu
        await detail_transaksi.destroy({ where: { id_transaksi: trx.id } });

        // Lalu hapus transaksi utamanya
        await transaksi.destroy({ where: { id } });

        return res.status(200).json({
            success: true,
            message: "Transaksi berhasil dihapus",
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

// ========================= GET BY SISWA =========================
exports.getRekapBulanan = async (req, res) => {
    try {
        const { bulan, tahun } = req.query;
        const id_user = req.user.id;

        // Ambil ID stan dari id_user di token
        const dataStan = await stan.findOne({ where: { id_user } });
        if (!dataStan) {
            return res.status(403).json({
                message: "Access Denied: user bukan stan yang valid",
            });
        }

        const id_stan = dataStan.id;

        if (!bulan || !tahun) {
            return res.status(400).json({
                message: "Parameter bulan dan tahun wajib diisi",
            });
        }

        const transaksiList = await transaksi.findAll({
            where: {
                id_stan,
                status: { [Op.ne]: "dibatalkan" }, // Exclude transaksi dibatalkan
                tanggal: {
                    [Op.and]: [
                        where(fn("MONTH", col("tanggal")), bulan),
                        where(fn("YEAR", col("tanggal")), tahun),
                    ],
                },
            },
            include: [detail_transaksi],
        });

        if (transaksiList.length === 0) {
            return res.status(404).json({
                message: `Tidak ada transaksi pada bulan ${bulan} tahun ${tahun} untuk stan anda`,
            });
        }

        let totalPemasukan = 0;
        let transaksiWithTotal = transaksiList.map((trx) => {
            let total = trx.detail_transaksis.reduce(
                (sum, d) => sum + d.harga_beli * d.qty,
                0
            );
            totalPemasukan += total;
            return {
                ...trx.toJSON(),
                totalHarga: total,
            };
        });

        res.status(200).json({ totalPemasukan, transaksiList: transaksiWithTotal });
    } catch (error) {
        res.status(500).json({
            message: "Gagal mengambil rekap transaksi",
            error: error.message,
        });
    }
};

// ========================= GET ALL PESANAN BY BULAN =========================
exports.getAllPesananByBulan = async (req, res) => {
    try {
        const { bulan, tahun } = req.query

        // Validasi query
        if (!bulan || !tahun) {
            return res.status(400).json({
                success: false,
                message: 'Parameter bulan dan tahun wajib diisi'
            })
        }

        // Ambil transaksi berdasarkan bulan dan tahun
        const transaksiList = await transaksi.findAll({
            where: {
                tanggal: {
                    [Op.and]: [
                        where(fn('MONTH', col('tanggal')), bulan),
                        where(fn('YEAR', col('tanggal')), tahun)
                    ]
                }
            },
            include: [
                {
                    model: detail_transaksi,
                    include: [menu]
                },
                siswa,
                stan
            ]
        })

        // Tambahkan totalHarga untuk tiap transaksi
        let transaksiWithTotal = transaksiList.map(trx => {
            let totalHarga = trx.detail_transaksis.reduce((sum, item) => {
                return sum + item.harga_beli * item.qty
            }, 0)
            return {
                ...trx.toJSON(),
                totalHarga
            }
        })

        res.status(200).json({
            success: true,
            data: transaksiWithTotal,
            message: `Semua pesanan untuk bulan ${bulan} tahun ${tahun} telah diambil`
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Gagal mengambil pesanan',
            error: error.message
        })
    }
}

// ========================= GET STATUS PESANAN BY SISWA =========================
exports.getStatusPesananBySiswa = async (req, res) => {
    try {
        const token = req.headers.authorization?.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Token tidak ditemukan"
            });
        }

        const decoded = jwt.verify(token, secret);
        const id_user = decoded.id;

        const siswaData = await siswa.findOne({ where: { id_user } });

        if (!siswaData) {
            return res.status(403).json({
                success: false,
                message: "Akses ditolak. Hanya siswa yang dapat mengakses pesanan ini"
            });
        }

        const id_siswa = siswaData.id;
        const { status } = req.params;

        const transaksiList = await transaksi.findAll({
            where: {
                id_siswa,
                status
            },
            include: [
                {
                    model: detail_transaksi,
                    include: [menu]
                },
                siswa,
                stan
            ],
            order: [['tanggal', 'DESC']]
        });

        if (transaksiList.length === 0) {
            return res.status(404).json({
                success: false,
                message: `Tidak ada pesanan dengan status "${status}" ditemukan untuk siswa ini`
            });
        }

        const transaksiWithStatus = transaksiList.map(trx => {
            const totalHarga = trx.detail_transaksis.reduce((sum, item) => {
                return sum + item.harga_beli * item.qty;
            }, 0);

            const trxJSON = trx.toJSON();
            const formatted = {
                ...trxJSON,
                totalHarga,
                statusPesanan: trx.status
            };

            // Hanya tampilkan alasan_batal jika status = 'dibatalkan'
            if (status !== 'dibatalkan') {
                delete formatted.alasan_batal;
            }

            return formatted;
        });

        res.status(200).json({
            success: true,
            data: transaksiWithStatus,
            message: `Status pesanan '${status}' berhasil diambil`
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Gagal mengambil status pesanan',
            error: error.message
        });
    }
};


exports.getNotaSiswa = async (req, res) => {
    try {
        const id = parseInt(req.params.id); // pastikan integer
        console.log("Mencari transaksi dengan ID:", id);

        const nota = await transaksi.findOne({
            where: { id },
            include: [
                { model: siswa, attributes: ['id', 'nama_siswa'] },
                { model: stan, attributes: ['id', 'nama_stan'] },
                {
                    model: detail_transaksi,
                    include: [{ model: menu, attributes: ['id', 'nama_menu', 'harga'] }]
                }
            ]
        });

        if (!nota || nota.id !== id) {
            console.warn(`Transaksi dengan ID ${id} tidak ditemukan atau tidak cocok.`);
            return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan' });
        }

        console.log(`Transaksi ditemukan untuk siswa ${nota.siswa.nama_siswa} di stan ${nota.stan.nama_stan}`);

        const totalHarga = nota.detail_transaksis.reduce((sum, item) => {
            return sum + item.menu.harga * item.qty;
        }, 0);

        const today = new Date(nota.tanggal);
        const diskonData = await diskon.findOne({
            where: {
                id_stan: nota.id_stan,
                tanggal_awal: { [Op.lte]: today },
                tanggal_akhir: { [Op.gte]: today }
            }
        });

        let presentaseDiskon = 0;
        let namaDiskon = null;
        let potonganDiskon = 0;
        let keteranganDiskon = "Tidak ada diskon yang berlaku";

        if (diskonData) {
            presentaseDiskon = diskonData.presentase_diskon;
            namaDiskon = diskonData.nama_diskon;
            potonganDiskon = totalHarga * presentaseDiskon;
            keteranganDiskon = `Diskon '${namaDiskon}'\nsebesar ${presentaseDiskon * 100}%`;
        }

        const totalSetelahDiskon = totalHarga - potonganDiskon;

        // Hitung tinggi kertas berdasarkan jumlah baris
        const barisTetap = 16;
        const barisDetail = nota.detail_transaksis.length;
        const totalBaris = barisTetap + barisDetail;
        const tinggiPerBaris = 40;
        const tinggiKertas = totalBaris * tinggiPerBaris;

        const doc = new PDFDocument({
            size: [700, tinggiKertas],
            margin: 30
        });

        const filename = `nota_${nota.id}.pdf`;
        const folderPath = path.join(__dirname, '../nota');
        const filePath = path.join(folderPath, filename);

        if (!fs.existsSync(folderPath)) {
            fs.mkdirSync(folderPath, { recursive: true });
        }

        const fileStream = fs.createWriteStream(filePath);

        // Pipe ke file dan response sekaligus
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename=${filename}`);
        doc.pipe(res);
        doc.pipe(fileStream);

        // Header nota
        doc.font('Courier').fontSize(21);
        doc.text(nota.stan.nama_stan.toUpperCase(), { align: 'center' });
        doc.text('==============================', { align: 'center' }).moveDown(0.3);
        doc.text(`No    : ${nota.id}`);
        doc.text(`Tgl   : ${new Date(nota.tanggal).toLocaleString('id-ID')}`);
        doc.text(`Siswa : ${nota.siswa.nama_siswa}`);
        doc.text('-------------------------------------------------');
        doc.text('No  Nama          QTY        Harga         Total');
        doc.text('-------------------------------------------------');

        // Detail transaksi
        nota.detail_transaksis.forEach((item, idx) => {
            const no = String(idx + 1).padEnd(3);
            const nama = item.menu.nama_menu.slice(0, 13).padEnd(13);
            const qty = String(item.qty).padStart(2);
            const harga = item.menu.harga.toLocaleString('id-ID').padStart(13);
            const subtotal = (item.qty * item.menu.harga).toLocaleString('id-ID').padStart(13);
            doc.text(`${no} ${nama} ${qty}  ${harga} ${subtotal}`);
        });

        // Total dan diskon
        doc.text('-------------------------------------------------');
        doc.text(`                             Subtotal : Rp ${totalHarga.toLocaleString('id-ID').padStart(2)}`);
        if (presentaseDiskon > 0) {
            doc.text(`                             Potongan : -Rp ${potonganDiskon.toLocaleString('id-ID').padStart(2)}`);
            doc.text(`                          Total Harga : Rp ${totalSetelahDiskon.toLocaleString('id-ID').padStart(2)}`);
        } else {
            doc.text(`                               Diskon : Tidak ada`.padStart(12));
        }
        doc.text('-------------------------------------------------');
        doc.text(" ");
        doc.text(keteranganDiskon, { align: 'center' }).moveDown(0.3);
        doc.text('Terima Kasih', { align: 'center' });

        doc.end();

    } catch (error) {
        console.error("Gagal mengambil nota:", error);
        res.status(500).json({
            success: false,
            message: 'Gagal mengambil nota transaksi',
            error: error.message
        });
    }
};