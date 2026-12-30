import type {Request,Response} from 'express';
import {z} from 'zod';
import {Callback} from './models.js';
import {normalizePhone} from './phone.js';

const input=z.object({name:z.string().trim().max(100).optional().default(''),phone:z.string().max(30)}).strict();
export async function requestCallback(req:Request,res:Response){
 const {name,phone:raw}=input.parse(req.body),phone=normalizePhone(raw);
 if(!phone)throw Object.assign(new Error('Enter a valid 10-digit mobile number.'),{status:422});
 // One open request per number, so repeat submissions do not flood the list.
 await Callback.updateOne({phone,status:'new'},{$set:{requestedAt:new Date(),...(name?{name}:{})},$setOnInsert:{phone,status:'new',...(name?{}:{name:''})}},{upsert:true});
 res.status(201).json({ok:true});
}
