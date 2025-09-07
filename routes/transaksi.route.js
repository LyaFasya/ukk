const express = require(`express`)
const app = express()
const transaksiController = require(`../controllers/transaksi.controllerr`)
const {authorize, checkRole} = require("../middleware/auth")

app.use(express.json())

// app.get("/", authorize, checkRole(["admin_stan","siswa"]),  transaksiController.getAllTransaksi)
app.get("/rekapitulasi", authorize, checkRole(["admin_stan"]), transaksiController.getRekapBulanan)
app.get("/pesan", authorize, checkRole(["admin_stan"]), transaksiController.getAllPesananByBulan)
app.put("/:id", authorize, checkRole(["admin_stan"]), transaksiController.updateStatus)
app.put ("/:id/cancel", authorize, checkRole(["siswa"]), transaksiController.cancelTransaksi)
app.get("/riwayat/all", authorize, checkRole(["siswa"]), transaksiController.getAllRiwayatSiswa)
app.get("/riwayat", authorize, checkRole(["siswa"]), transaksiController.getRiwayatSiswaBulanan)
app.get("/:status", authorize, checkRole(["siswa"]), transaksiController.getStatusPesananBySiswa)
app.get("/nota/:id", authorize, checkRole(["siswa"]),transaksiController.getNotaSiswa)
app.post("/", authorize, checkRole(["siswa"]), transaksiController.addTransaksi)
app.get("/search/:keyword", authorize, checkRole(["admin_stan"]), transaksiController.findTransaksi)
app.delete("/:id", authorize, checkRole(["admin_stan"]), transaksiController.deleteTransaksi)



// app.delete("/:id", authorize, checkRole(["admin_stan"]), transaksiController.deleteTransaksi)

module.exports = app