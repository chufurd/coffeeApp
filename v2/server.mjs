import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStore, publicUser, listOffers, validateOffer, hashPassword, verifyPassword, digest, token } from './store.mjs';
const ttl=7*24*60*60*1000;
const assetMap={'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8']};
const headers={'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",'Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=()','X-Frame-Options':'DENY','Cache-Control':'no-store'};
const fail=(status,message)=>Object.assign(new Error(message),{status});
const json=(res,status,value,extra={})=>{res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8',...extra});res.end(JSON.stringify(value))};
async function body(req){
 if(!req.headers['content-type']?.startsWith('application/json'))throw fail(415,'JSON is required');
 let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>16384)throw fail(413,'Request too large');chunks.push(c)}
 let data;try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw fail(400,'Invalid JSON')}
 if(!data||typeof data!=='object'||Array.isArray(data))throw fail(400,'Invalid JSON');return data;
}
export function createApp(db,{secure=false,origin=null}={}){
 const attempts=new Map();
 const cookieName=secure?'__Host-cofree':'cofree';
 const cookie=(raw,age)=>cookieName+'='+raw+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(secure?'; Secure':'');
 const dummyHash=hashPassword(token());
 function setSession(user,oldHash){
  if(oldHash) db.prepare('DELETE FROM sessions WHERE hash=?').run(oldHash);
  const raw=token();db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(raw),user.id,Date.now()+ttl);
  return cookie(raw,ttl/1000);
 }
 function current(req){
  const raw=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  if(!raw||!/^[\w-]{43}$/.test(raw))return {};
  const hash=digest(raw);const user=db.prepare('SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.hash=? AND s.expires>?').get(hash,Date.now());return {user,hash};
 }
 function limit(req,key,max=12){
  const now=Date.now();for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);
  const id=(req.socket.remoteAddress||'unknown')+':'+key;const a=attempts.get(id)||{n:0,until:now+60000};
  if(++a.n>max)throw fail(429,'Too many requests. Please try again in a minute.');
  if(attempts.size>5000&&!attempts.has(id))throw fail(429,'Too many requests');attempts.set(id,a);
 }
 return createServer({requestTimeout:15000,headersTimeout:10000,maxHeaderSize:8192},async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost'),path=url.pathname,method=req.method;
   if(!path.startsWith('/api/')){
    if(method!=='GET'||!Object.hasOwn(assetMap,path))return json(res,404,{error:'Not found'});
    const [name,type]=assetMap[path];const data=await readFile(new URL('./public/'+name,import.meta.url));res.writeHead(200,{...headers,'Content-Type':type});return res.end(data);
   }
   const {user,hash}=current(req);
   if(method==='GET'&&path==='/api/session')return json(res,200,{user:publicUser(user)});
   if(method==='GET'&&path==='/api/offers')return json(res,200,{offers:listOffers(db,user)});
   if(!['POST','DELETE','PATCH'].includes(method))return json(res,405,{error:'Method not allowed'},{Allow:'GET, POST, PATCH, DELETE'});
   // Cross-site requests cannot change state; browser sends Origin on these fetches.
   const expected=origin||(secure?'https://':'http://')+req.headers.host;
   if(req.headers.origin&&req.headers.origin!==expected||req.headers['sec-fetch-site']==='cross-site')throw fail(403,'Cross-origin request denied');
   const input=await body(req);
   if(path==='/api/guest'&&method==='POST'){
    limit(req,'guest',8);if(user)return json(res,200,{user:publicUser(user)});
    const fresh=db.prepare('INSERT INTO users(name,guest) VALUES(?,1) RETURNING *').get('Coffee neighbor');
    return json(res,201,{user:publicUser(fresh)},{'Set-Cookie':setSession(fresh,hash)});
   }
   if(['/api/register','/api/login'].includes(path)&&method==='POST'){
    limit(req,'auth',6);const email=typeof input.email==='string'?input.email.trim().toLowerCase():'',password=input.password;
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof password!=='string'||password.length<12||password.length>128)throw fail(400,'A valid email and password of 12–128 characters are required');
    let u=db.prepare('SELECT * FROM users WHERE email=?').get(email);
    if(path==='/api/register'){
     const name=typeof input.name==='string'?input.name.trim():'';
     if(!name||name.length>40)throw fail(400,'Enter a display name (up to 40 characters)');
     if(u)throw fail(409,'Unable to register with this email');
     const passwordHash=await hashPassword(password);
     try{u=db.prepare('INSERT INTO users(name,email,password) VALUES(?,?,?) RETURNING *').get(name,email,passwordHash)}catch{throw fail(409,'Unable to register with this email')}
    }else{
     const valid=await verifyPassword(password,u?.password||await dummyHash);
     if(!u||!valid)throw fail(401,'Invalid credentials');
    }
    return json(res,200,{user:publicUser(u)},{'Set-Cookie':setSession(u,hash)});
   }
   if(path==='/api/logout'&&method==='POST'){
    if(hash)db.prepare('DELETE FROM sessions WHERE hash=?').run(hash);
    return json(res,200,{user:null},{'Set-Cookie':cookie('',0)});
   }
   if(!user)throw fail(401,'Sign in or try the demo first');
   limit(req,'write',45);
   if(path==='/api/offers'&&method==='POST'){
    let o;try{o=validateOffer(input)}catch(e){throw fail(400,e.message)}
    const created=db.prepare('INSERT INTO offers(user_id,title,type,neighborhood,pickup,description,ingredients,directions,style,author,cups,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id').get(user.id,o.title,o.type,o.neighborhood,o.pickup,o.description,o.ingredients,o.directions,o.style,user.name,o.cups,Date.now());
    return json(res,201,{id:created.id});
   }
   const match=path.match(/^\/api\/offers\/(\d+)(?:\/(favorite|claim|close))?$/);
   if(match){
    const id=Number(match[1]),action=match[2];if(!Number.isSafeInteger(id))throw fail(400,'Invalid ID');
    const o=db.prepare('SELECT * FROM offers WHERE id=?').get(id);if(!o)throw fail(404,'Offer not found');
    if(action==='favorite'&&method==='POST'){
     const old=db.prepare('SELECT 1 FROM favorites WHERE user_id=? AND offer_id=?').get(user.id,id);
     if(old)db.prepare('DELETE FROM favorites WHERE user_id=? AND offer_id=?').run(user.id,id);else db.prepare('INSERT INTO favorites VALUES(?,?)').run(user.id,id);
     return json(res,200,{favorite:!old});
    }
    if(action==='claim'&&method==='POST'){
     if(o.user_id===user.id)throw fail(400,'You cannot request your own offer');
     if(db.prepare('SELECT 1 FROM claims WHERE user_id=? AND offer_id=?').get(user.id,id)){db.prepare('DELETE FROM claims WHERE user_id=? AND offer_id=?').run(user.id,id);return json(res,200,{requested:false})}
     const count=db.prepare('SELECT count(*) AS n FROM claims WHERE offer_id=?').get(id).n;
     if(o.closed||count>=o.cups)throw fail(409,'No cups available');
     db.prepare('INSERT INTO claims VALUES(?,?)').run(user.id,id);return json(res,200,{requested:true});
    }
    if(o.user_id!==user.id||o.sample)throw fail(403,'Only the offer owner can change it');
    if(action==='close'&&method==='POST'){db.prepare('UPDATE offers SET closed=? WHERE id=?').run(o.closed?0:1,id);return json(res,200,{closed:!o.closed})}
    if(!action&&method==='DELETE'){db.prepare('DELETE FROM offers WHERE id=?').run(id);return json(res,200,{deleted:true})}
   }
   throw fail(404,'Not found');
  }catch(e){if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'Unexpected server error'});else res.end();}
 });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const path=process.env.DB_PATH||'v2/data/cofree.sqlite';mkdirSync(dirname(path),{recursive:true});
 const secure=process.env.NODE_ENV==='production';
 if(secure&&!process.env.APP_ORIGIN)throw new Error('APP_ORIGIN must be configured in production');
 const db=openStore(path);const app=createApp(db,{secure,origin:process.env.APP_ORIGIN});
 app.listen(Number(process.env.PORT||8080),process.env.HOST||'127.0.0.1',()=>console.log('CoFree running on port '+app.address().port));
}
