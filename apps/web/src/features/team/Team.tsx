import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import './team.css';
type Student = { id:string; full_name:string; modality:'pilates'|'musculacao'|'ambos'|null };
type Professor = { id:string; modality:'pilates'|'musculacao'; email:string|null; active:boolean; profiles?:{full_name:string}[]|null };
type Assignment = { id:string; student_id:string; professor_id:string; modality:'pilates'|'musculacao' };
type Props = { supabase:SupabaseClient; organizationId:string; userId:string; onBack:()=>void };
export default function Team({supabase,organizationId,userId,onBack}:Props) {
 const [students,setStudents]=useState<Student[]>([]),[professors,setProfessors]=useState<Professor[]>([]),[assignments,setAssignments]=useState<Assignment[]>([]);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [setupLinks,setSetupLinks]=useState<Record<string,string>>({});
 const [thiagoName,setThiagoName]=useState('Thiago de Souza Barbosa'),[thiagoEmail,setThiagoEmail]=useState('thiagosbarbosa99@gmail.com');
 const [larissaName,setLarissaName]=useState('Larissa Mariana dos Santos'),[larissaEmail,setLarissaEmail]=useState('lari2301mari@gmail.com');
 const [ownerName,setOwnerName]=useState('Fernanda Gerolin'),[ownerEmail,setOwnerEmail]=useState('feer.liima@hotmail.com');
 async function load(){
  setLoading(true);setError('');
  const [s,p,a]=await Promise.all([
   supabase.from('students').select('id,full_name,modality').eq('organization_id',organizationId).order('full_name'),
   supabase.from('professor_settings').select('id,modality,email,active,profiles(full_name)').eq('organization_id',organizationId).order('modality'),
   supabase.from('student_professor_assignments').select('id,student_id,professor_id,modality').eq('organization_id',organizationId)
  ]);
  if(s.error||p.error||a.error)setError('Não foi possível carregar equipe e vínculos. Atualize a página e tente novamente.');
  setStudents((s.data||[]) as Student[]);setProfessors((p.data||[]) as Professor[]);setAssignments((a.data||[]) as Assignment[]);setLoading(false);
 }
 useEffect(()=>{void load();},[organizationId]);
 async function invite(fullName:string,email:string,modality:'pilates'|'musculacao'){
  setBusy(true);setError('');setNotice('');
  const {data,error:invokeError}=await supabase.functions.invoke('invite-professor',{body:{organizationId,fullName,email,modality}});
  if(invokeError||data?.error)setError(data?.error||'Não foi possível enviar o convite. Verifique a configuração de e-mail do Supabase.');
  else {setNotice('Convite enviado para '+email+'. O profissional deverá abrir o e-mail e criar a própria senha.');await load();}
  setBusy(false);
 }
 async function inviteOwner(){
  setBusy(true);setError('');setNotice('');
  const {data,error:invokeError}=await supabase.functions.invoke('invite-owner',{body:{fullName:ownerName,email:ownerEmail}});
  if(invokeError||data?.error)setError(data?.error||'Não foi possível cadastrar a proprietária.');
  else {setNotice(data?.message||'Acesso de proprietária criado. Confira o e-mail para definir a senha.');}
  setBusy(false);
 }
 async function createSetupLink(professor:Professor){
  setBusy(true);setError('');setNotice('');
  const {data,error:invokeError}=await supabase.functions.invoke('create-teacher-setup-link',{body:{organizationId,professorId:professor.id}});
  if(invokeError||data?.error)setError(data?.error||'Não foi possível gerar o link. Tente novamente.');
  else if(data?.setupUrl){setSetupLinks(current=>({...current,[professor.id]:data.setupUrl}));setNotice('Link individual criado para '+(professor.email||'o professor')+'. Envie somente a ele.');}
  setBusy(false);
 }
 async function assign(student:Student,modality:'pilates'|'musculacao',professorId:string){
  setBusy(true);setError('');setNotice('');
  const current=assignments.find(a=>a.student_id===student.id&&a.modality===modality);
  const result=professorId
   ? await supabase.from('student_professor_assignments').upsert({organization_id:organizationId,student_id:student.id,professor_id:professorId,modality,created_by:userId},{onConflict:'organization_id,student_id,modality'})
   : current ? await supabase.from('student_professor_assignments').delete().eq('id',current.id).eq('organization_id',organizationId) : {error:null};
  if(result.error)setError('Não foi possível atualizar o vínculo do aluno. Verifique as permissões.');
  else {setNotice('Vínculo atualizado.');await load();}
  setBusy(false);
 }
 const byModality=(m:'pilates'|'musculacao')=>professors.filter(p=>p.active&&p.modality===m);
 return <main className="team-shell">
  <header className="team-header"><button className="team-back" onClick={onBack}>← Voltar</button><p className="eyebrow">GESTÃO DO CT</p><h1>Equipe e modalidades</h1><p>Convide cada profissional e vincule os alunos à modalidade correta.</p></header>
  {error&&<div className="team-alert error">{error}</div>}{notice&&<div className="team-alert success">{notice}</div>}
  <section className="team-card"><span className="team-kicker">ACESSO ADMINISTRATIVO</span><h2>Proprietária</h2><p>Cadastre uma segunda proprietária com acesso completo a todos os módulos e configurações do CT.</p><article className="team-professor"><label>Nome completo<input value={ownerName} onChange={e=>setOwnerName(e.target.value)}/></label><label>E-mail<input type="email" value={ownerEmail} onChange={e=>setOwnerEmail(e.target.value)}/></label><button className="team-primary" disabled={busy||!ownerName.trim()||!ownerEmail.trim()} onClick={()=>void inviteOwner()}>{busy?'Processando…':'Cadastrar Fernanda como proprietária'}</button></article></section>
  <section className="team-card"><span className="team-kicker">ACESSOS INDIVIDUAIS</span><h2>Professores</h2><p>Os convites são enviados por e-mail. Cada profissional define a própria senha.</p>
   <div className="team-professor-grid">
    <article className="team-professor"><span className="team-modality">🏋️ MUSCULAÇÃO</span><label>Nome completo<input value={thiagoName} onChange={e=>setThiagoName(e.target.value)}/></label><label>E-mail<input type="email" value={thiagoEmail} onChange={e=>setThiagoEmail(e.target.value)}/></label><button className="team-primary" disabled={busy||!thiagoName.trim()||!thiagoEmail.trim()||professors.some(p=>p.active&&p.modality==='musculacao')} onClick={()=>void invite(thiagoName,thiagoEmail,'musculacao')}>{professors.some(p=>p.active&&p.modality==='musculacao')?'Professor já cadastrado':busy?'Enviando…':'Enviar convite ao Thiago'}</button></article>
    <article className="team-professor"><span className="team-modality">🧘 PILATES</span><label>Nome completo<input value={larissaName} onChange={e=>setLarissaName(e.target.value)}/></label><label>E-mail<input type="email" value={larissaEmail} onChange={e=>setLarissaEmail(e.target.value)}/></label><button className="team-primary" disabled={busy||!larissaName.trim()||!larissaEmail.trim()||professors.some(p=>p.active&&p.modality==='pilates')} onClick={()=>void invite(larissaName,larissaEmail,'pilates')}>{professors.some(p=>p.active&&p.modality==='pilates')?'Professora já cadastrada':busy?'Enviando…':'Enviar convite à Larissa'}</button></article>
   </div>
   <div className="team-roster"><h3>Equipe cadastrada</h3>{loading?<p>Carregando…</p>:professors.length?professors.map(p=><div className="team-roster-row" key={p.id}><span><b>{p.profiles?.[0]?.full_name||'Professor'}</b><small>{p.email||'E-mail não informado'}</small><span className="team-tag">{p.modality==='pilates'?'Pilates':'Musculação'}</span><button className="team-primary" disabled={busy||!p.active||!p.email} onClick={()=>void createSetupLink(p)}>{busy?'Gerando…':'Gerar link para criar senha'}</button>{setupLinks[p.id]&&<div className="team-setup-link"><p>Envie este link somente para este professor:</p><a href={setupLinks[p.id]} target="_blank" rel="noreferrer">Abrir primeiro acesso</a><button type="button" className="team-primary" onClick={()=>void navigator.clipboard.writeText(setupLinks[p.id])}>Copiar link</button></div>}</span></div>):<p className="team-muted">Nenhum professor cadastrado ainda.</p>}</div>
  </section>
  <section className="team-card"><span className="team-kicker">VÍNCULO DOS ALUNOS</span><h2>Distribuir por modalidade</h2><p>Um aluno de modalidade “Ambos” pode ter um professor diferente em cada atividade. Só o profissional vinculado verá o aluno e os horários dele.</p>
   {loading?<p>Carregando alunos…</p>:students.length?students.map(s=><article className="team-student" key={s.id}><div className="team-student-name"><b>{s.full_name}</b><small>{s.modality==='ambos'?'Pilates e musculação':s.modality==='pilates'?'Pilates':s.modality==='musculacao'?'Musculação':'Modalidade não definida'}</small></div>
    {(s.modality==='pilates'||s.modality==='ambos')&&<label>Pilates<select disabled={busy} value={assignments.find(a=>a.student_id===s.id&&a.modality==='pilates')?.professor_id||''} onChange={e=>void assign(s,'pilates',e.target.value)}><option value="">Sem professor vinculado</option>{byModality('pilates').map(p=><option key={p.id} value={p.id}>{p.profiles?.[0]?.full_name||p.email||'Professora'}</option>)}</select></label>}
    {(s.modality==='musculacao'||s.modality==='ambos')&&<label>Musculação<select disabled={busy} value={assignments.find(a=>a.student_id===s.id&&a.modality==='musculacao')?.professor_id||''} onChange={e=>void assign(s,'musculacao',e.target.value)}><option value="">Sem professor vinculado</option>{byModality('musculacao').map(p=><option key={p.id} value={p.id}>{p.profiles?.[0]?.full_name||p.email||'Professor'}</option>)}</select></label>}
   </article>):<p className="team-muted">Cadastre os alunos primeiro para fazer os vínculos.</p>}
  </section>
 </main>;
}
