const express = require(`express`)
const app = express()
const stanController = require(`../controllers/stan.controller`)
const {authorize, checkRole} = require("../middleware/auth")

app.use(express.json())
app.post("/create", authorize, checkRole(["admin_stan"]), stanController.createstan)
app.put("/:id", authorize, checkRole(["admin_stan"]), stanController.updatestan)
app.get("/", authorize, checkRole(["siswa"]), stanController.getAllstan)
app.post("/", stanController.addstan)
// app.post("/find", authorize,  checkRole(["siswa"]),stanController.findstan)

app.delete("/:id", authorize, checkRole(["admin_stan"]), stanController.deletestan)

module.exports = app