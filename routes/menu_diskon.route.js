const express = require(`express`)
const app = express()
const menu_diskonController = require(`../controllers/menu_diskon.controller`)
const {authorize, checkRole} = require("../middleware/auth")

app.use(express.json())
app.get("/all", authorize, checkRole(["siswa"]), menu_diskonController.getAllmenu_diskonBySiswa)
app.get("/", authorize, checkRole(["admin_stan"]), menu_diskonController.getAllmenu_diskonByStan)
app.post("/", authorize, checkRole(["admin_stan"]), menu_diskonController.addmenu_diskon)
// app.post("/:keyword", authorize, checkRole(["admin_stan","siswa"]), menu_diskonController.findmenu_diskon)
app.put("/:id", authorize, checkRole(["admin_stan"]), menu_diskonController.updatemenu_diskon)
app.delete("/:id", authorize, checkRole(["admin_stan"]), menu_diskonController.deletemenu_diskon)

module.exports = app