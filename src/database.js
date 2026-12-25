import * as SQLite from "expo-sqlite";
import * as Crypto from "expo-crypto";

let database;
const FIELDS = {
  equipment:["code","name","area","category","criticality","status","manufacturer","serial_no","notes"],
  work_orders:["number","title","description","equipment_id","priority","status","type","requested_by","assigned_to","planned_date"],
  maintenance_plans:["equipment_id","title","frequency_days","next_due","instructions","active"],
  stock_items:["code","name","unit","quantity","min_quantity","location"]
};
const stamp=()=>new Date().toISOString();
const hex=b=>Array.from(b).map(x=>x.toString(16).padStart(2,"0")).join("");
async function credentials(pin){const salt=hex(await Crypto.getRandomBytesAsync(16));const pin_hash=await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,String(pin)+":"+salt);return{salt,pin_hash};}
async function pinHash(pin,salt){return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,String(pin)+":"+salt);}

export async function initDatabase(){
 if(database)return database;
 database=await SQLite.openDatabaseAsync("prodgmao.db");
 await database.execAsync(`
 PRAGMA journal_mode=WAL;
 PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,username TEXT NOT NULL UNIQUE,full_name TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'TECHNICIEN',pin_hash TEXT NOT NULL,salt TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS equipment(id INTEGER PRIMARY KEY AUTOINCREMENT,code TEXT NOT NULL UNIQUE,name TEXT NOT NULL,area TEXT,category TEXT,criticality TEXT DEFAULT 'Moyenne',status TEXT DEFAULT 'En service',manufacturer TEXT,serial_no TEXT,notes TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS work_orders(id INTEGER PRIMARY KEY AUTOINCREMENT,number TEXT NOT NULL UNIQUE,title TEXT NOT NULL,description TEXT,equipment_id INTEGER,priority TEXT DEFAULT 'Normale',status TEXT DEFAULT 'Demandée',type TEXT DEFAULT 'Corrective',requested_by TEXT,assigned_to TEXT,planned_date TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,FOREIGN KEY(equipment_id) REFERENCES equipment(id) ON DELETE SET NULL);
 CREATE TABLE IF NOT EXISTS maintenance_plans(id INTEGER PRIMARY KEY AUTOINCREMENT,equipment_id INTEGER,title TEXT NOT NULL,frequency_days INTEGER DEFAULT 30,next_due TEXT,instructions TEXT,active INTEGER DEFAULT 1,created_at TEXT NOT NULL,FOREIGN KEY(equipment_id) REFERENCES equipment(id) ON DELETE SET NULL);
 CREATE TABLE IF NOT EXISTS stock_items(id INTEGER PRIMARY KEY AUTOINCREMENT,code TEXT NOT NULL UNIQUE,name TEXT NOT NULL,unit TEXT DEFAULT 'pièce',quantity REAL DEFAULT 0,min_quantity REAL DEFAULT 0,location TEXT,updated_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER,action TEXT NOT NULL,entity TEXT NOT NULL,entity_id INTEGER,created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS app_settings(key TEXT PRIMARY KEY,value TEXT);
 CREATE TABLE IF NOT EXISTS sync_queue(id INTEGER PRIMARY KEY AUTOINCREMENT,entity TEXT NOT NULL,entity_id INTEGER NOT NULL,operation TEXT NOT NULL,payload TEXT NOT NULL,created_at TEXT NOT NULL,synced_at TEXT);
 CREATE INDEX IF NOT EXISTS idx_work_status ON work_orders(status);
 CREATE INDEX IF NOT EXISTS idx_work_equipment ON work_orders(equipment_id);
 CREATE INDEX IF NOT EXISTS idx_plan_due ON maintenance_plans(next_due);
 `);
 const admin=await database.getFirstAsync("SELECT id FROM users WHERE username=?","admin");
 if(!admin){const c=await credentials("1234");await database.runAsync("INSERT INTO users(username,full_name,role,pin_hash,salt,active,created_at) VALUES(?,?,?,?,?,1,?)","admin","Administrateur","ADMINISTRATEUR",c.pin_hash,c.salt,stamp());}
 return database;
}
export async function authenticate(username,pin){const db=await initDatabase();const u=await db.getFirstAsync("SELECT * FROM users WHERE username=? AND active=1",String(username).trim());if(!u)return null;return await pinHash(pin,u.salt)===u.pin_hash?{id:u.id,username:u.username,full_name:u.full_name,role:u.role}:null;}
export async function listRecords(table){const db=await initDatabase();if(table==="work_orders")return db.getAllAsync("SELECT w.*,e.code AS equipment_code,e.name AS equipment_name FROM work_orders w LEFT JOIN equipment e ON e.id=w.equipment_id ORDER BY w.id DESC");if(table==="users")return db.getAllAsync("SELECT id,username,full_name,role,active,created_at FROM users ORDER BY id DESC");if(!FIELDS[table])throw new Error("Module non autorisé");return db.getAllAsync("SELECT * FROM "+table+" ORDER BY id DESC");}
export async function dashboardStats(){const db=await initDatabase();const e=await db.getFirstAsync("SELECT COUNT(*) n FROM equipment");const w=await db.getFirstAsync("SELECT COUNT(*) n FROM work_orders WHERE status NOT IN ('Terminée','Annulée')");const p=await db.getFirstAsync("SELECT COUNT(*) n FROM maintenance_plans WHERE active=1 AND next_due IS NOT NULL AND date(next_due)<date('now')");const s=await db.getFirstAsync("SELECT COUNT(*) n FROM stock_items WHERE quantity<=min_quantity");return{equipment:e.n,open:w.n,late:p.n,low:s.n};}
export async function createRecord(table,data,actorId){
 const db=await initDatabase(),t=stamp();let result;
 if(table==="users"){if(!data.pin||String(data.pin).length<4)throw new Error("Le PIN doit contenir au moins 4 caractères.");const c=await credentials(data.pin);result=await db.runAsync("INSERT INTO users(username,full_name,role,pin_hash,salt,active,created_at) VALUES(?,?,?,?,?,?,?)",data.username,data.full_name,data.role||"TECHNICIEN",c.pin_hash,c.salt,Number(data.active??1),t);}
 else {const fields=FIELDS[table];if(!fields)throw new Error("Module non autorisé");const values=fields.map(k=>data[k]===undefined||data[k]===""?null:data[k]);if(table==="work_orders")values[0]=data.number||("OT-"+Date.now().toString().slice(-8));const created=fields.concat(table==="equipment"||table==="work_orders"?["created_at","updated_at"]:["created_at"]);result=await db.runAsync("INSERT INTO "+table+"("+created.join(",")+") VALUES("+created.map(()=>"?").join(",")+")",...values,...(created.length===fields.length+2?[t,t]:[t]));}
 await db.runAsync("INSERT INTO audit_log(user_id,action,entity,entity_id,created_at) VALUES(?,'CREATE',?,?,?)",actorId||null,table,result.lastInsertRowId,t);return result.lastInsertRowId;
}
export async function updateRecord(table,id,data,actorId){
 const db=await initDatabase(),t=stamp();
 if(table==="users"){if(data.pin){if(String(data.pin).length<4)throw new Error("Le PIN doit contenir au moins 4 caractères.");const c=await credentials(data.pin);await db.runAsync("UPDATE users SET username=?,full_name=?,role=?,active=?,pin_hash=?,salt=? WHERE id=?",data.username,data.full_name,data.role,Number(data.active??1),c.pin_hash,c.salt,id);}else await db.runAsync("UPDATE users SET username=?,full_name=?,role=?,active=? WHERE id=?",data.username,data.full_name,data.role,Number(data.active??1),id);}
 else {const fields=FIELDS[table];if(!fields)throw new Error("Module non autorisé");const vals=fields.map(k=>data[k]===undefined||data[k]===""?null:data[k]);if(table==="maintenance_plans")await db.runAsync("UPDATE "+table+" SET "+fields.map(k=>k+"=?").join(",")+" WHERE id=?",...vals,id);else await db.runAsync("UPDATE "+table+" SET "+fields.map(k=>k+"=?").join(",")+",updated_at=? WHERE id=?",...vals,t,id);}
 await db.runAsync("INSERT INTO audit_log(user_id,action,entity,entity_id,created_at) VALUES(?,'UPDATE',?,?,?)",actorId||null,table,id,t);
}
export async function deleteRecord(table,id,actorId){const db=await initDatabase();if(table==="users"||!FIELDS[table])throw new Error("Suppression non autorisée.");await db.runAsync("DELETE FROM "+table+" WHERE id=?",id);await db.runAsync("INSERT INTO audit_log(user_id,action,entity,entity_id,created_at) VALUES(?,'DELETE',?,?,?)",actorId||null,table,id,stamp());}
export async function getSetting(key){const db=await initDatabase();const r=await db.getFirstAsync("SELECT value FROM app_settings WHERE key=?",key);return r?.value||"";}
export async function setSetting(key,value){const db=await initDatabase();await db.runAsync("INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",key,value);}
