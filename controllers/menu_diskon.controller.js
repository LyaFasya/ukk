const menu_diskonModel = require(`../models/index`).menu_diskon

const {menu, diskon, stan } = require('../models')

/** load Operation from  Sequelize  */
const Op = require(`sequelize`).Op
exports.getAllmenu_diskon = async (request, response) => {
    try {
        const menu_diskons = await menu_diskonModel.findAll({
            include: [
                {
                    model: diskon,
                    attributes: ['id', 'nama_diskon', 'tanggal_awal', 'tanggal_akhir', 'id_stan'],
                    include: [
                        {
                            model: stan,
                            attributes: ['nama_stan']
                        }
                    ]
                },
                {
                    model: menu,
                    attributes: ['nama_menu']
                }
            ]
        });

        // Kelompokkan berdasarkan diskon
        const grouped = {};

        menu_diskons.forEach(md => {
            const d = md.diskon;
            if (!d) return;

            if (!grouped[d.id]) {
                grouped[d.id] = {
                    id_stan: d.id_stan,
                    nama_stan: d.stan?.nama_stan || "Stan tidak ditemukan",
                    nama_diskon: d.nama_diskon,
                    tanggal_awal: d.tanggal_awal,
                    tanggal_akhir: d.tanggal_akhir,
                    menus: []
                };
            }

            grouped[d.id].menus.push(md.menu?.nama_menu || "Menu tidak ditemukan");
        });

        const result = Object.values(grouped);

        return response.json({
            success: true,
            data: result,
            message: `Menu diskon telah dikelompokkan berdasarkan diskon`
        });

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: error.message
        });
    }
};

exports.findmenu_diskon = async (request, response) => {
    let keyword = request.params.key

    let menu_diskons = await menu_diskonModel.findAll({
        where: {
            [Op.or]: [
                { id: { [Op.substring]: keyword } },
                { id_menu: { [Op.substring]: keyword } },
                { id_diskon: { [Op.substring]: keyword } }
            ]
        }
    })
    return response.json({
        success: true,
        data: menu_diskons,
        message: `All menu diskon have been loaded`
    })
}
exports.addmenu_diskon = async (request, response) => {
    try {
        /** cek input wajib */
        const { id_menu, id_diskon } = request.body;

        if (!id_menu || !id_diskon) {
            return response.status(400).json({
                success: false,
                message: `Field id_menu dan id_diskon tidak boleh kosong`
            });
        }

        /** prepare data from request */
        let newmenu_diskon = {
            id_menu: id_menu,
            id_diskon: id_diskon
        };

        /** execute inserting data to menu_diskon's table */
        const result = await menu_diskonModel.create(newmenu_diskon);

        return response.json({
            success: true,
            data: result,
            message: `New menu diskon has been inserted`
        });

    } catch (error) {
        return response.status(500).json({
            success: false,
            message: error.message
        });
    }
}

exports.updatemenu_diskon = (request, response) => {
    /** prepare data that has been changed */
    let datamenu_diskon = {
        id_menu: request.body.id_menu,
        id_diskon: request.body.id_diskon
    }
    /** define id menu_diskon that will be update */
    let id = request.params.id

    /** execute update data based on defined id menu_diskon */
    menu_diskonModel.update(datamenu_diskon, { where: { id : id } })
        .then(result => {
            /** if update's process success */
            return response.json({
                success: true,
                data: datamenu_diskon,
                message: `Data menu_diskon has been updated`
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

exports.deletemenu_diskon = (request, response) => {
    /** define id menu_diskon that will be update */
    let id = request.params.id

    /** execute delete data based on defined id menu_diskon */
    menu_diskonModel.destroy({ where: { id: id } })
        .then(result => {
            /** if update's process success */
            return response.json({
                success: true,
                message: `Data menu_diskon has been deleted`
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