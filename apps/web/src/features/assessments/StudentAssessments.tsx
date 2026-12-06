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

type ChartPoint = {label:string;value:number};
function TrendChart({title,unit,points,color,description}:{title:string;unit:string;points:ChartPoint[];color:string;description?:string}) {
 const valid=points.filter(p=>Number.isFinite(p.value));
 if(!valid.length)return <article className="ct-chart"><h3>{title}</h3><p className="ct-help">Sem dados suficientes para este gráfico.</p></article>;
 const min=Math.min(...valid.map(p=>p.value)),max=Math.max(...valid.map(p=>p.value));
 const span=Math.max(max-min,Math.abs(max)*0.08,1);
 const low=Math.max(0,min-span*.2),high=max+span*.2;
 const x=(i:number)=>valid.length===1?160:22+i*276/(valid.length-1);
 const y=(v:number)=>116-(v-low)/(high-low)*88;
 const path=valid.map((p,i)=>(i?"L":"M")+x(i)+","+y(p.value)).join(" ");
 return <article className="ct-chart"><div className="ct-chart__head"><h3>{title}</h3><span>{valid.length} avaliações</span></div><svg viewBox="0 0 320 150" role="img" aria-label={title+" ao longo das avaliações"}><line x1="18" y1="28" x2="302" y2="28" stroke="#e4ebf4"/><line x1="18" y1="72" x2="302" y2="72" stroke="#e4ebf4"/><line x1="18" y1="116" x2="302" y2="116" stroke="#e4ebf4"/><path d={path} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>{valid.map((p,i)=><g key={i}><circle cx={x(i)} cy={y(p.value)} r="5" fill={color} stroke="white" strokeWidth="2"/><text x={x(i)} y={Math.max(12,y(p.value)-11)} textAnchor="middle" fontSize="9" fontWeight="700" fill="#19395f">{p.value.toLocaleString("pt-BR",{maximumFractionDigits:1})}</text><text x={x(i)} y="139" textAnchor="middle" fontSize="8" fill="#71839b">{p.label}</text></g>)}</svg>{description&&<p>{description}</p>}<small>Valores em {unit}</small></article>;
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
    const esc=(v:any)=>String(v??"Não informado").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch] as string));
    const value=(v:any,u="")=>v===null||v===undefined?"Não informado":esc(fmt(Number(v),u));
    const dob=a.jackson_pollock_7||{};
    const foldRows=JP7_SITE_LABELS.map(({key,label})=>`<tr><td>${esc(label)}</td><td>${value(dob[key]," mm")}</td></tr>`).join("");
    const metric=(title:string,val:any,unit:string,key:string)=>val==null?"":`<article class="metric"><span>${esc(title)}</span><strong>${value(val,unit)}</strong><p>${esc(plainLanguage[key]||"Resultado registrado pelo professor.")}</p></article>`;
    const testRows=(a.physical_tests||[]).map((t:any)=>`<tr><td>${esc(t.category)}</td><td>${esc(t.name)}</td><td>${esc(t.result)} ${esc(t.unit||"")}</td><td>${esc(t.notes||"—")}</td></tr>`).join("");
    const circumferenceRows=Object.entries(a.circumferences||{}).map(([k,v])=>`<tr><td>${esc(k)}</td><td>${esc(v)} cm</td></tr>`).join("");
    const completedHistory=history.filter(item=>item.status==="completed"&&item.student_id===a.student_id).slice().sort((x,y)=>x.assessment_date.localeCompare(y.assessment_date));
    const chartSvg=(title:string,unit:string,key:string,color:string)=>{
      const pts=completedHistory.map((item,i)=>({label:new Date(item.assessment_date+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit",year:"2-digit"}),value:item[key]})).filter(p=>p.value!==null&&p.value!==undefined&&Number.isFinite(Number(p.value))).map(p=>({...p,value:Number(p.value)}));
      if(pts.length<2)return "";
      const min=Math.min(...pts.map(p=>p.value)),max=Math.max(...pts.map(p=>p.value)),span=Math.max(max-min,Math.abs(max)*.08,1),low=Math.max(0,min-span*.2),high=max+span*.2;
      const x=(i:number)=>pts.length===1?160:30+i*540/(pts.length-1),y=(v:number)=>150-(v-low)/(high-low)*112;
      const path=pts.map((p,i)=>(i?"L":"M")+x(i)+","+y(p.value)).join(" ");
      return `<article class="pdf-chart"><h3>${esc(title)}</h3><svg viewBox="0 0 600 190" role="img" aria-label="${esc(title)}"><line x1="24" y1="38" x2="576" y2="38" stroke="#e4ebf4"/><line x1="24" y1="94" x2="576" y2="94" stroke="#e4ebf4"/><line x1="24" y1="150" x2="576" y2="150" stroke="#e4ebf4"/><path d="${path}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>${pts.map((p,i)=>`<g><circle cx="${x(i)}" cy="${y(p.value)}" r="6" fill="${color}" stroke="white" stroke-width="2"/><text x="${x(i)}" y="${Math.max(18,y(p.value)-13)}" text-anchor="middle" font-size="12" font-weight="700" fill="#173b66">${p.value.toLocaleString("pt-BR",{maximumFractionDigits:1})}</text><text x="${x(i)}" y="176" text-anchor="middle" font-size="11" fill="#71839b">${esc(p.label)}</text></g>`).join("")}</svg><small>Valores em ${esc(unit)} · ${pts.length} avaliações</small></article>`;
    };
    const firstAssessment=completedHistory[0],lastAssessment=completedHistory[completedHistory.length-1];
    const deltaText=(label:string,key:string,unit:string)=>{const first=Number(firstAssessment?.[key]),last=Number(lastAssessment?.[key]);if(!Number.isFinite(first)||!Number.isFinite(last))return "";const d=last-first;return `<div class="outcome-item"><small>${esc(label)}</small><b>${d>0?"+":""}${esc(fmt(d,unit))}</b><span>Primeira: ${esc(fmt(first,unit))} · Mais recente: ${esc(fmt(last,unit))}</span></div>`;};
    const evolutionSummary=completedHistory.length>=2?`<h2>Resultado da evolução</h2><p class="chart-intro">Variação entre a primeira e a avaliação mais recente (${completedHistory.length} avaliações concluídas).</p><div class="outcome-grid">${deltaText("Massa gorda estimada","fat_mass_kg"," kg")}${deltaText("Massa livre de gordura","fat_free_mass_kg"," kg")}${deltaText("Percentual de gordura","body_fat_percent"," p.p.")}${deltaText("Peso corporal","weight_kg"," kg")}</div><p class="chart-intro">Variações são descritivas, não classificações automáticas de sucesso. Massa livre de gordura inclui água, ossos e outros tecidos, não sendo medida direta de músculo.</p>`:"";
    const evolutionCharts=completedHistory.length>=2?`${evolutionSummary}<h2>Evolução entre avaliações</h2><p class="chart-intro">Comparação cronológica das avaliações concluídas deste aluno. Os gráficos são incluídos neste PDF.</p><div class="pdf-charts">${chartSvg("Peso corporal","kg","weight_kg","#2875c7")}${chartSvg("Massa gorda estimada","kg","fat_mass_kg","#d97757")}${chartSvg("Massa livre de gordura estimada","kg","fat_free_mass_kg","#299b83")}${chartSvg("Percentual de gordura estimado","%","body_fat_percent","#7964bd")}${chartSvg("Soma das sete dobras","mm","sum_of_skinfolds_mm","#3978aa")}</div><p class="chart-intro">A massa livre de gordura inclui músculos, água, ossos e outros tecidos; não representa uma medição direta de massa muscular. Interprete as mudanças junto aos objetivos e às condições de avaliação.</p>`:"";
    const html=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Relatório CT · ${esc(student?.full_name||"Aluno")}</title><style>
      *{box-sizing:border-box}body{margin:0;background:#eef3fa;color:#142b4b;font:15px/1.55 Inter,Arial,sans-serif}.toolbar{position:sticky;top:0;z-index:5;background:#10284b;color:white;padding:12px max(16px,calc((100% - 850px)/2));display:flex;align-items:center;justify-content:space-between;gap:10px;box-shadow:0 4px 18px #10284b30}.toolbar span{font-weight:700}.toolbar button{border:0;border-radius:12px;padding:13px 18px;font-weight:800;background:#3c83e8;color:white;font-size:15px}.toolbar button:disabled{opacity:.6}.page{max-width:850px;margin:24px auto;padding:0 18px 48px}.sheet{background:white;border-radius:22px;overflow:hidden;box-shadow:0 12px 40px #18365c12}.hero{padding:34px;background:linear-gradient(125deg,#10284b,#174c83);color:white}.brand{display:flex;align-items:center;gap:13px;margin-bottom:25px}.brandmark{width:62px;height:62px;border-radius:17px;background:linear-gradient(145deg,#59a2ff,#1455a5);display:grid;place-items:center;color:white;font-size:27px;font-weight:900;box-shadow:inset 0 -5px 0 #0d3975}.brand small{display:block;letter-spacing:2px;font-size:10px;opacity:.8}.brand b{font-size:14px;letter-spacing:1px}.eyebrow{letter-spacing:2px;font-size:11px;color:#a9d1ff;font-weight:800}.hero h1{font-size:34px;line-height:1.1;margin:8px 0}.hero p{margin:8px 0 0;color:#d7e8ff}.intro{padding:22px 34px;background:#f5f8fd;color:#5e718d}.content{padding:8px 34px 34px}.content h2{color:#1768bd;font-size:19px;margin:28px 0 12px;padding-bottom:9px;border-bottom:1px solid #dce7f4}.metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.outcome-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.outcome-item{padding:13px;border:1px solid #dce7f4;border-radius:12px;background:#f3f7fc;break-inside:avoid}.outcome-item small,.outcome-item span{display:block;color:#657b94;font-size:11px}.outcome-item b{display:block;font-size:20px;color:#1768bd;margin:5px 0}.pdf-charts{display:grid;grid-template-columns:1fr 1fr;gap:12px}.pdf-chart{border:1px solid #dce7f4;border-radius:13px;padding:13px;break-inside:avoid}.pdf-chart h3{font-size:14px;color:#173b66;margin:0 0 5px}.pdf-chart svg{width:100%;height:auto;display:block}.pdf-chart small,.chart-intro{font-size:11px;color:#687d96}.chart-intro{line-height:1.5}@media(max-width:600px){.pdf-charts{grid-template-columns:1fr}}@media print{.pdf-chart{break-inside:avoid}}.metric{border:1px solid #dce7f4;border-radius:14px;padding:16px;break-inside:avoid}.metric span{font-weight:800;color:#536984}.metric strong{display:block;font-size:25px;color:#1768bd;margin:8px 0}.metric p{margin:0;color:#6b7c93;font-size:12px}.metric:first-child{grid-column:span 2;background:#f4f8ff}table{width:100%;border-collapse:collapse;font-size:13px}td,th{text-align:left;padding:10px 8px;border-bottom:1px solid #e4ebf3}th{color:#4b6482;background:#f4f7fb}.notes p{margin:10px 0}.note{background:#edf4ff;padding:16px;border-radius:12px;color:#39516f;margin-top:22px}.footer{border-top:1px solid #e1eaf4;padding:18px 34px;color:#8291a6;font-size:11px;display:flex;justify-content:space-between}.empty{color:#8190a5}@media(max-width:600px){.hero{padding:25px 22px}.hero h1{font-size:29px}.intro,.content{padding-left:22px;padding-right:22px}.metrics{grid-template-columns:1fr}.metric:first-child{grid-column:auto}.toolbar{padding:10px 12px}.toolbar span{font-size:12px}.toolbar button{padding:11px 13px;font-size:13px}.page{margin:12px auto;padding:0 9px 30px}.footer{padding:16px 22px}}@media print{body{background:white}.toolbar{display:none}.page{margin:0;padding:0;max-width:none}.sheet{box-shadow:none;border-radius:0}}
      </style><body><nav class="toolbar"><span>CT PERSONAL E PILATES · RELATÓRIO</span><button id="download">Baixar PDF ↓</button></nav><main class="page"><div class="sheet" id="report"><header class="hero"><div class="brand"><div class="brandmark">CT</div><div><small>CENTRO DE TREINAMENTO</small><b>PERSONAL E PILATES</b></div></div><div class="eyebrow">RELATÓRIO DE ACOMPANHAMENTO</div><h1>Avaliação física</h1><p><b>${esc(student?.full_name||"Aluno")}</b><br>${new Date(a.assessment_date+"T12:00:00").toLocaleDateString("pt-BR")} · ${a.assessment_type==="initial"?"Avaliação inicial":a.assessment_type==="reassessment"?"Reavaliação":"Avaliação específica"}</p></header><div class="intro">Este relatório apresenta um retrato da avaliação nesta data. A evolução deve ser observada comparando avaliações realizadas com protocolos e condições semelhantes.</div><section class="content"><h2>Medidas e composição corporal</h2><div class="metrics">${metric("Peso",a.weight_kg," kg","weight_kg")}${metric("IMC",a.bmi,"","bmi")}${metric("Gordura corporal estimada",a.body_fat_percent," %","body_fat_percent")}${metric("Massa gorda estimada",a.fat_mass_kg," kg","fat_mass_kg")}${metric("Massa livre de gordura",a.fat_free_mass_kg," kg","fat_free_mass_kg")}${metric("Soma das sete dobras",a.sum_of_skinfolds_mm," mm","sum_of_skinfolds_mm")}</div>${evolutionCharts}<h2>Circunferências corporais</h2><table><tr><th>Região</th><th>Medida</th></tr>${circumferenceRows||"<tr><td colspan='2' class='empty'>Nenhuma circunferência registrada</td></tr>"}</table><h2>Jackson & Pollock · sete dobras</h2><table><tr><th>Local</th><th>Medida</th></tr>${foldRows}</table><h2>Testes físicos e funcionais</h2><table><tr><th>Categoria</th><th>Teste</th><th>Resultado</th><th>Observação</th></tr>${testRows||"<tr><td colspan='4' class='empty'>Nenhum teste registrado</td></tr>"}</table><h2>Análise e orientações do professor</h2><div class="notes"><p><b>Postura e movimento:</b> ${esc(a.postural_functional_notes)}</p><p><b>Pontos positivos:</b> ${esc(a.strengths_notes)}</p><p><b>Pontos a desenvolver:</b> ${esc(a.difficulties_notes)}</p><p><b>Recomendações:</b> ${esc(a.recommendations)}</p><p><b>Metas para o próximo período:</b> ${esc(a.next_goals)}</p><p><b>Observações:</b> ${esc(a.notes)}</p></div><div class="note"><b>Importante:</b> os resultados são ferramentas de acompanhamento, não diagnósticos. As estimativas dependem do protocolo, da técnica e das condições de medição.</div></section><footer class="footer"><span>CT Personal e Pilates</span><span>Documento confidencial · ${new Date().toLocaleDateString("pt-BR")}</span></footer></div></main><script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script><script>
      const btn=document.getElementById('download');btn.addEventListener('click',async()=>{if(!window.html2pdf){alert('Não foi possível carregar o gerador de PDF. Verifique sua conexão e tente novamente.');return;}btn.disabled=true;btn.textContent='Gerando PDF...';try{await window.html2pdf().set({margin:[8,8,8,8],filename:'CT-Avaliacao-${esc((student?.full_name||"aluno").replace(/[^a-z0-9]+/gi,"-"))}-${a.assessment_date}.pdf',image:{type:'jpeg',quality:.96},html2canvas:{scale:2,useCORS:true,backgroundColor:'#ffffff'},jsPDF:{unit:'mm',format:'a4',orientation:'portrait'},pagebreak:{mode:['css','legacy']}}).from(document.getElementById('report')).save();}catch(e){alert('Não foi possível gerar o PDF. Tente novamente.');}finally{btn.disabled=false;btn.textContent='Baixar PDF ↓';}});
      </script></body></html>`;
    const w=window.open("","_blank");if(!w){setError("Permita abrir uma nova aba para visualizar o relatório.");return;}
    w.document.open();w.document.write(html);w.document.close();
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
    <section className="ct-panel"><h2>Histórico e evolução</h2>{!studentId?<p className="ct-help">Selecione um aluno para consultar o histórico.</p>:history.length===0?<p className="ct-help">Este aluno ainda não possui avaliações registradas.</p>:<><p className="ct-help">Compare avaliações concluídas para acompanhar mudanças. Use técnica e condições de medição semelhantes.</p>{(()=>{const done=history.filter(a=>a.status==="completed");const latest=done[0];const previous=done[1];const metrics=[{label:"Peso",key:"weight_kg",unit:" kg"},{label:"Gordura estimada",key:"body_fat_percent",unit:"%"},{label:"Massa gorda",key:"fat_mass_kg",unit:" kg"},{label:"Soma das sete dobras",key:"sum_of_skinfolds_mm",unit:" mm"},{label:"Cintura",key:"waist",unit:" cm"}];const get=(a:any,k:string)=>k==="waist"?Number(a?.circumferences?.["Cintura"]??NaN):Number(a?.[k]??NaN);const trendPoints=(key:string)=>[...done].reverse().filter(a=>a[key]!==null&&a[key]!==undefined&&Number.isFinite(Number(a[key]))).map(a=>({label:new Date(a.assessment_date+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit",year:"2-digit"}),value:Number(a[key])}));return <>{latest&&<><div className="ct-evolution__dates"><span>Mais recente: <b>{new Date(latest.assessment_date+"T12:00:00").toLocaleDateString("pt-BR")}</b></span>{previous&&<span>Anterior: <b>{new Date(previous.assessment_date+"T12:00:00").toLocaleDateString("pt-BR")}</b></span>}</div>{previous?<div className="ct-compare">{metrics.map(m=>{const n=get(latest,m.key),p=get(previous,m.key),d=n-p;return <article key={m.key}><small>{m.label}</small><b>{Number.isFinite(n)?fmt(n,m.unit):"—"}</b><span>{Number.isFinite(n)&&Number.isFinite(p)?(d>0?"+":"")+fmt(d,m.unit)+" desde a avaliação anterior":"Sem dados para comparar"}</span></article>;})}</div>:<p className="ct-help">Registre uma segunda avaliação concluída para liberar a comparação automática.</p>}{done.length>=2&&<><div className="ct-outcome"><div><small>RESULTADO DA EVOLUÇÃO</small><b>Primeira avaliação → mais recente</b><span>{done.length} avaliações concluídas</span></div><div className="ct-outcome-grid">{[{label:"Massa gorda",key:"fat_mass_kg",unit:" kg"},{label:"Massa livre de gordura",key:"fat_free_mass_kg",unit:" kg"},{label:"Gordura corporal",key:"body_fat_percent",unit:" p.p."},{label:"Peso corporal",key:"weight_kg",unit:" kg"}].map(m=>{const first=[...done].reverse().find(a=>a[m.key]!==null&&a[m.key]!==undefined),last=done.find(a=>a[m.key]!==null&&a[m.key]!==undefined);const delta=first&&last?Number(last[m.key])-Number(first[m.key]):NaN;return <article key={m.key}><small>{m.label}</small><b>{Number.isFinite(delta)?(delta>0?"+":"")+fmt(delta,m.unit):"—"}</b><span>{first&&last?fmt(Number(first[m.key]),m.unit)+" → "+fmt(Number(last[m.key]),m.unit):"Dados insuficientes"}</span></article>})}</div><p>Comparação da primeira à avaliação mais recente. A massa livre de gordura inclui água, ossos e outros tecidos; não é uma medição direta de massa muscular. As variações devem ser interpretadas conforme os objetivos e as condições de avaliação.</p></div><div className="ct-chart-grid"><TrendChart title="Peso corporal" unit="kg" color="#2875c7" points={trendPoints("weight_kg")}/><TrendChart title="Massa gorda estimada" unit="kg" color="#d97757" description="Estimativa de gordura corporal em quilogramas." points={trendPoints("fat_mass_kg")}/><TrendChart title="Massa livre de gordura" unit="kg" color="#299b83" description="Inclui músculos, água, ossos e outros tecidos; não representa uma medição direta de massa muscular." points={trendPoints("fat_free_mass_kg")}/><TrendChart title="Percentual de gordura estimado" unit="%" color="#7964bd" points={trendPoints("body_fat_percent")}/></div><p className="ct-chart__note">As linhas mostram os resultados registrados em cada avaliação concluída. Aumento ou redução não é automaticamente classificado como bom ou ruim: interprete junto aos objetivos do aluno, à técnica de medição e às condições de avaliação.</p></>}</>}{history.map(a=><article className="ct-history" key={a.id}><div><b>{new Date(a.assessment_date+"T12:00:00").toLocaleDateString("pt-BR")}</b><small>{a.assessment_type==="initial"?"Inicial":a.assessment_type==="reassessment"?"Reavaliação":"Específica"} · {a.status==="completed"?"Concluída":"Rascunho"}</small></div><div><b>{fmt(a.body_fat_percent," %")}</b><small>Gordura estimada</small></div><button className="ct-btn ct-btn--light" onClick={()=>printReport(a)}>Relatório</button></article>)}</>;})()}</>}</section>
  </main>;
}
