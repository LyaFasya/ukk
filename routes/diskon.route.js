const express = require(`express`)
const app = express()
const diskonController = require(`../controllers/diskon.controller`)
const {authorize, checkRole} = require("../middleware/auth")


app.use(express.json())

app.get("/", authorize, checkRole(["admin_stan","siswa"]), diskonController.getAlldiskon)
app.get("/aktif", authorize, checkRole(["admin_stan","siswa"]), diskonController.getDiskonAktif)
app.post("/", authorize, checkRole(["admin_stan"]), diskonController.adddiskon)
app.get("/:keyword", authorize, checkRole(["admin_stan","siswa"]), diskonController.finddiskon)
app.put("/:id", authorize, checkRole(["admin_stan"]), diskonController.updatediskon)
app.delete("/:id", authorize, checkRole(["admin_stan"]), diskonController.deletediskon)

module.exports = app