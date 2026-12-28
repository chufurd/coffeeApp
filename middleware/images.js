const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const cloudinary = require("./cloudinary");
function imageType(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return "png";
  if (buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return "jpg";
  return null;
}
function createImageStore({ driver = "local", directory }) {
  if (!["local","cloudinary"].includes(driver)) throw new Error("IMAGE_STORAGE must be local or cloudinary.");
  if (driver === "cloudinary" && ![process.env.CLOUD_NAME,process.env.API_KEY,process.env.API_SECRET].every(Boolean)) throw new Error("Set Cloudinary credentials.");
  return {
    directory,
    async upload(file) {
      const type = imageType(file?.buffer);
      if (!type || (type === "png" ? file.mimetype !== "image/png" : file.mimetype !== "image/jpeg")) throw new Error("Invalid image format.");
      if (driver === "cloudinary") {
        const result = await new Promise((resolve,reject) => {
          const stream = cloudinary.uploader.upload_stream({resource_type:"image"}, (err,result) => err ? reject(err) : resolve(result));
          stream.end(file.buffer);
        });
        return { image:result.secure_url, cloudinaryId:result.public_id };
      }
      const filename = randomUUID() + "." + type;
      await fs.mkdir(directory,{recursive:true});
      await fs.writeFile(path.join(directory,filename),file.buffer,{flag:"wx"});
      return {image:"/uploads/"+filename,cloudinaryId:""};
    },
    async remove(post) {
      const match = /^\/uploads\/([a-f0-9-]{36}\.(?:jpg|png))$/.exec(post.image || "");
      if (match) return fs.rm(path.join(directory,match[1]),{force:true});
      if (post.cloudinaryId && driver === "cloudinary") await cloudinary.uploader.destroy(post.cloudinaryId);
    }
  };
}
module.exports = { createImageStore, imageType };
