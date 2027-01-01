import bcrypt from 'bcryptjs';
import { Request,Response } from 'express';
import { User } from '../models/index.js';
import { AuthRequest,issueToken } from '../middleware/auth.js';

const profile=(u:User)=>({id:u.id,name:u.name,email:u.email,role:u.role,bio:u.bio??null,phone:null,avatar_url:null});
const emailValid=(x:unknown):x is string=>typeof x==='string'&&x.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
const passwordValid=(x:unknown):x is string=>typeof x==='string'&&x.length>=12&&Buffer.byteLength(x)<=72;
const text=(x:unknown,max:number):x is string=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
const unavailable=(res:Response)=>res.status(503).json({message:'Account service unavailable'});
export const register=async(req:Request,res:Response)=>{
  const b=req.body||{}, {name,email,password}=b;
  if(Object.keys(b).some(k=>!['name','email','password'].includes(k))||!text(name,100)||!emailValid(email)||!passwordValid(password))return res.status(422).json({message:'Public registration is student-only. Provide bounded name, email and 12–72 byte password.'});
  try{
    const address=email.toLowerCase();
    if(await User.findOne({where:{email:address}}))return res.status(409).json({message:'Account already exists'});
    const user=await User.create({name:name.trim(),email:address,password:await bcrypt.hash(password,12),role:'student'});
    res.status(201).json({token:issueToken(user),user:profile(user)});
  }catch(e:any){if(e?.name==='SequelizeUniqueConstraintError')return res.status(409).json({message:'Account already exists'});unavailable(res);}
};
export const login=async(req:Request,res:Response)=>{
  const {email,password}=req.body||{};
  if(!emailValid(email)||typeof password!=='string'||!password||Buffer.byteLength(password)>72)return res.status(401).json({message:'Invalid credentials'});
  // Earlier publicly documented passwords must never authenticate a legacy reviewer account.
  if(['admin123','staff123','password123'].includes(password))return res.status(401).json({message:'Invalid credentials'});
  try{
    const user=await User.findOne({where:{email:email.toLowerCase()}});
    if(!user||!await bcrypt.compare(password,user.password))return res.status(401).json({message:'Invalid credentials'});
    res.json({token:issueToken(user),user:profile(user)});
  }catch{unavailable(res);}
};
export const googleAuth=async(_req:Request,res:Response)=>
  res.status(503).json({message:'Google sign-in unavailable until provider tokens are verified server-side'});
export const getProfile=async(req:AuthRequest,res:Response)=>{
  try{
    const user=await User.findByPk(req.user!.id);
    if(!user)return res.status(401).json({message:'Invalid credentials'});
    res.json(profile(user));
  }catch{unavailable(res);}
};
export const updateProfile=async(req:AuthRequest,res:Response)=>{
  const b=req.body||{};
  if(Object.keys(b).some(k=>!['name','bio','currentPassword','newPassword'].includes(k)))return res.status(422).json({message:'Unsupported profile fields'});
  const {name,bio,currentPassword,newPassword}=b;
  if((name!==undefined&&!text(name,100))||(bio!==undefined&&(typeof bio!=='string'||bio.length>300)))return res.status(422).json({message:'Invalid profile fields'});
  if((newPassword!==undefined||currentPassword!==undefined)&&(!passwordValid(newPassword)||typeof currentPassword!=='string'||Buffer.byteLength(currentPassword)>72))return res.status(422).json({message:'Valid current and new passwords required'});
  try{
    const user=await User.findByPk(req.user!.id);
    if(!user)return res.status(401).json({message:'Invalid credentials'});
    if(newPassword!==undefined){
      if(!await bcrypt.compare(currentPassword,user.password))return res.status(401).json({message:'Invalid credentials'});
      user.password=await bcrypt.hash(newPassword,12);
    }
    if(name!==undefined)user.name=name.trim();
    if(bio!==undefined)user.bio=bio.trim();
    await user.save();
    res.json({...profile(user), reauthenticate:newPassword!==undefined});
  }catch{unavailable(res);}
};
