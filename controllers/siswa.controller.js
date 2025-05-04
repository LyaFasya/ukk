const siswaModel = require(`../models/index`).siswa
const userModel = require(`../models/index`).users
const Op = require(`sequelize`).Op
const path = require(`path`)
const fs = require(`fs`)
const upload = require('./upload-foto').single(`foto`)
const md5 = require(`md5`)

exports.getAllSiswa = async (request, response) => {
    let siswa = await siswaModel.findAll()
    return response.json({
        success: true,
        data: siswa,
        message: `All siswa have been loaded`
    })
}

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

            // 1. Create new User first
            const createdUser = await userModel.create({
                username: nama_siswa, // You can customize username if needed
                password: md5(password),
                role: "siswa" // default role
            });

            // 2. Then create new Siswa, using createdUser.id
            const createdSiswa = await siswaModel.create({
                nama_siswa: nama_siswa,
                alamat: alamat,
                telp: telp,
                id_user: createdUser.id,
                password: md5(password), // if siswa table also needs password
                foto: request.file.filename
            });

            return response.status(201).json({
                success: true,
                message: "Data siswa dan user berhasil ditambahkan",
                siswa: createdSiswa,
                user: createdUser
            });

        } catch (err) {
            // Error during DB operation, remove uploaded file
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
}   

exports.updateSiswa = (request, response) => {
    upload(request, response, async error => {
        if (error) {
            return response.status(400).json({ 
                success: false,
                message: error.message 
            });
        }

        let id = request.params.id;

        try {
            // Cari siswa berdasarkan ID
            const selectedSiswa = await siswaModel.findOne({ where: { id: id } });
            if (!selectedSiswa) {
                return response.status(404).json({
                    success: false,
                    message: `Siswa dengan ID ${id} tidak ditemukan`
                });
            }

            // Ambil data user terkait (kalau mau ditampilkan juga)
            const user = await userModel.findOne({ where: { id: selectedSiswa.id_user } });

            // Ambil data yang akan diupdate
            let dataSiswa = {
                nama_siswa: request.body.nama_siswa,
                alamat: request.body.alamat,
                telp: request.body.telp,
                password: md5(request.body.password), // hanya ubah password jika benar-benar diganti
            };

            // Jangan izinkan id_user diubah
            dataSiswa.id_user = selectedSiswa.id_user;

            // Jika ada file baru diupload
            if (request.file) {
                const pathFotoLama = path.join(__dirname, `../foto`, selectedSiswa.foto);
                if (fs.existsSync(pathFotoLama)) {
                    fs.unlinkSync(pathFotoLama);
                }
                dataSiswa.foto = request.file.filename;
            }

            await siswaModel.update(dataSiswa, { where: { id: id } });

            return response.status(200).json({
                success: true,
                message: `Data siswa berhasil diperbarui`,
                siswa: {
                    id: selectedSiswa.id,
                    ...dataSiswa,
                    foto: dataSiswa.foto || selectedSiswa.foto,
                },
                user: user // tampilkan user terkait
            });

        } catch (error) {
            if (request.file) {
                const pathFotoBaru = path.join(__dirname, '../foto', request.file.filename);
                if (fs.existsSync(pathFotoBaru)) {
                    fs.unlinkSync(pathFotoBaru);
                }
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