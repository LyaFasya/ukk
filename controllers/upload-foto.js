const multer = require(`multer`)
const path = require(`path`)
const storage = multer.diskStorage({
    destination: (request, file, cb) => {
        cb(null, `./foto`)
    },
    filename: (request, file, cb) => {
        cb(null, `image-${Date.now()}${path.extname(file.originalname)}`)
    }
})

const upload = multer({
    storage: storage,  
    fileFilter: (request, file, cb) => {
        const acceptedTypes = ['image/jpg', 'image/jpeg', 'image/png'];
        
        if (!acceptedTypes.includes(file.mimetype)) {
            return cb(new Error(`Invalid file type: ${file.mimetype}`));
        }
    
        const fileSize = parseInt(request.headers['content-length']);
        const maxSize = 1 * 1024 * 1024; // 1MB
    
        if (fileSize > maxSize) {
            return cb(new Error(`File size is too large. Max allowed is 1MB`));
        }
    
        cb(null, true);
    }    
})
module.exports = upload