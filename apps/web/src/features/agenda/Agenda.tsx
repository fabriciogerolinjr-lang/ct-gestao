import { useEffect, useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import './agenda.css';
type Modality = 'pilates' | 'musculacao';
type Student = { id: string; full_name: string; status: string; modality: 'pilates'|'musculacao'|'ambos'|null };
type Schedule = { id: string; student_id: string; weekday: number; starts_at: string; modality: Modality|null };
type AttendanceStatus = 'present'|'absent'|'justified';
type Props = { supabase: SupabaseClient; organizationId: string; userId: string; students: Student[]; userRole: string; professorModality: Modality|null; onBack: () => void };
const weekdays = [{id:1,label:'Segunda-feira'},{id:2,label:'Terça-feira'},{id:3,label:'Quarta-feira'},{id:4,label:'Quinta-feira'},{id:5,label:'Sexta-feira'}];
const times = ['06:00','07:00','08:00','09:00','10:00','15:00','16:00','17:00','18:00','19:00','20:00'];
const clock = (s:string) => s.slice(0,5);
const dateKey = (d:Date) => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
function mondayOf(value:string){const d=new Date(value+'T12:00:00');const day=(d.getDay()+6)%7;d.setDate(d.getDate()-day);return d;}
function dayDate(week:string,weekday:number){const d=mondayOf(week);d.setDate(d.getDate()+weekday-1);return dateKey(d);}
function prettyDate(value:string){return new Date(value+'T12:00:00').toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});}
const modalityLabel=(m:Modality|null)=>m==='pilates'?'Pilates':m==='musculacao'?'Musculação':'Modalidade não identificada';
export default function Agenda({supabase,organizationId,userId,students,userRole,professorModality,onBack}:Props) {
 const today=dateKey(new Date());
 const [calendarMonth,setCalendarMonth]=useState(dateKey(new Date(new Date().getFullYear(),new Date().getMonth(),1)));
 const isManager=['owner','admin'].includes(userRole);
 const forcedModality:Modality|null=isManager?null:professorModality;
 const [viewModality,setViewModality]=useState<'all'|Modality>(isManager?'all':(forcedModality||'pilates'));
 const [scheduleModality,setScheduleModality]=useState<Modality>(forcedModality||'pilates');
 const activeModality=forcedModality||scheduleModality;
 const [week,setWeek]=useState(dateKey(mondayOf(today)));
 const [schedules,setSchedules]=useState<Schedule[]>([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[conflict,setConflict]=useState('');
 const [slot,setSlot]=useState<{weekday:number;time:string}|null>(null),[studentId,setStudentId]=useState(''),[days,setDays]=useState<number[]>([]),[search,setSearch]=useState(''),[expandedDay,setExpandedDay]=useState<number|null>(null);
 const [attendanceSlot,setAttendanceSlot]=useState<{date:string;time:string;weekday:number;modality:Modality;schedules:Schedule[]}|null>(null);
 const [attendance,setAttendance]=useState<Record<string,AttendanceStatus>>({});
 const [attendanceBusy,setAttendanceBusy]=useState(false);
 const [attendanceError,setAttendanceError]=useState('');
 const calendarCells=useMemo(()=>{
  const first=new Date(calendarMonth+'T12:00:00');
  const start=new Date(first);start.setDate(1-((first.getDay()+6)%7));
  return Array.from({length:42},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);return dateKey(d);});
 },[calendarMonth]);
 const calendarTitle=new Date(calendarMonth+'T12:00:00').toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
 function selectCalendarDate(value:string){
  setWeek(dateKey(mondayOf(value)));
  const day=new Date(value+'T12:00:00').getDay();
  setExpandedDay(day>=1&&day<=5?day:null);
 }
 function shiftCalendarMonth(amount:number){
  const d=new Date(calendarMonth+'T12:00:00');d.setMonth(d.getMonth()+amount);setCalendarMonth(dateKey(new Date(d.getFullYear(),d.getMonth(),1)));
 }
 const activeStudents=useMemo(()=>students.filter(s=>s.status==='active'&&(s.modality===scheduleModality||s.modality==='ambos')).sort((a,b)=>a.full_name.localeCompare(b.full_name,'pt-BR')),[students,scheduleModality]);
 const filteredStudents=useMemo(()=>activeStudents.filter(s=>s.full_name.toLowerCase().includes(search.toLowerCase())),[activeStudents,search]);
 async function loadSchedules(){setLoading(true);setError('');const {data,error:loadError}=await supabase.from('recurring_student_schedules').select('id, student_id, weekday, starts_at, modality').eq('organization_id',organizationId).order('weekday').order('starts_at');if(loadError)setError('Não foi possível carregar os horários. Verifique sua conexão e tente novamente.');else setSchedules((data||[]) as Schedule[]);setLoading(false);}
 useEffect(()=>{void loadSchedules();},[organizationId]);
 useEffect(()=>{setViewModality(isManager?'all':(forcedModality||'pilates'));setScheduleModality(forcedModality||'pilates');},[forcedModality]);
 useEffect(()=>{const syncCurrentWeek=()=>{const current=dateKey(mondayOf(dateKey(new Date())));setWeek(value=>value===current?value:current);};window.addEventListener('focus',syncCurrentWeek);document.addEventListener('visibilitychange',syncCurrentWeek);return()=>{window.removeEventListener('focus',syncCurrentWeek);document.removeEventListener('visibilitychange',syncCurrentWeek);};},[]);
 function openSlot(weekday:number,time:string){setSlot({weekday,time});setScheduleModality(forcedModality|| (viewModality==='musculacao'?'musculacao':'pilates'));setDays([weekday]);setStudentId('');setSearch('');setError('');setConflict('');setNotice('');}
 function toggleDay(day:number){setDays(current=>current.includes(day)?current.filter(d=>d!==day):[...current,day].sort((a,b)=>a-b));setConflict('');}
 async function saveSchedule(){
  if(!slot||!studentId||days.length===0){setError('Selecione um aluno e pelo menos um dia da semana.');return;}
  setBusy(true);setError('');setConflict('');
  try {
   const conflicts:string[]=[];
   for(const day of days){
    const {data,error:checkError}=await supabase.rpc('find_student_schedule_conflict',{p_organization_id:organizationId,p_student_id:studentId,p_weekday:day,p_starts_at:slot.time,p_modality:scheduleModality});
    if(checkError) throw checkError;
    const found=(data||[]) as {conflict_modality:string}[];
    if(found.length) conflicts.push(weekdays.find(d=>d.id===day)?.label||'Dia');
   }
   if(conflicts.length){
    setConflict('Este aluno já está cadastrado neste mesmo dia e horário na '+(activeModality==='pilates'?'musculação':'Pilates')+' ('+conflicts.join(', ')+'). Confira a outra agenda e escolha outro horário antes de continuar.');
    setBusy(false);return;
   }
   const existing=new Set(schedules.filter(s=>s.student_id===studentId&&s.modality===scheduleModality&&clock(s.starts_at)===slot.time).map(s=>s.weekday));
   const rows=days.filter(day=>!existing.has(day)).map(weekday=>({organization_id:organizationId,student_id:studentId,weekday,starts_at:slot.time,modality:scheduleModality,created_by:userId}));
   if(rows.length===0){setError('Esse aluno já está cadastrado nesse horário nos dias selecionados nesta modalidade.');setBusy(false);return;}
   const {error:saveError}=await supabase.from('recurring_student_schedules').insert(rows);
   if(saveError) throw saveError;
   await loadSchedules();setSlot(null);setNotice('Aluno adicionado à agenda de '+modalityLabel(scheduleModality)+'.');
  } catch(e) {
   setError('Não foi possível verificar ou salvar o horário. Tente novamente. '+(e instanceof Error?e.message:''));
  }
  setBusy(false);
 }
 async function openAttendance(weekday:number,time:string,date:string,assigned:Schedule[]){
  const modality=(assigned[0]?.modality||activeModality) as Modality;
  setAttendanceSlot({date,time,weekday,modality,schedules:assigned});
  setAttendance({});setAttendanceError('');setAttendanceBusy(true);
  const ids=assigned.map(item=>item.id);
  const {data,error:readError}=await supabase.from('attendance_records')
   .select('recurring_schedule_id,student_id,status')
   .eq('organization_id',organizationId).eq('session_date',date).in('recurring_schedule_id',ids);
  if(readError){setAttendanceError('Não foi possível carregar a chamada salva. Tente novamente.');}
  else {const next:Record<string,AttendanceStatus>={};(data||[]).forEach((row:any)=>{next[row.recurring_schedule_id]=row.status as AttendanceStatus;});setAttendance(next);}
  setAttendanceBusy(false);
 }
 async function saveAttendance(){
  if(!attendanceSlot)return;
  setAttendanceBusy(true);setAttendanceError('');
  const {date,schedules:items}=attendanceSlot;
  const rows=items.filter(item=>attendance[item.id]).map(item=>({
   organization_id:organizationId,recurring_schedule_id:item.id,student_id:item.student_id,
   session_date:date,status:attendance[item.id],recorded_by:userId,recorded_at:new Date().toISOString()
  }));
  try{
   const {error:saveError}=rows.length?await supabase.from('attendance_records').upsert(rows,{onConflict:'recurring_schedule_id,session_date'}):{error:null};
   if(saveError)throw saveError;
   const pendingIds=items.filter(item=>!attendance[item.id]).map(item=>item.id);
   if(pendingIds.length){
    const {error:deleteError}=await supabase.from('attendance_records').delete().eq('organization_id',organizationId).eq('session_date',date).in('recurring_schedule_id',pendingIds);
    if(deleteError)throw deleteError;
   }
   setAttendanceSlot(null);setNotice('Chamada salva para '+prettyDate(date)+', às '+attendanceSlot.time+'.');
  }catch(e){setAttendanceError('Não foi possível salvar a chamada. Confira sua conexão e tente novamente.');}
  setAttendanceBusy(false);
 }
 async function removeSchedule(id:string){if(!window.confirm('Remover este aluno deste horário fixo?'))return;const {error:removeError}=await supabase.from('recurring_student_schedules').delete().eq('id',id).eq('organization_id',organizationId);if(removeError)setError('Não foi possível remover o aluno. Verifique sua conexão e tente novamente.');else setSchedules(current=>current.filter(s=>s.id!==id));}
 const studentName=(id:string)=>students.find(s=>s.id===id)?.full_name||'Aluno';
 const visibleSchedules=schedules.filter(s=>isManager?(viewModality==='all'||s.modality===viewModality):s.modality===activeModality);
 return <main className="agenda-shell">
  <header className="agenda-header"><button className="agenda-back" onClick={onBack}>← Voltar</button><p className="eyebrow">CT GESTÃO</p><h1>Agenda semanal</h1><p className="agenda-subtitle">Horários independentes por modalidade, com identificação visual e prevenção de conflitos.</p></header>
  {isManager?<div className="agenda-modality-tabs" role="tablist" aria-label="Modalidade da agenda"><button className={viewModality==='all'?'is-active':''} onClick={()=>setViewModality('all')}>Todas</button><button className={viewModality==='pilates'?'is-active agenda-tab-pilates':''} onClick={()=>setViewModality('pilates')}>Pilates</button><button className={viewModality==='musculacao'?'is-active agenda-tab-musculacao':''} onClick={()=>setViewModality('musculacao')}>Musculação</button><span>Visualização da gestão</span></div>:<div className="agenda-professor-label">Sua agenda: <b>{modalityLabel(activeModality)}</b></div>}
  <div className="agenda-legend"><span><i className="agenda-legend-pilates"/> Pilates · azul-claro</span><span><i className="agenda-legend-musculacao"/> Musculação · azul-escuro</span></div>
  <section className="agenda-mini-calendar" aria-label="Calendário mensal">
   <header><button type="button" aria-label="Mês anterior" onClick={()=>shiftCalendarMonth(-1)}>‹</button><strong>{calendarTitle}</strong><button type="button" aria-label="Próximo mês" onClick={()=>shiftCalendarMonth(1)}>›</button></header>
   <div className="agenda-mini-weekdays">{['S','T','Q','Q','S','S','D'].map((d,i)=><span key={i}>{d}</span>)}</div>
   <div className="agenda-mini-days">{calendarCells.map(value=>{const d=new Date(value+'T12:00:00');const inMonth=d.getMonth()===new Date(calendarMonth+'T12:00:00').getMonth();const selected=mondayOf(value).toISOString().slice(0,10)===week;return <button type="button" key={value} className={['agenda-mini-day',!inMonth?'is-outside':'',value===today?'is-today':'',selected?'is-selected-week':'',value===today?'is-current':''].filter(Boolean).join(' ')} onClick={()=>selectCalendarDate(value)}>{d.getDate()}</button>})}</div>
   <p>Toque em um dia para abrir a semana correspondente.</p>
  </section>
  {notice&&<div className="agenda-success">{notice}</div>}{error&&!slot&&<div className="agenda-error">{error}</div>}
  {loading?<div className="agenda-loading">Carregando agenda…</div>:<section className="agenda-day-list">{weekdays.map(day=>{const date=dayDate(week,day.id);return <article className="agenda-day" key={day.id}><button className="agenda-day-toggle" aria-expanded={expandedDay===day.id} onClick={()=>setExpandedDay(current=>current===day.id?null:day.id)}><h2>{day.label} <small>{prettyDate(date)}</small></h2><span className="agenda-day-chevron">{expandedDay===day.id?"−":"+"}</span></button>{expandedDay===day.id&&<div className="agenda-time-list">{times.map((time,index)=>{const assigned=visibleSchedules.filter(s=>s.weekday===day.id&&clock(s.starts_at)===time);const end=index===4?'11:00':index===10?'21:00':String(Number(time.slice(0,2))+1).padStart(2,'0')+':00';return <div className="agenda-time-row" key={time}><div className="agenda-time-label"><strong>{time}</strong><span>{end}</span></div><div className="agenda-assigned">{assigned.map(item=><div className={'agenda-student-chip '+(item.modality==='pilates'?'agenda-student-chip--pilates':'agenda-student-chip--musculacao')} key={item.id}><span>{studentName(item.student_id)}</span><button aria-label={'Remover '+studentName(item.student_id)} onClick={()=>void removeSchedule(item.id)}>×</button></div>)}<button className="agenda-add-student" onClick={()=>openSlot(day.id,time)}><span>＋</span>{assigned.length?'Adicionar aluno':'Adicionar aluno neste horário'}</button>{assigned.length>0&&<button className="agenda-attendance-open" onClick={()=>void openAttendance(day.id,time,date,assigned)}>✓ Fazer chamada <small>{assigned.length} {assigned.length===1?'aluno':'alunos'}</small></button>}</div></div>;})}</div>}</article>})}</section>}
  <p className="agenda-note">Intervalo sem aulas: das 11h às 15h. Cada modalidade possui seus próprios horários fixos. A inclusão é bloqueada quando o aluno já está na outra modalidade no mesmo dia e horário.</p>
  {attendanceSlot&&<div className="agenda-modal-backdrop" onClick={()=>!attendanceBusy&&setAttendanceSlot(null)}><section className="agenda-modal agenda-attendance-modal" onClick={e=>e.stopPropagation()}><div className="agenda-modal-head"><div><p className="eyebrow">CHAMADA · {modalityLabel(attendanceSlot.modality).toUpperCase()}</p><h2>{attendanceSlot.time} · {prettyDate(attendanceSlot.date)}</h2></div><button onClick={()=>setAttendanceSlot(null)} aria-label="Fechar">×</button></div><p className="agenda-modal-hint">Toque no status de cada aluno. O que ficar pendente não será marcado como falta.</p>{attendanceBusy&&<div className="agenda-loading">Carregando ou salvando chamada…</div>}<div className="agenda-attendance-list">{attendanceSlot.schedules.map(item=><div className="agenda-attendance-student" key={item.id}><strong>{studentName(item.student_id)}</strong><div className="agenda-attendance-actions"><button className={attendance[item.id]==='present'?'is-present':''} onClick={()=>setAttendance(v=>({...v,[item.id]:'present'}))}>Presente</button><button className={attendance[item.id]==='absent'?'is-absent':''} onClick={()=>setAttendance(v=>({...v,[item.id]:'absent'}))}>Falta</button><button className={attendance[item.id]==='justified'?'is-justified':''} onClick={()=>setAttendance(v=>({...v,[item.id]:'justified'}))}>Justificada</button></div><small>{attendance[item.id]?'Marcado':'Pendente'}</small></div>)}</div>{attendanceError&&<div className="agenda-error">{attendanceError}</div>}<button className="agenda-save" disabled={attendanceBusy} onClick={()=>void saveAttendance()}>{attendanceBusy?'Aguarde…':'Salvar chamada'}</button></section></div>}
  {slot&&<div className="agenda-modal-backdrop" onClick={()=>setSlot(null)}><section className="agenda-modal" onClick={e=>e.stopPropagation()}><div className="agenda-modal-head"><div><p className="eyebrow">HORÁRIO FIXO · {modalityLabel(scheduleModality).toUpperCase()}</p><h2>{slot.time}</h2></div><button onClick={()=>setSlot(null)} aria-label="Fechar">×</button></div><p className="agenda-modal-hint">Escolha a modalidade, o aluno e os dias em que ele treina.</p>{isManager&&<div className="agenda-field"><span>Modalidade</span><select value={scheduleModality} onChange={e=>{setScheduleModality(e.target.value as Modality);setStudentId('');setSearch('');setConflict('');}}><option value="pilates">Pilates</option><option value="musculacao">Musculação</option></select></div>}<div className="agenda-field agenda-student-search"><label htmlFor="agenda-student-search-input">Aluno</label><input id="agenda-student-search-input" value={search} onChange={e=>{setSearch(e.target.value);setStudentId('');setConflict('');}} placeholder="Digite o nome do aluno"/>{search.trim()&&!studentId&&<div className="agenda-student-suggestions">{filteredStudents.length?filteredStudents.map(s=><button type="button" key={s.id} className="agenda-student-suggestion" onClick={()=>{setStudentId(s.id);setSearch(s.full_name);setConflict('');}}><span>{s.full_name}</span><span aria-hidden="true">Selecionar</span></button>):<p className="agenda-no-students">Nenhum aluno compatível com esta modalidade foi encontrado.</p>}</div>}{studentId&&<p className="agenda-selected-student">✓ {students.find(s=>s.id===studentId)?.full_name} selecionado</p>}</div><div className="agenda-field"><span>Dias da semana</span><div className="agenda-day-checks">{weekdays.map(day=><label key={day.id}><input type="checkbox" checked={days.includes(day.id)} onChange={()=>toggleDay(day.id)}/><span>{day.label.replace('-feira','')}</span></label>)}</div></div>{conflict&&<div className="agenda-conflict" role="alert"><b>⚠ Conflito de horário</b><span>{conflict}</span></div>}{error&&<div className="agenda-error">{error}</div>}<button className="agenda-save" disabled={busy||!studentId||days.length===0||Boolean(conflict)} onClick={()=>void saveSchedule()}>{busy?'Verificando…':'Adicionar aluno à agenda'}</button></section></div>}
 </main>;
}
