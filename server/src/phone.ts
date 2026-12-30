/** Returns a 10-digit Indian mobile number, or null. */
export function normalizePhone(value:string):string|null{
 if(!/^\+?[0-9 ()-]+$/.test(value.trim()))return null;
 const digits=value.replace(/\D/g,'').replace(/^(?:0091|91|0)(?=\d{10}$)/,'');
 return /^[6-9]\d{9}$/.test(digits)?digits:null;
}
