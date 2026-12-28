const { test, before, after, mock } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtemp, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const path = require("node:path");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const session = require("express-session");
const User = require("../models/User");
const Post = require("../models/Post");
const { createImageStore, imageType } = require("../middleware/images");
const { createApp } = require("../server");
let server, base, tmp;
const users=[],posts=[];
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZNsAAAAASUVORK5CYII=","base64");
const byId=(rows,id)=>rows.find(r=>String(r.id)===String(id))||null;
const query=rows=>{const q={sort(){return q},select(){return q},lean(){return Promise.resolve(rows)},then(a,b){return Promise.resolve(rows).then(a,b)}};return q;};
before(async()=>{
  tmp=await mkdtemp(path.join(tmpdir(),"cofree-http-"));
  mock.method(User,"findOne",async f=>users.find(u=>f.$or?f.$or.some(x=>Object.entries(x).every(([k,v])=>u[k]===v)):u.email===f.email)||null);
  mock.method(User,"create",async data=>{
    const id=new mongoose.Types.ObjectId().toString();
    const u={...data,id,_id:id,password:await bcrypt.hash(data.password,4),comparePassword(p){return bcrypt.compare(p,this.password)}};
    users.push(u);return u;
  });
  mock.method(User,"findById",async id=>byId(users,id));
  mock.method(User,"find",()=>query(users));
  mock.method(Post,"find",(f={})=>query(posts.filter(p=>!f.user||p.user===f.user).filter(p=>!f.bookmarks||p.bookmarks.includes(f.bookmarks))));
  mock.method(Post,"findById",async id=>byId(posts,id));
  mock.method(Post,"create",async data=>{
    const id=new mongoose.Types.ObjectId().toString(),post={...data,id,_id:id,createdAt:new Date()};posts.push(post);return post;
  });
  mock.method(Post,"updateOne",async(f,u)=>{
    const p=byId(posts,f._id);if(u.$addToSet)for(const [k,v] of Object.entries(u.$addToSet)){if(!p[k].includes(v))p[k].push(v)}
    if(u.$pull)for(const [k,v] of Object.entries(u.$pull))p[k]=p[k].filter(x=>x!==v);
  });
  mock.method(Post,"findOneAndDelete",async f=>{const i=posts.findIndex(p=>p.id===f._id&&p.user===f.user);return i<0?null:posts.splice(i,1)[0]});
  const app=createApp({sessionStore:new session.MemoryStore(),sessionSecret:"a".repeat(48),imageStore:createImageStore({directory:tmp})});
  server=await new Promise(r=>{const s=app.listen(0,"127.0.0.1",()=>r(s))});base="http://127.0.0.1:"+server.address().port;
});
after(async()=>{if(server)await new Promise(r=>server.close(r));mock.restoreAll();if(tmp)await rm(tmp,{recursive:true,force:true})});
function client(){let cookie="";return async(url,method="GET",body)=>{
  const r=await fetch(base+url,{method,body:body instanceof FormData?body:body?new URLSearchParams(body):undefined,headers:cookie?{Cookie:cookie}:{},redirect:"manual"});
  const value=r.headers.get("set-cookie");if(value)cookie=value.split(";")[0];return {status:r.status,redirect:r.headers.get("location"),text:await r.text()};
}}
test("Original pages and local styles render",async()=>{
  const r=client();const home=await r("/");assert.equal(home.status,200);assert.match(home.text,/Saving the world one cup of coffee/i);
  assert.equal((await r("/vendor/bootstrap/css/bootstrap.min.css")).status,200);
  assert.equal((await r("/signup")).status,200);assert.equal((await r("/login")).status,200);
  assert.equal((await r("/feed")).status,302);
});
test("HTTP routes with fixture models: signup, upload, bookmarks, owner checks and logout",async()=>{
  const a=client(),b=client();
  for(const [r,name] of [[a,"barista"],[b,"neighbor"]])assert.equal((await r("/signup","POST",{userName:name,email:name+"@example.invalid",password:"test-password-123",confirmPassword:"test-password-123"})).redirect,"/feed");
  assert.equal((await a("/profile")).status,200);
  const f=new FormData();for(const [k,v] of Object.entries({title:"Oat Latte",caption:"Coffee",ingredients:"Espresso\nOat milk",directions:"Example pickup"}))f.set(k,v);
  f.set("file",new Blob([png],{type:"image/png"}),"coffee.png");
  assert.equal((await a("/post/createPost","POST",f)).redirect,"/my-recipes");const p=posts[0];assert.ok(p);
  assert.equal((await a(p.image)).status,200);assert.match((await a("/my-recipes")).text,/Oat Latte/);assert.match((await b("/feed")).text,/Oat Latte/);
  assert.match((await b("/post/"+p.id)).text,/Oat milk/);
  assert.equal((await b("/post/bookmarkPost/"+p.id+"?_method=PUT","POST")).status,302);assert.match((await b("/bookmarks")).text,/Oat Latte/);
  assert.equal((await b("/post/deletePost/"+p.id+"?_method=DELETE","POST")).status,404);
  assert.equal((await a("/post/deletePost/"+p.id+"?_method=DELETE","POST")).status,302);assert.equal((await a(p.image)).status,404);
  assert.equal((await a("/logout","POST")).status,302);assert.equal((await a("/feed")).status,302);
  assert.equal((await a("/login","POST",{email:"barista@example.invalid",password:"test-password-123"})).redirect,"/feed");
});
test("Image signature validation",()=>{assert.equal(imageType(Buffer.from("<html>")),null);assert.equal(imageType(png),"png")});
