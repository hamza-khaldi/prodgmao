import * as SQLite from "expo-sqlite";
import * as Crypto from "expo-crypto";

let database;
const FIELDS={
 users:["username","full_name","role","active","pin_hash","salt"],
 equipment:["code","name","area","category","criticality","status","manufacturer","serial_no","notes"],
 work_orders:["number","title","description","equipment_id","priority","status","type","requested_by","assigned_to","planned_date"],
 maintenance_plans:["equipment_id","title","frequency_days","next_due","instructions","active"],
 stock_items:["code","name","unit","quantity","min_quantity","location"]
};
const stamp=()=>new Date().toISOString();
const hex=b=>Array.from(b).map(x=>x.toString(16).padStart(2,"0")).join("");
async function credentials(pin){const salt=hex(await Crypto.getRandomBytesAsync(16));return{salt,pin_hash:await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,String(pin)+":"+salt)};}
async function pinHash(pin,salt){return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,String(pin)+":"+salt);}
async function db(){if(!database)await initDatabase();return database;}
async function queueChange(entity,uuid,operation,data){const d=await db();await d.runAsync("INSERT INTO sync_queue(entity,entity_uuid,operation,payload,created_at) VALUES(?,?,?,?,?)",entity,uuid,operation,JSON.stringify(data),stamp());}
async function syncPayload(entity,row){const d=await db(),copy={...row};if(["work_orders","maintenance_plans"].includes(entity)&&row.equipment_id){const e=await d.getFirstAsync("SELECT uuid FROM equipment WHERE id=?",row.equipment_id);copy.equipment_uuid=e?.uuid||null;}return copy;}

