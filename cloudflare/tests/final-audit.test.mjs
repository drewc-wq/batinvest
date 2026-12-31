import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../public/batinvest/index.html',import.meta.url),'utf8');
const slice=(a,b)=>{const start=html.indexOf(a);assert(start>=0,a);const end=html.indexOf(b,start+1);assert(end>start,b);return html.slice(start,end);};
const near=(x,y)=>assert(Math.abs(x-y)<=Math.max(.0000001,Math.abs(y)*1e-10),x+' != '+y);
function context(js,extras={}){const ctx={Date,Math,JSON,Object,Array,isFinite,parseInt,Number,String,localStorage:{getItem:()=>null,setItem(){}},...extras};vm.createContext(ctx);vm.runInContext(js,ctx);return ctx;}
test('all ten event themes, local date boundaries, manual override and previews',()=>{
 const c=context(slice('/* Local appearance preferences.','/* Combined backup remains compatible'));
 const events=[[1,1,'anniversary'],[12,31,'newyear'],[2,14,'valentine'],[3,1,'spring'],[6,1,'summer'],[9,1,'autumn'],[10,11,'birthday'],[10,31,'halloween'],[12,1,'winter'],[12,24,'christmas'],[12,25,'christmas'],[12,26,'christmas']];
 for(const [m,d,k] of events){assert.equal(c.themeForDate(new Date(2027,m-1,d,23,59)),k);assert.equal(c.themeResolve(c.themeDefaults(),new Date(2027,m-1,d),'').event,k);}
 for(const [m,d] of [[1,2],[2,13],[2,15],[3,2],[6,2],[9,2],[10,10],[10,12],[11,1],[12,2],[12,23],[12,27]])assert.equal(c.themeForDate(new Date(2027,m-1,d)),'');
 const own={auto:false,bg:'#13243a',text:'#f5cf68'},day=new Date(2027,0,1);assert.equal(c.themeResolve(own,day,'').bg,own.bg);assert.equal(c.themeResolve(own,day,'valentine').event,'valentine');assert.equal(c.themeResolve({...own,auto:true},day,'base').bg,own.bg);
 assert.equal(c.themeValid({auto:true,bg:'red;url(https://evil)',text:'#ffffff'}),null);
 assert.equal(c.themeValid({auto:true,bg:'#121416',text:'#E8E9E9'}).text,'#e8e9e9');
});
test('all shipped and custom palettes preserve readability and static local motifs',()=>{
 const c=context(slice('/* Local appearance preferences.','/* Combined backup remains compatible'));
 const values=['#121416','#13243a','#162c30','#252039','#361a22','#212b1f','#e8e9e9','#f5eedb','#e4edf7','#1b1b1b','#f5cf68','#a8defa','#a6ecc8','#ffc0ce','#d9c6fd','#777777','#757575','#ffffff','#000000'];
 for(const bg of values)for(const text of values){const p=c.themePalette({bg,text,accent:text});for(const surface of [p.bg,p.surface,p.input])assert(c.themeContrast(p.fg,surface)>=4.5-1e-9,JSON.stringify({bg,text,p,surface}));for(const f of [p.muted,p.positive,p.negative,p.warning])assert(c.themeContrast(f,p.input)>=4.5-1e-9);}
 for(const event of Object.values(c.themeEvents)){const pal=c.themePalette(event),icon=c.themeIcon(event.motif,pal);assert(icon.includes('<svg')&&icon.includes('<path'));assert(!/https?:|<image|<animate/.test(icon));assert(c.themeContrast(pal.fg,pal.input)>=4.5);}
});
test('settings preserve all existing IDs with six accessible accordion controls',()=>{
 const markup=html.slice(html.indexOf('<div class="overlay" id="settings">'),html.indexOf('<div class="overlay" id="riddle">'));
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]).filter(x=>!x.includes("'"));
 assert.equal(new Set(ids).size,ids.length);
 for(const id of ['setting-display','setting-market','setting-internet','setting-quiet','setting-device','setting-layout']){assert(markup.includes('aria-controls="'+id+'"'));assert(markup.includes('id="'+id+'"'));}
 for(const id of ['sort','mode','homeDelay','scrollDelay','settingsList','symbolSearch','tickerInput','returnMode','basisList','netToggle','netCheck','cloudLogout','quietEnabled','quietStart','quietEnd','deviceCheck','allBackupBtn','backupBtn','importBtn','applyBackup','reloadVersion','themeAuto','themeBackground','themeText','themePreview'])assert(markup.includes('id="'+id+'"'),id);
 assert.match(html,/form-action 'self'/);assert.match(html,/layout:themeSettings/);assert.match(html,/v.layout===undefined\?null:themeValid\(v.layout\)/);
});
test('no official quote means no chart and no fabricated graph options',()=>{
 const c=context(slice('/* Each detail is a choice','function fmt('),{state:{mode:'official'},chartUnits:{},rememberedRanges:{},isNumber:v=>typeof v==='number'&&Number.isFinite(v)});
 assert.equal(c.detailPreferred({ticker:'AAPL'},null,{},'market','price'),null);
 assert.match(c.detailEmpty({ticker:'AAPL'},null,'market','price'),/Waiting for official/);
 const mark=slice('function chartMarkup(', 'function cfgFor(');
 Object.assign(c,{quoteFor:()=>null,demoData:()=>null,esc:s=>String(s),val:()=>null,fmt:()=> 'N/A',cls:()=> 'flat',sourceText:()=> 'IEX',sessionText:()=>'',quoteStale:()=>false});
 vm.runInContext(mark,c);const out=c.chartMarkup({ticker:'AAPL',name:'Apple'},0);assert(out.includes('Waiting for official market data'));assert(!out.includes('<svg id="ch0"'));assert(!out.includes('Demo only'));
});
test('Nasdaq schedule: New Year closed, daylight saving hours, Thanksgiving early close and 2027 limit',()=>{
 const c=context(slice('var closedDates=','function countdown('),{stamp:t=>new Date(t).toISOString().slice(0,10)});
 assert.match(c.nySession(Date.parse('2027-01-01T15:00:00Z')).label,/Closed/);
 assert.equal(new Date(c.nySession(Date.parse('2027-01-01T15:00:00Z')).target).toISOString(),'2027-01-04T14:30:00.000Z');
 assert.match(c.nySession(Date.parse('2027-07-06T13:31:00Z')).label,/Open/);
 assert.equal(new Date(c.nySession(Date.parse('2027-11-26T15:00:00Z')).target).toISOString(),'2027-11-26T18:00:00.000Z');
 assert.match(c.nySession(Date.parse('2027-12-24T15:00:00Z')).label,/Closed/);
 assert.equal(c.nySession(Date.parse('2028-01-03T15:00:00Z')).label,'Calendar expired');
});
test('numeric puzzle families: independent mathematics across 1,000 days and three levels',()=>{
 const c=context(slice('function labNumber(', 'var labTopic='));
 const gcd=(a,b)=>b?gcd(b,a%b):a;
 const choose=(n,k)=>{let v=1;for(let i=1;i<=k;i++)v=v*(n-i+1)/i;return v;};
 for(let day=20000;day<21000;day++){
  let z=day-20000,a=4+z%13,b=2+Math.floor(z/4)%9,d=3+Math.floor(z/11)%8;
  for(let l=0;l<3;l++)for(let k=0;k<4;k++){
   let p=c.labBuild(day,l,k),actual=Array.from(p.fields,f=>f.value),want=[];
   assert(p.body&&p.solution&&p.hints.length===2&&actual.every(Number.isFinite));
   if(l===0){want=[[4*b*b],[100*choose(a*b,2)/choose(a*b+a*d,2)],[(a+b)*d*d],[44]][k];}
   if(l===1){
    const R1=a+b,R2=b+d,U=2*R1*R2,N=a+5,M=b+4,n=a+8,m=b+5;
    const den=choose(N+M,3)-choose(M,3);
    want=[[1/(1/R1+1/R2),U/R1+U/R2,U*(U/R1+U/R2)],[100*choose(N,2)*M/den,100*choose(N,3)/den],[Math.sqrt(100*d),2*a*10*d*5/(b+d)],[m*(n-1)+n*(m-1),n*m-1,(n-1)*(m-1)]][k];
   }
   if(l===2){
    let mass=a+8,v=2*d,F=b+6,L=3*mass,acc=(F-2*mass)/mass;
    let v2=v*v+2*acc*L;let stop=v2>=0?v2/4:0;
    let n=a+9,m=b+6,count=0,edge=0;for(let x=0;x<=n;x++)for(let y=0;y<=m;y++)if((x+y)%3===0&&x%2===y%2){count++;if(x===n||y===m)edge++;}
    let volt=(a+4)*(b+5),rp=1/(1/b+1/d),I=volt/(a+rp),cycleN=a+10,step=b+4,g=gcd(cycleN,step);
    want=[[Math.max(0,mass*v2/2),stop,v2>=0?L+stop:-v*v/(2*acc)],[count,edge],[I,(I*rp)**2/b,volt/(a+b)],[cycleN/g,g]][k];
   }
   assert.equal(actual.length,want.length);actual.forEach((v,i)=>{near(v,want[i]);assert(c.labEqual(c.labNumber(v.toFixed(3)),v));});
   if(p.choices){assert.equal(p.choices.length,3);assert.equal(new Set(p.choices.map(o=>o.v.toFixed(4))).size,3);assert.equal(p.choices.filter(o=>o.v===actual[0]).length,1);assert(p.choices.every(o=>o.why.length>10));}
  }
 }
 assert.equal(c.labNumber('1/0'),null);assert.equal(c.labNumber('1/8'),.125);assert.equal(c.labNumber('1,25'),1.25);assert(!c.labEqual(1.002,1));
});
test('archived riddle families remain deterministic and render across five years',()=>{
 const c=context(slice('function legacyPuzzle(', '/* Problem Lab v1.')+'\n'+slice('function extraPuzzle(', 'var hours='),{rState:{start:20000,editionStart:20000}});
 for(let d=20000;d<21825;d++)for(let l=0;l<3;l++){let p=c.legacyPuzzle(d,l);assert(p&&p.title&&p.body&&p.hints.length===2&&p.solution);assert(!/\b(?:NaN|undefined|Infinity)\b/.test(p.solution),p.title);assert.equal(JSON.stringify(p),JSON.stringify(c.legacyPuzzle(d,l)));}
});
test('timer parsing, local reminders and persistence validation',()=>{
 const c=context(slice('function intBetween(', 'function focusSnapshot(')+'\n'+slice('function parseFocus(', 'function applyFocusInput(')+'\n'+slice('function deskDue(', 'function deskClear('),{el:id=>({value:id==='deskDueDate'?'2027-02-28':'19:30'})});
 assert.equal(c.parseFocus('120'),7200);assert.equal(c.parseFocus('2:00:00'),7200);assert.equal(c.parseFocus('35:00'),2100);assert.equal(c.parseFocus('00:59'),59);assert.equal(c.parseFocus('1:60:00'),0);
 assert(c.focusValidate({duration:7200,remain:7200,end:0,finished:false,recent:[7200,2100]}));assert.equal(c.focusValidate({duration:7200,remain:7200,end:0,finished:false,recent:[7200,7200]}),null);
 assert.equal(new Date(c.deskDue()).getDate(),28);c.el=id=>({value:id==='deskDueDate'?'2027-02-30':'19:30'});assert.equal(c.deskDue(),-1);
});
