const siswaModel = require(`../models/index`).siswa
const userModel = require(`../models/index`).users
const Op = require(`sequelize`).Op
const path = require(`path`)
const fs = require(`fs`)
const upload = require('./upload-foto').single(`foto`)
const md5 = require(`md5`)

const jwt = require("jsonwebtoken");
const secret = process.env.JWT_SECRET;

exports.getAllSiswa = async (request, response) => {
    try {
        const page = parseInt(request.query.page) || 1;
        const size = parseInt(request.query.size) || 10;
        const offset = (page - 1) * size;

        const { count, rows: siswa } = await siswaModel.findAndCountAll({
            offset: offset,
            limit: size
        });

        return response.json({
            success: true,
            currentPage: page,
            totalItems: count,
            totalPages: Math.ceil(count / size),
            data: siswa,
            message: `Data siswa berhasil dimuat`
        });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: error.message
        });
    }
};

exports.findSiswa = async (request, response) => {
    try {
        const keyword = request.params.keyword;

        // Validasi jika keyword kosong
        if (!keyword || keyword.trim() === "") {
            return response.status(400).json({
                success: false,
                message: "Parameter 'keyword' wajib diisi"
            });
        }

        const siswa = await siswaModel.findAll({
            where: {
                [Op.or]: [
                    isNaN(Number(keyword)) ? {} : { id: Number(keyword) },
                    { nama_siswa: { [Op.substring]: keyword } },
                    { alamat: { [Op.substring]: keyword } },
                    { telp: { [Op.substring]: keyword } }
                    
                ]
            }
        });

        if (siswa.length === 0) {
            return response.status(404).json({
                success: false,
                message: `Tidak ada siswa yang cocok dengan keyword '${keyword}'`
            });
        }

        return response.json({
            success: true,
            data: siswa,
            message: "Data siswa yang cocok telah ditemukan"
        });

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "Terjadi kesalahan pada server: " + error.message
        });
    }
};

exports.addSiswa = (request, response) => {
    upload(request, response, async error => {
        if (error) {
            return response.status(400).json({ 
                success: false,
                message: error.message 
            });
        }

        if (!request.file) {
            return response.status(400).json({ 
                success: false,
                message: `Tidak ada file yang diupload`
            });
        }

        try {
            const { nama_siswa, alamat, telp, password } = request.body;

            // Validasi wajib isi
            if (!nama_siswa || !alamat || !telp || !password) {
                const pathFoto = path.join(__dirname, '../foto', request.file.filename);
                if (fs.existsSync(pathFoto)) {
                    fs.unlinkSync(pathFoto);
                }
                return response.status(400).json({
                    success: false,
                    message: `Semua field (nama_siswa, alamat, telp, password) wajib diisi`
                });
            }

            // Validasi telp harus angka
            if (!/^\d+$/.test(telp)) {
                const pathFoto = path.join(__dirname, '../foto', request.file.filename);
                if (fs.existsSync(pathFoto)) {
                    fs.unlinkSync(pathFoto);
                }
                return response.status(400).json({
                    success: false,
                    message: `Nomor telepon harus berupa angka saja`
                });
            }

            // Cek apakah nama_siswa sudah ada di database
            const existingSiswa = await siswaModel.findOne({ where: { nama_siswa } });
            if (existingSiswa) {
                const pathFoto = path.join(__dirname, '../foto', request.file.filename);
                if (fs.existsSync(pathFoto)) {
                    fs.unlinkSync(pathFoto);
                }
                return response.status(400).json({
                    success: false,
                    message: `Nama siswa '${nama_siswa}' sudah terdaftar di database. Silakan gunakan nama yang lain.`
                });
            }

            // 1. Create new User first
            const createdUser = await userModel.create({
                username: nama_siswa, 
                password: md5(password),
                role: "siswa"
            });

            // 2. Then create new Siswa
            const createdSiswa = await siswaModel.create({
                nama_siswa,
                alamat,
                telp,
                id_user: createdUser.id,
                password: md5(password),
                foto: request.file.filename
            });

            return response.status(201).json({
                success: true,
                message: "Data siswa dan user berhasil ditambahkan",
                siswa: createdSiswa,
                user: createdUser
            });

        } catch (err) {
            const pathFoto = path.join(__dirname, '../foto', request.file.filename);
            if (fs.existsSync(pathFoto)) {
                fs.unlinkSync(pathFoto);
            }

            return response.status(500).json({
                success: false,
                message: err.message
            });
        }
    });
};

