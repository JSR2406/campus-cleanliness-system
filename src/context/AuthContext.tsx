import React, {createContext,useContext,useEffect,useState} from 'react';
export interface User {id:number;name:string;email:string;role:'student'|'admin'|'staff';bio?:string|null;avatar_url?:null;phone?:null}
interface AuthContextType{user:User|null;token:string|null;login:(token:string,user:User)=>void;logout:()=>void;updateUser:(updated:Partial<User>)=>void;loading:boolean;isGuest:boolean}
export const AuthContext=createContext<AuthContextType|undefined>(undefined);
export const AuthProvider=({children}:{children:React.ReactNode})=>{
 const [user,setUser]=useState<User|null>(null),[token,setToken]=useState<string|null>(null),[loading,setLoading]=useState(true);
 useEffect(()=>{
  let active=true;localStorage.removeItem('token');localStorage.removeItem('user');
  const saved=sessionStorage.getItem('token');if(!saved){setLoading(false);return;}
  (async()=>{try{
   const response=await fetch('/api/auth/profile',{headers:{Authorization:`Bearer ${saved}`}});
   if(!response.ok)throw new Error('Invalid session');
   const verified=await response.json();if(!['student','staff','admin'].includes(verified.role))throw new Error('Invalid role');
   if(active){setToken(saved);setUser(verified);}
  }catch{if(active)sessionStorage.removeItem('token');}finally{if(active)setLoading(false);}})();
  return()=>{active=false;};
 },[]);
 const login=(value:string,profile:User)=>{if(!value||!['student','staff','admin'].includes(profile?.role))throw new Error('Invalid login');sessionStorage.setItem('token',value);setToken(value);setUser(profile);};
 const logout=()=>{sessionStorage.removeItem('token');setToken(null);setUser(null);};
 const updateUser=(updated:Partial<User>)=>setUser(prev=>prev?{...prev,...updated}:null);
 return <AuthContext.Provider value={{user,token,login,logout,updateUser,loading,isGuest:false}}>{children}</AuthContext.Provider>;
};
export const useAuth=()=>{const value=useContext(AuthContext);if(!value)throw new Error('AuthProvider required');return value;};
