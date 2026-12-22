import {useEffect, useRef, useState, type FormEvent} from 'react';

type Props = {subject: string; title: string};

export const lukaLabEnabled = import.meta.env.VITE_LUKA_LOCAL_LAB === 'true';

export default function LukaLocalLab({subject, title}: Props) {
  const [question,setQuestion] = useState('');
  const [answer,setAnswer] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const active = useRef<AbortController|null>(null);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    active.current?.abort();
    active.current = null;
    setBusy(false);
    setAnswer('');
    setError('');
    setQuestion('');
  }, [subject,title]);
  async function ask(event: FormEvent) {
    event.preventDefault();
    if (!question.trim() || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const timeout = setTimeout(() => controller.abort(), 30000);
    setBusy(true); setError(''); setAnswer('');
    try {
      const response = await fetch('http://127.0.0.1:8765/v1/chat/completions', {
        method:'POST', headers:{'Content-Type':'application/json'},
        credentials:'omit', cache:'no-store', signal:controller.signal,
        body:JSON.stringify({model:'luka-local-lab',max_tokens:24,
          messages:[{role:'user',content:question.trim()}]})
      });
      if (!response.ok) throw new Error('Luka local recusou a consulta.');
      const data = await response.json();
      const choice = data?.choices?.[0];
      if (typeof choice?.message?.content !== 'string' || !choice.message.content.trim())
        throw new Error('Luka não produziu uma resposta legível.');
      if (active.current === controller) setAnswer(choice.message.content.trim());
    } catch (err) {
      if (active.current === controller) setError(controller.signal.aborted ?
        'Consulta cancelada ou tempo limite atingido.' :
        err instanceof Error ? err.message : 'Servidor local indisponível.');
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) {active.current=null; setBusy(false);}
    }
  }
  if (!lukaLabEnabled) return null;
  return <section className="card">
    <h2>Luka AI · laboratório local</h2>
    <p>{subject} · {title}</p>
    <p>Envie apenas uma dúvida de estudo. A resposta é experimental e deve ser conferida com o material da aula.</p>
    <form onSubmit={ask}>
      <label htmlFor="luka-question">Dúvida</label>
      <textarea id="luka-question" rows={3} maxLength={480} value={question}
        onChange={event=>setQuestion(event.target.value)} disabled={busy} />
      <div className="actions">
        <button className="primary" disabled={busy || !question.trim()}>{busy?'Consultando…':'Perguntar à Luka'}</button>
        {busy && <button type="button" className="secondary" onClick={()=>active.current?.abort()}>Cancelar</button>}
      </div>
    </form>
    <div aria-live="polite">{answer && <p className="callout" style={{whiteSpace:'pre-wrap'}}>{answer}</p>}
      {error && <p role="alert">{error}</p>}</div>
  </section>;
}
