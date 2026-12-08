import { useEffect, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import StudentAssessments from './features/assessments/StudentAssessments';
import Students from './features/students/Students';
import Agenda from './features/agenda/Agenda';
import AttendanceDashboard from './features/attendance/AttendanceDashboard';
import Team from './features/team/Team';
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
  const [newTeacherPassword, setNewTeacherPassword] = useState('');
  const [confirmTeacherPassword, setConfirmTeacherPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [firstAccess, setFirstAccess] = useState(false);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [professorId, setProfessorId] = useState('');
  const [professorModality, setProfessorModality] = useState<'pilates'|'musculacao'|null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [page, setPage] = useState<'home' | 'assessments' | 'students' | 'newStudent' | 'agenda' | 'team' | 'attendance'>('home');
  const [refreshing, setRefreshing] = useState(false);
  const canAssess = ['owner','admin','professor'].includes(membership?.role || '');

  useEffect(() => {
    if (!supabase) { setChecking(false); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setChecking(false); });
    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => { setSession(next); if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true); });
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
        .select('id, modality').eq('organization_id', active.organization_id)
        .eq('professor_user_id', session.user.id).maybeSingle();
      setProfessorId(professor?.id || '');
      setProfessorModality(professor?.modality === 'pilates' || professor?.modality === 'musculacao' ? professor.modality : null);
      const { data: people, error: peopleError } = await supabase.from('students')
        .select('id, full_name, birth_date, modality, assigned_professor_id, phone, email, status, notes')
        .eq('organization_id', active.organization_id)
        .order('full_name');
      if (peopleError) throw peopleError;
      setStudents((people || []) as Student[]);
    } catch (e) {
      setError('Não foi possível carregar seu espaço de trabalho. Verifique sua conexão e tente novamente.');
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
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: 'https://fabriciogerolinjr-lang.github.io/ct-gestao/' });
    if (resetError) setError('Não foi possível solicitar a redefinição da senha. Verifique o e-mail e tente novamente.');
    else setNotice('Se o e-mail estiver cadastrado, você receberá as instruções para redefinir a senha.');
    setBusy(false);
  }

  async function setTeacherPassword(event: FormEvent) {
    event.preventDefault();
    if (!supabase || newTeacherPassword.length < 8) { setError('A senha deve ter pelo menos 8 caracteres.'); return; }
    if (newTeacherPassword !== confirmTeacherPassword) { setError('As senhas não coincidem.'); return; }
    setBusy(true); setError('');
    const { error: updateError } = await supabase.auth.updateUser({ password: newTeacherPassword, data: { must_set_password: false } });
    if (updateError) setError('Não foi possível definir sua senha. Tente novamente.');
    else { setNewTeacherPassword(''); setConfirmTeacherPassword(''); setPasswordRecovery(false); setNotice('Senha criada. Bem-vindo ao CT Gestão!'); }
    setBusy(false);
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut(); setMembership(null); setStudents([]); setPage('home');
  }

  const orgName = membership?.organizations?.[0]?.name || 'CT Personal e Pilates';
  const mustSetTeacherPassword = Boolean(session?.user?.user_metadata?.must_set_password);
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

  if (mustSetTeacherPassword || passwordRecovery) return <main className="setup-screen"><section className="login-card"><Brand/><h1>{passwordRecovery ? 'Defina sua nova senha' : 'Crie sua senha de acesso'}</h1><p className="muted">{passwordRecovery ? 'Escolha uma nova senha para voltar a acessar o CT Gestão.' : 'Este é seu acesso individual ao CT Gestão. Escolha uma senha pessoal para continuar.'}</p><form onSubmit={setTeacherPassword}><label>Nova senha<input type="password" autoComplete="new-password" minLength={8} value={newTeacherPassword} onChange={e=>setNewTeacherPassword(e.target.value)} required placeholder="Mínimo de 8 caracteres"/></label><label>Confirme a nova senha<input type="password" autoComplete="new-password" minLength={8} value={confirmTeacherPassword} onChange={e=>setConfirmTeacherPassword(e.target.value)} required placeholder="Digite novamente"/></label>{error&&<div className="alert error">{error}</div>}<button className="primary full" disabled={busy}>{busy?"Salvando…":"Definir minha senha"}</button></form></section></main>;

  if (!membership) return <main className="setup-screen"><section className="login-card"><Brand/><h1>Acesso ainda não vinculado</h1><p>Sua conta foi autenticada, mas ainda não possui um vínculo ativo com a organização CT Personal e Pilates. O acesso precisa ser associado ao perfil correto antes de abrir os dados.</p>{error && <div className="alert error">{error}</div>}<button className="secondary full" onClick={()=>void loadWorkspace()} disabled={refreshing}>{refreshing?'Verificando…':'Verificar novamente'}</button><button className="text-button" onClick={signOut}>Sair</button></section></main>;

  const moduleHeader = (content: ReactNode) => <main className="app-shell module-shell"><header className="module-topbar"><div className="module-account"><span>{session.user.email}</span><button className="text-button" onClick={signOut}>Sair</button></div></header>{content}</main>;

  if (page === 'students' || page === 'newStudent') return moduleHeader(<Students supabase={supabase!} organizationId={membership.organization_id} students={students} canManage={['owner','admin'].includes(membership.role)} canViewFinance={membership.role!=='professor'} userRole={membership.role} professorId={professorId} professorModality={professorModality} userId={session.user.id} initialMode={page==='newStudent'?'new':'list'} onBack={()=>setPage('home')} onRefresh={loadWorkspace}/>);

  if (page === 'team') return moduleHeader(<Team supabase={supabase!} organizationId={membership.organization_id} userId={session.user.id} onBack={()=>setPage('home')}/>);

  if (page === 'agenda') return moduleHeader(<Agenda supabase={supabase!} organizationId={membership.organization_id} userId={session.user.id} students={students} userRole={membership.role} professorModality={professorModality} onBack={()=>setPage('home')}/>);

  if (page === 'attendance') return moduleHeader(<AttendanceDashboard supabase={supabase!} organizationId={membership.organization_id} students={students} onBack={()=>setPage('home')}/>);

  if (page === 'assessments') return moduleHeader(<StudentAssessments supabase={supabase!} organizationId={membership.organization_id} professorId={professorId} userRole={membership.role} userId={session.user.id} students={students} onBack={()=>setPage('home')}/>);

  return <main className="app-shell"><header className="topbar"><Brand compact/><div className="account"><span>{session.user.email}</span><button className="text-button" onClick={signOut}>Sair</button></div></header><section className="welcome"><div className="welcome-copy"><p className="eyebrow">PAINEL DE GESTÃO</p><h1>Seu CT. Sua equipe. <span>Em movimento.</span></h1><p>Organização e cuidado em cada etapa da jornada dos alunos.</p></div><div className="role-chip"><span className="role-dot"/> {roleName}</div></section>
    <section className="workspace-card"><div><span className="muted">Organização</span><h2>{orgName}</h2><p className="muted">Área segura conectada ao Supabase</p></div><button className="icon-button" onClick={()=>void loadWorkspace()} disabled={refreshing} aria-label="Atualizar"><span className={refreshing?'spin':''}>↻</span></button></section>
    {error && <div className="alert error">{error}</div>}
    <section className="home-overview"><div className="overview-heading"><div><p className="eyebrow">VISÃO GERAL</p><h2 className="section-title">Seu CT em números</h2></div><span>Atualizado ao abrir o painel</span></div><div className="overview-grid"><article className="overview-card overview-total"><span className="overview-icon">♙</span><div><strong>{students.length}</strong><small>Alunos cadastrados</small></div></article><article className="overview-card"><span className="overview-icon">◉</span><div><strong>{students.filter(s=>s.modality==="pilates"||s.modality==="ambos").length}</strong><small>Alunos de Pilates</small></div></article><article className="overview-card"><span className="overview-icon">▦</span><div><strong>{students.filter(s=>s.modality==="musculacao"||s.modality==="ambos").length}</strong><small>Alunos de musculação</small></div></article></div></section><div className="modules-heading"><div><p className="eyebrow">ÁREA DE TRABALHO</p><h2 className="section-title">Acesse seus módulos</h2></div><span>CT PERSONAL E PILATES</span></div><div className="module-grid">{canAssess && <button className="module-card" onClick={()=>setPage('assessments')}><span className="module-icon">◉</span><strong>Avaliações físicas</strong><small>Medidas, testes e evolução</small><span className="module-arrow">›</span></button>}{!canAssess && <div className="module-card disabled"><strong>Avaliações físicas</strong><small>Acesso restrito ao professor e à gestão</small></div>}<button className="module-card" onClick={()=>setPage('agenda')}><span className="module-icon">▦</span><strong>Agenda</strong><small>Horários e disponibilidade das aulas</small><span className="module-arrow">›</span></button>{['owner','admin'].includes(membership.role)&&<button className="module-card" onClick={()=>setPage('attendance')}><span className="module-icon">✓</span><strong>Presenças e faltas</strong><small>Resumo diário e chamadas dos professores</small><span className="module-arrow">›</span></button>}{['owner','admin'].includes(membership.role)&&<button className="module-card" onClick={()=>setPage('team')}><span className="module-icon">♧</span><strong>Equipe e professores</strong><small>Acessos e vínculos por modalidade</small><span className="module-arrow">›</span></button>}{['owner','admin','professor'].includes(membership.role)&&<button className="module-card" onClick={()=>setPage("newStudent")}><span className="module-icon">＋</span><strong>Cadastrar aluno</strong><small>Novo cadastro de aluno</small><span className="module-arrow">›</span></button>}{['owner','admin','professor'].includes(membership.role)&&<button className="module-card" onClick={()=>setPage("students")}><span className="module-icon">♙</span><strong>Alunos</strong><small>Lista e acompanhamento dos alunos</small><span className="module-arrow">›</span></button>}{membership.role!=='professor'&&<div className="module-card disabled"><span className="module-icon">▤</span><strong>Financeiro</strong><small>Em preparação</small></div>}</div>
    <footer className="footer-note"><span className="footer-mark"><img src={`${import.meta.env.BASE_URL}ct-logo-icone.svg`} alt="" /></span><span><b>CT GESTÃO</b><small>PERSONAL E PILATES · FEITO PARA MOVIMENTAR</small></span></footer>
  </main>;
}

function Brand({compact=false}:{compact?:boolean}) {
  return <div className={compact?'brand compact':'brand'}>
    <img className={compact?'brand-logo-icon':'brand-logo-full'}
      src={`${import.meta.env.BASE_URL}${compact?'ct-logo-icone.svg':'ct-logo-completa.svg'}`}
      alt={compact?'Símbolo do CT Personal e Pilates':'Centro de Treinamento Personal e Pilates'} />
  </div>;
}