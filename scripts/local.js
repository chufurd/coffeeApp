const path = require("node:path");
const fs = require("node:fs/promises");
const { randomBytes } = require("node:crypto");
const { MongoMemoryServer } = require("mongodb-memory-server-core");
const mongoose = require("mongoose");
async function main() {
  const root=path.join(__dirname,"..",".local");
  await fs.mkdir(path.join(root,"mongodb"),{recursive:true});
  console.log("Starting local MongoDB. The first run downloads the MongoDB binary.");
  const mongo=await MongoMemoryServer.create({instance:{ip:"127.0.0.1",dbPath:path.join(root,"mongodb"),storageEngine:"wiredTiger"}});
  let server,stopping=false;
  async function stop() {
    if(stopping)return;stopping=true;
    if(server)await new Promise(resolve=>server.close(resolve));
    await mongoose.disconnect().catch(()=>{});
    await mongo.stop({doCleanup:false,force:false});
  }
  process.once("SIGINT",()=>stop().catch(console.error));
  process.once("SIGTERM",()=>stop().catch(console.error));
  try {
    Object.assign(process.env,{DB_STRING:mongo.getUri("cofree"),SESSION_SECRET:randomBytes(48).toString("hex"),IMAGE_STORAGE:"local",UPLOAD_DIR:path.join(root,"uploads"),NODE_ENV:"development",HOST:"127.0.0.1",TRUST_PROXY:"0"});
    ({server}=await require("../server").start());
  }catch(err){await stop();throw err;}
}
main().catch(err=>{
  console.error("Local startup failed:",err.message);
  console.error("If MongoDB cannot run on this machine, follow the manual MongoDB setup in README.md.");
  process.exitCode=1;
});
