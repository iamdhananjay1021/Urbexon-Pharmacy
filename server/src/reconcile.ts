import 'dotenv/config';
import mongoose from 'mongoose';
import {assertBillingConfig,reconcileSubscription} from './billing.js';
const [providerId,attempt]=process.argv.slice(2);
if(!providerId||!/^sub_[A-Za-z0-9]+$/.test(providerId)||!attempt||!/^[0-9a-f-]{36}$/i.test(attempt)){
 console.error('Usage: npm run billing:reconcile -w server -- sub_ID ATTEMPT_UUID');process.exit(1)
}
try{
 assertBillingConfig();
 await mongoose.connect(process.env.MONGODB_URI??'mongodb://127.0.0.1:27017/urbexon_pharmacy');
 const b=await reconcileSubscription(providerId,attempt);
 if(!b){console.error('No matching current subscription found. Review provider dashboard and billing record.');process.exitCode=1}
 else console.log('Reconciled:',b.status,'paid until:',b.paidUntil??'not yet paid');
}catch{console.error('Reconciliation failed. Review gateway and database configuration; do not create a duplicate subscription.');process.exitCode=1}
finally{await mongoose.disconnect()}