// exports.createSiswa = (request, response) => {
//     upload(request, response, async error => {
//         if (error) {
//             return response.status(400).json({ 
//                 success: false,
//                 message: error.message 
//             });
//         }

//         if (!request.file) {
//             return response.status(400).json({ 
//                 success: false,
//                 message: `Tidak ada file yang diupload`
//             });
//         }

//         try {
//             // Ambil data dari body
//             const { nama_siswa, alamat, telp, password } = request.body;

//             console.log('Body:', request.body);
//             console.log('File:', request.file);

//             // Ambil user dari token JWT yang sudah di-decode di middleware auth
//             const user = request.user; // hasil dari middleware verifyToken

//             // Validasi role
//             if (user.role !== "siswa") {
//                 return response.status(403).json({
//                     success: false,
//                     message: "Hanya user dengan role siswa yang dapat membuat data siswa"
//                 });
//             }

//             // Cek apakah user ini sudah punya data siswa
//             const existingSiswa = await siswaModel.findOne({ where: { id_user: user.id } });
//             if (existingSiswa) {
//                 return response.status(400).json({
//                     success: false,
//                     message: "User ini sudah memiliki data siswa"
//                 });
//             }

//             // Validasi field wajib
//             if (!nama_siswa || !alamat || !telp || !password) {
//                 const pathFoto = path.join(__dirname, '../foto', request.file.filename);
//                 if (fs.existsSync(pathFoto)) fs.unlinkSync(pathFoto);
//                 return response.status(400).json({
//                     success: false,
//                     message: `Semua field (nama_siswa, alamat, telp, password) wajib diisi`
//                 });
//             }

//             // Validasi telp angka
//             if (!/^\d+$/.test(telp)) {
//                 const pathFoto = path.join(__dirname, '../foto', request.file.filename);
//                 if (fs.existsSync(pathFoto)) fs.unlinkSync(pathFoto);
//                 return response.status(400).json({
//                     success: false,
//                     message: `Nomor telepon harus berupa angka saja`
//                 });
//             }

//             // Buat siswa baru
//             const createdSiswa = await siswaModel.create({
//                 nama_siswa,
//                 alamat,
//                 telp,
//                 id_user: user.id,
//                 password: md5(password),
//                 foto: request.file.filename
//             });

//             return response.status(201).json({
//                 success: true,
//                 message: "Data siswa berhasil ditambahkan",
//                 siswa: createdSiswa,
//             });

//         } catch (err) {
//             const pathFoto = path.join(__dirname, '../foto', request.file.filename);
//             if (fs.existsSync(pathFoto)) fs.unlinkSync(pathFoto);
//             return response.status(500).json({
//                 success: false,
//                 message: err.message
//             });
//         }
//     });
// };  

exports.updateSiswaByStan = (request, response) => {
    upload(request, response, async error => {
        if (error) {
            return response.status(400).json({ 
                success: false,
                message: error.message 
            });
        }

        const id = request.params.id;

        try {
            // Cari siswa berdasarkan ID
            const selectedSiswa = await siswaModel.findOne({ where: { id: id } });
            if (!selectedSiswa) {
                return response.status(404).json({
                    success: false,
                    message: `Siswa dengan ID ${id} tidak ditemukan`
                });
            }

            // Ambil user terkait (jika ingin ditampilkan)
            const user = await userModel.findOne({ where: { id: selectedSiswa.id_user } });

            // Bangun objek dataSiswa berdasarkan field yang diberikan
            const dataSiswa = {};

            if (request.body.nama_siswa) dataSiswa.nama_siswa = request.body.nama_siswa;
            if (request.body.alamat) dataSiswa.alamat = request.body.alamat;
            if (request.body.telp) {
                if (!/^\d+$/.test(request.body.telp)) {
                    return response.status(400).json({
                        success: false,
                        message: `Nomor telepon harus berupa angka saja`
                    });
                }
                dataSiswa.telp = request.body.telp;
            }
            if (request.body.password) dataSiswa.password = md5(request.body.password);

            // Tetap gunakan id_user lama, tidak bisa diubah
            dataSiswa.id_user = selectedSiswa.id_user;

            // Jika ada foto baru diupload
            if (request.file) {
                const pathFotoLama = path.join(__dirname, `../foto`, selectedSiswa.foto);
                if (fs.existsSync(pathFotoLama)) fs.unlinkSync(pathFotoLama);
                dataSiswa.foto = request.file.filename;
            }

            await siswaModel.update(dataSiswa, { where: { id: id } });

            return response.status(200).json({
                success: true,
                message: `Data siswa berhasil diperbarui`,
                siswa: {
                    id: selectedSiswa.id,
                    ...selectedSiswa.toJSON(),
                    ...dataSiswa,
                    foto: dataSiswa.foto || selectedSiswa.foto
                },
                user: user
            });

        } catch (error) {
            if (request.file) {
                const pathFotoBaru = path.join(__dirname, '../foto', request.file.filename);
                if (fs.existsSync(pathFotoBaru)) fs.unlinkSync(pathFotoBaru);
            }

            return response.status(500).json({
                success: false,
                message: error.message
            });
        }
    });
};

