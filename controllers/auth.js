const passport = require("passport");
const validator = require("validator");
const User = require("../models/User");
const text = value => typeof value === "string" ? value : "";
exports.getLogin = (req, res) => req.user ? res.redirect("/profile") : res.render("login", { title: "Login" });
exports.getSignup = (req, res) => req.user ? res.redirect("/feed") : res.render("signup", { title: "Create Account" });
exports.postLogin = (req, res, next) => {
  const email = text(req.body.email).trim();
  const password = text(req.body.password);
  if (!validator.isEmail(email) || !password || Buffer.byteLength(password) > 72) {
    req.flash("errors", { msg: "Enter a valid email address and password." });
    return res.redirect("/login");
  }
  req.body.email = email.toLowerCase();
  passport.authenticate("local", (err, user, info) => {
    if (err) return next(err);
    if (!user) {
      req.flash("errors", info || { msg: "Invalid email or password." });
      return res.redirect("/login");
    }
    req.logIn(user, err => err ? next(err) : res.redirect("/feed"));
  })(req, res, next);
};
exports.postSignup = async (req, res, next) => {
  const email = text(req.body.email).trim().toLowerCase();
  const userName = text(req.body.userName).trim();
  const password = text(req.body.password);
  const errors = [];
  if (!userName || userName.length > 50) errors.push({ msg: "Enter a username of 1–50 characters." });
  if (!validator.isEmail(email)) errors.push({ msg: "Please enter a valid email address." });
  if (password.length < 8 || Buffer.byteLength(password) > 72) errors.push({ msg: "Use a password of at least 8 characters (maximum 72 bytes)." });
  if (password !== req.body.confirmPassword) errors.push({ msg: "Passwords do not match." });
  if (errors.length) { req.flash("errors", errors); return res.redirect("/signup"); }
  try {
    if (await User.findOne({ $or: [{ email }, { userName }] })) {
      req.flash("errors", { msg: "An account with that email or username already exists." });
      return res.redirect("/signup");
    }
    const user = await User.create({ userName, email, password });
    req.logIn(user, err => err ? next(err) : res.redirect("/feed"));
  } catch (err) {
    if (err.code === 11000) {
      req.flash("errors", { msg: "An account with that email or username already exists." });
      return res.redirect("/signup");
    }
    return next(err);
  }
};
exports.logout = (req, res, next) => req.logout(err => {
  if (err) return next(err);
  req.session.destroy(err => {
    if (err) return next(err);
    res.clearCookie("cofree.sid");
    res.redirect("/");
  });
});
