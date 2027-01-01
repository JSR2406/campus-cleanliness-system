import jwt from 'jsonwebtoken';
import { createHmac } from 'node:crypto';
import { Request, Response, NextFunction } from 'express';
import { User } from '../models/index.js';

const ISSUER='campus-alternate-review';
const AUDIENCE='campus-review-ui';
export function signingSecret(){
  const key=process.env.JWT_SECRET;
  if(!key||key.length<32||new Set(key).size<12||key.startsWith('your_')||key.startsWith('replace-with-')) throw new Error('Configure a unique random JWT signing secret');
  return key;
}
// HMAC of the stored credential, not the hash itself, revokes old tokens when password changes.
const credentialVersion=(user:User)=>createHmac('sha256',signingSecret()).update(user.password).digest('hex');
export const issueToken=(user:User)=>jwt.sign({cv:credentialVersion(user)},signingSecret(),{algorithm:'HS256',issuer:ISSUER,audience:AUDIENCE,subject:String(user.id),expiresIn:'30m'});
export interface AuthRequest extends Request { user?:{id:number;role:string}; }
export const verifyToken=async(req:AuthRequest,res:Response,next:NextFunction)=>{
  const header=req.headers.authorization||'';
  if(!/^Bearer [^\s]+$/.test(header))return res.status(401).json({message:'Authentication required'});
  let claims:any;
  try{
    claims=jwt.verify(header.slice(7),signingSecret(),{algorithms:['HS256'],issuer:ISSUER,audience:AUDIENCE});
    if(typeof claims!=='object'||typeof claims.exp!=='number'||!(/^[1-9]\d{0,9}$/).test(claims.sub||'')||typeof claims.cv!=='string')throw new Error('Invalid claims');
  }catch{return res.status(401).json({message:'Invalid credentials'});}
  try{
    const user=await User.findByPk(Number(claims.sub),{attributes:['id','role','password']});
    if(!user||claims.cv!==credentialVersion(user))return res.status(401).json({message:'Invalid credentials'});
    req.user={id:user.id,role:user.role};next();
  }catch{res.status(503).json({message:'Account service unavailable'});}
};
export const authorize=(roles:string[])=>(req:AuthRequest,res:Response,next:NextFunction)=>{
  if(!req.user||!roles.includes(req.user.role))return res.status(403).json({message:'Unauthorized role'});
  next();
};
