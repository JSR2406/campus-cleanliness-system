import React,{useState} from 'react';
import {useAuth} from '../context/AuthContext';
import {useNavigate} from 'react-router-dom';

export default function ProfilePage(){
 const {user,token,updateUser,logout}=useAuth();const navigate=useNavigate();
 const [name,setName]=useState(user?.name||''),[bio,setBio]=useState(user?.bio||''),[currentPassword,setCurrent]=useState(''),[newPassword,setNew]=useState(''),[message,setMessage]=useState('');
 const submit=async(e:React.FormEvent,changePassword:boolean)=>{e.preventDefault();setMessage('');
  try{
   const response=await fetch('/api/auth/profile',{method:'PATCH',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(changePassword?{currentPassword,newPassword}:{name,bio})});
   const data=await response.json();if(!response.ok)throw new Error(data.message||'Update unavailable');
   if(data.reauthenticate){logout();navigate('/login');return;}
   updateUser(data);setMessage('Local fictional profile updated.');
  }catch(e:any){setMessage(e.message||'Profile unavailable');}
 };
 return <main className="p-6 max-w-2xl mx-auto space-y-6">
  <h1 className="text-3xl font-bold">Your local reviewer profile</h1>
  <p>Phone numbers and external avatar services are disabled. Do not enter real identifying details.</p>
  <form className="card p-6 space-y-4" onSubmit={e=>submit(e,false)}>
   <p>Account: {user?.email} · {user?.role}</p>
   <label className="block">Fictional name<input required maxLength={100} className="input-field" value={name} onChange={e=>setName(e.target.value)}/></label>
   <label className="block">Optional fictional bio<textarea maxLength={300} className="input-field" value={bio} onChange={e=>setBio(e.target.value)}/></label>
   <button className="btn-primary">Save profile</button>
  </form>
  <form className="card p-6 space-y-4" onSubmit={e=>submit(e,true)}>
   <h2 className="font-bold">Change local password</h2>
   <label className="block">Current password<input type="password" required maxLength={72} className="input-field" value={currentPassword} onChange={e=>setCurrent(e.target.value)}/></label>
   <label className="block">New password<input type="password" required minLength={12} maxLength={72} className="input-field" value={newPassword} onChange={e=>setNew(e.target.value)}/></label>
   <button className="btn-primary">Update and sign in again</button>
  </form>
  {message&&<p role="status">{message}</p>}
 </main>
}
