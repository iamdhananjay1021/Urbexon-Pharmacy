export type Timing={openTime:string;closeTime:string;closedDays:number[];closedUntil:string;closedNote:string};
export type OpenStatus={open:boolean;label:string;note:string}|null;
const dayNames={en:['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],hi:['रविवार','सोमवार','मंगलवार','बुधवार','गुरुवार','शुक्रवार','शनिवार']};
const minutes=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));
export const clock=(t:string)=>{const h=Number(t.slice(0,2));return `${h%12||12}:${t.slice(3)} ${h<12?'AM':'PM'}`};
/** Always judged on India time, whatever the visitor's phone is set to. */
export function openStatus(t:Timing|null|undefined,now=new Date(),lang:'en'|'hi'='en'):OpenStatus{
 if(!t)return null;
 const ist=new Date(now.getTime()+330*60_000),today=ist.toISOString().slice(0,10),day=ist.getUTCDay(),m=ist.getUTCHours()*60+ist.getUTCMinutes();
 const hi=lang==='hi',closed=(label:string,note=''):OpenStatus=>({open:false,label,note});
 if(t.closedUntil&&today<=t.closedUntil){
  const date=new Intl.DateTimeFormat(hi?'hi-IN':'en-IN',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(t.closedUntil+'T00:00:00Z'));
  return closed(today===t.closedUntil?(hi?'आज बंद है':'Closed today'):(hi?`${date} तक बंद`:`Closed till ${date}`),t.closedNote);
 }
 if(!t.openTime||!t.closeTime)return null;
 const from=minutes(t.openTime),to=minutes(t.closeTime),offDay=(d:number)=>t.closedDays.includes((d+7)%7);
 if(from===to)return offDay(day)?closed(hi?'आज बंद है':'Closed today'):{open:true,label:hi?'24 घंटे खुला':'Open 24 hours',note:''};
 const overnight=to<from;
 // A night shift that started yesterday is still running after midnight.
 const open=overnight?(m>=from&&!offDay(day))||(m<to&&!offDay(day-1)):!offDay(day)&&m>=from&&m<to;
 if(open)return {open:true,label:hi?'अभी खुला है':'Open now',note:hi?`${clock(t.closeTime)} तक`:`till ${clock(t.closeTime)}`};
 for(let ahead=0;ahead<8;ahead++){
  if(offDay(day+ahead)||(ahead===0&&m>=from))continue;
  const when=ahead===0?(hi?'आज':'today'):ahead===1?(hi?'कल':'tomorrow'):dayNames[lang][(day+ahead)%7]!;
  return closed(hi?'अभी बंद है':'Closed now',hi?`${when} ${clock(t.openTime)} बजे खुलेगा`:`opens ${when} ${clock(t.openTime)}`);
 }
 return closed(hi?'बंद है':'Closed');
}
