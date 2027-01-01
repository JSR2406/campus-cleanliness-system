export const ALL_CATEGORIES=['Cleaning','Electrical','Structural','Plumbing','IT/Network','Safety Hazard','Pest Control','Gardening','Fire Safety','Other'] as const;
export const REGIONS=['Main Building','Junior College','Architecture Block','Pharmacy Block','Cafeteria','Sports Complex','Hostel Area','Parking Lot','General'] as const;
export interface CategoryHint{source:'local_keyword_hint';category:string;candidateCategories:string[];reviewRequired:true}
export async function requestCategoryHint(description:string,location:string):Promise<CategoryHint>{
 const response=await fetch('/api/analyze',{method:'POST',headers:{Authorization:`Bearer ${sessionStorage.getItem('token')}`,'Content-Type':'application/json'},body:JSON.stringify({description,location})});
 if(!response.ok)throw new Error('Category suggestion unavailable. Select manually.');
 const hint=await response.json();
 if(hint.source!=='local_keyword_hint'||!Array.isArray(hint.candidateCategories)||hint.reviewRequired!==true)throw new Error('Category suggestion unavailable');
 return hint;
}
