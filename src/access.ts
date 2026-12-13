import {seed,storeKey,type State} from './model';
export function globalContent(s:State){return {tasks:s.tasks.map(t=>({...t,done:false})),events:s.events,photos:s.photos.map(p=>({...p,liked:false})),members:s.members,rules:s.rules}}
export type GlobalData={revision:number;content:ReturnType<typeof globalContent>|null};
function ids(k:'done'|'liked'):string[]{try{const a=JSON.parse(localStorage.getItem(storeKey+'-'+k)??'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string'):[]}catch{return []}}
export function remember(k:'done'|'liked',id:string,on:boolean){try{const a=new Set(ids(k));if(on)a.add(id);else a.delete(id);localStorage.setItem(storeKey+'-'+k,JSON.stringify([...a]))}catch{}}
export function personal(s:State){return {checks:s.checks,saved:s.saved,read:s.read,days:s.days}}
export function mergeGlobal(s:State,data:GlobalData):State{const g=data.content??globalContent(seed()),done=ids('done'),liked=ids('liked');return {...s,...g,tasks:g.tasks.map(t=>({...t,done:done.includes(t.id)})),photos:g.photos.map(t=>({...t,liked:liked.includes(t.id)}))}}
export function loadPersonal():State{const base=seed();base.checks=[];base.days=[];try{const p=JSON.parse(localStorage.getItem(storeKey+'-personal')??'null');if(p){for(const k of ['checks','saved','read','days'] as const){if(Array.isArray(p[k]))Object.assign(base,{[k]:p[k]})}}}catch{}return mergeGlobal(base,{revision:0,content:null})}
