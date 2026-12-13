import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { Profile, QuotaState } from '@studyflow/core';
import { addPasskey, failureText, me, register, request, RequestFailure, signIn } from './client';
import { clearLocalData, logoutChannel } from './local-data';
import './styles.css';

const modules = [
  'Atividades pendentes, prazos e pesquisas', 'Inteligência artificial', 'Próxima aula e resumo antecipado',
  'Agenda e calendário', 'Modo administrativo', 'Automação assistida', 'Álbum de fotos', 'Checklist pessoal',
  'Sistema de ofensiva', 'Horário das aulas', 'Central de notificações', 'Importação ICS e CSV',
  'Funcionamento offline parcial', 'Integrações escolares',
];

type Section = 'Início' | 'Módulos' | 'Perfil';
type SessionState = 'loading' | 'guest' | 'active' | 'unavailable' | 'logging-out' | 'logout-pending' | 'cleanup-pending';
interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function Brand() {
  return <div className="brand"><img src="/icons/studyflow-192.png" alt="" width="38" height="38" />
    <span>Study<strong>Flow</strong></span></div>;
}

function Auth({ authenticated }: { authenticated: () => Promise<void> }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const supported = window.isSecureContext && 'PublicKeyCredential' in window;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setProblem('');
    setBusy(true);
    try {
      if (mode === 'register') await register(String(values.get('name')), String(values.get('invite')).trim());
      else await signIn();
      await authenticated();
    } catch (failure) {
      setProblem(failureText(failure));
    } finally {
      setBusy(false);
    }
  }

  return <div className="auth-layout">
    <section className="auth-intro"><span className="version">Foundation Alpha 1</span>
      <h1>Sua área<br />de estudos.</h1>
      <p>Acesso experimental reservado a contas fictícias.</p>
    </section>
    <section className="panel auth-panel" aria-labelledby="auth-title">
      <h2 id="auth-title">{mode === 'login' ? 'Acesse sua conta' : 'Use seu convite'}</h2>
      <p>Use uma passkey para confirmar sua identidade no dispositivo.</p>
      <div className="tabs" aria-label="Opções de acesso">
        <button type="button" aria-pressed={mode === 'login'} disabled={busy}
          onClick={() => { setMode('login'); setProblem(''); }}>Entrar</button>
        <button type="button" aria-pressed={mode === 'register'} disabled={busy}
          onClick={() => { setMode('register'); setProblem(''); }}>Tenho convite</button>
      </div>
      <form onSubmit={submit}>
        {mode === 'register' && <>
          <label>Nome fictício <input name="name" required minLength={2} maxLength={48} autoComplete="off" /></label>
          <label>Código do convite <input name="invite" required pattern="[a-f0-9]{64}" autoComplete="off" spellCheck={false} /></label>
        </>}
        {!supported && <p role="alert">Este navegador ou endereço não oferece suporte a passkeys.</p>}
        {problem && <p className="feedback" role="alert">{problem}</p>}
        <button className="primary" disabled={busy || !supported}>{busy ? 'Aguardando confirmação…'
          : mode === 'login' ? 'Entrar com passkey' : 'Cadastrar passkey'}</button>
      </form>
    </section>
  </div>;
}

function Dashboard({ profile, show }: { profile: Profile; show: (section: Section) => void }) {
  return <>
    <section className="hero">
      <span className="version">Foundation Alpha 1</span>
      <h1>Olá, {profile.displayName}.</h1>
      <p>Gerencie seu perfil e acompanhe o que está previsto para o StudyFlow.</p>
      <button className="primary" onClick={() => show('Perfil')}>Abrir meu perfil <span aria-hidden="true">↗</span></button>
    </section>
    <div className="tiles">
      <section className="panel">
        <h2>Conta experimental</h2>
        <dl><dt>Tipo de acesso</dt><dd>{profile.role === 'admin' ? 'Administrador' : 'Estudante'}</dd>
          <dt>Autenticação</dt><dd>Passkey</dd></dl>
      </section>
      <section className="panel">
        <h2>Módulos previstos</h2>
        <p>Consulte a lista de módulos do projeto e o estado de cada um.</p>
        <button className="secondary" onClick={() => show('Módulos')}>Ver módulos</button>
      </section>
    </div>
  </>;
}

