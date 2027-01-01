import express from 'express';
import path from 'path';
import { sequelize } from './config/database.js';
import { createApp } from './app.js';

async function startServer(){
 const app=createApp(),port=Number(process.env.PORT||3001);
 // Never auto-alter an old, untrusted database or serve API when persistence failed.
 await sequelize.sync();
 if(process.env.NODE_ENV==='production'){
  const dist=path.join(process.cwd(),'dist');
  app.use(express.static(dist));app.get('*',(_req,res)=>res.sendFile(path.join(dist,'index.html')));
 }
 app.listen(port,'127.0.0.1',()=>console.log('Local alternate reviewer API ready'));
}
startServer().catch(()=>{console.error('Reviewer API startup failed');process.exitCode=1;});
