const express = require(`express`)
const app = express()
const menuController = require(`../controllers/menu.controller`)
const {authorize, checkRole} = require("../middleware/auth")

app.use(express.json())

app.get("/all", authorize, checkRole(["siswa"]), menuController.getAllMenuBySiswa)
app.get("/", authorize, checkRole(["admin_stan"]), menuController.getAllMenuByStan)
app.post("/", authorize, checkRole(["admin_stan"]), menuController.addMenu)
app.get("/search/:keyword", authorize, checkRole(["admin_stan","siswa"]), menuController.findMenu)
app.get("/:id", authorize, checkRole(["admin_stan","siswa"]), menuController.getMenubyid)
app.put("/:id", authorize, checkRole(["admin_stan"]), menuController.updateMenu)
app.delete("/:id", authorize, checkRole(["admin_stan"]), menuController.deleteMenu)

module.exports = app