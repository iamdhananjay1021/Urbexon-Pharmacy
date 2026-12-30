import {PlanSettings} from './models.js';
import {defaultTiers,tierIds,tierNames,describeChange,type TierSettings} from './plans-core.js';

const fail=(status:number,message:string)=>Object.assign(new Error(message),{status});
const settingsId='plans';

export async function getPlanSettings():Promise<{revision:number;tiers:TierSettings;updatedAt:Date|null}>{
 const s=await PlanSettings.findById(settingsId).select('revision tiers updatedAt').lean();
 const saved=s?.tiers as Partial<TierSettings>|undefined;
 // Merged per plan so settings saved before a feature existed still get its default.
 const tiers=Object.fromEntries(tierIds.map(id=>[id,{...defaultTiers[id],...saved?.[id]}])) as TierSettings;
 return {revision:s?.revision??0,tiers,updatedAt:s?.updatedAt??null};
}
export async function publicTiers(){
 const {tiers}=await getPlanSettings();
 return tierIds.map(id=>({id,name:tierNames[id],...tiers[id]}));
}
export async function savePlanSettings(revision:number,tiers:TierSettings,reason:string,actor:{_id:unknown;name:string}){
 const current=await getPlanSettings();
 const conflict=()=>fail(409,'Plans were changed by someone else. Refresh before saving.');
 if(current.revision!==revision)throw conflict();
 const diff=describeChange(current.tiers,tiers);
 if(!diff.changed)throw fail(409,'No plan was changed.');
 const event={actor:actor._id,actorName:actor.name,action:'plan_prices_updated',reason,before:diff.before,after:diff.after,at:new Date()};
 if(revision===0){
  try{await PlanSettings.create({_id:settingsId,revision:1,tiers,adminEvents:[event]})}
  catch(e:any){if(e?.code===11000)throw conflict();throw e}
 }else{
  const r=await PlanSettings.updateOne({_id:settingsId,revision},{$set:{tiers},$inc:{revision:1},$push:{adminEvents:{$each:[event],$slice:-500}}});
  if(!r.modifiedCount)throw conflict();
 }
 return getPlanSettings();
}
