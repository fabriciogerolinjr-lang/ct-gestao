import React, { useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { calculateBmi, calculateJacksonPollock7, JP7_SITE_LABELS, type JP7Sex, type JP7Sites } from "../../lib/jacksonPollock";
import "./student-assessments.css";

type Student = { id: string; full_name: string; birth_date?: string | null };
type Props = {
  supabase: SupabaseClient;
  organizationId: string;
  professorId: string;
  userId: string;
  students: Student[];
  onBack?: () => void;
};
type FormState = {
  student_id: string; assessment_date: string; assessment_type: "initial" | "reassessment" | "specific";
  age_years: string; equation_sex: JP7Sex | ""; weight_kg: string; height_cm: string;
  sites: Record<keyof JP7Sites, string>;
  circumferences: Record<string, string>;
  postural_functional_notes: string; strengths_notes: string; difficulties_notes: string;
  recommendations: string; next_goals: string; general_notes: string; next_assessment_date: string;
};
const emptySites = { chest:"", midaxillary:"", triceps:"", subscapular:"", abdomen:"", suprailiac:"", thigh:"" };
const circumferenceLabels = ["Pescoço","Tórax","Cintura","Abdômen","Quadril","Braço relaxado D","Braço relaxado E","Braço contraído D","Braço contraído E","Antebraço D","Antebraço E","Coxa D","Coxa E","Panturrilha D","Panturrilha E"];
const testCategories = ["Força","Resistência muscular","Flexibilidade","Mobilidade","Equilíbrio","Capacidade cardiorrespiratória","Teste funcional"];
const plainLanguage: Record<string,string> = {
  weight_kg:"Mostra seu peso na data da avaliação. Ele é acompanhado junto com outras medidas, porque sozinho não explica sua composição corporal.",
  bmi:"É uma relação entre peso e altura. É um indicador geral e não diferencia músculo de gordura; por isso não deve ser interpretado sozinho.",
  body_fat_percent:"É uma estimativa da proporção do peso corporal que corresponde à gordura. Neste relatório, quando calculada pelas sete dobras, ela vem do protocolo Jackson & Pollock e da equação de Siri.",
  fat_mass_kg:"É a estimativa de quantos quilos do seu peso correspondem à gordura corporal.",
  fat_free_mass_kg:"É a estimativa do peso de tudo que não é gordura, incluindo músculos, ossos e água.",
  sum_of_skinfolds_mm:"É a soma das espessuras das sete dobras medidas com adipômetro. Comparar avaliações feitas com técnica e protocolo semelhantes ajuda a acompanhar mudanças."
};
const today = () => { const d = new Date(); const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return local.toISOString().slice(0,10); };
const num = (s:string) => s.trim()==="" ? undefined : Number(s.replace(",","."));
const fmt = (v:number|undefined, suffix="") => v===undefined || !Number.isFinite(v) ? "—" : `${v.toLocaleString("pt-BR",{maximumFractionDigits:2})}${suffix}`;
function explain(key:string, value:number|undefined, unit:string) {
  if (value===undefined) return "";
  return `${plainLanguage[key] || "Resultado registrado pelo professor."} Resultado: ${fmt(value,unit)}.`;
}

export default function StudentAssessments({supabase,organizationId,professorId,userId,students,onBack}:Props) {
  const [studentId,setStudentId] = useState("");
  const [assessmentType,setAssessmentType] = useState<FormState["assessment_type"]>("initial");
  const [date,setDate] = useState(today());
  const [age,setAge] = useState("");
  const [sex,setSex] = useState<JP7Sex|"">("");
  const [weight,setWeight] = useState("");
  const [height,setHeight] = useState("");
  const [sites,setSites] = useState<Record<keyof JP7Sites,string>>(emptySites);
  const [circ,setCirc] = useState<Record<string,string>>({});
  const [tests,setTests] = useState<{category:string;name:string;result:string;unit:string;notes:string}[]>([]);
  const [posture,setPosture] = useState("");
  const [strengths,setStrengths] = useState("");
  const [difficulties,setDifficulties] = useState("");
  const [recommendations,setRecommendations] = useState("");
  const [goals,setGoals] = useState("");
  const [notes,setNotes] = useState("");
  const [nextDate,setNextDate] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const [saved,setSaved] = useState<any>(null);
  const [history,setHistory] = useState<any[]>([]);
  const selected = students.find(s=>s.id===studentId);
  useEffect(()=>{ if(!selected?.birth_date || !date) return; const born=new Date(selected.birth_date+'T12:00:00'); const at=new Date(date+'T12:00:00'); let years=at.getFullYear()-born.getFullYear(); const before=at.getMonth()<born.getMonth() || (at.getMonth()===born.getMonth() && at.getDate()<born.getDate()); if(before) years--; if(years>=0) setAge(String(years)); },[selected?.birth_date,date]);
  const computed = useMemo(()=>{
    const w=num(weight), h=num(height);
    const bmi = w && h ? calculateBmi(w,h) : undefined;
    const siteValues = Object.fromEntries(Object.entries(sites).map(([k,v])=>[k,num(v)])) as Partial<JP7Sites>;
    const complete = JP7_SITE_LABELS.every(({key})=>siteValues[key]!==undefined);
    if (!complete || !age || !sex) return {bmi, result:null as ReturnType<typeof calculateJacksonPollock7>|null, sum:undefined};
    try { return {bmi,result:calculateJacksonPollock7(siteValues,Number(age),sex,w),sum:Object.values(siteValues).reduce((a,b)=>a+(b||0),0)}; }
    catch { return {bmi,result:null,sum:undefined}; }
  },[weight,height,sites,age,sex]);
  async function loadHistory(id:string) {
    if(!id){setHistory([]);return;}
    const {data,error:e}=await supabase.from("student_assessments").select("*").eq("organization_id",organizationId).eq("student_id",id).order("assessment_date",{ascending:false});
    if(e){setError("Não foi possível carregar o histórico. Confira sua conexão e permissão.");return;}
    setHistory(data||[]);
  }
  async function save(status:"draft"|"completed") {
    setError("");setMessage("");
    if(!studentId){setError("Selecione o aluno antes de salvar.");return;}
    setBusy(true);
    try {
      const w=num(weight),h=num(height);
      const siteValues=Object.fromEntries(Object.entries(sites).map(([k,v])=>[k,num(v)])) as Partial<JP7Sites>;
      const hasAny=Object.values(sites).some(v=>v.trim()!=="");
      if(hasAny && (!age || !sex || !JP7_SITE_LABELS.every(({key})=>siteValues[key]!==undefined))) throw new Error("Para calcular Jackson & Pollock, preencha as sete dobras, a idade e a equação correspondente.");
      const result=hasAny && age && sex ? calculateJacksonPollock7(siteValues,Number(age),sex,w) : null;
      const {data:student}=await supabase.from("students").select("assigned_professor_id").eq("id",studentId).eq("organization_id",organizationId).single();
      if(!student) throw new Error("Aluno não encontrado ou sem acesso.");
      const payload={
        organization_id:organizationId,student_id:studentId,professor_id:student.assigned_professor_id || (professorId || null),
        assessment_date:date,assessment_type:assessmentType,age_years:age?Number(age):null,equation_sex:sex||null,
        weight_kg:w??null,height_cm:h??null,bmi:computed.bmi??null,
        circumferences:Object.fromEntries(Object.entries(circ).filter(([,v])=>v.trim()!=="").map(([k,v])=>[k,num(v)])),
        jackson_pollock_7:Object.fromEntries(Object.entries(siteValues).filter(([,v])=>v!==undefined)),
        sum_of_skinfolds_mm:result?.sumMm??null,body_density:result?.density??null,body_fat_percent:result?.bodyFatPercent??null,
        fat_mass_kg:result?.fatMassKg??null,fat_free_mass_kg:result?.fatFreeMassKg??null,
        physical_tests:tests.filter(t=>t.name.trim()||t.result.trim()),postural_functional_notes:posture,
        strengths_notes:strengths,difficulties_notes:difficulties,recommendations,next_goals:goals,
        general_notes:notes,next_assessment_date:nextDate||null,status,created_by:userId,updated_by:userId
      };
      const {data,error:e}=await supabase.from("student_assessments").insert(payload).select().single();
      if(e) throw e;
      setSaved(data);await loadHistory(studentId);setMessage(status==="draft"?"Rascunho salvo com sucesso.":"Avaliação salva com sucesso.");
    } catch(e:any) {setError(e?.message||"Não foi possível salvar. Seus dados continuam preenchidos.");}
    finally {setBusy(false);}
  }
  function addTest(){setTests(v=>[...v,{category:testCategories[0],name:"",result:"",unit:"",notes:""}]);}
  function updateTest(i:number,key:string,value:string){setTests(v=>v.map((t,n)=>n===i?{...t,[key]:value}:t));}
  function printReport(a:any=saved) {
    if(!a)return;
    const student=students.find(s=>s.id===a.student_id);
    const value=(v:any,u="")=>v===null||v===undefined?"Não informado":fmt(Number(v),u);
    const dob= a.jackson_pollock_7||{};
    const foldRows=JP7_SITE_LABELS.map(({key,label})=>`<tr><td>${label}</td><td>${value(dob[key]," mm")}</td></tr>`).join("");
    const metric=(title:string,val:any,unit:string,key:string)=>val==null?"":`<article><h3>${title}</h3><strong>${value(val,unit)}</strong><p>${plainLanguage[key]||"Resultado registrado pelo professor."}</p></article>`;
    const testRows=(a.physical_tests||[]).map((t:any)=>`<tr><td>${t.category}</td><td>${t.name}</td><td>${t.result} ${t.unit||""}</td><td>${t.notes||""}</td></tr>`).join("");
    const html=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Minha avaliação física - CT</title><style>body{font:16px Arial,sans-serif;color:#14233d;margin:32px;line-height:1.5}header{background:#10284b;color:white;padding:24px;border-radius:16px}h1{margin:0}h2{color:#1769c2;margin-top:28px}article{border:1px solid #d9e3ef;border-radius:12px;padding:14px;margin:10px 0;break-inside:avoid}strong{font-size:25px;color:#155ca8}table{width:100%;border-collapse:collapse}td,th{padding:9px;border-bottom:1px solid #dce4ed;text-align:left}.note{background:#edf4fc;padding:14px;border-radius:10px}@media print{body{margin:12mm}}</style><body><header><h1>Sua avaliação física</h1><p>CT Personal e Pilates · ${student?.full_name||"Aluno"} · ${new Date(a.assessment_date+"T12:00:00").toLocaleDateString("pt-BR")}</p></header><p>Este relatório explica seus resultados de forma simples. Uma avaliação é um retrato do momento; a evolução é observada comparando avaliações feitas em condições e protocolos semelhantes.</p><h2>Medidas e composição corporal</h2>${metric("Peso",a.weight_kg," kg","weight_kg")}${metric("IMC",a.bmi,"","bmi")}${metric("Percentual de gordura estimado",a.body_fat_percent," %","body_fat_percent")}${metric("Massa de gordura estimada",a.fat_mass_kg," kg","fat_mass_kg")}${metric("Massa livre de gordura estimada",a.fat_free_mass_kg," kg","fat_free_mass_kg")}${metric("Soma das sete dobras",a.sum_of_skinfolds_mm," mm","sum_of_skinfolds_mm")}<h2>Jackson & Pollock — sete dobras</h2><p>As sete medidas são feitas com adipômetro e usadas em uma equação para estimar a composição corporal. O resultado não é uma medição direta.</p><table><tr><th>Local</th><th>Medida</th></tr>${foldRows}</table><h2>Testes físicos e funcionais</h2><table><tr><th>Categoria</th><th>Teste</th><th>Resultado</th><th>Observação</th></tr>${testRows||"<tr><td colspan='4'>Nenhum teste registrado</td></tr>"}</table><h2>O que observamos</h2><p><b>Postura e movimento:</b> ${a.postural_functional_notes||"Não informado"}</p><p><b>Pontos positivos:</b> ${a.strengths_notes||"Não informado"}</p><p><b>Pontos a desenvolver:</b> ${a.difficulties_notes||"Não informado"}</p><p><b>Recomendações:</b> ${a.recommendations||"Não informado"}</p><p><b>Próximas metas:</b> ${a.next_goals||"Não informado"}</p><div class="note"><b>Importante:</b> os resultados são ferramentas de acompanhamento, não diagnósticos. Converse com o professor para entender como eles se relacionam aos seus objetivos.</div></body></html>`;
    const w=window.open("","_blank");if(!w){setError("Permita abrir a janela de impressão para gerar o relatório.");return;}
    w.document.write(html);w.document.close();w.focus();w.print();
  }
  return <main className="ct-assessment">
    <header className="ct-assessment__header"><div><small>CT PERSONAL E PILATES</small><h1>Avaliações físicas</h1><p>Acompanhe medidas, testes e evolução dos alunos.</p></div><button className="ct-btn ct-btn--ghost" onClick={onBack}>Voltar</button></header>
    <section className="ct-panel"><h2>1. Identificação</h2><div className="ct-grid"><label>Aluno<select value={studentId} onChange={e=>{setStudentId(e.target.value);setSaved(null);loadHistory(e.target.value);}}><option value="">Selecione o aluno</option>{students.map(s=><option key={s.id} value={s.id}>{s.full_name}</option>)}</select></label><label>Data<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>Tipo<select value={assessmentType} onChange={e=>setAssessmentType(e.target.value as any)}><option value="initial">Avaliação inicial</option><option value="reassessment">Reavaliação</option><option value="specific">Avaliação específica</option></select></label><label>Idade na data (anos)<input type="number" min="1" max="110" value={age} onChange={e=>setAge(e.target.value)}/><small>{selected?.birth_date?'Calculada pela data de nascimento; você pode ajustar se necessário.':'Informe a idade ou cadastre a data de nascimento do aluno.'}</small></label><label>Equação Jackson & Pollock<select value={sex} onChange={e=>setSex(e.target.value as any)}><option value="">Selecione para calcular</option><option value="male">Equação masculina</option><option value="female">Equação feminina</option></select></label></div><p className="ct-help">A equação precisa da idade e da seleção explícita da fórmula. Não inferimos esses dados automaticamente.</p></section>
    <section className="ct-panel"><h2>2. Medidas corporais</h2><div className="ct-grid"><label>Peso (kg)<input inputMode="decimal" value={weight} onChange={e=>setWeight(e.target.value)} placeholder="Ex.: 72,5"/><small>{plainLanguage.weight_kg}</small></label><label>Altura (cm)<input inputMode="decimal" value={height} onChange={e=>setHeight(e.target.value)} placeholder="Ex.: 172"/></label><label>IMC calculado<input readOnly value={computed.bmi??""}/><small>{plainLanguage.bmi}</small></label></div><h3>Circunferências (cm)</h3><div className="ct-grid">{circumferenceLabels.map(label=><label key={label}>{label}<input inputMode="decimal" value={circ[label]||""} onChange={e=>setCirc(v=>({...v,[label]:e.target.value}))}/></label>)}</div></section>
    <section className="ct-panel"><h2>3. Jackson & Pollock — sete dobras</h2><p className="ct-help">Meça com adipômetro e informe cada resultado em milímetros. A soma e as estimativas são calculadas automaticamente quando todos os campos necessários estiverem preenchidos.</p><div className="ct-grid">{JP7_SITE_LABELS.map(({key,label})=><label key={key}>{label} (mm)<input inputMode="decimal" value={sites[key]} onChange={e=>setSites(v=>({...v,[key]:e.target.value}))}/></label>)}</div><div className="ct-results"><div><small>Soma das dobras</small><strong>{fmt(computed.result?.sumMm??computed.sum," mm")}</strong></div><div><small>Gordura corporal estimada</small><strong>{fmt(computed.result?.bodyFatPercent," %")}</strong></div><div><small>Massa gorda</small><strong>{fmt(computed.result?.fatMassKg," kg")}</strong></div><div><small>Massa livre de gordura</small><strong>{fmt(computed.result?.fatFreeMassKg," kg")}</strong></div></div><p className="ct-help">Estimativa pelo protocolo Jackson & Pollock de 7 dobras e conversão de Siri. A equação tem faixa etária de aplicação; confirme a adequação do protocolo ao avaliado. Não é diagnóstico nem medição direta.</p></section>
    <section className="ct-panel"><h2>4. Testes físicos e funcionais</h2>{tests.map((t,i)=><div className="ct-test" key={i}><label>Categoria<select value={t.category} onChange={e=>updateTest(i,"category",e.target.value)}>{testCategories.map(c=><option key={c}>{c}</option>)}</select></label><label>Nome do teste<input value={t.name} onChange={e=>updateTest(i,"name",e.target.value)} placeholder="Ex.: sentar e levantar"/></label><label>Resultado<input value={t.result} onChange={e=>updateTest(i,"result",e.target.value)}/></label><label>Unidade<input value={t.unit} onChange={e=>updateTest(i,"unit",e.target.value)} placeholder="repetições, segundos..."/></label><label>Observações<input value={t.notes} onChange={e=>updateTest(i,"notes",e.target.value)}/></label><button className="ct-btn ct-btn--ghost" onClick={()=>setTests(v=>v.filter((_,n)=>n!==i))}>Remover teste</button></div>)}<button className="ct-btn" onClick={addTest}>+ Adicionar teste</button></section>
    <section className="ct-panel"><h2>5. Análise e orientações</h2><div className="ct-grid"><label className="ct-wide">Postura e movimento<textarea value={posture} onChange={e=>setPosture(e.target.value)}/></label><label className="ct-wide">Pontos positivos e evolução<textarea value={strengths} onChange={e=>setStrengths(e.target.value)}/></label><label className="ct-wide">Pontos a desenvolver<textarea value={difficulties} onChange={e=>setDifficulties(e.target.value)}/></label><label className="ct-wide">Recomendações do professor<textarea value={recommendations} onChange={e=>setRecommendations(e.target.value)}/></label><label className="ct-wide">Metas para o próximo período<textarea value={goals} onChange={e=>setGoals(e.target.value)}/></label><label>Data sugerida para reavaliação<input type="date" value={nextDate} onChange={e=>setNextDate(e.target.value)}/></label><label className="ct-wide">Observações gerais<textarea value={notes} onChange={e=>setNotes(e.target.value)}/></label></div></section>
    {error&&<p className="ct-alert ct-alert--error" role="alert">{error}</p>}{message&&<p className="ct-alert ct-alert--success" role="status">{message}</p>}
    <div className="ct-actions"><button className="ct-btn ct-btn--ghost" disabled={busy} onClick={()=>save("draft")}>{busy?"Salvando...":"Salvar rascunho"}</button><button className="ct-btn" disabled={busy} onClick={()=>save("completed")}>{busy?"Salvando avaliação...":"Concluir avaliação"}</button>{saved&&<button className="ct-btn ct-btn--light" onClick={()=>printReport(saved)}>Gerar relatório para o aluno</button>}</div>
    <section className="ct-panel"><h2>Histórico e evolução</h2>{!studentId?<p className="ct-help">Selecione um aluno para consultar o histórico.</p>:history.length===0?<p className="ct-help">Este aluno ainda não possui avaliações registradas.</p>:<><p className="ct-help">Compare avaliações concluídas para acompanhar mudanças. Use técnica e condições de medição semelhantes.</p>{(()=>{const done=history.filter(a=>a.status==="completed");const latest=done[0];const previous=done[1];const metrics=[{label:"Peso",key:"weight_kg",unit:" kg"},{label:"Gordura estimada",key:"body_fat_percent",unit:"%"},{label:"Massa gorda",key:"fat_mass_kg",unit:" kg"},{label:"Soma das sete dobras",key:"sum_of_skinfolds_mm",unit:" mm"},{label:"Cintura",key:"waist",unit:" cm"}];const get=(a:any,k:string)=>k==="waist"?Number(a?.circumferences?.["Cintura"]??NaN):Number(a?.[k]??NaN);return <>{latest&&<><div className="ct-evolution__dates"><span>Mais recente: <b>{new Date(latest.assessment_date+"T12:00:00").toLocaleDateString("pt-BR")}</b></span>{previous&&<span>Anterior: <b>{new Date(previous.assessment_date+"T12:00:00").toLocaleDateString("pt-BR")}</b></span>}</div>{previous?<div className="ct-compare">{metrics.map(m=>{const n=get(latest,m.key),p=get(previous,m.key),d=n-p;return <article key={m.key}><small>{m.label}</small><b>{Number.isFinite(n)?fmt(n,m.unit):"—"}</b><span>{Number.isFinite(n)&&Number.isFinite(p)?(d>0?"+":"")+fmt(d,m.unit)+" desde a avaliação anterior":"Sem dados para comparar"}</span></article>;})}</div>:<p className="ct-help">Registre uma segunda avaliação concluída para liberar a comparação automática.</p>}</>}{history.map(a=><article className="ct-history" key={a.id}><div><b>{new Date(a.assessment_date+"T12:00:00").toLocaleDateString("pt-BR")}</b><small>{a.assessment_type==="initial"?"Inicial":a.assessment_type==="reassessment"?"Reavaliação":"Específica"} · {a.status==="completed"?"Concluída":"Rascunho"}</small></div><div><b>{fmt(a.body_fat_percent," %")}</b><small>Gordura estimada</small></div><button className="ct-btn ct-btn--light" onClick={()=>printReport(a)}>Relatório</button></article>)}</>;})()}</>}</section>
  </main>;
}
