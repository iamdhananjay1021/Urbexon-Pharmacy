import 'dotenv/config';
import mongoose from 'mongoose';
import {User} from './models.js';
import {hashPassword} from './security.js';
const email=(process.env.ADMIN_EMAIL??'').trim().toLowerCase(),name=(process.env.ADMIN_NAME??'Urbexon Administrator').trim(),password=process.env.ADMIN_PASSWORD??'';
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!name||name.length>100||password.length<16||password.length>128)throw new Error('Set ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD (16–128 characters) in server/.env temporarily.');
try{
 await mongoose.connect(process.env.MONGODB_URI??'mongodb://127.0.0.1:27017/urbexon_pharmacy');
 await User.init();
 const existing=await User.findOne({email}).select('role').lean();
 if(existing){if(existing.role==='superadmin')console.log('Super-admin already exists. No password or permission was changed.');else{console.error('An owner already has that email. Choose a separate admin email. Existing owners are never promoted.');process.exitCode=1}}
 else{await User.create({email,name,passwordHash:await hashPassword(password),role:'superadmin'});console.log('Super-admin created. Remove ADMIN_PASSWORD from server/.env now.')}
}catch(e){console.error('Admin creation failed. Confirm MongoDB and use a unique admin email.');process.exitCode=1}
finally{await mongoose.disconnect()}