function ProfileSettings({ profile, onProfile, reload }: {
  profile: Profile; onProfile: (profile: Profile) => void; reload: () => Promise<void>;
}) {
  const [name, setName] = useState(profile.displayName);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [invite, setInvite] = useState('');
  const [conflict, setConflict] = useState(false);
  const pending = useRef<{ key: string; fingerprint: string } | null>(null);
  const [quota, setQuota] = useState<QuotaState | null>(null);
  useEffect(() => {
    if (profile.role !== 'admin') return;
    let current = true;
    void request<{ quota: QuotaState }>('/admin/status').then(
      result => { if (current) setQuota(result.quota); },
      () => { if (current) setQuota('unknown'); },
    );
    return () => { current = false; };
  }, [profile.role]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setFeedback('');
    try {
      await action();
    } catch (failure) {
      if (failure instanceof RequestFailure && failure.code === 'UNAUTHENTICATED') {
        await reload();
        return;
      }
      setConflict(failure instanceof RequestFailure && failure.code === 'CONFLICT');
      setFeedback(failureText(failure));
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      const data = { displayName: name.trim(), version: profile.version };
      const fingerprint = JSON.stringify(data);
      if (pending.current?.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
      const result = await request<Profile>('/me', 'PATCH', data, pending.current.key);
      pending.current = null;
      onProfile(result);
      setName(result.displayName);
      setConflict(false);
      setFeedback('Perfil atualizado.');
    });
  }

  return <>
    <header className="section-heading"><h1>Perfil</h1><p>Gerencie seu nome fictício e suas passkeys.</p></header>
    <div className="tiles">
      <section className="panel"><h2>Dados do perfil</h2>
        <form onSubmit={save}>
          <label>Nome fictício <input value={name} onChange={event => setName(event.target.value)}
            disabled={busy} required minLength={2} maxLength={48} autoComplete="off" /></label>
          <button className="primary" disabled={busy || name.trim() === profile.displayName}>Salvar perfil</button>
          {conflict && <button className="secondary" type="button" disabled={busy} onClick={() => void reload()}>Recarregar perfil</button>}
        </form>
      </section>
      <section className="panel"><h2>Passkeys</h2>
        <p>Confirme com uma passkey da conta antes de vincular outra.</p>
        <button className="secondary" disabled={busy} onClick={() => void run(async () => {
          await addPasskey();
          setFeedback('Passkey adicionada.');
        })}>Adicionar passkey</button>
      </section>
      {profile.role === 'admin' && <section className="panel">
        <h2>Convites experimentais</h2><p>Cada convite habilita um cadastro e expira em 24 horas.</p>
        {quota === 'warning' && <p role="alert">A utilização de pelo menos uma cota atingiu 70%.</p>}
        {quota === 'restricted' && <p role="alert">Uma cota atingiu pelo menos 90%. Operações opcionais estão suspensas.</p>}
        <button className="secondary" disabled={busy} onClick={() => void run(async () => {
          setInvite('');
          const data = await request<{ invite: string }>('/admin/invitations', 'POST', {});
          setInvite(data.invite);
        })}>Gerar convite</button>
        {invite && <label>Código do convite <input value={invite} readOnly onFocus={event => event.target.select()} /></label>}
      </section>}
    </div>
    {busy && <p role="status">Processando…</p>}
    {feedback && <p className="feedback" role="status">{feedback}</p>}
  </>;
}

