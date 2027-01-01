// Explicit fictional accounts only; refuse every other DB path or an existing DB with users.
import bcrypt from 'bcryptjs';
if(process.env.DATABASE_URL!=='sqlite:./alternate-reviewer.sqlite')throw new Error('Use exactly the alternate-reviewer.sqlite local reviewer database');
const pass=process.env.REVIEWER_PASSWORD;
if(!pass||pass.length<12||Buffer.byteLength(pass)>72)throw new Error('Set a fictional reviewer password (12–72 bytes)');
const {sequelize}=await import('./config/database.js');
const {User,Complaint}=await import('./models/index.js');
try{
 await sequelize.sync();
 if(await User.count()||await Complaint.count())throw new Error('Reviewer database must be empty');
 await sequelize.transaction(async transaction=>{
  for(const role of ['student','staff','admin'])await User.create({name:`Fictional ${role}`,email:`alternate-${role}@example.org`,password:await bcrypt.hash(pass,12),role},{transaction});
 });
 console.log('Fictional alternate reviewer accounts created. No reports or evidence were generated.');
}finally{await sequelize.close();}
