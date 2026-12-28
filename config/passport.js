const LocalStrategy = require("passport-local").Strategy;
const User = require("../models/User");
module.exports = function (passport) {
  passport.use(new LocalStrategy({ usernameField: "email" }, async (email, password, done) => {
    try {
      const user = await User.findOne({ email: email.toLowerCase() });
      if (!user || !user.password || !(await user.comparePassword(password))) return done(null, false, { msg: "Invalid email or password." });
      return done(null, user);
    } catch (err) { return done(err); }
  }));
  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id, done) => {
    try { return done(null, await User.findById(id)); } catch (err) { return done(err); }
  });
};
