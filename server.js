const path = require("node:path");
const express = require("express");
const passport = require("passport");
const session = require("express-session");
const MongoStore = require("connect-mongo");
const methodOverride = require("method-override");
const flash = require("express-flash");
const logger = require("morgan");
const mongoose = require("mongoose");
require("dotenv").config({path:path.join(__dirname,"config/.env"),quiet:true});
const connectDB = require("./config/database");
const mainRoutes = require("./routes/main");
const postRoutes = require("./routes/posts");
const { createImageStore } = require("./middleware/images");
function createApp({sessionStore, sessionSecret, imageStore, secure=false}) {
  if(!sessionSecret || sessionSecret.length<32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  const app=express();
  app.disable("x-powered-by");
  if(process.env.TRUST_PROXY==="1") app.set("trust proxy",1);
  app.set("view engine","ejs");
  app.set("views",path.join(__dirname,"views"));
  app.locals.images=imageStore;
  app.use((req,res,next)=>{
    res.set("X-Content-Type-Options","nosniff");res.set("X-Frame-Options","DENY");res.set("Referrer-Policy","same-origin");
    if(["POST","PUT","PATCH","DELETE"].includes(req.method) && req.get("Sec-Fetch-Site")==="cross-site") return res.sendStatus(403);
    next();
  });
  app.use(express.static(path.join(__dirname,"public")));
  app.use("/vendor/bootstrap",express.static(path.join(__dirname,"node_modules/bootstrap/dist")));
  app.use("/vendor/bootstrap-icons/font",express.static(path.join(__dirname,"node_modules/bootstrap-icons/font")));
  app.use("/uploads",express.static(imageStore.directory,{dotfiles:"deny",index:false,fallthrough:false}));
  app.use(express.urlencoded({extended:false,limit:"32kb"}));
  app.use(express.json({limit:"32kb"}));
  app.use(logger("dev"));
  app.use(methodOverride("_method",{methods:["POST"]}));
  app.use(session({name:"cofree.sid",secret:sessionSecret,resave:false,saveUninitialized:false,cookie:{httpOnly:true,secure,sameSite:"lax",maxAge:86400000},store:sessionStore}));
  require("./config/passport")(passport);
  app.use(passport.initialize());app.use(passport.session());app.use(flash());
  app.use("/",mainRoutes);app.use("/post",postRoutes);
  app.use((err,req,res,next)=>{
    if(res.headersSent) return next(err);
    if(req.path==="/post/createPost" && (err.name==="MulterError" || err.message==="Use a JPEG or PNG image.")) {req.flash("errors",{msg:"Select a JPEG or PNG image under 5 MB."});return res.redirect("/profile");}
    if(err.status===404) return res.sendStatus(404);
    console.error("Request failed:",err.name||"Error");
    res.status(500).send("Something went wrong. Please try again.");
  });
  return app;
}
async function start() {
  const sessionSecret=process.env.SESSION_SECRET;
  if(!sessionSecret||sessionSecret.length<32) throw new Error("Set SESSION_SECRET in config/.env, or run npm run local.");
  const directory=path.resolve(process.env.UPLOAD_DIR || path.join(__dirname,".local/uploads"));
  const imageStore=createImageStore({driver:process.env.IMAGE_STORAGE || (process.env.CLOUD_NAME?"cloudinary":"local"),directory});
  await connectDB();
  const Store=MongoStore.default || MongoStore;
  const sessionStore=Store.create({client:mongoose.connection.getClient(),dbName:mongoose.connection.name});
  const app=createApp({sessionStore,sessionSecret,imageStore,secure:process.env.NODE_ENV==="production"});
  const host=process.env.HOST||"127.0.0.1";
  const server=await new Promise((resolve,reject)=>{
    const listener=app.listen(Number(process.env.PORT||5000),host,()=>resolve(listener));listener.once("error",reject);
  });
  console.log("CoFree is running at http://"+host+":"+server.address().port);
  return {server,app,sessionStore};
}
if(require.main===module) start().catch(async err=>{
  console.error("CoFree could not start:",err.message);await mongoose.disconnect().catch(()=>{});process.exitCode=1;
});
module.exports={createApp,start};
