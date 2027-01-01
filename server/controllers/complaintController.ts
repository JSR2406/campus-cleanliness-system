import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { Complaint, User, Assignment, Feedback } from '../models/index.js';
import { sequelize } from '../config/database.js';
import { categoryHints, CATEGORIES, REGIONS } from './triage.js';

const id=(x:unknown)=>((typeof x==='string'||typeof x==='number')&&/^[1-9]\d{0,9}$/.test(String(x)))?Number(x):null;
const text=(x:unknown,max:number):x is string=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
const fields=(body:Record<string,unknown>,allowed:string[])=>Object.keys(body).every(k=>allowed.includes(k));
const noReport=(res:Response)=>res.status(404).json({message:'Report not found'});
const unavailable=(res:Response)=>res.status(503).json({message:'Reporting service unavailable'});
const project=(c:any)=>{
 const obj=typeof c?.toJSON==='function'?c.toJSON():c;
 const {user_id,...rest}=obj;
 // Do not expose old generated external thumbnails or unsupported AI scores as record evidence.
 return {...rest,image_url:null,ai_urgency_score:null,ai_suggested_action:null,is_safety_hazard:null,
   priority:'UNASSESSED',data_source:'local_reviewer_record',completion_evidence:'staff_reported_not_independently_verified'};
};
export const createComplaint=async(req:AuthRequest,res:Response)=>{
 const b=req.body||{}, {description,location}=b;
 if(!fields(b,['description','location','region','category','is_sos'])||!text(description,1000)||!text(location,160)||
    (b.region!==undefined&&!REGIONS.includes(b.region))||(b.category!==undefined&&!CATEGORIES.includes(b.category))||
    (b.is_sos!==undefined&&typeof b.is_sos!=='boolean'&&!['true','false'].includes(b.is_sos)))return res.status(422).json({message:'Invalid report fields; no AI scores, photos or external identity fields accepted'});
 try{
  const hint=categoryHints(description);
  const report=await Complaint.create({user_id:req.user!.id,description:description.trim(),location:location.trim(),region:b.region??'General',
   category:b.category??hint.category,is_sos:b.is_sos===true||b.is_sos==='true',priority:'UNASSESSED',status:'Pending',image_url:null,is_safety_hazard:null,
   ai_urgency_score:null,ai_suggested_action:null});
  res.status(201).json(project(report));
 }catch{unavailable(res);}
};
const assignmentInclude={model:Assignment,include:[{model:User,as:'staff',attributes:['id','name']}]};
export const getMyComplaints=async(req:AuthRequest,res:Response)=>{
 try{res.json((await Complaint.findAll({where:{user_id:req.user!.id},include:[assignmentInclude,{model:Feedback,attributes:['rating','comment']}],order:[['created_at','DESC']],limit:200})).map(project));}catch{unavailable(res);}
};
export const getAllComplaints=async(req:AuthRequest,res:Response)=>{
 try{res.json((await Complaint.findAll({include:[assignmentInclude],order:[['created_at','DESC']],limit:200})).map(project));}catch{unavailable(res);}
};
export const assignStaff=async(req:AuthRequest,res:Response)=>{
 const b=req.body||{},cid=id(b.complaint_id),sid=id(b.staff_id);
 if(!fields(b,['complaint_id','staff_id'])||cid===null||sid===null)return res.status(422).json({message:'Valid report and staff ID required'});
 try{
  const outcome=await sequelize.transaction(async transaction=>{
   if(!await User.findOne({where:{id:sid,role:'staff'},transaction}))return 422;
   const report=await Complaint.findByPk(cid,{transaction});if(!report)return 404;
   if(report.status!=='Pending'||await Assignment.findOne({where:{complaint_id:cid},transaction}))return 409;
   const [changed]=await Complaint.update({status:'Assigned'},{where:{id:cid,status:'Pending'},transaction});
   if(changed!==1)return 409;
   await Assignment.create({complaint_id:cid,staff_id:sid,assigned_by:req.user!.id,status:'Assigned'},{transaction});
   return 200;
  });
  if(outcome!==200)return res.status(outcome).json({message:'Assignment unavailable: only pending unassigned reports can be assigned to a staff account'});
  res.json({message:'Assignment recorded locally'});
 }catch{unavailable(res);}
};
export const getStaffTasks=async(req:AuthRequest,res:Response)=>{
 try{
  const assignments=await Assignment.findAll({where:{staff_id:req.user!.id},include:[{model:Complaint}],limit:200,order:[['assigned_at','DESC']]});
  res.json(assignments.filter((a:any)=>a.Complaint&&!['Completed','Closed'].includes(a.Complaint.status)).map((a:any)=>({...project(a.Complaint),assignmentId:a.id})));
 }catch{unavailable(res);}
};
export const updateStatus=async(req:AuthRequest,res:Response)=>{
 const cid=id(req.params.id),b=req.body||{},next=b.status;
 if(cid===null||!fields(b,['status'])||!['In Progress','Resolved','Completed'].includes(next))return res.status(422).json({message:'Invalid status'});
 try{
  const outcome=await sequelize.transaction(async transaction=>{
   const report=await Complaint.findByPk(cid,{transaction});if(!report)return {status:404};
   const assignment=await Assignment.findOne({where:{complaint_id:cid},transaction});
   if(!assignment||(req.user!.role==='staff'&&assignment.staff_id!==req.user!.id))return {status:404};
   const allowed=req.user!.role==='staff'?
    ((report.status==='Assigned'&&assignment.status==='Assigned'&&next==='In Progress')||
     (report.status==='In Progress'&&assignment.status==='In Progress'&&next==='Resolved')):
    (report.status==='Resolved'&&assignment.status==='Completed'&&next==='Completed');
   if(!allowed)return {status:409};
   const now=new Date();
   const [updated]=await Complaint.update({status:next,...(next==='Completed'?{completed_at:now}:{})},{where:{id:cid,status:report.status},transaction});
   if(updated!==1)return {status:409};
   if(next==='In Progress')await assignment.update({status:'In Progress',started_at:now},{transaction});
   if(next==='Resolved')await assignment.update({status:'Completed',completed_at:now},{transaction});
   return {status:200,report:await Complaint.findByPk(cid,{transaction})};
  });
  if(outcome.status!==200)return res.status(outcome.status).json({message:outcome.status===404?'Report not found':'Status transition not allowed'});
  res.json(project(outcome.report));
 }catch{unavailable(res);}
};
export const uploadProof=async(req:AuthRequest,res:Response)=>{
 const cid=id(req.body?.complaint_id);if(cid===null)return res.status(422).json({message:'Report ID required'});
 try{if(!await Assignment.findOne({where:{complaint_id:cid,staff_id:req.user!.id}}))return noReport(res);
 res.status(503).json({message:'Private photo proof storage unavailable; status unchanged'});}catch{unavailable(res);}
};
export const submitFeedback=async(req:AuthRequest,res:Response)=>{
 const b=req.body||{},cid=id(b.complaint_id),rating=b.rating,comment=b.comment??'';
 if(!fields(b,['complaint_id','rating','comment'])||cid===null||!Number.isInteger(rating)||rating<1||rating>5||typeof comment!=='string'||comment.length>500)return res.status(422).json({message:'Valid rating 1–5 and bounded comment required'});
 try{
  const result=await sequelize.transaction(async transaction=>{
   const report=await Complaint.findOne({where:{id:cid,user_id:req.user!.id,status:'Completed'},transaction});
   if(!report)return 404;
   const assignment=await Assignment.findOne({where:{complaint_id:cid},transaction});
   if(!assignment||await Feedback.findOne({where:{complaint_id:cid},transaction}))return 409;
   await Feedback.create({complaint_id:cid,staff_id:assignment.staff_id,rating,comment:comment.trim()},{transaction});
   await report.update({status:'Closed'},{transaction});
   return 201;
  });
  res.status(result).json({message:result===201?'Feedback saved locally; record closed':'Report not eligible for feedback'});
 }catch(e:any){if(e?.name==='SequelizeUniqueConstraintError')return res.status(409).json({message:'Feedback already submitted'});unavailable(res);}
};
export const getStaffFeedback=async(req:AuthRequest,res:Response)=>{
 const sid=id(req.params.staff_id);if(sid===null)return res.status(422).json({message:'Invalid staff ID'});
 try{res.json(await Feedback.findAll({where:{staff_id:sid},attributes:['id','rating','comment','created_at'],limit:200,order:[['created_at','DESC']]}));}catch{unavailable(res);}
};
export const getAnalytics=async(_req:AuthRequest,res:Response)=>{
 try{
  const rows=await Complaint.findAll({attributes:['location','region','category','status','created_at','completed_at']});
  const feedback=await Feedback.findAll({attributes:['rating']});
  const byRegion:Record<string,number>=Object.create(null),byCategory:Record<string,number>=Object.create(null),byStatus:Record<string,number>=Object.create(null),byLocation:Record<string,number>=Object.create(null);
  let closed=0,timed=0,totalHours=0;
  for(const row of rows){
   for(const [map,key] of [[byRegion,row.region||'General'],[byCategory,row.category||'Other'],[byStatus,row.status],[byLocation,row.location]] as const)map[key]=(map[key]||0)+1;
   if(['Completed','Closed'].includes(row.status)){
    closed++;
    const duration=row.completed_at?(+new Date(row.completed_at)-+new Date(row.created_at))/3600000:NaN;
    if(Number.isFinite(duration)&&duration>=0){timed++;totalHours+=duration;}
   }
  }
  const data=(group:Record<string,number>)=>Object.entries(group).map(([name,value])=>({name,value}));
  res.json({source:'local_report_records',total:rows.length,completed:closed,byRegion,byCategory,byStatus,byLocation,
    regionData:data(byRegion),categoryData:data(byCategory),heatmapData:Object.entries(byLocation).map(([location,count])=>({location,count})),
    avgSLA_hours:null,avgCompletionHours:timed?Number((totalHours/timed).toFixed(2)):null,completion_evidence:'administrative_status_not_independent_verification',
    avgRating:feedback.length?Number((feedback.reduce((n,f)=>n+f.rating,0)/feedback.length).toFixed(1)):null,totalFeedback:feedback.length,staffLeaderboard:[]});
 }catch{unavailable(res);}
};
export const getStaffList=async(_req:AuthRequest,res:Response)=>{
 try{res.json(await User.findAll({where:{role:'staff'},attributes:['id','name','role'],limit:200,order:[['id','ASC']]}));}catch{unavailable(res);}
};
