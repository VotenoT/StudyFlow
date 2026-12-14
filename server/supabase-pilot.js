// Opt-in pilot, no service-role key and no fallback to legacy auth.
const reply=(body,status=200,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...headers}});
const cookie='__Host-sf_pilot';
const expired=cookie+'=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0';
async function body(req){
 if(!req.headers.get('content-type')?.startsWith('application/json'))throw new Error('body');
 const reader=req.body?.getReader();if(!reader)throw new Error('body');
 let n=0;const decoder=new TextDecoder();let raw='';
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>65536){await reader.cancel();throw new Error('size')}raw+=decoder.decode(value,{stream:true})}return JSON.parse(raw+decoder.decode())}finally{reader.releaseLock()}
}
export async function supabasePilot(req,env){
 const url=new URL(req.url),path=url.pathname,method=req.method;
 if(env.SUPABASE_PILOT!=='true')return reply({error:'disabled'},404);
 const base=env.SUPABASE_URL,key=env.SUPABASE_PUBLISHABLE_KEY;
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base||'')||!key?.startsWith('sb_publishable_'))return reply({error:'not configured'},503);
 if(method!=='GET'&&req.headers.get('Origin')!==url.origin)return reply({error:'origin'},403);
 const call=(path,token,options={})=>fetch(base+path,{...options,redirect:'error',headers:{apikey:key,...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json',...options.headers}});
 const token=req.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1);
 try{
 if(path==='/api/supabase/login'&&method==='POST'){
  let b;try{b=await body(req)}catch{return reply({error:'invalid body'},400)}
  if(typeof b?.email!=='string'||typeof b?.password!=='string'||b.email.length>254||b.password.length>256)return reply({error:'invalid credentials'},400);
  const r=await call('/auth/v1/token?grant_type=password',null,{method:'POST',body:JSON.stringify({email:b.email,password:b.password})});
  if(!r.ok)return reply({error:'login refused'},r.status===429?429:401);
  const data=await r.json(),jwt=data.access_token,id=data.user?.id;
  if(!id||typeof jwt!=='string'||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(jwt)||jwt.length>3500)return reply({error:'invalid session'},502);
  const member=await call('/rest/v1/sf_members?select=role&user_id=eq.'+encodeURIComponent(id),jwt);
  if(!member.ok||!(await member.json()).length)return reply({error:'not invited'},403);
  const age=Math.min(900,Math.floor(Number(data.expires_in)||0));
  if(age<=0)return reply({error:'invalid session'},502);
  return reply({ok:true},200,{'Set-Cookie':cookie+'='+jwt+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age});
 }
 if(path==='/api/supabase/logout'&&method==='POST'){if(token)await call('/auth/v1/logout?scope=local',token,{method:'POST'}).catch(()=>{});return reply({ok:true},200,{'Set-Cookie':expired})}
 if(!token)return reply({error:'login required'},401);
 const u=await call('/auth/v1/user',token);
 if(!u.ok)return reply({error:'session expired'},401,{'Set-Cookie':expired});
 const user=await u.json();if(!user.id)return reply({error:'invalid session'},401);
 const member=await call('/rest/v1/sf_members?select=role&user_id=eq.'+encodeURIComponent(user.id),token);
 if(!member.ok)return reply({error:'membership unavailable'},502);
 const rows=await member.json();if(!rows.length)return reply({error:'not invited'},403);
 if(path==='/api/supabase/session'&&method==='GET')return reply({id:user.id,role:rows[0].role});
 if(path==='/api/supabase/personal'&&method==='GET'){
 const r=await call('/rest/v1/sf_personal?select=content&user_id=eq.'+encodeURIComponent(user.id),token);
 if(!r.ok)return reply({error:'storage unavailable'},502);
 return reply({content:(await r.json())[0]?.content??{}});
 }
 if(path==='/api/supabase/personal'&&method==='PUT'){
 let b;try{b=await body(req)}catch{return reply({error:'invalid body'},400)}
 if(!b||Array.isArray(b)||typeof b!=='object')return reply({error:'invalid content'},400);
 const r=await call('/rest/v1/sf_personal?on_conflict=user_id',token,{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({user_id:user.id,content:b})});
 return r.ok?reply({ok:true}):reply({error:'storage refused'},502);
 }
 return reply({error:'not found'},404);
 }catch{return reply({error:'service unavailable'},503)}
}
