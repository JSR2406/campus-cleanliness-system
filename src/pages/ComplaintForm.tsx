import React,{useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {ALL_CATEGORIES,REGIONS,requestCategoryHint} from '../lib/aiAnalyzer';

export default function ComplaintForm(){
 const [description,setDescription]=useState(''),[location,setLocation]=useState(''),[region,setRegion]=useState('General'),[category,setCategory]=useState('Other'),[requestReview,setReview]=useState(false),[hint,setHint]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const navigate=useNavigate();
 const suggest=async()=>{
  setHint('');
  try{const result=await requestCategoryHint(description,location);setHint(result.candidateCategories.length?`Keyword matches: ${result.candidateCategories.join(', ')}. Choose a category manually.`:'No clear keyword match. Choose manually.');}
  catch{setHint('Category hint unavailable. Choose a category manually.');}
 };
 const submit=async(e:React.FormEvent)=>{
  e.preventDefault();setBusy(true);setError('');
  try{
   const response=await fetch('/api/complaints/create',{method:'POST',headers:{Authorization:`Bearer ${sessionStorage.getItem('token')}`,'Content-Type':'application/json'},body:JSON.stringify({description,location,region,category,is_sos:requestReview})});
   const data=await response.json();if(!response.ok)throw new Error(data.message||'Report not saved');
   navigate('/student-dashboard');
  }catch(e:any){setError(e.message||'Report unavailable');}finally{setBusy(false);}
 };
 return <main className="p-6 max-w-2xl mx-auto"><section className="card p-8 space-y-6">
  <h1 className="text-3xl font-bold">Save a fictional facility report</h1>
  <p role="note" className="bg-amber-50 text-amber-950 rounded-xl p-4">Reviewer demo only. No real identities, identifying photos, emergency dispatch, safety assessment, SLA or external complaint transmission. For a real emergency use the applicable local emergency/campus safety channels, not this app.</p>
  <form onSubmit={submit} className="space-y-4">
   <label className="block">Fictional location<input required maxLength={160} className="input-field" value={location} onChange={e=>{setLocation(e.target.value);setHint('')}}/></label>
   <label className="block">Fictional description<textarea required maxLength={1000} className="input-field" value={description} onChange={e=>{setDescription(e.target.value);setHint('')}}/></label>
   <button type="button" className="btn-secondary" disabled={!description.trim()||!location.trim()} onClick={suggest}>Show local category hints</button>
   {hint&&<p role="status">{hint}</p>}
   <label className="block">Sample region<select className="input-field" value={region} onChange={e=>setRegion(e.target.value)}>{REGIONS.map(x=><option key={x}>{x}</option>)}</select></label>
   <label className="block">Reporter-selected category<select className="input-field" value={category} onChange={e=>setCategory(e.target.value)}>{ALL_CATEGORIES.map(x=><option key={x}>{x}</option>)}</select></label>
   <label className="flex gap-2"><input type="checkbox" checked={requestReview} onChange={e=>setReview(e.target.checked)}/> Request manual review (not an emergency alert)</label>
   {error&&<p role="alert" className="text-red-600">{error}</p>}
   <button disabled={busy} className="btn-primary w-full">{busy?'Saving…':'Save local example (unassessed)'}</button>
  </form>
 </section></main>
}
