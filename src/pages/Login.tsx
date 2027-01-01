import React,{useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';
import {Sparkles} from 'lucide-react';

export default function Login(){
 const [register,setRegister]=useState(false),[name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const {login}=useAuth();const navigate=useNavigate();
 const submit=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setError('');
  try{
   const response=await fetch(register?'/api/auth/register':'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(register?{name,email,password}:{email,password})});
   const data=await response.json();if(!response.ok)throw new Error(data.message||'Authentication unavailable');
   login(data.token,data.user);navigate('/');
  }catch(e:any){setError(e.message||'Authentication unavailable');}finally{setBusy(false);}
 };
 return <main className="min-h-screen grid place-items-center p-6 bg-slate-50 dark:bg-slate-950">
  <section className="card p-10 w-full max-w-xl space-y-5">
   <div className="flex items-center gap-3"><Sparkles className="text-primary" size={32}/><h1 className="text-3xl font-display font-bold">{register?'Create fictional student account':'Alternate Campus reviewer'}</h1></div>
   <p>Use synthetic accounts only. Guest access, Google sign-in and public staff/admin registration are disabled.</p>
   <form onSubmit={submit} className="space-y-4">
    {register&&<label className="block">Fictional name<input className="input-field" required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label>}
    <label className="block">Example email<input className="input-field" type="email" required maxLength={254} placeholder="example@example.org" value={email} onChange={e=>setEmail(e.target.value)}/></label>
    <label className="block">Local password<input className="input-field" type="password" required minLength={register?12:1} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)}/></label>
    {error&&<p role="alert" className="text-red-600">{error}</p>}
    <button disabled={busy} className="btn-primary w-full">{busy?'Working…':register?'Create sample account':'Sign in'}</button>
   </form>
   <button className="btn-secondary w-full" onClick={()=>{setRegister(!register);setError('')}}>{register?'Back to sign in':'Register as a student reviewer'}</button>
  </section>
 </main>;
}
