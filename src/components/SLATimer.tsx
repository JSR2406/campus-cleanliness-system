/** No approved SLA source or independent resolution timestamp exists in this reviewer workflow. */
interface SLATimerProps { createdAt:string; suggestedSLA:string; status:string; resolvedAt?:string; compact?:boolean }
export default function SLATimer(_props:SLATimerProps){
 return <span className="text-xs text-slate-500">SLA unavailable (no verified target)</span>;
}
