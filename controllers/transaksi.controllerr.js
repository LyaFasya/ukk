const { transaksi, detail_transaksi, siswa, stan, menu, diskon, menu_diskon } = require('../models')
const { authorize, checkRole } = require("../middleware/auth")
const { Op, fn, col, where } = require('sequelize')
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require(`path`)

// ========================= GET ALL TRANSAKSI =========================
exports.getAllTransaksi = async (request, response) => {
    try {
        let data = await transaksi.findAll({
            include: [detail_transaksi, siswa, stan]
        })

        let dataWithTotal = data.map(trx => {
            let totalHarga = trx.detail_transaksis.reduce((sum, item) => {
                return sum + item.harga_beli * item.qty
            }, 0)
            return {
                ...trx.toJSON(),
                totalHarga
            }
        })

        return response.json({
            success: true,
            data: dataWithTotal,
            message: `All transactions have been loaded`
        })
    } catch (error) {
        return response.json({
            success: false,
            message: error.message
        })
    }
}

exports.getRiwayatSiswaBulanan = async (req, res) => {
    try {
        const { id_siswa, bulan, tahun } = req.query

        // Validasi input
        if (!id_siswa || !bulan || !tahun) {
            return res.status(400).json({ 
                success: false,
                message: 'Parameter id_siswa, bulan, dan tahun wajib diisi'
            })
        }

        // Ambil transaksi
        const transaksiList = await transaksi.findAll({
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
                    include: [menu] // Biar sekalian tau apa yang dibeli
                },
                {
                    model: stan // Biar tahu belanja di stan mana
                }
            ],
            order: [['tanggal', 'ASC']] // Biar urut tanggal
        })

        // Kalau tidak ada transaksi
        if (transaksiList.length === 0) {
            return res.status(404).json({
                success: false,
                message: `Tidak ada transaksi untuk siswa ID ${id_siswa} pada bulan ${bulan} tahun ${tahun}`
            })
        }

        // Hitung total pengeluaran siswa
        let totalPengeluaran = 0
        const transaksiWithTotal = transaksiList.map(trx => {
            const total = trx.detail_transaksis.reduce((sum, d) => sum + d.harga_beli * d.qty, 0)
            totalPengeluaran += total
            return {
                ...trx.toJSON(),
                totalBelanja: total
            }
        })

        // Response
        return res.status(200).json({
            success: true,
            totalPengeluaran,
            transaksiList: transaksiWithTotal
        })

    } catch (error) {
        console.error(error)
        return res.status(500).json({ 
            success: false,
            message: 'Gagal mengambil riwayat transaksi siswa', 
            error: error.message 
        })
    }
}

// ========================= FIND TRANSAKSI BY KEYWORD =========================
exports.findTransaksi = async (request, response) => {
    let keyword = request.params.keyword
    try {
        let data = await transaksi.findAll({
            where: {
                [Op.or]: [
                    { id: { [Op.substring]: keyword } },
                    { status: { [Op.substring]: keyword } }
                ]
            },
            include: [detail_transaksi, siswa, stan]
        })

        let dataWithTotal = data.map(trx => {
            let totalHarga = trx.detail_transaksis.reduce((sum, item) => {
                return sum + item.harga_beli * item.qty
            }, 0)
            return {
                ...trx.toJSON(),
                totalHarga
            }
        })

        return response.json({
            success: true,
            data: dataWithTotal,
            message: `Matching transactions have been loaded`
        })
    } catch (error) {
        return response.json({
            success: false,
            message: error.message
        })
    }
}

