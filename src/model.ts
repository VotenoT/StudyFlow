export type Task={id:string,title:string,note:string,subject:string,date:string,priority:string,kind:string,done:boolean};
export type EventItem={id:string,title:string,note:string,date:string,time:string,kind:string};
export type Check={id:string,title:string,done:boolean};
export type Photo={id:string,title:string,category:string,src:string,theme:number,liked:boolean};
export type Member={id:string,name:string,role:string};
export type State={tasks:Task[],events:EventItem[],checks:Check[],photos:Photo[],members:Member[],rules:boolean[],saved:string[],read:string[],days:string[]};
export const uid=()=>crypto.randomUUID();
export function dateKey(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function shift(key:string, n:number){const d=new Date(key+'T12:00:00');d.setDate(d.getDate()+n);return dateKey(d)}
export function label(key:string, opts:Intl.DateTimeFormatOptions={day:'2-digit',month:'short'}){return new Date(key+'T12:00:00').toLocaleDateString('pt-BR',opts)}
export const today=dateKey();
export const subjects=['Matemática','Ciências','Geografia','História','Português','Química','Outros'];
export const priorities=['Alta','Média','Baixa'];
export const categories=['Estudos','Trabalhos','Cadernos','Momentos'];
export const ruleNames=['Adicionar aulas à agenda','Criar alertas de prazos','Criar uma revisão ao salvar resumo','Avisar sobre atividades concluídas'];
export const rulesHelp=['Ao gerar um resumo, inclui a aula fictícia na agenda uma única vez.','Mostra os próximos prazos na Central de notificações.','Salva uma atividade para revisar a aula no dia seguinte.','Mostra as conclusões recentes na Central de notificações.'];
export const lessons=[
 {id:'cadeia',subject:'Ciências',title:'Cadeia alimentar',date:shift(today,1),time:'10:10',duration:45,art:'🌿',note:'Como a energia passa de um organismo a outro e sustenta o equilíbrio do ecossistema.',topics:['Produtores transformam energia solar em matéria orgânica.','Consumidores obtêm energia ao se alimentar de outros seres.','Decompositores reciclam nutrientes e devolvem matéria ao ambiente.'],review:'Desenhe uma cadeia com quatro níveis e indique para onde vai a energia.'},
 {id:'funcoes',subject:'Matemática',title:'Funções do 1º grau',date:shift(today,2),time:'08:00',duration:50,art:'📐',note:'Como relacionar duas grandezas usando uma reta e uma taxa de variação.',topics:['A expressão f(x) = ax + b representa uma função afim.','O coeficiente a indica crescimento ou decrescimento.','O coeficiente b é o ponto onde a reta corta o eixo vertical.'],review:'Calcule e desenhe três pontos de f(x) = 2x + 1.'},
 {id:'textos',subject:'Português',title:'Gêneros textuais',date:shift(today,3),time:'09:00',duration:50,art:'📚',note:'Identifique o propósito, o público e a estrutura de diferentes textos.',topics:['Notícias informam sobre fatos verificáveis.','Artigos de opinião defendem um ponto de vista.','Uma crônica costuma partir de situações do cotidiano.'],review:'Compare duas aberturas e explique que tipo de texto cada uma anuncia.'}
];
export function seed():State{
 const tc=[['Lista de exercícios','Exercícios de 1 a 20','Matemática',0,'Alta','Tarefa'],['Resumo: cadeia alimentar','Síntese dos principais conceitos','Ciências',0,'Média','Tarefa'],['Pesquisa: meio ambiente','Impactos e soluções','Geografia',1,'Alta','Pesquisa'],['Revolução Industrial','Ler o capítulo 3','História',3,'Baixa','Tarefa'],['Relatório de laboratório','Experimento sobre pH','Química',5,'Média','Pesquisa'],['Interpretação de texto','Comparar gêneros','Português',2,'Média','Tarefa'],['Mapa climático','Investigar climas brasileiros','Geografia',4,'Baixa','Pesquisa'],['Revisão de frações','Exercícios de apoio','Matemática',-1,'Baixa','Tarefa'],['Leitura semanal','Capítulo introdutório','Português',-2,'Baixa','Tarefa'],['Ficha de biomas','Resumo em tópicos','Ciências',-1,'Média','Tarefa']] as const;
 return {tasks:tc.map(([title,note,subject,n,priority,kind],i)=>({id:'t'+i,title,note,subject,date:shift(today,n),priority,kind,done:i>=7})),
 events:[{id:'ev1',title:'Matemática',note:'Funções do 1º grau',date:today,time:'08:00',kind:'Aula'},{id:'ev2',title:'Português',note:'Interpretação de texto',date:today,time:'09:00',kind:'Aula'},{id:'ev3',title:'Ciências (CMSP)',note:'Cadeia alimentar',date:today,time:'10:10',kind:'Aula'},{id:'ev4',title:'Revisão de Geografia',note:'Organizar anotações',date:today,time:'14:00',kind:'Estudo'},{id:'ev5',title:'História',note:'Brasil República',date:shift(today,1),time:'09:00',kind:'Aula'}],
 checks:['Revisar Matemática','Entregar atividade de Português','Organizar materiais','Ler anotações de Ciências','Estudar para a avaliação'].map((title,i)=>({id:'c'+i,title,done:i<3})),
 photos:['Foco nos estudos','Caderno de Biologia','Feira de Ciências','Pausa no jardim','Plano da semana','Materiais do bimestre','Mapa de ideias','Sala de aula'].map((title,i)=>({id:'p'+i,title,category:categories[i%4],src:'',theme:i,liked:i===1})),
 members:[{id:'m1',name:'Júlia Silva',role:'Estudante'},{id:'m2',name:'Rafael Lima',role:'Professor'},{id:'m3',name:'Lia Souza',role:'Administrador'}],
 rules:[true,true,false,false],saved:[],read:[],days:[0,1,2,3,4].map(x=>shift(today,-x))};
}
export const storeKey='studyflow-demo-v1';
export function load():State{try{const s=localStorage.getItem(storeKey);if(s)return {...seed(),...JSON.parse(s)};}catch{}return seed()}
export function progress(yes:number,total:number){return total?Math.round(100*yes/total):0}
export function streak(days:string[]){let n=0,k=days.includes(today)?today:shift(today,-1);while(days.includes(k)){n++;k=shift(k,-1)}return n}
export function generate(s:State,id:string):State{
 const l=lessons.find(x=>x.id===id);if(!l||!s.rules[0]||s.events.some(e=>e.id==='lesson:'+id))return s;
 return {...s,events:[...s.events,{id:'lesson:'+id,title:l.subject+' · '+l.title,note:'Aula demonstrativa',date:l.date,time:l.time,kind:'Aula'}]};
}
export function saveLesson(s:State,id:string):State{
 const l=lessons.find(x=>x.id===id);if(!l||s.saved.includes(id))return s;
 return {...s,saved:[...s.saved,id],tasks:s.rules[2]?[...s.tasks,{id:'review:'+id,title:'Revisar: '+l.title,note:l.review,subject:l.subject,date:shift(today,1),priority:'Média',kind:'Tarefa',done:false}]:s.tasks};
}

