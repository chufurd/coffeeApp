const mongoose = require("mongoose");
const PostSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 100 },
  image: { type: String, required: true },
  vegan: { type: String, default: "" },
  ingredients: { type: [String], default: [] },
  directions: { type: [String], default: [] },
  cloudinaryId: { type: String, default: "" },
  caption: { type: String, default: "", maxlength: 1000 },
  likes: { type: [String], default: [] },
  bookmarks: { type: [String], default: [] },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  createdAt: { type: Date, default: Date.now }
});
module.exports = mongoose.model("Post", PostSchema);
