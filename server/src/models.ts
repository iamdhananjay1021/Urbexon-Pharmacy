import mongoose from 'mongoose';
const {Schema}=mongoose;
const adminEventSchema=new Schema({actor:{type:Schema.Types.ObjectId,required:true},actorName:{type:String,required:true},action:{type:String,required:true},reason:{type:String,required:true},before:{type:String,required:true},after:{type:String,required:true},at:{type:Date,required:true}},{_id:true});
const userSchema=new Schema({name:{type:String,required:true},email:{type:String,required:true,unique:true},passwordHash:{type:String,required:true},googleSub:{type:String,unique:true,sparse:true},role:{type:String,enum:['owner','superadmin'],default:'owner',index:true},disabledAt:{type:Date,default:null},disableReason:{type:String,default:''},welcomedAt:{type:Date,default:null},revision:{type:Number,default:0},adminEvents:{type:[adminEventSchema],default:[]}},{timestamps:true});
const sessionSchema=new Schema({tokenHash:{type:String,unique:true,required:true},userId:{type:Schema.Types.ObjectId,required:true,index:true},userRevision:{type:Number,default:0},expiresAt:{type:Date,required:true}},{timestamps:true});
sessionSchema.index({expiresAt:1},{expireAfterSeconds:0});
const storeSchema=new Schema({owner:{type:Schema.Types.ObjectId,required:true,index:true},slug:{type:String,required:true,unique:true},slot:{type:Number,min:0,max:19},moderation:{type:String,enum:['active','suspended'],default:'active',index:true},moderationReason:{type:String,default:''},review:{type:String,enum:['pending','reviewed','needs_changes'],default:'pending',index:true},reviewReason:{type:String,default:''},adminEvents:{type:[adminEventSchema],default:[]},profile:{type:Schema.Types.Mixed,required:true},claimedDomain:{type:String},customDomain:{type:Schema.Types.Mixed},features:{type:Schema.Types.Mixed},grant:{type:Schema.Types.Mixed},billingDetails:{type:Schema.Types.Mixed},extras:{type:Schema.Types.Mixed},stock:{type:[Schema.Types.Mixed],default:[]},stockUpdatedAt:{type:Date,default:null},published:{type:Schema.Types.Mixed,default:null},publishedAt:{type:Date,default:null},version:{type:Number,default:0}},{timestamps:true,minimize:false});
storeSchema.index({owner:1,slot:1},{unique:true,partialFilterExpression:{slot:{$exists:true}}});
// Set only after DNS ownership is proven, so a pending request cannot block the real owner.
storeSchema.index({claimedDomain:1},{unique:true,partialFilterExpression:{claimedDomain:{$type:'string'}}});
export const User=mongoose.model('User',userSchema);
export const Session=mongoose.model('Session',sessionSchema);
export const Store=mongoose.model('Store',storeSchema);
const billingSchema=new Schema({storeId:{type:Schema.Types.ObjectId,required:true,unique:true},owner:{type:Schema.Types.ObjectId,required:true,index:true},tier:{type:String,enum:['starter','pro','premium',null],default:null},plan:{type:String,enum:['monthly','annual'],required:true},planId:{type:String,required:true},amount:{type:Number,default:null},pendingTier:{type:String,enum:['starter','pro','premium',null],default:null},pendingPlan:{type:String,enum:['monthly','annual',null],default:null},pendingPlanId:{type:String,default:null},pendingAmount:{type:Number,default:null},pendingPlanEffectiveAt:{type:Date,default:null},attempt:{type:String,required:true,unique:true},providerId:{type:String,unique:true,sparse:true},status:{type:String,required:true},checkoutUrl:{type:String,default:null},paidUntil:{type:Date,default:null},paidCount:{type:Number,default:0},creditedCount:{type:Number,default:0},cancelRequested:{type:Boolean,default:false},paymentMethod:{type:String,default:null},testMode:{type:Boolean,default:null},revision:{type:Number,default:0}},{timestamps:true});
export const Billing=mongoose.model('Billing',billingSchema);
const auditSchema=new Schema({storeId:{type:Schema.Types.ObjectId,required:true,index:true},providerId:{type:String,required:true},event:{type:String,required:true},eventId:{type:String,required:true,unique:true},status:{type:String,required:true},paidUntil:{type:Date,default:null},outcome:{type:String,enum:['processed','failed'],default:'processed'},error:{type:String,default:''}},{timestamps:true});
export const BillingAudit=mongoose.model('BillingAudit',auditSchema);
// A tax record: written once per paid cycle and never changed.
const invoiceSchema=new Schema({number:{type:String,required:true,unique:true},fy:{type:String,required:true},seq:{type:Number,required:true},storeId:{type:Schema.Types.ObjectId,required:true},providerId:{type:String,required:true},cycle:{type:Number,required:true},issuedAt:{type:Date,required:true},emailedAt:{type:Date,default:null},data:{type:Schema.Types.Mixed,required:true}},{timestamps:true});
invoiceSchema.index({fy:1,seq:1},{unique:true});
invoiceSchema.index({providerId:1,cycle:1},{unique:true});
invoiceSchema.index({storeId:1,issuedAt:-1});
export const Invoice=mongoose.model('Invoice',invoiceSchema);
const passwordResetSchema=new Schema({userId:{type:Schema.Types.ObjectId,required:true,index:true},tokenHash:{type:String,required:true,unique:true},expiresAt:{type:Date,required:true},usedAt:{type:Date,default:null}},{timestamps:true});
passwordResetSchema.index({expiresAt:1},{expireAfterSeconds:0});
export const PasswordReset=mongoose.model('PasswordReset',passwordResetSchema);
const emailOtpSchema=new Schema({email:{type:String,required:true,unique:true},name:{type:String,required:true},passwordHash:{type:String,required:true},codeHash:{type:String,required:true},attempts:{type:Number,default:0},expiresAt:{type:Date,required:true}},{timestamps:true});
emailOtpSchema.index({expiresAt:1},{expireAfterSeconds:0});
export const EmailOtp=mongoose.model('EmailOtp',emailOtpSchema);
const reminderLogSchema=new Schema({storeId:{type:Schema.Types.ObjectId,required:true},kind:{type:String,enum:['expiring','stale_stock'],required:true},sentAt:{type:Date,required:true}},{timestamps:true});
reminderLogSchema.index({storeId:1,kind:1},{unique:true});
export const ReminderLog=mongoose.model('ReminderLog',reminderLogSchema);
// One document holds the price and features of every website plan.
const planSettingsSchema=new Schema({_id:{type:String,required:true},name:{type:String,default:'Plans and pricing'},revision:{type:Number,required:true},tiers:{type:Schema.Types.Mixed,required:true},adminEvents:{type:[adminEventSchema],default:[]}},{timestamps:true});
export const PlanSettings=mongoose.model('PlanSettings',planSettingsSchema);
// Razorpay plan amounts are immutable, so every price needs its own gateway plan.
const gatewayPlanSchema=new Schema({keyId:{type:String,required:true},tier:{type:String,required:true},cycle:{type:String,required:true},amount:{type:Number,required:true},planId:{type:String,required:true}},{timestamps:true});
gatewayPlanSchema.index({keyId:1,tier:1,cycle:1,amount:1},{unique:true});
export const GatewayPlan=mongoose.model('GatewayPlan',gatewayPlanSchema);
const callbackSchema=new Schema({name:{type:String,default:''},phone:{type:String,required:true},status:{type:String,enum:['new','contacted'],default:'new'},requestedAt:{type:Date,required:true},handledBy:{type:String,default:''},handledAt:{type:Date,default:null}},{timestamps:true});
callbackSchema.index({phone:1},{unique:true,partialFilterExpression:{status:'new'}});
callbackSchema.index({status:1,requestedAt:-1});
export const Callback=mongoose.model('Callback',callbackSchema);
// Daily counters only: no visitor identity is stored.
const visitSchema=new Schema({storeId:{type:Schema.Types.ObjectId,required:true},day:{type:String,required:true},views:Number,qrScans:Number,calls:Number,whatsapp:Number,directions:Number,medicineViews:Number,medicines:{type:Schema.Types.Mixed},expireAt:{type:Date,required:true}});
visitSchema.index({storeId:1,day:1},{unique:true});
visitSchema.index({expireAt:1},{expireAfterSeconds:0});
export const Visit=mongoose.model('Visit',visitSchema);
const stockAlertSchema=new Schema({storeId:{type:Schema.Types.ObjectId,required:true},medicineId:{type:String,required:true},medicine:{type:String,required:true},name:{type:String,default:''},phone:{type:String,required:true},status:{type:String,enum:['new','informed'],default:'new'},expireAt:{type:Date,required:true}},{timestamps:true});
stockAlertSchema.index({storeId:1,medicineId:1,phone:1},{unique:true,partialFilterExpression:{status:'new'}});
stockAlertSchema.index({storeId:1,status:-1,createdAt:-1});
stockAlertSchema.index({expireAt:1},{expireAfterSeconds:0});
export const StockAlert=mongoose.model('StockAlert',stockAlertSchema);
