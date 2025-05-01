const express = require(`express`)
const app = express()
const stanController = require(`../controllers/stan.controller`)
const {authorize, checkRole} = require("../middleware/auth")

app.use(express.json())

app.get("/", authorize, checkRole(["admin_stan", "siswa"]), stanController.getAllstan)
app.post("/", stanController.addstan)
app.post("/find", authorize,  checkRole(["siswa"]),stanController.findstan)
app.put("/:id", authorize, checkRole(["admin_stan"]), stanController.updatestan)
app.delete("/:id", authorize, checkRole(["admin_stan"]), stanController.deletestan)

module.exports = app