const mongoose = require("mongoose");
const Post = require("../models/Post");
const User = require("../models/User");
const text = (v,max) => typeof v === "string" ? v.trim().slice(0,max) : "";
const lines = v => text(v,4000).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const wrap = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
const valid = id => mongoose.isObjectIdOrHexString(id);
module.exports = {
  getProfile: wrap(async (req,res) => res.render("profile.ejs",{posts:await Post.find({user:req.user.id}),user:req.user})),
  getRecipes: wrap(async (req,res) => res.render("my-recipes.ejs",{posts:await Post.find({user:req.user.id}),user:req.user})),
  getBookmarks: wrap(async (req,res) => res.render("favorite-recipes.ejs",{posts:await Post.find({bookmarks:req.user.id}).sort({createdAt:-1}),user:req.user})),
  getFeed: wrap(async (req,res) => {
    const posts=await Post.find().sort({createdAt:"desc"}).lean();
    const owners=await User.find({_id:{$in:posts.map(p=>p.user).filter(valid)}}).select("userName").lean();
    const byId=new Map(owners.map(u=>[String(u._id),u.userName]));
    res.render("feed.ejs",{posts,userName:posts.map(p=>byId.get(String(p.user))||"Former user"),user:req.user});
  }),
  getPost: wrap(async (req,res) => {
    if(!valid(req.params.id)) return res.sendStatus(404);
    const post=await Post.findById(req.params.id);
    if(!post) return res.sendStatus(404);
    res.render("post.ejs",{post,user:req.user});
  }),
  createPost: wrap(async (req,res) => {
    const title=text(req.body.title,100);
    if(!title || !req.file) {req.flash("errors",{msg:"Add a drink title and JPEG or PNG image."});return res.redirect("/profile");}
    const images=req.app.locals.images;
    let image;
    try {
      image=await images.upload(req.file);
      await Post.create({title,...image,caption:text(req.body.caption,1000),vegan:text(req.body.vegan,50),ingredients:lines(req.body.ingredients),directions:lines(req.body.directions),likes:[],bookmarks:[],user:req.user.id});
    } catch(err) {
      if(image) await images.remove(image).catch(()=>{});
      if(err.message==="Invalid image format.") {req.flash("errors",{msg:err.message});return res.redirect("/profile");}
      throw err;
    }
    res.redirect("/my-recipes");
  }),
  likePost: wrap(async (req,res)=>toggle(req,res,"likes")),
  bookmarkPost: wrap(async (req,res)=>toggle(req,res,"bookmarks")),
  deletePost: wrap(async (req,res)=>{
    if(!valid(req.params.id)) return res.sendStatus(404);
    const post=await Post.findOneAndDelete({_id:req.params.id,user:req.user.id});
    if(!post) return res.sendStatus(404);
    await req.app.locals.images.remove(post).catch(()=>console.error("Image cleanup failed"));
    res.redirect("/my-recipes");
  })
};
async function toggle(req,res,field) {
  if(!valid(req.params.id)) return res.sendStatus(404);
  const post=await Post.findById(req.params.id);
  if(!post) return res.sendStatus(404);
  await Post.updateOne({_id:post.id},{[post[field].includes(req.user.id)?"$pull":"$addToSet"]:{[field]:req.user.id}});
  res.redirect("/post/"+post.id);
}
