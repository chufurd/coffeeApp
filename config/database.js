const mongoose = require("mongoose");
module.exports = async function connectDB() {
  if (!process.env.DB_STRING) throw new Error("Set DB_STRING in config/.env or run npm run local.");
  await mongoose.connect(process.env.DB_STRING, { serverSelectionTimeoutMS: 8000 });
  console.log("MongoDB connected");
};
