const multer = require("multer");
const path = require("path");

module.exports = multer({
  storage: multer.diskStorage({}),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 20 },
  fileFilter: (req, file, cb) => {
    let ext = path.extname(file.originalname).toLowerCase();
    if (![".jpg", ".jpeg", ".png"].includes(ext) || !["image/jpeg", "image/png"].includes(file.mimetype)) {
      cb(new Error("File type is not supported"), false);
      return;
    }
    cb(null, true);
  },
});