// ========================= ADD NEW TRANSAKSI =========================
exports.addTransaksi = async (request, response) => {
    const t = await transaksi.sequelize.transaction();
    try {
        const { id_stan, id_siswa, items } = request.body;
        const tanggal = new Date();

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

                // Simpan info diskon hanya sekali (pertama ditemukan)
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
    let id = request.params.id
    let data = { status: request.body.status }

    try {
        // Cek apakah transaksi dengan ID tersebut ada
        const existingTransaksi = await transaksi.findByPk(id)
        if (!existingTransaksi) {
            return response.status(404).json({
                success: false,
                message: `Transaksi dengan ID ${id} tidak ditemukan`
            })
        }

        // Lakukan update
        await transaksi.update(data, { where: { id: id } })

        // Ambil data terbaru setelah update
        const updatedTransaksi = await transaksi.findOne({
            where: { id: id },
            include: [detail_transaksi, siswa, stan]
        })

        return response.json({
            success: true,
            data: { data, updatedTransaksi },
            message: `Transaction status has been updated`
        })
    } catch (error) {
        return response.json({
            success: false,
            message: error.message
        })
    }
}

// ========================= DELETE TRANSAKSI =========================
exports.deleteTransaksi = async (request, response) => {
    let id = request.params.id
    try {
        await detail_transaksi.destroy({ where: { id_transaksi: id } })
        await transaksi.destroy({ where: { id: id } })
        return response.json({
            success: true,
            message: `Transaction has been deleted`
        })
    } catch (error) {
        return response.json({
            success: false,
            message: error.message
        })
    }
}

// ========================= GET BY SISWA =========================
exports.getRekapBulanan = async (req, res) => {
    try {
        const { id_stan, bulan, tahun } = req.query

        if (!id_stan || !bulan || !tahun) {
            return res.status(400).json({ 
                message: 'Parameter id_stan, bulan, dan tahun wajib diisi' 
            })
        }

        const transaksiList = await transaksi.findAll({
            where: {
                id_stan,
                tanggal: {
                    [Op.and]: [
                        where(fn('MONTH', col('tanggal')), bulan),
                        where(fn('YEAR', col('tanggal')), tahun)
                    ]
                }
            },
            include: [detail_transaksi]
        })

        if (transaksiList.length === 0) {
            return res.status(404).json({
                message: `Tidak ada transaksi pada bulan ${bulan} tahun ${tahun} untuk stan ID ${id_stan}`
            })
        }

        let totalPemasukan = 0
        let transaksiWithTotal = transaksiList.map(trx => {
            let total = trx.detail_transaksis.reduce((sum, d) => sum + d.harga_beli * d.qty, 0)
            totalPemasukan += total
            return {
                ...trx.toJSON(),
                totalHarga: total
            }
        })

        res.status(200).json({ totalPemasukan, transaksiList: transaksiWithTotal })
    } catch (error) {
        res.status(500).json({ message: 'Gagal mengambil rekap transaksi', error: error.message })
    }
}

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
        const { id_siswa } = req.params

        // Validasi apakah ID siswa ada
        const siswaData = await siswa.findByPk(id_siswa)
        if (!siswaData) {
            return res.status(404).json({
                success: false,
                message: `Siswa dengan ID ${id_siswa} tidak ditemukan`
            })
        }

        // Ambil semua transaksi yang terkait dengan siswa tersebut
        const transaksiList = await transaksi.findAll({
            where: {
                id_siswa
            },
            include: [
                {
                  model: detail_transaksi,
                  include: [menu]
                },
                siswa,
                stan
              ]  // Menyertakan detail transaksi dan stan terkait
        })

        // Jika tidak ada transaksi ditemukan
        if (transaksiList.length === 0) {
            return res.status(404).json({
                success: false,
                message: `Tidak ada pesanan ditemukan untuk siswa dengan ID ${id_siswa}`
            })
        }

        // Ambil status untuk setiap transaksi
        let transaksiWithStatus = transaksiList.map(trx => {
            let totalHarga = trx.detail_transaksis.reduce((sum, item) => {
                return sum + item.harga_beli * item.qty
            }, 0)
            return {
                ...trx.toJSON(),
                totalHarga,
                statusPesanan: trx.status // Status pesanan yang ingin dilihat oleh siswa
            }
        })

        res.status(200).json({
            success: true,
            data: transaksiWithStatus,
            message: `Status pesanan untuk siswa dengan ID ${id_siswa} telah diambil`
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Gagal mengambil status pesanan',
            error: error.message
        })
    }
}

exports.getNotaSiswa = async (req, res) => {
    try {
      const { id } = req.params;
  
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
  
      if (!nota) {
        return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan' });
      }
  
      // Hitung total harga
      let totalHarga = nota.detail_transaksis.reduce((sum, item) => {
        return sum + (item.harga_beli * item.qty);
      }, 0);
  
      // Cek diskon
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
      if (diskonData) {
        presentaseDiskon = diskonData.presentase_diskon;
        namaDiskon = diskonData.nama_diskon;
        potonganDiskon = totalHarga * presentaseDiskon;
      }
      const totalSetelahDiskon = totalHarga - potonganDiskon;
  
      // Buat PDF
      const doc = new PDFDocument();
      const filePath = path.join(__dirname, '../nota', `nota_transaksi_${id}.pdf`);
      doc.pipe(fs.createWriteStream(filePath));
  
      // Header
      doc.fontSize(18).text('Nota Transaksi', { align: 'center' });
      doc.moveDown();
      doc.fontSize(12).text(`ID Transaksi: ${nota.id}`);
      doc.text(`Tanggal     : ${nota.tanggal}`);
      doc.text(`Nama Siswa  : ${nota.siswa.nama_siswa}`);
      doc.text(`Stan        : ${nota.stan.nama_stan}`);
      doc.moveDown();
  
      // Items
      doc.fontSize(14).text('Detail Pembelian:');
      nota.detail_transaksis.forEach((item, index) => {
        const subtotal = item.qty * item.harga_beli;
        doc.fontSize(12).text(`${index + 1}. ${item.menu.nama_menu} - ${item.qty} x ${item.harga_beli.toLocaleString()} = ${subtotal.toLocaleString()}`);
      });
  
      doc.moveDown();
      doc.fontSize(12).text(`Total Harga          : Rp ${totalHarga.toLocaleString()}`);
      if (diskonData) {
        doc.text(`Diskon (${namaDiskon}) : -Rp ${potonganDiskon.toLocaleString()}`);
        doc.text(`Total Setelah Diskon : Rp ${totalSetelahDiskon.toLocaleString()}`);
      }
  
      doc.end();
  
      // Kirim file sebagai response
      doc.on('finish', () => {
        res.download(filePath, `nota_transaksi_${id}.pdf`);
      });
  
    } catch (error) {
      console.error(error);
      res.status(500).json({
        success: false,
        message: 'Gagal mengambil nota transaksi',
        error: error.message
      });
    }
  };