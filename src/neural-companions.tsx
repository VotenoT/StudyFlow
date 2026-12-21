import {useEffect,useRef,useState} from 'react';
import './neural-companions.css';

export type CompanionPage='inicio'|'atividades'|'aulas'|'agenda'|'checklist'|'horarios'|'automacao'|'album'|'admin';
type Shape='star'|'triangle'|'circle';
type Context=CompanionPage|'selection'|'notice'|'general';
type Phrase={context:Context;text:string};
export const DEMO_MESSAGES:readonly Phrase[]=[
 {context:'general',text:'Oi! Sou seu companheiro de estudos. ^_^'},
 {context:'general',text:'Se precisar de uma dica, é só tocar em mim!'},
 {context:'general',text:'Uma pausa curtinha também ajuda a aprender.'},
 {context:'inicio',text:'Que tal conferir suas atividades de hoje?'},
 {context:'inicio',text:'Seu painel reúne o que importa para começar.'},
 {context:'atividades',text:'Dividir uma tarefa grande em etapas pode ajudar.'},
 {context:'atividades',text:'Confira os prazos antes de começar uma atividade.'},
 {context:'atividades',text:'Marcar uma tarefa concluída é sempre uma conquista!'},
 {context:'aulas',text:'Experimente revisar um assunto com suas próprias palavras.'},
 {context:'aulas',text:'Você pode guardar um resumo para consultar depois.'},
 {context:'agenda',text:'A agenda ajuda a visualizar seus compromissos.'},
 {context:'agenda',text:'Olhe os próximos dias para evitar surpresas.'},
 {context:'checklist',text:'Um passo de cada vez: marque o que já terminou!'},
 {context:'checklist',text:'Consistência é mais importante que velocidade.'},
 {context:'horarios',text:'Que tal conferir qual é a próxima aula?'},
 {context:'horarios',text:'Organizar horários ajuda a planejar descansos.'},
 {context:'automacao',text:'As automações desta versão são demonstrativas.'},
 {context:'automacao',text:'Confira quais regras estão ativadas por aqui.'},
 {context:'album',text:'Seu álbum pode guardar boas lembranças dos estudos.'},
 {context:'album',text:'Você pode explorar as categorias das imagens.'},
 {context:'admin',text:'Aqui ficam as ferramentas de administração.'},
 {context:'admin',text:'Revise as alterações antes de publicá-las.'},
 {context:'selection',text:'Você selecionou um texto! Quer reler com atenção?'},
 {context:'selection',text:'Dica: destaque as palavras-chave do trecho selecionado.'},
 {context:'notice',text:'A coordenadora Júlia publicou um aviso! Confira o mural.'}
] as const;
const characters:readonly {shape:Shape;name:string}[]=[{shape:'star',name:'Estrela'},{shape:'triangle',name:'Triângulo'},{shape:'circle',name:'Círculo'}];
const shapePaths:Record<Shape,string>={star:'M50 6 L62 32 L92 36 L70 57 L76 89 L50 74 L24 89 L30 57 L8 36 L38 32 Z',triangle:'M50 8 L94 88 L6 88 Z',circle:'M94 50 A44 44 0 1 1 6 50 A44 44 0 1 1 94 50 Z'};
const STORAGE_KEY='studyflow-companion-shape-v1';
function readShape():Shape{try{const v=localStorage.getItem(STORAGE_KEY);return v==='star'||v==='triangle'||v==='circle'?v:'circle'}catch{return 'circle'}}
function Character({shape}:{shape:Shape}){return <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path d={shapePaths[shape]} fill="#fff" stroke="#121212" strokeWidth="5.5" strokeLinejoin="round" strokeLinecap="round"/><path d="M32 49 L38 39 L44 49 M56 49 L62 39 L68 49" fill="none" stroke="#121212" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round"/></svg>}
export default function NeuralCompanions({page}:{page:CompanionPage}){
 const [shape,setShape]=useState<Shape>(readShape);
 const [message,setMessage]=useState('');
 const [open,setOpen]=useState(false);
 const [chooser,setChooser]=useState(false);
 const [enabled,setEnabled]=useState(true);
 const cursor=useRef(0);
 const lastSelection=useRef('');
 const lastNotice=useRef(false);
 const show=(context:Context)=>{
  const matches=DEMO_MESSAGES.filter(item=>item.context===context);
  if(!matches.length)return;
  const next=matches[cursor.current%matches.length];cursor.current+=1;
  setMessage(next.text);setOpen(true);
 };
 useEffect(()=>{if(enabled)show(page);else setOpen(false)},[page,enabled]);
 useEffect(()=>{
  if(!enabled)return;
  const onSelection=()=>{
   const selection=window.getSelection();const value=selection?.toString().trim()??'';
   if(value.length<8||value===lastSelection.current||selection?.anchorNode?.parentElement?.closest('.neural-companions,input,textarea,[contenteditable="true"]'))return;
   lastSelection.current=value;show('selection');
  };
  const onPointer=()=>window.setTimeout(onSelection,0);
  document.addEventListener('pointerup',onPointer);
  document.addEventListener('keyup',onSelection);
  return()=>{document.removeEventListener('pointerup',onPointer);document.removeEventListener('keyup',onSelection)};
 },[enabled]);
 useEffect(()=>{
  if(!enabled||lastNotice.current)return;
  // Mensagem ilustrativa: não representa um aviso real ou consulta à API.
  const t=window.setTimeout(()=>{lastNotice.current=true;show('notice')},30000);
  return()=>window.clearTimeout(t);
 },[enabled]);
 function choose(next:Shape){setShape(next);try{localStorage.setItem(STORAGE_KEY,next)}catch{}setChooser(false);show('general')}
 return <aside className="neural-companions" aria-label="Companheiro Ohayōu Neural em modo demonstração">
  {enabled&&<div className="neural-stack">
   {open&&<div className="neural-bubble" role="status"><div className="neural-bubble-title">Ohayōu Neural <span>DEMO</span></div><p>{message}</p><button className="neural-close" type="button" aria-label="Fechar mensagem" onClick={()=>setOpen(false)}>×</button></div>}
   {chooser&&<div className="neural-picker" aria-label="Escolher mascote">{characters.map(c=><button type="button" key={c.shape} aria-label={'Escolher '+c.name} aria-pressed={shape===c.shape} onClick={()=>choose(c.shape)}><Character shape={c.shape}/></button>)}</div>}
   <button className="neural-character" type="button" aria-label="Ouvir dica da Ohayōu" title="Toque para ouvir uma dica" onClick={()=>show('general')}><Character shape={shape}/></button>
  </div>}
  <div className="neural-controls">
   {enabled&&<button type="button" onClick={()=>setChooser(v=>!v)} aria-expanded={chooser}>Personagem</button>}
   <button type="button" onClick={()=>{setEnabled(v=>!v);setChooser(false)}} aria-pressed={enabled}>{enabled?'Ocultar':'Mostrar'} mascote</button>
  </div>
 </aside>;
}
