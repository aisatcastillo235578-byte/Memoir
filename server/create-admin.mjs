import {createInterface} from 'node:readline/promises';
import {openStore} from './store.mjs';
import {createAdmin} from './auth.mjs';

function secret(prompt){
 if(!process.stdin.isTTY)throw Error('Run this command in an interactive terminal. Passwords are never accepted as command arguments.');
 process.stdout.write(prompt);process.stdin.setRawMode(true);process.stdin.resume();
 return new Promise((resolve,reject)=>{let value='';const done=(error)=>{process.stdin.off('data',input);process.stdin.setRawMode(false);process.stdin.pause();process.stdout.write('\n');error?reject(error):resolve(value);};
  const input=buffer=>{for(const ch of buffer.toString('utf8')){if(ch==='\u0003'){done(Error('Cancelled.'));return;}if(ch==='\r'||ch==='\n'){done();return;}if(ch==='\u007f'||ch==='\b')value=value.slice(0,-1);else if(ch>=' ')value+=ch;}};process.stdin.on('data',input);
 });
}
let store;
try{
 const rl=createInterface({input:process.stdin,output:process.stdout});const email=await rl.question('Administrator email: ');rl.close();
 const password=await secret('Password (16+ characters; hidden): '),confirmation=await secret('Confirm password (hidden): ');
 if(password!==confirmation)throw Error('Passwords do not match.');
 store=openStore();await createAdmin(store.db,email,password,{reset:process.argv.includes('--reset-password')});console.log('Administrator saved. Existing sessions were revoked if resetting.');
}catch(error){console.error(error.message.includes('UNIQUE')?'An administrator already exists. Use --reset-password for local recovery.':error.message);process.exitCode=1;}finally{store?.close();}
