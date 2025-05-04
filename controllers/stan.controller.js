const stanModel = require(`../models/index`).stan
const userModel = require(`../models/index`).users
const md5 = require(`md5`)

const jwt = require("jsonwebtoken");
const secret = process.env.JWT_SECRET;

/** load Operation from  Sequelize  */
const Op = require(`sequelize`).Op
exports.getAllstan = async (request, response) => {
    /** call findAll() to get all data */
    let stans = await stanModel.findAll()
    return response.json({
        success: true,
        data: stans,
        message: `All stans have been loaded`
    })
}

// exports.findstan = async (request, response) => {
//     let keyword = request.params.keyword

//     let stans = await stanModel.findAll({
//         where: {
//             [Op.or]: [
//                 { id: { [Op.substring]: keyword } },
//                 { nama_stan: { [Op.substring]: keyword } },
//                 { role: { [Op.substring]: keyword } }
//             ]
//         }
//     })
//     return response.json({
//         success: true,
//         data: stans,
//         message: `All stans have been loaded`
//     })
// }

exports.addstan = async (request, response) => {
    try {
        const { nama_stan, nama_pemilik, telp, password } = request.body;

        // Validate required fields
        if (!nama_stan || !nama_pemilik || !telp || !password) {
            return response.status(400).json({
                success: false,
                message: `Semua field (nama_stan, nama_pemilik, telp, password) wajib diisi`
            });
        }

        // Validate telp harus angka
        if (!/^\d+$/.test(telp)) {
            return response.status(400).json({
                success: false,
                message: `Nomor telepon harus berupa angka saja`
            });
        }

        // 1. Create new User first
        const createdUser = await userModel.create({
            username: nama_pemilik,  // you can customize username if needed
            password: md5(password),
            role: "admin_stan" // user role admin_stan
        });

        // 2. Create new Stan linked to User
        const createdStan = await stanModel.create({
            nama_stan: nama_stan,
            nama_pemilik: nama_pemilik,
            telp: telp,
            id_user: createdUser.id // link the user to the stan
        });

        return response.status(201).json({
            success: true,
            message: "Data stan dan user berhasil ditambahkan",
            stan: createdStan,
            user: createdUser
        });

    } catch (err) {
        return response.status(500).json({
            success: false,
            message: err.message
        });
    }
};

exports.updatestan = async (request, response) => {
    try {
        const token = request.headers.authorization?.split(" ")[1];
        if (!token) {
            return response.status(401).json({
                success: false,
                message: "Token tidak tersedia",
            });
        }

        const decoded = jwt.verify(token, secret);
        const loggedInUserId = decoded.id;
        const role = decoded.role;

        if (role !== "admin_stan") {
            return response.status(403).json({
                success: false,
                message: "Hanya user dengan role 'stan' yang dapat mengubah data stan",
            });
        }

        const id = request.params.id;

        const stan = await stanModel.findOne({ where: { id } });

        if (!stan) {
            return response.status(404).json({
                success: false,
                message: `Stan dengan ID ${id} tidak ditemukan`
            });
        }

        if (stan.id_user !== loggedInUserId) {
            return response.status(403).json({
                success: false,
                message: `Anda tidak memiliki izin untuk mengubah data stan ini`
            });
        }

        const { nama_stan, nama_pemilik, telp } = request.body;

        if (!nama_stan || !nama_pemilik || !telp) {
            return response.status(400).json({
                success: false,
                message: `Field nama_stan, nama_pemilik, dan telp wajib diisi`
            });
        }

        const updatedData = { nama_stan, nama_pemilik, telp };

        await stanModel.update(updatedData, { where: { id } });

        return response.json({
            success: true,
            data: updatedData,
            message: `Data stan berhasil diperbarui`
        });

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: error.message
        });
    }
};

exports.deletestan = (request, response) => {
    /** define id stan that will be update */
    let id = request.params.id

    /** execute delete data based on defined id stan */
    stanModel.destroy({ where: { id: id } })
        .then(result => {
            /** if update's process success */
            return response.json({
                success: true,
                message: `Data stan has been deleted`
            })
        })
        .catch(error => {
            /** if update's process fail */
            return response.json({
                success: false,
                message: error.message
            })
        })
}