exports.updateSiswaBySiswa = (request, response) => {
    upload(request, response, async error => {
        if (error) {
            return response.status(400).json({ 
                success: false,
                message: error.message 
            });
        }

        const id = request.params.id;

        // Ambil token dan ekstrak id_user
        const token = request.headers.authorization?.split(" ")[1];
        if (!token) {
            return response.status(401).json({
                success: false,
                message: "Token tidak ditemukan"
            });
        }

        let id_user;
        try {
            const decoded = jwt.verify(token, secret);
            id_user = decoded.id; // ID user dari token
        } catch (err) {
            return response.status(401).json({
                success: false,
                message: "Token tidak valid"
            });
        }

        try {
            // Cari siswa berdasarkan id_user dari token
            const siswaFromToken = await siswaModel.findOne({ where: { id_user } });
            if (!siswaFromToken) {
                return response.status(403).json({
                    success: false,
                    message: "Siswa tidak ditemukan untuk user ini"
                });
            }

            // Pastikan ID siswa di params cocok dengan siswa yang login
            if (parseInt(id) !== siswaFromToken.id) {
                return response.status(403).json({
                    success: false,
                    message: "Anda tidak diizinkan mengubah data siswa lain"
                });
            }

            // Cari siswa yang akan diubah
            const selectedSiswa = await siswaModel.findOne({ where: { id: id } });
            if (!selectedSiswa) {
                return response.status(404).json({
                    success: false,
                    message: `Siswa dengan ID ${id} tidak ditemukan`
                });
            }

            const user = await userModel.findOne({ where: { id: selectedSiswa.id_user } });

            const dataSiswa = {};
            if (request.body.nama_siswa) dataSiswa.nama_siswa = request.body.nama_siswa;
            if (request.body.alamat) dataSiswa.alamat = request.body.alamat;
            if (request.body.telp) {
                if (!/^\d+$/.test(request.body.telp)) {
                    return response.status(400).json({
                        success: false,
                        message: "Nomor telepon harus berupa angka saja"
                    });
                }
                dataSiswa.telp = request.body.telp;
            }
            if (request.body.password) dataSiswa.password = md5(request.body.password);

            dataSiswa.id_user = selectedSiswa.id_user;

            if (request.file) {
                const pathFotoLama = path.join(__dirname, `../foto`, selectedSiswa.foto);
                if (fs.existsSync(pathFotoLama)) fs.unlinkSync(pathFotoLama);
                dataSiswa.foto = request.file.filename;
            }

            await siswaModel.update(dataSiswa, { where: { id: id } });

            return response.status(200).json({
                success: true,
                message: "Data siswa berhasil diperbarui",
                siswa: {
                    id: selectedSiswa.id,
                    ...selectedSiswa.toJSON(),
                    ...dataSiswa,
                    foto: dataSiswa.foto || selectedSiswa.foto
                },
                user: user
            });

        } catch (error) {
            if (request.file) {
                const pathFotoBaru = path.join(__dirname, '../foto', request.file.filename);
                if (fs.existsSync(pathFotoBaru)) fs.unlinkSync(pathFotoBaru);
            }

            return response.status(500).json({
                success: false,
                message: error.message
            });
        }
    });
};

exports.deleteSiswa = async (request, response) => {
    try {
        let id = request.params.id

        // Cek apakah siswa dengan ID itu ada
        const siswa = await siswaModel.findOne({ where: { id: id } })
        if (!siswa) {
            return response.status(404).json({
                success: false,
                message: `Siswa dengan ID ${id} tidak ditemukan`
            })
        }

        // Hapus foto kalau ada
        const namaFoto = siswa.foto;
        const pathFoto = path.join(__dirname, '../foto', namaFoto);

        if (fs.existsSync(pathFoto)) {
            fs.unlinkSync(pathFoto); // hapus file foto
        }

        // Hapus data siswa dari database
        await siswaModel.destroy({ where: { id: id } })

        return response.json({
            success: true,
            message: `Data siswa dengan ID ${id} berhasil dihapus`
        })

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: error.message
        })
    }
}