export async function initDatabase(){
 if(database)return database;
 database=await SQLite.openDatabaseAsync("prodgmao.db");
 await database.execAsync(`
 PRAGMA journal_mode=WAL;
 PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,uuid TEXT NOT NULL UNIQUE,username TEXT NOT NULL UNIQUE,full_name TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'TECHNICIEN',pin_hash TEXT NOT NULL,salt TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS equipment(id INTEGER PRIMARY KEY AUTOINCREMENT,uuid TEXT NOT NULL UNIQUE,code TEXT NOT NULL UNIQUE,name TEXT NOT NULL,area TEXT,category TEXT,criticality TEXT DEFAULT 'Moyenne',status TEXT DEFAULT 'En service',manufacturer TEXT,serial_no TEXT,notes TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS work_orders(id INTEGER PRIMARY KEY AUTOINCREMENT,uuid TEXT NOT NULL UNIQUE,number TEXT NOT NULL UNIQUE,title TEXT NOT NULL,description TEXT,equipment_id INTEGER,priority TEXT DEFAULT 'Normale',status TEXT DEFAULT 'Demandée',type TEXT DEFAULT 'Corrective',requested_by TEXT,assigned_to TEXT,planned_date TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,FOREIGN KEY(equipment_id) REFERENCES equipment(id) ON DELETE SET NULL);
 CREATE TABLE IF NOT EXISTS maintenance_plans(id INTEGER PRIMARY KEY AUTOINCREMENT,uuid TEXT NOT NULL UNIQUE,equipment_id INTEGER,title TEXT NOT NULL,frequency_days INTEGER DEFAULT 30,next_due TEXT,instructions TEXT,active INTEGER DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,FOREIGN KEY(equipment_id) REFERENCES equipment(id) ON DELETE SET NULL);
 CREATE TABLE IF NOT EXISTS stock_items(id INTEGER PRIMARY KEY AUTOINCREMENT,uuid TEXT NOT NULL UNIQUE,code TEXT NOT NULL UNIQUE,name TEXT NOT NULL,unit TEXT DEFAULT 'pièce',quantity REAL DEFAULT 0,min_quantity REAL DEFAULT 0,location TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER,action TEXT NOT NULL,entity TEXT NOT NULL,entity_id INTEGER,created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS app_settings(key TEXT PRIMARY KEY,value TEXT);
 CREATE TABLE IF NOT EXISTS sync_queue(id INTEGER PRIMARY KEY AUTOINCREMENT,entity TEXT NOT NULL,entity_uuid TEXT NOT NULL,operation TEXT NOT NULL,payload TEXT NOT NULL,created_at TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS idx_work_status ON work_orders(status);
 CREATE INDEX IF NOT EXISTS idx_work_equipment ON work_orders(equipment_id);
 CREATE INDEX IF NOT EXISTS idx_plan_due ON maintenance_plans(next_due);
 `);
 const admin=await database.getFirstAsync("SELECT id FROM users WHERE username=?","admin");
 if(!admin){const salt="prodgmao-initial-admin-salt-v1",pin_hash=await pinHash("1234",salt),t=stamp();await database.runAsync("INSERT INTO users(uuid,username,full_name,role,pin_hash,salt,active,created_at,updated_at) VALUES(?,?,?,?,?,?,1,?,?)","00000000-0000-4000-8000-000000000001","admin","Administrateur","ADMINISTRATEUR",pin_hash,salt,t,t);}
 return database;
}
export async function authenticate(username,pin){const d=await db(),u=await d.getFirstAsync("SELECT * FROM users WHERE username=? AND active=1",String(username).trim());if(!u)return null;return await pinHash(pin,u.salt)===u.pin_hash?{id:u.id,uuid:u.uuid,username:u.username,full_name:u.full_name,role:u.role}:null;}
export async function listRecords(table){const d=await db();if(table==="work_orders")return d.getAllAsync("SELECT w.*,e.code AS equipment_code,e.name AS equipment_name FROM work_orders w LEFT JOIN equipment e ON e.id=w.equipment_id ORDER BY w.id DESC");if(table==="users")return d.getAllAsync("SELECT id,uuid,username,full_name,role,active,created_at,updated_at FROM users ORDER BY id DESC");if(!FIELDS[table])throw new Error("Module non autorisé");return d.getAllAsync("SELECT * FROM "+table+" ORDER BY id DESC");}
export async function dashboardStats(){const d=await db();const e=await d.getFirstAsync("SELECT COUNT(*) n FROM equipment"),w=await d.getFirstAsync("SELECT COUNT(*) n FROM work_orders WHERE status NOT IN ('Terminée','Annulée')"),p=await d.getFirstAsync("SELECT COUNT(*) n FROM maintenance_plans WHERE active=1 AND next_due IS NOT NULL AND date(next_due)<date('now')"),s=await d.getFirstAsync("SELECT COUNT(*) n FROM stock_items WHERE quantity<=min_quantity");return{equipment:e.n,open:w.n,late:p.n,low:s.n};}
export async function createRecord(table,data,actorId){
 const d=await db(),t=stamp(),uuid=Crypto.randomUUID();let result,row;
 if(table==="users"){if(!data.pin||String(data.pin).length<4)throw new Error("Le PIN doit contenir au moins 4 caractères.");const c=await credentials(data.pin);result=await d.runAsync("INSERT INTO users(uuid,username,full_name,role,pin_hash,salt,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)",uuid,data.username,data.full_name,data.role||"TECHNICIEN",c.pin_hash,c.salt,Number(data.active??1),t,t);row=await d.getFirstAsync("SELECT * FROM users WHERE id=?",result.lastInsertRowId);}
 else {const fields=FIELDS[table];if(!fields)throw new Error("Module non autorisé");const values=fields.map(k=>data[k]===undefined||data[k]===""?null:data[k]);if(table==="work_orders")values[0]=data.number||("OT-"+Crypto.randomUUID().slice(0,8).toUpperCase());const cols=["uuid",...fields,"created_at","updated_at"];result=await d.runAsync("INSERT INTO "+table+"("+cols.join(",")+") VALUES("+cols.map(()=>"?").join(",")+")",uuid,...values,t,t);row=await d.getFirstAsync("SELECT * FROM "+table+" WHERE id=?",result.lastInsertRowId);}
 await d.runAsync("INSERT INTO audit_log(user_id,action,entity,entity_id,created_at) VALUES(?,'CREATE',?,?,?)",actorId||null,table,result.lastInsertRowId,t);
 await queueChange(table,uuid,"upsert",await syncPayload(table,row));return result.lastInsertRowId;
}
export async function updateRecord(table,id,data,actorId){
 const d=await db(),t=stamp();let row;
 if(table==="users"){const old=await d.getFirstAsync("SELECT * FROM users WHERE id=?",id);if(!old)throw new Error("Utilisateur introuvable");let c={pin_hash:old.pin_hash,salt:old.salt};if(data.pin){if(String(data.pin).length<4)throw new Error("Le PIN doit contenir au moins 4 caractères.");c=await credentials(data.pin);}await d.runAsync("UPDATE users SET username=?,full_name=?,role=?,active=?,pin_hash=?,salt=?,updated_at=? WHERE id=?",data.username,data.full_name,data.role,Number(data.active??1),c.pin_hash,c.salt,t,id);row=await d.getFirstAsync("SELECT * FROM users WHERE id=?",id);}
 else {const fields=FIELDS[table];if(!fields)throw new Error("Module non autorisé");const vals=fields.map(k=>data[k]===undefined||data[k]===""?null:data[k]);if(table==="maintenance_plans")await d.runAsync("UPDATE "+table+" SET "+fields.map(k=>k+"=?").join(",")+",updated_at=? WHERE id=?",...vals,t,id);else await d.runAsync("UPDATE "+table+" SET "+fields.map(k=>k+"=?").join(",")+",updated_at=? WHERE id=?",...vals,t,id);row=await d.getFirstAsync("SELECT * FROM "+table+" WHERE id=?",id);}
 await d.runAsync("INSERT INTO audit_log(user_id,action,entity,entity_id,created_at) VALUES(?,'UPDATE',?,?,?)",actorId||null,table,id,t);await queueChange(table,row.uuid,"upsert",await syncPayload(table,row));
}
export async function deleteRecord(table,id,actorId){const d=await db();if(table==="users"||!FIELDS[table])throw new Error("Suppression non autorisée.");const row=await d.getFirstAsync("SELECT * FROM "+table+" WHERE id=?",id);if(!row)return;const t=stamp();await queueChange(table,row.uuid,"delete",{uuid:row.uuid,updated_at:t});await d.runAsync("DELETE FROM "+table+" WHERE id=?",id);await d.runAsync("INSERT INTO audit_log(user_id,action,entity,entity_id,created_at) VALUES(?,'DELETE',?,?,?)",actorId||null,table,id,t);}
export async function getSetting(key){const d=await db(),r=await d.getFirstAsync("SELECT value FROM app_settings WHERE key=?",key);return r?.value||"";}
export async function setSetting(key,value){const d=await db();await d.runAsync("INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",key,value);}

