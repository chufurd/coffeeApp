import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
const derive = promisify(scrypt);
export const digest = value => createHash('sha256').update(value).digest('hex');
export const token = () => randomBytes(32).toString('base64url');
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + (await derive(password, salt, 64)).toString('hex');
}
export async function verifyPassword(password, hash) {
  const [salt, key] = hash.split(':');
  const a = await derive(password, salt, 64);
  const b = Buffer.from(key, 'hex');
  return b.length === a.length && timingSafeEqual(a,b);
}
const sample = [
 ['Oat milk cortado','Espresso','Pilsen','Today, 3–5 PM','A little double-shot magic with silky oat milk.','18g espresso\n60ml oat milk','Pull a double shot. Steam oat milk and pour.', 'oat','Mateo',3],
 ['Iced brown sugar latte','Iced','Logan Square','Tomorrow, 10 AM–noon','Homemade brown sugar syrup, chilled espresso and a dash of cinnamon.','Double espresso\nBrown sugar syrup\nIce\nMilk','Stir espresso with syrup. Pour over ice and add milk.', 'iced','Luna',2],
 ['Café de olla','Brewed','Little Village','Today, 4–6 PM','Slow-brewed Mexican coffee with cinnamon and piloncillo.','Ground coffee\nCinnamon stick\nPiloncillo\nWater','Simmer cinnamon and piloncillo. Add coffee, steep and strain.', 'olla','Sofía',4],
 ['Honey cinnamon cappuccino','Espresso','Bridgeport','Tomorrow, 9–11 AM','A cozy cappuccino with local honey and cinnamon.','Espresso\nMilk\nHoney\nCinnamon','Steam milk; add honey and espresso, finish with cinnamon.', 'cap','Alex',2],
 ['Cold brew with orange','Iced','Hyde Park','Saturday, 11 AM–1 PM','Slow-steeped cold brew with a fresh orange twist.','Cold brew\nOrange peel\nIce','Add cold brew to ice. Express the orange peel over the glass.', 'cold','Jamie',3],
 ['Maple chai latte','Tea','Pilsen','Sunday, 1–3 PM','Spiced chai with maple syrup and foamy milk.','Chai concentrate\nMilk\nMaple syrup','Warm chai and milk, whisk, sweeten to taste.', 'chai','Sam',2]
];
export const TYPES = ['Espresso','Iced','Brewed','Tea','Other'];
export function openStore(path = ':memory:') {
 const db = new DatabaseSync(path);
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE, password TEXT, guest INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS offers(id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, type TEXT NOT NULL, neighborhood TEXT NOT NULL, pickup TEXT NOT NULL, description TEXT NOT NULL, ingredients TEXT NOT NULL, directions TEXT NOT NULL, style TEXT NOT NULL, author TEXT NOT NULL, cups INTEGER NOT NULL CHECK(cups BETWEEN 1 AND 12), sample INTEGER NOT NULL DEFAULT 0, closed INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS favorites(user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, offer_id INTEGER REFERENCES offers(id) ON DELETE CASCADE, PRIMARY KEY(user_id,offer_id));
 CREATE TABLE IF NOT EXISTS claims(user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, offer_id INTEGER REFERENCES offers(id) ON DELETE CASCADE, PRIMARY KEY(user_id,offer_id));`);
 if (!db.prepare('SELECT 1 FROM offers WHERE sample=1 LIMIT 1').get()) {
  const insert=db.prepare('INSERT INTO offers(title,type,neighborhood,pickup,description,ingredients,directions,style,author,cups,sample,created) VALUES(?,?,?,?,?,?,?,?,?,?,1,?)');
  sample.forEach((s,i)=>insert.run(...s, Date.now()-i*1000));
 }
 return db;
}
export function publicUser(u) {return u ? {id:u.id,name:u.name,guest:!!u.guest} : null}
export function listOffers(db,user) {
 return db.prepare(`SELECT o.*, (SELECT count(*) FROM claims c WHERE c.offer_id=o.id) AS claimed,
 EXISTS(SELECT 1 FROM favorites f WHERE f.offer_id=o.id AND f.user_id=?) AS favorite,
 EXISTS(SELECT 1 FROM claims c WHERE c.offer_id=o.id AND c.user_id=?) AS requested
 FROM offers o WHERE o.sample=1 OR o.closed=0 OR o.user_id=? ORDER BY o.created DESC`).all(user?.id??0,user?.id??0,user?.id??0).map(o=>({
  id:o.id,title:o.title,type:o.type,neighborhood:o.neighborhood,pickup:o.pickup,description:o.description,ingredients:o.ingredients,directions:o.directions,style:o.style,author:o.author,cups:o.cups,available:Math.max(0,o.cups-o.claimed),sample:!!o.sample,closed:!!o.closed,favorite:!!o.favorite,requested:!!o.requested,mine:o.user_id===user?.id
 }));
}
export function validateOffer(body) {
 const field=(key,max)=>{const v=body[key];if(typeof v!=='string'||!v.trim()||v.trim().length>max)throw new Error('Invalid '+key);return v.trim()};
 const title=field('title',70),type=field('type',20),neighborhood=field('neighborhood',60),pickup=field('pickup',80),description=field('description',300),ingredients=field('ingredients',1000),directions=field('directions',1400),cups=Number(body.cups);
 if(!TYPES.includes(type)||!Number.isInteger(cups)||cups<1||cups>12)throw new Error('Invalid drink type or cup count');
 return {title,type,neighborhood,pickup,description,ingredients,directions,cups,style:({Espresso:'oat',Iced:'iced',Brewed:'olla',Tea:'chai',Other:'cap'})[type]};
}
