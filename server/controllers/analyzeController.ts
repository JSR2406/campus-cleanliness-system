import { Request,Response } from 'express';
import { Complaint } from '../models/index.js';
import { categoryHints } from './triage.js';

export const analyzeComplaint=async(req:Request,res:Response)=>{
 const b=req.body||{};
 if(Object.keys(b).some(k=>!['description','location'].includes(k))||typeof b.description!=='string'||!b.description.trim()||b.description.length>1000||typeof b.location!=='string'||!b.location.trim()||b.location.length>160)
   return res.status(422).json({message:'Valid bounded fictional text required'});
 res.json(categoryHints(b.description));
};
export const analyzeHealth=async(req:Request,res:Response)=>{
 // Never turn user-posted arbitrary counts into a safety diagnosis.
 if(Object.keys(req.body||{}).length)return res.status(422).json({message:'Health assessment is unavailable; no posted metrics accepted'});
 try{
   const total=await Complaint.count();
   const completed=await Complaint.count({where:{status:['Completed','Closed']}});
   res.json({source:'local_report_records',total,completed,closedFraction:total?completed/total:null,
     score:null,grade:null,summary:'Administrative record counts only; campus safety and health not assessed.',topRisk:null,recommendation:null});
 }catch{res.status(503).json({message:'Local records unavailable'});}
};
