import express from 'express';
import authRoutes from './routes/authRoutes.js';
import complaintRoutes from './routes/complaintRoutes.js';
import analyzeRoutes from './routes/analyzeRoutes.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { signingSecret } from './middleware/auth.js';
export function createApp(){
 signingSecret();
 const app=express();app.disable('x-powered-by');
 app.use('/api',(_req,res,next)=>{res.set('Cache-Control','no-store');next();});
 app.use(express.json({limit:'16kb'}));
 app.use('/api',apiLimiter);
 app.use('/api/auth',authRoutes);app.use('/api/complaints',complaintRoutes);app.use('/api',analyzeRoutes);
 app.use('/api',(_req,res)=>res.status(404).json({message:'API route not found'}));
 app.use((error:any,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{
  if(error?.name==='MulterError') return res.status(422).json({message:'Photo uploads unavailable; bounded text only'});
  if(error?.type==='entity.too.large')return res.status(413).json({message:'Request too large'});
  if(error?.type==='entity.parse.failed')return res.status(400).json({message:'Invalid JSON'});
  res.status(503).json({message:'Service unavailable'});
 });
 return app;
}
