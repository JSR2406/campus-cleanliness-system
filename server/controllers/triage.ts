/** Deterministic category hints, not assessed safety, urgency, confidence or dispatch. */
export const CATEGORIES=['Cleaning','Electrical','Structural','Plumbing','IT/Network','Safety Hazard','Pest Control','Gardening','Fire Safety','Other'] as const;
export const REGIONS=['Main Building','Junior College','Architecture Block','Pharmacy Block','Cafeteria','Sports Complex','Hostel Area','Parking Lot','General'] as const;
const rules: ReadonlyArray<[string,RegExp]> = [
 ['Cleaning',/\b(garbage|trash|litter|dirty|spill|dustbin|waste)\b/i],
 ['Electrical',/\b(wiring|socket|electrical|switch|bulb|circuit|spark)\b/i],
 ['Structural',/\b(crack|wall|roof|ceiling|window|door|structural)\b/i],
 ['Plumbing',/\b(pipe|leak|drain|tap|sewage|plumbing|flood)\b/i],
 ['IT/Network',/\b(wifi|internet|projector|computer|network|router|printer)\b/i],
 ['Safety Hazard',/\b(hazard|unsafe|railing|injury)\b/i],
 ['Pest Control',/\b(rat|mouse|cockroach|insect|pest|termite|mosquito)\b/i],
 ['Gardening',/\b(garden|grass|tree|plant|branch|weed|lawn)\b/i],
 ['Fire Safety',/\b(fire|smoke|extinguisher|alarm)\b/i],
];
export function categoryHints(description:string){
 const matches=rules.filter(([,pattern])=>pattern.test(description)).map(([name])=>name);
 return {
  source:'local_keyword_hint',category:matches.length===1?matches[0]:'Other',candidateCategories:matches,
  reviewRequired:true, priority:'UNASSESSED',urgencyScore:null,tags:[],suggestedAction:'Manual review required. No assessment or dispatch is performed.',
  estimatedSLA:null,isSafetyHazard:null,confidence:null,emergencyDispatch:false
 };
}
