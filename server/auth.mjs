import {randomBytes,scrypt as derive,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(derive),cost={N:131072,r:8,p:1,maxmem:256*1024*1024};
export const digest=value=>createHash('sha256').update(value).digest('hex');
export const randomToken=()=>randomBytes(32).toString('hex');
export function emailAddress(value){
 if(typeof value!=='string'||value.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(value.trim()))throw new Error('Enter a valid administrator email.');
 return value.trim().toLowerCase();
}
export async function hashPassword(password){
 if(typeof password!=='string'||password.length<16||password.length>256)throw new Error('Use a password of 16–256 characters.');
 const salt=randomBytes(16).toString('hex'),key=await scrypt(password,salt,64,cost);
 return `scrypt$131072$8$1$${salt}$${key.toString('hex')}`;
}
export async function verifyPassword(password,encoded){
 if(typeof password!=='string'||password.length>256)return false;
 const parts=(encoded||'').split('$'),salt=parts[4]||'0'.repeat(32),stored=parts[5]||'0'.repeat(128);
 const actual=await scrypt(password,salt,64,cost),expected=Buffer.from(stored,'hex');
 return parts.length===6&&expected.length===actual.length&&timingSafeEqual(actual,expected);
}
export async function createAdmin(db,email,password,{reset=false}={}){
 email=emailAddress(email);const hash=await hashPassword(password);
 if(reset){if(!db.prepare('SELECT id FROM admin').get())throw Error('Create the initial account first.');db.prepare('UPDATE admin SET email=?,password=? WHERE id=1').run(email,hash);db.exec('DELETE FROM sessions');}
 else db.prepare('INSERT INTO admin(id,email,password) VALUES(1,?,?)').run(email,hash);
}
