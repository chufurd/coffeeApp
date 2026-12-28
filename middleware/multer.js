const multer = require("multer");
const path = require("node:path");
module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 20, fieldSize: 8 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ([".jpg", ".jpeg"].includes(ext) && file.mimetype === "image/jpeg") || (ext === ".png" && file.mimetype === "image/png");
    if (!allowed) return cb(new Error("Use a JPEG or PNG image."));
    cb(null, true);
  }
});
