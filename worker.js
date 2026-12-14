import { supabasePilot } from './server/supabase-pilot.js';
import { DurableObject } from 'cloudflare:workers';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
function valid(g){if(!g||typeof g!=='object')return false;const fields={tasks:['id','title','note','subject','date','priority','kind'],events:['id','title','note','date','time','kind'],photos:['id','title','category','src'],members:['id','name','role']};for(const [k,keys] of Object.entries(fields)){if(!Array.isArray(g[k])||g[k].length>500)return false;const ids=new Set();for(const item of g[k]){if(!item||!keys.every(key=>typeof item[key]==='string')||!item.id||ids.has(item.id))return false;ids.add(item.id);if(k==='photos'&&(!Number.isInteger(item.theme)||item.theme<0||item.theme>7||!(item.src===''||/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(item.src))))return false;}}return Array.isArray(g.rules)&&g.rules.length===4&&g.rules.every(x=>typeof x==='boolean')}
async function equal(a,b){const enc=new TextEncoder();const [x,y]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(a)),crypto.subtle.digest('SHA-256',enc.encode(b))]);return crypto.subtle.timingSafeEqual(x,y)}
export class GlobalStore extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.ctx=ctx;this.env=env;ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS global_state (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, content TEXT NOT NULL)');}
 current(){const row=this.ctx.storage.sql.exec('SELECT revision, content FROM global_state WHERE id=1').toArray()[0];return row?{revision:row.revision,content:JSON.parse(row.content)}:{revision:0,content:null}}
 async fetch(req){const path=new URL(req.url).pathname;if(path==='/api/global'&&req.method==='GET')return json(this.current());if(!['/api/admin/login','/api/admin/publish'].includes(path)||req.method!=='POST')return json({error:'not found'},404);
 if(req.headers.get('Origin')!==new URL(req.url).origin)return json({error:'origin'},403);
 const reader=req.body?.getReader();if(!reader)return json({error:'body'},400);let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>900000){await reader.cancel();return json({error:'size'},413)}chunks.push(value)}let body;try{const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}body=JSON.parse(new TextDecoder().decode(bytes));}catch{return json({error:'json'},400)}
 if(!this.env.ADMIN_CODE||!this.env.ADMIN_PASSWORD||this.env.ADMIN_PASSWORD.length<20)return json({error:'not configured'},503);
 if(!body||typeof body.code!=='string'||typeof body.password!=='string'||body.code.length>128||body.password.length>256)return json({error:'denied'},403);
 if(!(await equal(body.code,this.env.ADMIN_CODE))||!(await equal(body.password,this.env.ADMIN_PASSWORD)))return json({error:'denied'},403);
 if(path.endsWith('/login'))return json(this.current());
 if(!valid(body.content)||!Number.isSafeInteger(body.revision))return json({error:'invalid'},400);
 const old=this.current();if(old.revision!==body.revision)return json({error:'conflict'},409);
 const g=body.content;const content={tasks:g.tasks.map(({id,title,note,subject,date,priority,kind})=>({id,title,note,subject,date,priority,kind,done:false})),events:g.events.map(({id,title,note,date,time,kind})=>({id,title,note,date,time,kind})),photos:g.photos.map(({id,title,category,src,theme})=>({id,title,category,src,theme,liked:false})),members:g.members.map(({id,name,role})=>({id,name,role})),rules:g.rules};
 this.ctx.storage.sql.exec('INSERT INTO global_state (id,revision,content) VALUES (1,?,?) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,content=excluded.content',old.revision+1,JSON.stringify(content));return json(this.current());
 }}
export default {fetch(req,env){const path=new URL(req.url).pathname;if(path.startsWith('/api/supabase/'))return supabasePilot(req,env);if(path.startsWith('/api/'))return env.GLOBAL.get(env.GLOBAL.idFromName('studyflow-global-v1')).fetch(req);return env.ASSETS.fetch(req)}};
