import { useEffect, useMemo, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import './attendance-dashboard.css';

type Modality = 'pilates'|'musculacao';
type Student = { id:string; full_name:string };
type Schedule = { id:string; student_id:string; starts_at:string; modality:Modality|null };
type Status = 'present'|'absent'|'justified';
type RecordRow = { recurring_schedule_id:string; status:Status };
type Assignment = { student_id:string; professor_id:string; modality:Modality };
type ProfessorSetting = { id:string; professor_user_id:string };
type Profile = { user_id:string; full_name:string };
type Props = { supabase:SupabaseClient; organizationId:string; students:Student[]; onBack:()=>void };
const todayKey=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const weekdayOf=(date:string)=>{const d=new Date(date+'T12:00:00');return d.getDay()===0?7:d.getDay();};
const fmtDate=(date:string)=>new Date(date+'T12:00:00').toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
const fmtTime=(value:string)=>value.slice(0,5);
export default function AttendanceDashboard({supabase,organizationId,students,onBack}:Props){
 const [date,setDate]=useState(todayKey());
 const [modality,setModality]=useState<'all'|Modality>('all');
 const [schedules,setSchedules]=useState<Schedule[]>([]);
 const [records,setRecords]=useState<Record<string,Status>>({});
 const [professorsBySchedule,setProfessorsBySchedule]=useState<Record<string,string>>({});
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [updated,setUpdated]=useState('');
 const names=useMemo(()=>new Map(students.map(s=>[s.id,s.full_name])),[students]);
 async function load(){
  setLoading(true);setError('');
  const weekday=weekdayOf(date);
  if(weekday===6||weekday===7){setSchedules([]);setRecords({});setProfessorsBySchedule({});setUpdated(new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}));setLoading(false);return;}
  const {data:slots,error:slotError}=await supabase.from('recurring_student_schedules')
   .select('id,student_id,starts_at,modality').eq('organization_id',organizationId).eq('weekday',weekday).order('starts_at');
  if(slotError){setError('Não foi possível carregar os horários deste dia.');setLoading(false);return;}
  const list=(slots||[]) as Schedule[];
  setSchedules(list);
  const studentIds=[...new Set(list.map(s=>s.student_id))];
  const assignmentResult=studentIds.length ? await supabase.from('student_professor_assignments').select('student_id,professor_id,modality').eq('organization_id',organizationId).in('student_id',studentIds) : {data:[]};
  const assignmentRows=(assignmentResult.data||[]) as Assignment[];
  const settingIds=[...new Set(assignmentRows.map(a=>a.professor_id))];
  const settingResult=settingIds.length ? await supabase.from('professor_settings').select('id,professor_user_id').eq('organization_id',organizationId).in('id',settingIds) : {data:[]};
  const settings=(settingResult.data||[]) as ProfessorSetting[];
  const userIds=[...new Set(settings.map(p=>p.professor_user_id))];
  const profileResult=userIds.length ? await supabase.from('profiles').select('user_id,full_name').in('user_id',userIds) : {data:[]};
  const profileNames=new Map(((profileResult.data||[]) as Profile[]).map(p=>[p.user_id,p.full_name]));
  const settingNames=new Map(settings.map(p=>[p.id,profileNames.get(p.professor_user_id)||'Professor não identificado']));
  const bySchedule:Record<string,string>={};
  list.forEach(schedule=>{
   const assignment=assignmentRows.find(a=>a.student_id===schedule.student_id&&a.modality===schedule.modality);
   bySchedule[schedule.id]=assignment ? (settingNames.get(assignment.professor_id)||'Professor não identificado') : 'Sem professor atribuído';
  });
  setProfessorsBySchedule(bySchedule);
  const ids=list.map(s=>s.id);
  if(ids.length){
   const {data:attendanceRows,error:attendanceError}=await supabase.from('attendance_records')
    .select('recurring_schedule_id,status').eq('organization_id',organizationId).eq('session_date',date).in('recurring_schedule_id',ids);
   if(attendanceError){setError('Os horários foram carregados, mas não foi possível consultar as presenças.');setRecords({});}
   else {const next:Record<string,Status>={};(attendanceRows||[]).forEach((r:RecordRow)=>{next[r.recurring_schedule_id]=r.status;});setRecords(next);}
  }else setRecords({});
  setUpdated(new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}));
  setLoading(false);
 }
 const initialized=useRef(false);
 useEffect(()=>{
  if(initialized.current)return;
  initialized.current=true;
  let active=true;
  (async()=>{
   const {data:latest}=await supabase.from('attendance_records').select('session_date')
    .eq('organization_id',organizationId).order('session_date',{ascending:false}).limit(1).maybeSingle();
   if(!active)return;
   if(latest?.session_date){setDate(latest.session_date);return;}
   void load();
  })();
  return()=>{active=false;};
 },[organizationId]);
 useEffect(()=>{if(initialized.current)void load();},[date,organizationId]);
 const visible=schedules.filter(s=>modality==='all'||s.modality===modality);
 const summary=useMemo(()=>visible.reduce((acc,s)=>{const status=records[s.id];acc.total++;if(status==='present')acc.present++;else if(status==='absent')acc.absent++;else if(status==='justified')acc.justified++;else acc.pending++;return acc;},{total:0,present:0,absent:0,justified:0,pending:0}),[visible,records]);
 const professorSummary=useMemo(()=>{
  const map=new Map<string,{professor:string;modality:string;total:number;present:number;absent:number;justified:number;pending:number}>();
  visible.forEach(schedule=>{
   const professor=professorsBySchedule[schedule.id]||'Sem professor atribuído';
   const modalityLabel=schedule.modality==='pilates'?'Pilates':'Musculação';
   const key=modalityLabel+'|'+professor;
   const item=map.get(key)||{professor,modality:modalityLabel,total:0,present:0,absent:0,justified:0,pending:0};
   item.total++;
   const status=records[schedule.id];
   if(status==='present')item.present++;else if(status==='absent')item.absent++;else if(status==='justified')item.justified++;else item.pending++;
   map.set(key,item);
  });
  return [...map.values()].sort((a,b)=>a.modality.localeCompare(b.modality)||a.professor.localeCompare(b.professor));
 },[visible,records,professorsBySchedule]);
 const groups=useMemo(()=>{const map=new Map<string,Schedule[]>();visible.forEach(s=>{const key=fmtTime(s.starts_at);map.set(key,[...(map.get(key)||[]),s]);});return [...map.entries()];},[visible]);
 return <main className="attendance-dashboard">
  <header className="attendance-head"><button className="agenda-back" onClick={onBack}>← Voltar</button><p className="eyebrow">CT GESTÃO</p><h1>Presenças e faltas</h1><p className="attendance-subtitle">Acompanhamento diário das aulas e da chamada dos professores.</p></header>
  <section className="attendance-controls"><label>Dia da aula<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><button onClick={()=>void load()} disabled={loading}>↻ Atualizar</button></section>
  <p className="attendance-date-label">{fmtDate(date)}</p>
  <div className="attendance-tabs"><button className={modality==='all'?'active':''} onClick={()=>setModality('all')}>Todas</button><button className={modality==='pilates'?'active pilates':''} onClick={()=>setModality('pilates')}>Pilates</button><button className={modality==='musculacao'?'active musculacao':''} onClick={()=>setModality('musculacao')}>Musculação</button></div>
  {loading?<div className="attendance-empty">Carregando resumo do dia…</div>:<>
   <section className="attendance-summary">
    <article><strong>{summary.total}</strong><span>Alunos previstos</span></article>
    <article className="present"><strong>{summary.present}</strong><span>Presentes</span></article>
    <article className="absent"><strong>{summary.absent}</strong><span>Faltas</span></article>
    <article className="justified"><strong>{summary.justified}</strong><span>Justificadas</span></article>
    <article className="pending"><strong>{summary.pending}</strong><span>Pendentes</span></article>
   </section>
   <div className="attendance-progress"><div><span>Chamadas concluídas</span><b>{summary.total?Math.round((summary.present+summary.absent+summary.justified)/summary.total*100):0}%</b></div><div className="attendance-progress-track"><i style={{width:(summary.total?(summary.present+summary.absent+summary.justified)/summary.total*100:0)+'%'}}/></div></div>
   {professorSummary.length>0&&<section className="attendance-professor-summary"><h2>Fechamento por professor</h2><div className="attendance-professor-grid">{professorSummary.map(item=><article className="attendance-professor-card" key={item.modality+'|'+item.professor}><header><div><strong>{item.professor}</strong><small>{item.modality}</small></div><b>{item.total} {item.total===1?'aluno':'alunos'}</b></header><div className="attendance-professor-stats"><span className="present">{item.present} presentes</span><span className="absent">{item.absent} faltas</span><span className="justified">{item.justified} justificadas</span><span className="pending">{item.pending} pendentes</span></div><div className="attendance-professor-track"><i style={{width:(item.total?(item.present+item.absent+item.justified)/item.total*100:0)+'%'}}/></div></article>)}</div></section>}
   {error&&<div className="agenda-error">{error}</div>}
   {groups.length===0?<div className="attendance-empty">{weekdayOf(date)===6||weekdayOf(date)===7?'Não há aulas regulares cadastradas para este dia da semana.':'Nenhum aluno está previsto na agenda para este dia.'}</div>:<section className="attendance-times">{groups.map(([time,items])=><article className="attendance-time-card" key={time}><header><strong>{time}</strong><span>{items.length} {items.length===1?'aluno':'alunos'}</span></header>{items.map(item=>{const status=records[item.id]||'pending';return <div className="attendance-person" key={item.id}><div><b>{names.get(item.student_id)||'Aluno'}</b><small>{item.modality==='pilates'?'Pilates':'Musculação'}</small></div><span className={'attendance-status '+status}>{status==='present'?'Presente':status==='absent'?'Falta':status==='justified'?'Justificada':'Pendente'}</span></div>;})}</article>)}</section>}
   <p className="attendance-footnote">Os registros são atualizados quando o professor salva a chamada. “Pendente” significa que ainda não houve marcação, não que o aluno faltou.</p>
   {updated&&<small className="attendance-updated">Última atualização: {updated}</small>}
  </>}
 </main>;
}
