const express = require(`express`)
const app = express()
const siswaController = require(`../controllers/siswa.controller`)
const {authorize, checkRole} = require("../middleware/auth")

app.use(express.json())

app.get("/", authorize, checkRole(["admin_stan"]), siswaController.getAllSiswa)
// app.post("/create", authorize, checkRole(["siswa"]), siswaController.createSiswa)
app.post("/", siswaController.addSiswa)
app.get("/:keyword", authorize, checkRole(["admin_stan"]),siswaController.findSiswa)
app.put("/update/:id", authorize, checkRole(["siswa"]),  siswaController.updateSiswaBySiswa)
app.put("/:id", authorize, checkRole(["admin_stan"]),  siswaController.updateSiswaByStan)
app.delete("/:id", authorize, checkRole(["admin_stan"]), siswaController.deleteSiswa)

module.exports = app