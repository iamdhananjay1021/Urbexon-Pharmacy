import {emptyStock,type Stock} from './types';
export function parseCsv(text:string):Stock[]{
 const grid:string[][]=[];let row:string[]=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++}else quoted=!quoted}else if(c===','&&!quoted){row.push(field);field=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(v=>v.trim()))grid.push(row);row=[];field=''}else field+=c}
 if(quoted)throw new Error('Unclosed quotation mark in CSV.');
 row.push(field);if(row.some(v=>v.trim()))grid.push(row);
 const h=grid.shift()?.map(v=>v.replace(/^\uFEFF/,'').trim().toLowerCase())??[];
 if(!h.includes('medicine')||!h.includes('quantity'))throw new Error('CSV requires medicine and quantity columns.');
 if(grid.length>2000)throw new Error('Maximum 2,000 stock rows.');
 return grid.map((r,i)=>{const val=(key:string)=>r[h.indexOf(key)]?.trim()??'';const qty=Number(val('quantity'));if(!val('medicine')||!val('quantity')||!Number.isInteger(qty)||qty<0||qty>1000000)throw new Error('Invalid medicine or quantity on row '+(i+2));const price=(key:string)=>{const value=val(key);if(!value)return null;const n=Number(value);if(!Number.isFinite(n)||n<0||n>1000000)throw new Error('Invalid price on row '+(i+2));return n};return {...emptyStock(),medicine:val('medicine'),manufacturer:val('manufacturer'),generic:val('generic'),quantity:qty,purchasePrice:price('purchaseprice'),salePrice:price('saleprice')}})
}
