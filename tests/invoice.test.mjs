import test from 'node:test';
import assert from 'node:assert/strict';
import {amountInWords,fiscalYear,gstinPattern,invoiceNumber,placeOfSupply,taxSplit} from '../server/src/invoice-core.ts';

test('financial year changes on 1 April, Indian time',()=>{
 assert.equal(fiscalYear(new Date('2027-03-31T18:29:59Z')),'26-27');
 assert.equal(fiscalYear(new Date('2027-03-31T18:30:00Z')),'27-28');
});
test('invoice numbers fit the 16 character GST limit',()=>{assert.equal(invoiceNumber('26-27',1),'URB/26-27/000001');assert.ok(invoiceNumber('26-27',999999).length<=16)});
test('GST parts always add back to the price, with equal CGST and SGST',()=>{
 for(const total of [1,99,49900,99900,199900,399900,1499900,100001]){
  const a=taxSplit(total,18,true),b=taxSplit(total,18,false);
  assert.equal(a.cgst,a.sgst);assert.equal(a.taxable+a.cgst+a.sgst,total);assert.equal(b.taxable+b.igst,total);
 }
 assert.deepEqual(taxSplit(99900,18,false),{taxable:84661,cgst:0,sgst:0,igst:15239});
 assert.deepEqual(taxSplit(99900,0,true),{taxable:99900,cgst:0,sgst:0,igst:0});
});
test('place of supply: GSTIN, then chosen state, then address, then seller',()=>{
 assert.equal(placeOfSupply({gstin:'27ABCDE1234F1Z5',state:'09'},'09'),'27');
 assert.equal(placeOfSupply({state:'10',address:'Lucknow, Uttar Pradesh'},'09'),'10');
 assert.equal(placeOfSupply({address:'MG Road, Pune, maharashtra 411001'},'09'),'27');
 assert.equal(placeOfSupply({address:'Main Market'},'09'),'09');
});
test('GSTIN format and amount in words',()=>{
 assert.ok(gstinPattern.test('09ABCDE1234F1Z5'));assert.ok(!gstinPattern.test('09ABCDE1234F1X5'));
 assert.equal(amountInWords(99900),'Rupees Nine Hundred Ninety Nine Only');
 assert.equal(amountInWords(1499900),'Rupees Fourteen Thousand Nine Hundred Ninety Nine Only');
 assert.equal(amountInWords(10000050),'Rupees One Lakh and Fifty Paise Only');
});
