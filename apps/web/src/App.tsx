import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import StudentAssessments from './features/assessments/StudentAssessments';
import Students from './features/students/Students';
import Agenda from './features/agenda/Agenda';
import { supabase, supabaseReady } from './lib/supabaseClient';

const OWNER_BOOTSTRAP_EMAIL = 'fabriciogerolinjr@gmail.com';

type Membership = { organization_id: string; role: string; status: string; organizations?: { name: string; slug: string }[] | null };
type Student = { id: string; full_name: string; birth_date: string | null; modality: 'pilates' | 'musculacao' | 'ambos' | null; assigned_professor_id: string | null; phone: string | null; email: string | null; status: string; notes: string | null };

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [firstAccess, setFirstAccess] = useState(false);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [professorId, setProfessorId] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [page, setPage] = useState<'home' | 'assessments' | 'students' | 'newStudent' | 'agenda'>('home');
  const [refreshing, setRefreshing] = useState(false);
  const canAssess = ['owner','admin','professor'].includes(membership?.role || '');

  useEffect(() => {
    if (!supabase) { setChecking(false); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setChecking(false); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  async function loadWorkspace() {
    if (!supabase || !session?.user) return;
    setRefreshing(true); setError('');
    try {
      const { data: memberships, error: membershipError } = await supabase
        .from('organization_memberships')
        .select('organization_id, role, status, organizations(name, slug)')
        .eq('user_id', session.user.id).eq('status', 'active');
      if (membershipError) throw membershipError;
      const active = (memberships || [])[0] as Membership | undefined;
      if (!active) { setMembership(null); return; }
      setMembership(active);
      const { data: professor } = await supabase.from('professor_settings')
        .select('id').eq('organization_id', active.organization_id)
        .eq('professor_user_id', session.user.id).maybeSingle();
      setProfessorId(professor?.id || '');
      const { data: people, error: peopleError } = await supabase.from('students')
        .select('id, full_name, birth_date, modality, assigned_professor_id, phone, email, status, notes')
        .eq('organization_id', active.organization_id)
        .order('full_name');
      if (peopleError) throw peopleError;
      setStudents((people || []) as Student[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar seu espaço de trabalho.');
    } finally { setRefreshing(false); }
  }

  useEffect(() => { if (session) void loadWorkspace(); }, [session?.user?.id]);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setError(''); setNotice('');
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (signInError) setError('Não foi possível entrar. Confira e-mail e senha ou confirme se seu convite já foi aceito.');
    setBusy(false);
  }

  async function createOwnerAccount(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    if (password.length < 8) { setError('Crie uma senha com pelo menos 8 caracteres.'); return; }
    if (password !== confirmPassword) { setError('As senhas não coincidem.'); return; }
    setBusy(true); setError(''); setNotice('');
    const { data, error: signupError } = await supabase.auth.signUp({
      email: OWNER_BOOTSTRAP_EMAIL,
      password,
      options: { emailRedirectTo: `${window.location.origin}/ct-gestao/` }
    });
    if (signupError) {
      setError(signupError.message.toLowerCase().includes('already') ? 'Este e-mail já possui uma conta. Volte para entrar ou use “Esqueci minha senha”.' : 'Não foi possível iniciar o primeiro acesso. Tente novamente ou fale com o suporte.');
    } else if (data.session) {
      setNotice('Conta criada. Seu acesso de proprietário foi ativado.');
    } else {
      setNotice('Cadastro iniciado! Confira a caixa de entrada desse e-mail e confirme o endereço para liberar o acesso.');
    }
    setBusy(false);
  }

  async function resetPassword() {
    if (!supabase || !email.trim()) { setError('Digite seu e-mail para receber o link de redefinição.'); return; }
    setBusy(true); setError(''); setNotice('');
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim());
    if (resetError) setError(resetError.message);
    else setNotice('Se o e-mail estiver cadastrado, você receberá as instruções para redefinir a senha.');
    setBusy(false);
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut(); setMembership(null); setStudents([]); setPage('home');
  }

  const orgName = membership?.organizations?.[0]?.name || 'CT Personal e Pilates';
  const roleName = useMemo(() => ({ owner: 'Proprietário', admin: 'Administrador', manager: 'Gestor', finance: 'Financeiro', reception: 'Recepção', professor: 'Professor', student: 'Aluno' } as Record<string,string>)[membership?.role || ''] || membership?.role || '', [membership?.role]);

  if (!supabaseReady) return <main className="setup-screen"><section className="login-card"><Brand/><h1>Configuração necessária</h1><p>O aplicativo está criado, mas faltam as variáveis de conexão. Configure a URL e a chave pública do Supabase no ambiente de publicação.</p></section></main>;
  if (checking) return <main className="setup-screen"><div className="loading-card">Carregando o CT Gestão…</div></main>;
  if (!session) return <main className="setup-screen"><section className="login-card"><Brand/><p className="eyebrow">SEU CT, MAIS ORGANIZADO</p><h1>{firstAccess ? 'Primeiro acesso do proprietário' : 'Bem-vindo de volta'}</h1><p className="muted">{firstAccess ? 'Crie sua senha para ativar o acesso principal do CT.' : 'Entre com o e-mail e a senha do seu acesso autorizado.'}</p><form onSubmit={firstAccess ? createOwnerAccount : signIn}>
    <label>E-mail<input type="email" autoComplete="username" value={firstAccess ? OWNER_BOOTSTRAP_EMAIL : email} onChange={e=>setEmail(e.target.value)} readOnly={firstAccess} required placeholder="seu@email.com"/></label>
    <label>Senha<input type="password" autoComplete={firstAccess ? 'new-password' : 'current-password'} value={password} onChange={e=>setPassword(e.target.value)} required placeholder={firstAccess ? 'Crie uma senha (mínimo 8 caracteres)' : 'Sua senha'}/></label>
    {firstAccess && <label>Confirme sua senha<input type="password" autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} required placeholder="Digite a senha novamente"/></label>}
    {error && <div className="alert error">{error}</div>}{notice && <div className="alert success">{notice}</div>}
    <button className="primary full" disabled={busy}>{busy ? (firstAccess ? 'Criando acesso…' : 'Entrando…') : (firstAccess ? 'Criar meu acesso de proprietário' : 'Entrar no CT Gestão')}</button>
    {!firstAccess && <button type="button" className="text-button" onClick={resetPassword} disabled={busy}>Esqueci minha senha</button>}
    <button type="button" className="text-button" onClick={()=>{setFirstAccess(!firstAccess);setPassword('');setConfirmPassword('');setError('');setNotice('');}} disabled={busy}>{firstAccess ? 'Voltar para entrar' : 'Primeiro acesso do proprietário'}</button>
  </form><p className="security-note">Acesso restrito. O primeiro cadastro está limitado ao e-mail autorizado do proprietário.</p></section></main>;

  if (!membership) return <main className="setup-screen"><section className="login-card"><Brand/><h1>Acesso ainda não vinculado</h1><p>Sua conta foi autenticada, mas ainda não possui um vínculo ativo com a organização CT Personal e Pilates. O acesso precisa ser associado ao perfil correto antes de abrir os dados.</p>{error && <div className="alert error">{error}</div>}<button className="secondary full" onClick={()=>void loadWorkspace()} disabled={refreshing}>{refreshing?'Verificando…':'Verificar novamente'}</button><button className="text-button" onClick={signOut}>Sair</button></section></main>;

  if (page === 'students' || page === 'newStudent') return <Students supabase={supabase!} organizationId={membership.organization_id} students={students} canManage={['owner','admin'].includes(membership.role)} userId={session.user.id} initialMode={page==='newStudent'?'new':'list'} onBack={()=>setPage('home')} onRefresh={loadWorkspace}/>;

  if (page === 'agenda') return <Agenda supabase={supabase!} organizationId={membership.organization_id} userId={session.user.id} students={students} onBack={()=>setPage('home')}/>;

  if (page === 'assessments') return <StudentAssessments supabase={supabase!} organizationId={membership.organization_id} professorId={professorId} userId={session.user.id} students={['owner','admin'].includes(membership.role) ? students : students.filter(s=>Boolean(s.assigned_professor_id))} onBack={()=>setPage('home')}/>;

  return <main className="app-shell"><header className="topbar"><Brand compact/><div className="account"><span>{session.user.email}</span><button className="text-button" onClick={signOut}>Sair</button></div></header><section className="welcome"><div><p className="eyebrow">CENTRO DE TREINAMENTO <span>•</span> PAINEL DE GESTÃO</p><h1>Seu CT. Sua equipe. <span>Em movimento.</span></h1><p>Gestão simples, atendimento próximo e evolução todos os dias.</p></div><div className="role-chip"><span className="role-dot"/> {roleName}</div></section>
    <section className="workspace-card"><div><span className="muted">Organização</span><h2>{orgName}</h2><p className="muted">Área segura conectada ao Supabase</p></div><button className="icon-button" onClick={()=>void loadWorkspace()} disabled={refreshing} aria-label="Atualizar"><span className={refreshing?'spin':''}>↻</span></button></section>
    {error && <div className="alert error">{error}</div>}
    <div className="modules-heading"><div><p className="eyebrow">ÁREA DE TRABALHO</p><h2 className="section-title">O que vamos fazer hoje?</h2></div><span>CT PERSONAL E PILATES</span></div><div className="module-grid">{canAssess && <button className="module-card" onClick={()=>setPage('assessments')}><span className="module-icon">◉</span><strong>Avaliações físicas</strong><small>Medidas, testes e evolução</small><span className="module-arrow">›</span></button>}{!canAssess && <div className="module-card disabled"><strong>Avaliações físicas</strong><small>Acesso restrito ao professor e à gestão</small></div>}<button className="module-card" onClick={()=>setPage('agenda')}><span className="module-icon">▦</span><strong>Agenda</strong><small>Horários e disponibilidade das aulas</small><span className="module-arrow">›</span></button>{['owner','admin'].includes(membership.role)&&<button className="module-card" onClick={()=>setPage("newStudent")}><span className="module-icon">＋</span><strong>Cadastrar aluno</strong><small>Novo cadastro de aluno</small><span className="module-arrow">›</span></button>}<button className="module-card" onClick={()=>setPage("students")}><span className="module-icon">♙</span><strong>Alunos</strong><small>Lista, avaliações e financeiro</small><span className="module-arrow">›</span></button><div className="module-card disabled"><span className="module-icon">▤</span><strong>Financeiro</strong><small>Em preparação</small></div></div>
    <footer className="footer-note"><span className="footer-mark">CT</span><span><b>CT GESTÃO</b><small>PERSONAL E PILATES · FEITO PARA MOVIMENTAR</small></span></footer>
  </main>;
}

function Brand({compact=false}:{compact?:boolean}) {
  return <div className={compact?'brand compact':'brand'}>
    <div className="brand-mark" aria-label="Símbolo CT Centro de Treinamento">
      <svg viewBox="0 0 100 72" role="img" aria-hidden="true">
        <path d="M48 9C25 -1 5 15 5 37c0 20 17 31 37 25" fill="none" stroke="#0788ed" strokeWidth="12" strokeLinecap="round"/>
        <path d="M43 13h48L76 28H62L48 57H29l17-34h-8z" fill="#f8fcff"/>
        <path d="M54 44l7-8 7 4 5-6 5 4-8 12-9-3-5 7-6-4z" fill="#087ee0"/>
        <circle cx="79" cy="34" r="3.5" fill="#087ee0"/>
        <path d="M61 49l-7 12m16-11 7 9m-16-13-8-1" stroke="#087ee0" strokeWidth="3.2" strokeLinecap="round"/>
        <path d="M9 9C25 -1 65 -3 89 13" fill="none" stroke="#0788ed" strokeWidth="4" strokeLinecap="round"/>
      </svg>
    </div>
    <div className="brand-copy"><strong>CT <em>GESTÃO</em></strong><small>CENTRO DE TREINAMENTO</small><small className="brand-subline">PERSONAL <i>•</i> PILATES</small></div>
  </div>;
}
