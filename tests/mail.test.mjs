import test from 'node:test';import assert from 'node:assert/strict';
import {welcomeMail,resetMail,passwordChangedMail,greetingName,escapeHtml} from '../server/src/mail-core.ts';
const brand={origin:'https://pharmacy.example',company:'Example LLP',supportEmail:'help@example.test',supportPhone:'',address:''};
test('every email carries the logo, the company and the support address',()=>{
 for(const m of [welcomeMail(brand,'Asha'),resetMail(brand,'Asha','https://pharmacy.example/?reset=abc',30),passwordChangedMail(brand,'Asha')]){
  assert.match(m.html,/https:\/\/pharmacy\.example\/brand\/logo\.png/);assert.match(m.html,/Managed by Example LLP/);assert.match(m.html,/help@example\.test/);assert.match(m.text,/Hello Asha/);
 }
});
test('the reset email has the link and how long it lasts',()=>{const m=resetMail(brand,'Asha','https://pharmacy.example/?reset=abc',30);assert.match(m.text,/\?reset=abc/);assert.match(m.text,/30 minutes/)});
test('a name cannot smuggle markup or a link into an email',()=>{
 assert.equal(greetingName('Win money at http://bad.test'),'there');assert.equal(greetingName('claim.prize.com'),'there');assert.equal(greetingName('<b>x</b>'),'there');assert.equal(greetingName('R. K. Sharma'),'R. K. Sharma');
 assert.equal(escapeHtml('<a b="c">&'),'&lt;a b=&quot;c&quot;&gt;&amp;');
});
