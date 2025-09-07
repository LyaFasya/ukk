const express = require(`express`)
require('dotenv').config();

/** create object that instances of express */
const app = express()

/** define port of server */
const PORT = 8000

/** load library cors */
const cors = require(`cors`)

/** open CORS policy */
app.use(cors());
app.use(express.urlencoded({ extended: true })); 

/** define all routes */
// const userRoute = require(`./routes/user.route`)
const siswaRoute = require(`./routes/siswa.route`)
const authRoute = require(`./routes/auth.route`)
const menuRoute = require(`./routes/menu.route`)
const transaksiRoute = require(`./routes/transaksi.route`)
const stanRoute = require(`./routes/stan.route`)
const diskonRoute = require(`./routes/diskon.route`)
const menu_diskonRoute = require(`./routes/menu_diskon.route`)

/** define prefix for each route */
// app.use(`/user`, userRoute)
app.use(`/siswa`, siswaRoute)
app.use(`/menu`, menuRoute)
app.use(`/stan`, stanRoute)
app.use(`/diskon`, diskonRoute)
app.use(`/menu_diskon`, menu_diskonRoute)
app.use(`/transaksi`, transaksiRoute)
app.use(`/login`, authRoute)

app.use(express.json());
app.use(express.static(__dirname));

/** run server based on defined port */
app.listen(PORT, () => {
    console.log(`Server of Kantin Asya runs on port ${PORT}`)
})