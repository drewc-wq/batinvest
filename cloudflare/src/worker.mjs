// Private, single-user, read-only quote bridge. No broker orders or portfolio uploads.
const ENC = new TextEncoder();
const PREFIX = '/batinvest/';
const COOKIE = 'bat_session';
const DAYS = 30;
const headers = {'Cache-Control':'private, no-store','Strict-Transport-Security':'max-age=31536000','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};
function reply(body,status=200,extra={}){return new Response(body,{status,headers:{...headers,'Content-Type':'text/plain; charset=utf-8',...extra}});}
function info(x,status=200){return reply(JSON.stringify(x),status,{'Content-Type':'application/json; charset=utf-8'});}
function redirect(path,extra={}){return reply('',303,{Location:path,...extra});}
function login(msg=''){return reply(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BatInvest · Private access</title><style>body{background:#121519;color:#dfe3e8;font:17px Arial,sans-serif;margin:0;padding:24px}main{max-width:380px;margin:12vh auto 0}h1{font-size:30px;font-weight:normal}label{display:block;color:#aab1bb;margin:24px 0 8px}input,button{box-sizing:border-box;width:100%;padding:14px;font-size:17px;border-radius:4px;border:1px solid #46515d}input{background:#1b222a;color:white}button{margin-top:16px;background:#dfe3e8;color:#121519}p{color:#aab1bb;line-height:1.5}</style><main><h1>BatInvest</h1><p>Private access</p><form method="post" action="/batinvest/login"><label for="p">Access password</label><input id="p" name="password" type="password" autocomplete="current-password" required maxlength="128"><button type="submit">Open BatInvest</button></form><p>${msg}</p></main></html>`,200,{'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'same-origin'});}
function allowedSecret(s){return typeof s==='string'&&s.length>=32&&s.length<=128;}
async function mac(secret, text){const key=await crypto.subtle.importKey('raw',ENC.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);const b=new Uint8Array(await crypto.subtle.sign('HMAC',key,ENC.encode(text)));return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');}
function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
function cookieValue(req){return (req.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';}
async function authed(req,env){const val=cookieValue(req);if(!/^\d{10}\.[0-9a-f]{64}$/.test(val))return false;const [exp,sig]=val.split('.');const now=Math.floor(Date.now()/1000);if(+exp<now||+exp>now+DAYS*86400+60)return false;return equal(sig,await mac(env.BAT_PASSWORD,'session:'+exp));}
function sameOriginForm(req,url){const o=req.headers.get('Origin');if(o)return o===url.origin;const r=req.headers.get('Referer');return !!r&&r.startsWith(url.origin+'/');}
function validSymbol(s){return /^[A-Z0-9][A-Z0-9.\-]{0,14}$/.test(s||'');}
function apiHeaders(env){return {'APCA-API-KEY-ID':env.ALPACA_KEY_ID,'APCA-API-SECRET-KEY':env.ALPACA_SECRET_KEY,'Accept':'application/json'};}
function configured(env){return /^PK[A-Za-z0-9_.\-]{6,254}$/.test(env.ALPACA_KEY_ID||'')&&/^[A-Za-z0-9_.\-]{8,256}$/.test(env.ALPACA_SECRET_KEY||'');}
const cachePath='/__batinvest_internal_cache__/';
async function upstream(url,env,ctx,origin,cacheKey,ttl,fx=false){
  if(!fx&&!configured(env))return info({error:'Configure Alpaca PAPER secrets in Cloudflare.'},503);
  const key=new Request(origin+cachePath+encodeURIComponent(cacheKey));
  const cache=globalThis.caches?.default;
  if(cache){const hit=await cache.match(key);if(hit)return reply(hit.body,200,{'Content-Type':fx?'application/xml; charset=utf-8':'application/json; charset=utf-8'});}
  let res;
  try{res=await fetch(url,{headers:fx?{'Accept':'application/xml'}:apiHeaders(env),redirect:'error',signal:AbortSignal.timeout(25000)});}catch{return info({error:'Provider connection failed.'},502);}
  if(!res.ok)return info({error:'Provider HTTP '+res.status},res.status===429?429:502);
  const ct=res.headers.get('content-type')||'';
  if(!(fx?/xml/i:/json/i).test(ct))return info({error:'Unexpected provider response type.'},502);
  if(Number(res.headers.get('content-length'))>15000000)return info({error:'Provider response too large.'},502);
  const type=fx?'application/xml; charset=utf-8':'application/json; charset=utf-8';
  const body=new Response(res.body,{headers:{'Content-Type':type,'Cache-Control':'public, max-age='+ttl}});
  if(cache)ctx.waitUntil(cache.put(key,body.clone()).catch(()=>{}));
  return reply(body.body,200,{'Content-Type':type});
}
export default {async fetch(req,env,ctx){
  try{
    const u=new URL(req.url),p=u.pathname;
    if(u.protocol!=='https:')return reply('HTTPS required',403);
    if(p==='/')return redirect(PREFIX);
    if(!p.startsWith(PREFIX))return reply('Not found',404);
    if(!allowedSecret(env.BAT_PASSWORD))return reply('BatInvest is not configured. Set BAT_PASSWORD in Worker secrets.',503);
    if(p===PREFIX+'login'&&req.method==='POST'){
      if(!sameOriginForm(req,u)||Number(req.headers.get('content-length'))>2048||!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers.get('content-type')||''))return reply('Invalid login request',403);
      const val=new URLSearchParams(await req.text()).get('password')||'';
      if(val.length>128||!equal(await mac(env.BAT_PASSWORD,'password:'+val),await mac(env.BAT_PASSWORD,'password:'+env.BAT_PASSWORD)))return login('Incorrect password.');
      const exp=Math.floor(Date.now()/1000)+DAYS*86400;const sig=await mac(env.BAT_PASSWORD,'session:'+exp);
      return redirect(PREFIX,{'Set-Cookie':`${COOKIE}=${exp}.${sig}; Path=/; Max-Age=${DAYS*86400}; HttpOnly; Secure; SameSite=Strict`});
    }
    if(p===PREFIX+'logout'&&req.method==='POST'&&sameOriginForm(req,u))return redirect(PREFIX,{'Set-Cookie':`${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`});
    if(req.method!=='GET')return reply('Method not allowed',405);
    const isPage=p===PREFIX||p===PREFIX+'index.html';
    if(!await authed(req,env))return isPage?login():info({error:'Reload and sign in again.'},401);
    if(isPage){const res=await env.ASSETS.fetch(new Request(u.origin+PREFIX));if(!res.ok)return reply('Application asset unavailable',502);const html=await res.text();if(!html.includes('/* PRIVATE_BRIDGE */false')||!html.includes('/* CLOUD_BRIDGE */false'))return reply('Incorrect application build',502);return reply(html.replace('/* PRIVATE_BRIDGE */false','/* PRIVATE_BRIDGE */true').replace('/* CLOUD_BRIDGE */false','/* CLOUD_BRIDGE */true'),200,{'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'same-origin'});}
    if(req.headers.get('X-BatInvest-Request')!=='1'||(req.headers.get('Origin')&&req.headers.get('Origin')!==u.origin))return info({error:'Same-origin application request required.'},403);
    if(p===PREFIX+'cloud-snapshots.json'){
      const symbols=[...new Set((u.searchParams.get('symbols')||'').split(','))].sort();if(symbols.length>24||symbols.some(s=>!validSymbol(s)))return info({error:'Invalid symbols'},400);
      const query=new URLSearchParams({symbols:symbols.join(','),feed:'iex'});
      return upstream('https://data.alpaca.markets/v2/stocks/snapshots?'+query,env,ctx,u.origin,'snap:'+symbols.join(','),4);
    }
    if(p===PREFIX+'cloud-history.json'){
      const symbol=u.searchParams.get('symbol'),type=u.searchParams.get('type');if(!validSymbol(symbol)||!['daily','minute'].includes(type))return info({error:'Invalid history request'},400);
      const feed=u.searchParams.get('feed')||'iex',window=u.searchParams.get('window')||'full';if(!['iex','sip'].includes(feed)||!['recent','full'].includes(window))return info({error:'Invalid history selection'},400);
      const page=u.searchParams.get('page')||'';if(page.length>512||!/^[A-Za-z0-9_+=\/-]*$/.test(page))return info({error:'Invalid page token'},400);
      // A stable time bucket makes pagination and cache keys deterministic. Free SIP history must be older than 15 minutes.
      const now=Date.now(),bucket=type==='daily'?3600000:60000;const requested=u.searchParams.get('anchor');
      const fresh=Math.floor(now/bucket)*bucket;const anchor=requested?Number(requested):fresh;
      if(!Number.isSafeInteger(anchor)||anchor%bucket!==0||anchor>fresh||anchor<fresh-2*bucket)return info({error:'Invalid history window anchor'},400);
      const end=new Date(anchor-(feed==='sip'?20*60000:1000)).toISOString().replace('.000Z','Z');
      const start=type==='minute'?new Date(anchor-7*86400000).toISOString().replace('.000Z','Z'):window==='recent'?new Date(anchor-50*86400000).toISOString().replace('.000Z','Z'):'2016-01-01T00:00:00Z';
      const query=new URLSearchParams({symbols:symbol,start,end,timeframe:type==='daily'?'1Day':'1Min',feed,adjustment:'split',limit:'10000',sort:'asc'});if(page)query.set('page_token',page);
      const response=await upstream('https://data.alpaca.markets/v2/stocks/bars?'+query,env,ctx,u.origin,'bars-v231:'+symbol+':'+type+':'+feed+':'+window+':'+anchor+':'+page,type==='daily'?3600:60);
      const h=new Headers(response.headers);h.set('X-BatInvest-History-Anchor',String(anchor));return new Response(response.body,{status:response.status,headers:h});
    }
    if(p===PREFIX+'cloud-assets.json')return upstream('https://paper-api.alpaca.markets/v2/assets?status=active&asset_class=us_equity',env,ctx,u.origin,'assets',43200);
    if(p===PREFIX+'cloud-fx.xml')return upstream('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml',env,ctx,u.origin,'fx',21600,true);
    return reply('Not found',404);
  }catch{return info({error:'Service unavailable.'},503);}
}};
