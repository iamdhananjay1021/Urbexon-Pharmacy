// Pure GST invoice rules. No local imports, so the Node test runner can load it directly.
export const gstinPattern=/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const states:Record<string,string>={'01':'Jammu and Kashmir','02':'Himachal Pradesh','03':'Punjab','04':'Chandigarh','05':'Uttarakhand','06':'Haryana','07':'Delhi','08':'Rajasthan','09':'Uttar Pradesh','10':'Bihar','11':'Sikkim','12':'Arunachal Pradesh','13':'Nagaland','14':'Manipur','15':'Mizoram','16':'Tripura','17':'Meghalaya','18':'Assam','19':'West Bengal','20':'Jharkhand','21':'Odisha','22':'Chhattisgarh','23':'Madhya Pradesh','24':'Gujarat','26':'Dadra and Nagar Haveli and Daman and Diu','27':'Maharashtra','29':'Karnataka','30':'Goa','31':'Lakshadweep','32':'Kerala','33':'Tamil Nadu','34':'Puducherry','35':'Andaman and Nicobar Islands','36':'Telangana','37':'Andhra Pradesh','38':'Ladakh'};
/** Indian financial year, April to March, in Indian time: 26-27. */
export function fiscalYear(at:Date){
 const d=new Date(at.getTime()+330*60_000),start=d.getUTCMonth()>=3?d.getUTCFullYear():d.getUTCFullYear()-1;
 return String(start%100).padStart(2,'0')+'-'+String((start+1)%100).padStart(2,'0');
}
/** GST allows 16 characters and needs an unbroken series per financial year. */
export const invoiceNumber=(fy:string,seq:number,test=false)=>(test?'TST/':'URB/')+fy+'/'+String(seq).padStart(6,'0');
const stateIn=(address:string)=>Object.keys(states).find(code=>new RegExp('\\b'+states[code]+'\\b','i').test(address));
/** The buyer's GSTIN wins, then the chosen state, then the address; an unknown buyer is taxed where the seller is. */
export function placeOfSupply(buyer:{gstin?:string;state?:string;address?:string},supplierState:string){
 const fromGstin=buyer.gstin?.slice(0,2);
 if(fromGstin&&states[fromGstin])return fromGstin;
 if(buyer.state&&states[buyer.state])return buyer.state;
 return stateIn(buyer.address??'')??supplierState;
}
/** The charged price already includes GST. CGST and SGST are always equal. */
export function taxSplit(total:number,percent:number,sameState:boolean){
 if(percent<=0)return {taxable:total,cgst:0,sgst:0,igst:0};
 const taxable=Math.round(total/(1+percent/100));
 if(!sameState)return {taxable,cgst:0,sgst:0,igst:total-taxable};
 const half=Math.round((total-taxable)/2);
 return {taxable:total-2*half,cgst:half,sgst:half,igst:0};
}
const ones=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
const tens=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
function words(n:number):string{
 if(n<20)return ones[n]??'';
 if(n<100)return (tens[Math.floor(n/10)]+' '+ones[n%10]).trim();
 for(const [size,name] of [[10000000,'Crore'],[100000,'Lakh'],[1000,'Thousand'],[100,'Hundred']] as const)
  if(n>=size)return (words(Math.floor(n/size))+' '+name+' '+words(n%size)).trim();
 return '';
}
export function amountInWords(paise:number){
 const rupees=Math.floor(paise/100),rest=paise%100;
 return 'Rupees '+(words(rupees)||'Zero')+(rest?' and '+words(rest)+' Paise':'')+' Only';
}
