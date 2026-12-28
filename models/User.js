const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const UserSchema = new mongoose.Schema({
  userName: { type: String, unique: true, required: true, trim: true, maxlength: 50 },
  email: { type: String, unique: true, required: true, lowercase: true },
  password: { type: String, required: true }
});
UserSchema.pre("save", async function () {
  if (this.isModified("password")) this.password = await bcrypt.hash(this.password, 10);
});
UserSchema.methods.comparePassword = function (password) { return bcrypt.compare(password, this.password); };
module.exports = mongoose.model("User", UserSchema);
