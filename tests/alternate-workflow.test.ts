import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

process.env.DATABASE_URL='sqlite::memory:';
process.env.JWT_SECRET=randomBytes(48).toString('base64url');
process.env.OPENROUTER_API_KEY='fictional-forbidden-provider';
process.env.NODE_ENV='test';
const realFetch=globalThis.fetch;
let nonLocalRequests=0;
globalThis.fetch=(input,options)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 if(url.hostname!=='127.0.0.1'){nonLocalRequests++;throw new Error('Network calls forbidden in fixture test');}
 return realFetch(input,options);
};
const {createApp}=await import('../server/app.js');
const {sequelize}=await import('../server/config/database.js');
const {User,Complaint,Assignment,Proof,Feedback}=await import('../server/models/index.js');
const {categoryHints}=await import('../server/controllers/triage.js');

let server:any,base:string,aReport:number,bReport:number;
const password='Fictional-Alternate-Reviewer!';const ids:Record<string,number>={},tokens:Record<string,string>={};
const send=(path:string,body:any,role?:string,method='POST')=>request(path,role,{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)});
async function request(path:string,role?:string,options:RequestInit={}){
 return fetch(base+path,{...options,headers:{...(options.headers||{}),...(role?{Authorization:`Bearer ${tokens[role]}`}:{})}});
}
before(async()=>{
 await sequelize.sync();server=createApp().listen(0,'127.0.0.1');
 await new Promise<void>((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)});
 base=`http://127.0.0.1:${server.address().port}`;
 for(const role of ['studentA','studentB']){
  const r=await send('/api/auth/register',{name:role,email:`${role.toLowerCase()}@example.org`,password});
  assert.equal(r.status,201);const data=await r.json();ids[role]=data.user.id;tokens[role]=data.token;assert.equal(data.user.role,'student');
 }
 for(const [name,role] of [['staffA','staff'],['staffB','staff'],['admin','admin']]){
  const user=await User.create({name,email:`${name.toLowerCase()}@example.org`,password:await bcrypt.hash(password,10),role});ids[name]=user.id;
  const r=await send('/api/auth/login',{email:user.email,password});assert.equal(r.status,200);tokens[name]=(await r.json()).token;
 }
});
after(async()=>{
 assert.equal(nonLocalRequests,0);
 await new Promise<void>(resolve=>server.close(()=>resolve()));await sequelize.close();globalThis.fetch=realFetch;
});
test('email-only OAuth takeover, guest token and public role escalation blocked',async()=>{
 const oauth=await send('/api/auth/google',{email:'admin@example.org',name:'Forged'});assert.equal(oauth.status,503);assert.ok(!('token' in await oauth.json()));
 assert.equal((await send('/api/auth/register',{name:'Fake Admin',email:'role@example.org',password,role:'admin'})).status,422);
 assert.equal((await fetch(base+'/api/auth/profile',{headers:{Authorization:'Bearer guest-token'}})).status,401);
 assert.equal((await send('/api/auth/login',{email:'admin@example.org',password:'admin123'})).status,401);
});
test('role and profile ownership enforced, external contact fields rejected',async()=>{
 assert.equal((await request('/api/complaints/all','studentA')).status,403);
 assert.equal((await request('/api/health','studentA',{method:'POST'})).status,403);
 assert.equal((await send('/api/auth/profile',{role:'admin'},'studentA','PATCH')).status,422);
 assert.equal((await send('/api/auth/profile',{avatar_url:'https://example.org/test'},'studentA','PATCH')).status,422);
 assert.equal((await send('/api/auth/profile',{phone:'synthetic-contact'},'studentA','PATCH')).status,422);
 const profile=await send('/api/auth/profile',{name:'Synthetic A',bio:'Fictional bio'},'studentA','PATCH');assert.equal(profile.status,200);
 assert.equal((await profile.json()).name,'Synthetic A');assert.equal((await (await request('/api/auth/profile','studentB')).json()).name,'studentB');
});
test('category hints deterministic and ambiguous text abstains; no provider/urgency/health assessment',async()=>{
 const body={description:'pipe and socket',location:'fictional location'};
 const result=await send('/api/analyze',body,'studentA');assert.equal(result.status,200);const hint=await result.json();
 assert.deepEqual(hint.candidateCategories,['Electrical','Plumbing']);assert.equal(hint.category,'Other');
 assert.equal(hint.priority,'UNASSESSED');assert.equal(hint.confidence,null);assert.equal(hint.urgencyScore,null);assert.equal(hint.estimatedSLA,null);assert.equal(hint.isSafetyHazard,null);assert.equal(hint.emergencyDispatch,false);
 assert.deepEqual(await (await send('/api/analyze',body,'studentA')).json(),hint);
 assert.deepEqual(categoryHints('academic').candidateCategories,[]);
 assert.equal(categoryHints('smoke').priority,'UNASSESSED');
 assert.equal((await send('/api/analyze',{description:'x'.repeat(1001),location:'fake'},'studentA')).status,422);
 assert.equal((await send('/api/analyze',body,'admin')).status,403);
});
test('ten fixture categories plus ambiguous and negated reports never authorize safety conclusions',()=>{
 const cases=[
  ['garbage near example entrance','Cleaning'],['socket issue','Electrical'],
  ['ceiling damage','Structural'],['drain issue','Plumbing'],['projector issue','IT/Network'],
  ['railing issue','Safety Hazard'],['cockroach observed','Pest Control'],['garden example','Gardening'],
  ['fire alarm example','Fire Safety'],['unrecognized fictional text','Other']
 ];
 for(const [input,expected] of cases){
  const result=categoryHints(input);assert.equal(result.category,expected);
  assert.equal(result.priority,'UNASSESSED');assert.equal(result.isSafetyHazard,null);
  assert.equal(result.confidence,null);assert.equal(result.emergencyDispatch,false);
 }
 const negated=categoryHints('no fire alarm issue');
 assert.ok(negated.candidateCategories.includes('Fire Safety'));
 assert.equal(negated.isSafetyHazard,null);assert.equal(negated.reviewRequired,true);
});
test('health route ignores arbitrary counts, reports empty actual state without fabricated grade',async()=>{
 assert.equal((await send('/api/health',{total:100,completed:100},'admin')).status,422);
 const health=await (await send('/api/health',{},'admin')).json();assert.equal(health.total,0);assert.equal(health.closedFraction,null);assert.equal(health.score,null);assert.equal(health.grade,null);
});
test('server rejects injected AI priority, safety, owner and unrecognized categories',async()=>{
 for(const field of [{priority:'CRITICAL'},{ai_urgency_score:10},{is_safety_hazard:true},{user_id:ids.studentB},{category:'UNTRUSTED'},{region:'__proto__'},{location:'x'.repeat(161)}]){
  assert.equal((await send('/api/complaints/create',{description:'Synthetic example',location:'Example',...field},'studentA')).status,422);
 }
 assert.equal(await Complaint.count(),0);
});
test('two owners create manual category and review flag; no assessment or image data',async()=>{
 for(const [role,category] of [['studentA','Plumbing'],['studentB','Other']]){
  const r=await send('/api/complaints/create',{description:`Synthetic issue ${role}`,location:'Example',region:'General',category,is_sos:true},role);
  assert.equal(r.status,201);const data=await r.json();assert.equal(data.category,category);assert.equal(data.priority,'UNASSESSED');assert.equal(data.is_sos,true);assert.equal(data.is_safety_hazard,null);assert.equal(data.image_url,null);assert.ok(!('user_id'in data));
  if(role==='studentA')aReport=data.id;else bReport=data.id;
 }
 for(const role of ['studentA','studentB']){
  const response=await request('/api/complaints/my',role);assert.equal(response.headers.get('cache-control'),'no-store');const rows=await response.json();assert.equal(rows.length,1);assert.ok(rows[0].description.includes(role));
 }
 const admin=await(await request('/api/complaints/all','admin')).json();assert.equal(admin.length,2);assert.ok(admin.every((r:any)=>!r.User&&!r.image_url));
});
test('assign only to valid staff and do not reassign/reopen',async()=>{
 assert.equal((await send('/api/complaints/assign',{complaint_id:aReport,staff_id:ids.staffA},'studentA')).status,403);
 assert.equal((await send('/api/complaints/assign',{complaint_id:aReport,staff_id:ids.studentB},'admin')).status,422);
 assert.equal((await send('/api/complaints/assign',{complaint_id:aReport,staff_id:ids.staffA},'admin')).status,200);
 assert.equal((await send('/api/complaints/assign',{complaint_id:aReport,staff_id:ids.staffB},'admin')).status,409);
 assert.equal((await (await request('/api/complaints/staff-tasks','staffB')).json()).length,0);
 const assignment=await Assignment.findOne({where:{complaint_id:aReport}});assert.equal(assignment!.assigned_by,ids.admin);
});
test('reject fabricated photo evidence and status changes from nonassigned staff',async()=>{
 const form=new FormData();form.append('description','Illustrative photo attempt');form.append('location','Example');form.append('image',new Blob(['not-an-image'],{type:'image/png'}),'synthetic.png');
 assert.equal((await request('/api/complaints/create','studentA',{method:'POST',body:form})).status,422);
 assert.equal((await send('/api/complaints/status/'+aReport,{status:'In Progress'},'staffB','PATCH')).status,404);
 assert.equal((await send('/api/complaints/status/'+aReport,{status:'Resolved'},'staffA','PATCH')).status,409);
 assert.equal((await send('/api/complaints/status/'+aReport,{status:'Completed'},'admin','PATCH')).status,409);
 assert.equal((await send('/api/complaints/status/'+aReport,{status:'In Progress'},'staffA','PATCH')).status,200);
 const proof=new FormData();proof.append('complaint_id',String(aReport));proof.append('image',new Blob(['fake'],{type:'image/jpeg'}),'fixture.jpg');
 assert.equal((await request('/api/complaints/upload-proof','staffA',{method:'POST',body:proof})).status,422);
 assert.equal((await send('/api/complaints/upload-proof',{complaint_id:aReport},'staffB')).status,404);
 assert.equal((await send('/api/complaints/upload-proof',{complaint_id:aReport},'staffA')).status,503);
 assert.equal(await Proof.count(),0);assert.equal((await Complaint.findByPk(aReport))!.status,'In Progress');
});
test('separate staff resolution and admin completion, consistent assignment timestamps',async()=>{
 assert.equal((await send('/api/complaints/status/'+aReport,{status:'Resolved'},'staffA','PATCH')).status,200);
 assert.equal((await send('/api/complaints/status/'+aReport,{status:'Completed'},'staffA','PATCH')).status,409);
 const assignment=await Assignment.findOne({where:{complaint_id:aReport}});assert.equal(assignment!.status,'Completed');assert.ok(assignment!.started_at);assert.ok(assignment!.completed_at);
 const response=await send('/api/complaints/status/'+aReport,{status:'Completed'},'admin','PATCH');assert.equal(response.status,200);assert.equal((await response.json()).completion_evidence,'staff_reported_not_independently_verified');
 assert.equal((await Complaint.findByPk(bReport))!.status,'Pending');
 assert.equal((await send('/api/complaints/assign',{complaint_id:aReport,staff_id:ids.staffB},'admin')).status,409);
});
test('owner-only feedback closes once; administrative record metrics not SLA or risk',async()=>{
 assert.equal((await send('/api/complaints/feedback',{complaint_id:aReport,rating:4},'studentB')).status,404);
 assert.equal((await send('/api/complaints/feedback',{complaint_id:bReport,rating:4},'studentB')).status,404);
 assert.equal((await send('/api/complaints/feedback',{complaint_id:aReport,rating:6},'studentA')).status,422);
 assert.equal((await send('/api/complaints/feedback',{complaint_id:aReport,rating:4,comment:'Synthetic rating'},'studentA')).status,201);
 assert.equal((await send('/api/complaints/feedback',{complaint_id:aReport,rating:5},'studentA')).status,404);
 assert.equal(await Feedback.count(),1);
 const analytics=await(await request('/api/complaints/analytics','admin')).json();assert.equal(analytics.total,2);assert.equal(analytics.completed,1);assert.equal(analytics.avgSLA_hours,null);assert.equal(analytics.avgRating,4);assert.deepEqual(analytics.staffLeaderboard,[]);
 const health=await(await send('/api/health',{},'admin')).json();assert.equal(health.closedFraction,.5);assert.equal(health.grade,null);
});
test('password change invalidates prior token; forged role and deleted account denied',async()=>{
 const newPassword='Fictional-New-Reviewer-Secret!';
 assert.equal((await send('/api/auth/profile',{currentPassword:password,newPassword},'studentA','PATCH')).status,200);
 assert.equal((await request('/api/auth/profile','studentA')).status,401);
 const login=await send('/api/auth/login',{email:'studenta@example.org',password:newPassword});assert.equal(login.status,200);tokens.studentA=(await login.json()).token;
 const claims=jwt.decode(tokens.studentA) as any;
 const forged=jwt.sign({...claims,role:'admin'},process.env.JWT_SECRET!,{algorithm:'HS256'});
 assert.equal((await fetch(base+'/api/complaints/all',{headers:{Authorization:`Bearer ${forged}`}})).status,403);
 await User.update({role:'student'},{where:{id:ids.staffB}});
 assert.equal((await request('/api/complaints/staff-tasks','staffB')).status,403);
 await User.destroy({where:{id:ids.staffB}});assert.equal((await request('/api/auth/profile','staffB')).status,401);
});
test('oversized body rejected without private payload echo',async()=>{
 const r=await send('/api/complaints/create',{description:'private-marker'.repeat(2400),location:'Example'},'studentA');assert.equal(r.status,413);assert.ok(!(await r.text()).includes('private-marker'));
});
