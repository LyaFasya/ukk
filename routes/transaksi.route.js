const express = require(`express`)
const app = express()
const transaksiController = require(`../controllers/transaksi.controllerr`)
const {authorize, checkRole} = require("../middleware/auth")

app.use(express.json())

app.get("/", authorize, checkRole(["admin_stan","siswa"]),  transaksiController.getAllTransaksi)
app.get("/riwayat", authorize, checkRole(["siswa"]), transaksiController.getRiwayatSiswaBulanan)
app.get("/:id_siswa", authorize, checkRole(["siswa"]), transaksiController.getStatusPesananBySiswa)
app.get("/pesan", authorize, checkRole(["admin_stan"]), transaksiController.getAllPesananByBulan)
app.get("/rekap", authorize, checkRole(["admin_stan"]), transaksiController.getRekapBulanan)
app.get("/nota/:id", authorize, checkRole(["siswa"]),transaksiController.getNotaSiswa)
app.post("/", authorize, checkRole(["siswa"]), transaksiController.addTransaksi)
app.get("/:keyword", authorize, checkRole(["admin_stan","siswa"]), transaksiController.findTransaksi)
app.put("/:id", authorize, checkRole(["admin_stan"]), transaksiController.updateStatus)
app.delete("/:id", authorize, checkRole(["admin_stan"]), transaksiController.deleteTransaksi)

module.exports = app