export async function syncNow(baseUrl,token){
 const d=await db(),deviceId=await getSetting("device_id")||Crypto.randomUUID();await setSetting("device_id",deviceId);
 const cursor=Number(await getSetting("sync_cursor")||0);
 const pending=await d.getAllAsync("SELECT id,entity,entity_uuid,operation,payload FROM sync_queue ORDER BY id");
 const changes=pending.map(x=>({queueId:x.id,entity:x.entity,uuid:x.entity_uuid,operation:x.operation,data:JSON.parse(x.payload),updated_at:JSON.parse(x.payload).updated_at||stamp()}));
 const response=await fetch(baseUrl.replace(/\/$/,"")+"/api/sync",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({deviceId,cursor,changes})});
 if(!response.ok)throw new Error("Serveur : HTTP "+response.status);
 const result=await response.json();
 for(const id of result.acknowledged||[])await d.runAsync("DELETE FROM sync_queue WHERE id=?",id);
 for(const event of result.events||[])await applyRemoteChange(event);
 if(result.cursor!==undefined)await setSetting("sync_cursor",String(result.cursor));
 return{sent:(result.acknowledged||[]).length,received:(result.events||[]).length};
}
async function applyRemoteChange(event){
 const d=await db(),table=event.entity;if(!FIELDS[table]||!event.uuid)return;
 if(event.operation==="delete"){await d.runAsync("DELETE FROM "+table+" WHERE uuid=?",event.uuid);return;}
 const row={...(event.data||{})};if(["work_orders","maintenance_plans"].includes(table)){if(row.equipment_uuid){const e=await d.getFirstAsync("SELECT id FROM equipment WHERE uuid=?",row.equipment_uuid);row.equipment_id=e?.id??null;}else row.equipment_id=null;}const fields=FIELDS[table],all=["uuid",...fields,"created_at","updated_at"];
 const values=all.map(k=>k==="uuid"?event.uuid:(row[k]??null));
 const updates=all.filter(k=>k!=="uuid").map(k=>k+"=excluded."+k).join(",");
 await d.runAsync("INSERT INTO "+table+"("+all.join(",")+") VALUES("+all.map(()=>"?").join(",")+") ON CONFLICT(uuid) DO UPDATE SET "+updates,...values);
}