function App() {
  const [status, setStatus] = useState<SessionState>('loading');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [section, setSection] = useState<Section>('Início');
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const epoch = useRef(0);
  const sessionBlocked = useRef(false);
  const channel = useRef<BroadcastChannel | null>(null);

  const load = useCallback(async () => {
    if (sessionBlocked.current) return;
    const generation = ++epoch.current;
    setStatus('loading');
    setProfile(null);
    try {
      const result = await me();
      if (epoch.current !== generation) return;
      setProfile(result);
      setStatus('active');
    } catch (failure) {
      if (epoch.current !== generation) return;
      setStatus(failure instanceof RequestFailure && failure.code === 'UNAUTHENTICATED' ? 'guest' : 'unavailable');
    }
  }, []);

  useEffect(() => {
    void load();
    const restore = (event: PageTransitionEvent) => { if (event.persisted) void load(); };
    const prepareInstall = (event: Event) => { event.preventDefault(); setInstall(event as InstallEvent); };
    const installed = () => setInstall(null);
    const suspend = () => {
      if (sessionBlocked.current) return;
      ++epoch.current;
      setProfile(null);
      setStatus('loading');
    };
    window.addEventListener('pagehide', suspend);
    window.addEventListener('pageshow', restore);
    window.addEventListener('beforeinstallprompt', prepareInstall);
    window.addEventListener('appinstalled', installed);
    if ('BroadcastChannel' in window) {
      const instance = new BroadcastChannel(logoutChannel);
      channel.current = instance;
      instance.onmessage = event => {
        if (event.data !== 'logout') return;
        sessionBlocked.current = true;
        ++epoch.current;
        setProfile(null);
        setSection('Início');
        setStatus('guest');
        void clearLocalData(false).catch(() => undefined);
      };
    }
    return () => {
      window.removeEventListener('pagehide', suspend);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('beforeinstallprompt', prepareInstall);
      window.removeEventListener('appinstalled', installed);
      channel.current?.close();
      channel.current = null;
    };
  }, [load]);

  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);

  async function signOut() {
    sessionBlocked.current = true;
    ++epoch.current;
    setProfile(null);
    setSection('Início');
    setStatus('logging-out');
    channel.current?.postMessage('logout');
    const [server, browser] = await Promise.allSettled([
      request('/auth/logout', 'POST', {}),
      clearLocalData(),
    ]);
    if (server.status === 'rejected') setStatus('logout-pending');
    else if (browser.status === 'rejected') setStatus('cleanup-pending');
    else setStatus('guest');
  }

  return <div className={status === 'active' ? 'workspace' : 'welcome'}>
    {status === 'active' && profile ? <>
      <aside className="sidebar"><Brand />
        <nav aria-label="Principal">{(['Início', 'Módulos', 'Perfil'] as const).map(item =>
          <button key={item} aria-current={item === section ? 'page' : undefined} onClick={() => setSection(item)}>{item}</button>)}</nav>
        <button className="secondary signout" onClick={() => void signOut()}>Sair</button>
      </aside>
      <main className="workspace-main">
        <div className="toolbar">
          {install && <button className="secondary" onClick={() => void install.prompt().then(() => install.userChoice).then(() => setInstall(null)).catch(() => setInstall(null))}>Instalar StudyFlow</button>}
          <button className="secondary" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>Tema {theme === 'dark' ? 'claro' : 'escuro'}</button>
        </div>
        {section === 'Início' && <Dashboard profile={profile} show={setSection} />}
        {section === 'Módulos' && <><header className="section-heading"><h1>Módulos</h1></header>
          <ul className="module-list">{modules.map(module => <li key={module}><span>{module}</span><span className="planned">Planejado</span></li>)}</ul></>}
        {section === 'Perfil' && <ProfileSettings profile={profile} onProfile={result => { if (!sessionBlocked.current) setProfile(result); }} reload={load} />}
      </main>
    </> : <>
      <header className="welcome-top"><Brand /><button className="secondary"
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>Tema {theme === 'dark' ? 'claro' : 'escuro'}</button></header>
      <main className="welcome-main">
        {status === 'guest' && <Auth authenticated={async () => { sessionBlocked.current = false; await load(); }} />}
        {status === 'loading' && <p role="status">Verificando sessão…</p>}
        {status === 'logging-out' && <p role="status">Revogando sessão e limpando dados locais…</p>}
        {status === 'unavailable' && <div className="panel"><h1>Serviço indisponível</h1>
          <p>Verifique sua conexão e tente novamente.</p><button className="secondary" onClick={() => void load()}>Tentar novamente</button></div>}
        {(status === 'logout-pending' || status === 'cleanup-pending') && <div className="panel">
          <h1>Saída pendente</h1><p role="alert">{status === 'logout-pending' ? 'A revogação da sessão não foi confirmada.'
            : 'A sessão foi revogada, mas a limpeza local não pôde ser verificada.'}</p>
          <button className="secondary" onClick={() => void signOut()}>Tentar novamente</button></div>}
      </main>
    </>}
  </div>;
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<App />);
if ('serviceWorker' in navigator) window.addEventListener('load', () => {
  void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
});
