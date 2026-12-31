import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../public/batinvest/index.html',import.meta.url),'utf8');
// Minimal DOM model for exercising the actual legacy-browser JavaScript. Not a rendering engine.
const entities=s=>s.replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g,x=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'",'&nbsp;':' '})[x]);
const voids=new Set(['meta','input','img','br','hr','link','col','source','area','base','embed','param','track','wbr']);
class E {
 constructor(tag,attrs={},text=''){this.tagName=tag.toUpperCase();this.attrs={...attrs};this.parentNode=null;this.nodes=[];this._text=text;this.style={};this.handlers={};this.scrollTop=0;this.checked='checked' in attrs;this.disabled='disabled' in attrs;this._value=attrs.value;for(const x of (attrs.style||'').split(';')){const i=x.indexOf(':');if(i>0)this.style[x.slice(0,i)]=x.slice(i+1);}}
 get id(){return this.attrs.id||'';}set id(v){this.attrs.id=v;}
 get className(){return this.attrs.class||'';}set className(v){this.attrs.class=v;}
 get children(){return this.nodes;}
 get firstChild(){return this.nodes[0]||null;}
 get offsetHeight(){return parseInt(this.style.height)|| (this.className.includes('asset-row')?72:100);}
 get clientHeight(){return this.id==='scrollViewport'?568:this.id==='rBody'?520:Math.max(this.offsetHeight,380);}
 get clientWidth(){return this.tagName==='SVG'?800:840;}
 get offsetWidth(){return this.clientWidth;}
 get offsetTop(){return this.parentNode?this.parentNode.children.indexOf(this)*76:0;}
 get value(){if(this._value!==undefined)return String(this._value);if(this.tagName==='SELECT'){let a=this.children.find(x=>'selected' in x.attrs)||this.children[0];return a?a.value:'';}return this.tagName==='TEXTAREA'?this.textContent:'';}
 set value(v){this._value=String(v);}
 get textContent(){return this._text+this.nodes.map(n=>n.textContent).join('');}
 set textContent(v){this._text=String(v);this.nodes=[];this._html='';}
 get innerHTML(){return this._html||'';}
 set innerHTML(v){this._html=String(v);this._text='';this.nodes=[];parse(this._html,this);}
 appendChild(n){if(n.parentNode){let i=n.parentNode.nodes.indexOf(n);if(i>=0)n.parentNode.nodes.splice(i,1);}n.parentNode=this;this.nodes.push(n);return n;}
 removeChild(n){let i=this.nodes.indexOf(n);if(i>=0)this.nodes.splice(i,1);n.parentNode=null;return n;}
 replaceChild(n,old){let i=this.nodes.indexOf(old);assert(i>=0);this.nodes[i]=n;n.parentNode=this;old.parentNode=null;return old;}
 setAttribute(k,v){this.attrs[k]=String(v);if(k==='disabled')this.disabled=true;}
 getAttribute(k){return k in this.attrs?String(this.attrs[k]):null;}
 removeAttribute(k){delete this.attrs[k];}
 querySelectorAll(selector){let out=[];function yes(n){if(selector[0]==='.')return n.className.split(/\s+/).includes(selector.slice(1));if(selector[0]==='#')return n.id===selector.slice(1);const a=/^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(selector);if(a)return n.getAttribute(a[1])!==null&&(a[2]===undefined||n.getAttribute(a[1])===a[2]);return n.tagName===selector.toUpperCase();}function visit(n){for(const x of n.nodes){if(yes(x))out.push(x);visit(x);}}visit(this);return out;}
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
 addEventListener(type,fn){(this.handlers[type]||(this.handlers[type]=[])).push(fn);}
 removeEventListener(){}
 getBoundingClientRect(){return {left:0,top:0,width:this.clientWidth,height:this.clientHeight};}
 focus(){}blur(){}select(){}
 getContext(){return new Proxy({}, {get:(x,k)=>x[k]||(()=>{}),set:(x,k,v)=>(x[k]=v,true)});}
 dispatch(type){let e={target:this,clientX:0,clientY:0,keyCode:0,preventDefault(){},stopPropagation(){}};if(this.disabled&&type==='click')return;for(let n=this;n;n=n.parentNode){if(typeof n['on'+type]==='function')n['on'+type].call(n,e);for(const fn of n.handlers[type]||[])fn.call(n,e);}}
 click(){this.dispatch('click');}
}
function parse(s,root){const stack=[root],re=/<\!--[\s\S]*?-->|<![^>]*>|<\/?[a-zA-Z][^>]*(?:>|$)|[^<]+|</g;for(const m of s.matchAll(re)){let x=m[0],n=stack.at(-1);if(x.startsWith('<!'))continue;if(x.startsWith('</')){let tag=x.slice(2,-1).trim().toUpperCase();for(let j=stack.length-1;j>0;j--)if(stack[j].tagName===tag){stack.length=j;break;}continue;}if(x.startsWith('<')&&x.length>1){let mm=/^<([\w:-]+)([\s\S]*?)\/?\s*>$/.exec(x);if(!mm){n._text+=x;continue;}let tag=mm[1].toLowerCase(),a={};for(const z of mm[2].matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))a[z[1]]=entities(z[2]??z[3]??z[4]??'');let e=new E(tag,a);n.appendChild(e);if(!voids.has(tag)&&!x.endsWith('/>'))stack.push(e);}else n._text+=entities(x);}}
function fixture(){
 let now=new Date(2027,0,1,10).getTime();class D extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
 const dom=new E('document');parse(html.replace(/<script[^>]*>[\s\S]*?<\/script>/g,''),dom);
 const doc={getElementById:x=>dom.querySelector('#'+x),body:dom.querySelector('body'),createElement:t=>new E(t),createElementNS:(ns,t)=>new E(t),hidden:false,webkitHidden:false,addEventListener(){}};
 const store=new Map([['batinvest.cloud.online','0']]);const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const ctx={document:doc,navigator:{userAgent:'iPad',standalone:true},location:{protocol:'https:',hostname:'batinvest.test',pathname:'/batinvest/'},localStorage:storage,Date:D,Math,JSON,Object,Array,Number,String,isFinite,parseInt,innerWidth:1024,innerHeight:768,confirm:()=>true,addEventListener(){},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},console};ctx.window=ctx;
 vm.createContext(ctx);
 let js=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n').replace('/* PRIVATE_BRIDGE */false','/* PRIVATE_BRIDGE */true').replace('/* CLOUD_BRIDGE */false','/* CLOUD_BRIDGE */true');
 const last=js.lastIndexOf('})();');assert(last>0);
 js=js.slice(0,last)+`window.qa={theme:function(){return themeSettings;},riddle:function(){return rState;},focus:focusSnapshot,desk:deskState,puzzle:rPuzzle,day:dayNow,go:goTo,select:rSelect,state:function(){return state;},current:function(){return page;},redraw:draw,focusTick:focusTick,deskTick:deskTick,quietTick:quietTick,checkIdle:checkIdle,themeTick:themeApply,applyQuote:function(){var a=state.items.filter(function(a){return a.ticker==='AAPL';})[0];var t=Date.now()-1;var ts=[t-3600000,t],raw=[198,220];feed={recency:'IEX',status:'ready',fx:{date:stamp(t,false),history:{}},checkedAt:t};feed.fx.history[stamp(t,false)]=1.1;feedQuotes['NASDAQ:AAPL']={close:220,dailyPct:1.5,asOf:t,exchange:'NASDAQ',series:{'1H':{raw:raw,data:[0,11.11111],times:ts,intraday:true,source:'IEX',ref:'first'}},prices:{'1H':raw}};draw();}};\n`+js.slice(last);
 vm.runInContext(js,ctx,{filename:'index.html'});
 const get=x=>{let e=doc.getElementById(x);assert(e,'missing '+x);return e;};
 const click=x=>get(x).click(),input=(x,v,type='input')=>{let e=get(x);e.value=v;e.dispatch(type);};
 const open=id=>{let b=get('settings').querySelector('[aria-controls="'+id+'"]');assert(b);b.click();assert.equal(get(id).style.display,'block');};
 return {ctx,qa:ctx.qa,get,click,input,open,store,advance:ms=>{now+=ms;}};
}
test('whole app startup: load, settings accordion, local theme preview, manual colours, backup, reload-safe data',()=>{
 const f=fixture(),{qa,get,click,open,input,store}=f;
 assert(get('themeBanner').textContent.includes('Anniversary'));assert.equal(get('themeBanner').style.display,'inline-block');
 assert.equal(qa.state().items.length,8);
 click('sidesettings');assert.equal(get('settings').style.display,'block');assert.equal(get('setting-layout').style.display,'none');
 open('setting-display');assert.equal(get('homeDelay').value,'5');input('homeDelay','10','change');assert.equal(qa.state().homeDelay,10);
 open('setting-layout');assert.equal(get('setting-display').style.display,'none');input('themePreview','birthday','change');assert(get('themeBanner').textContent.includes('Birthday'));
 input('themeBackground','#13243a');input('themeText','#f5cf68');click('themeApply');assert.equal(qa.theme().auto,false);assert.equal(qa.theme().bg,'#13243a');assert.equal(get('themeBanner').style.display,'none');
 assert.equal(JSON.parse(store.get('batinvest.layout.v1')).text,'#f5cf68');
 open('setting-market');input('tickerInput','IBM');input('nameInput','IBM');click('addBtn');assert.equal(qa.state().items.length,9);assert.equal(qa.state().items.at(-1).ticker,'IBM');
 open('setting-device');click('deviceCheck');assert(get('deviceResult').textContent.includes('write/read OK'));click('allBackupBtn');const backup=JSON.parse(get('backupText').value);assert.equal(backup.layout.bg,'#13243a');assert.equal(backup.invest.items.length,9);assert(backup.riddle&&backup.focus&&backup.desk);
 click('closeSettings');assert.equal(get('settings').style.display,'none');
});
test('whole app: market vs personal actual chart with synthetic fixture, no-quote state and recovery',()=>{
 const {qa,get,click,input,open}=fixture();
 qa.go(3);assert(!get('carousel').children[3].querySelector('svg'));assert(get('carousel').children[3].textContent.includes('Waiting for official market data'));
 click('sidesettings');open('setting-market');let qty=get('basisList').querySelector('[data-qty="2"]'),eur=get('basisList').querySelector('[data-eur="2"]');qty.value='4';eur.value='752';get('basisList').querySelector('[data-basis-save="2"]').click();click('closeSettings');
 qa.applyQuote();qa.go(3);let panel=get('carousel').children[3];assert.equal(panel.querySelector('.detail-view').value,'mine');assert.equal(panel.querySelector('.big-move').textContent,'+€48.00');assert(panel.querySelector('#ch2'));
 let select=panel.querySelector('.detail-view');select.value='market';select.dispatch('change');panel=get('carousel').children[3];assert.equal(panel.querySelector('.big-move').textContent,'$220.00');panel.querySelector('.detail-info').click();assert.equal(panel.querySelector('.detail-help').style.display,'block');
 click('sidehome');qa.go(3);assert.equal(get('carousel').children[3].querySelector('.detail-view').value,'mine');
 click('siderefresh');assert.equal(qa.current(),0);
});
test('whole app: riddle retries, explanation, reveal/hide, notes, proof self-review and library',()=>{
 const {qa,get,click,input}=fixture();click('sideriddle');assert.equal(get('riddle').style.display,'block');
 qa.select(qa.day(),0);const p=qa.puzzle(qa.day(),0),choice=get('rBody').querySelectorAll('[data-labchoice]');let wrong=p.choices.map((o,i)=>[o,i]).filter(([o])=>o.v!==p.fields[0].value).map(x=>x[1]);
 choice[wrong[0]].click();click('labCheckChoice');assert(get('rBody').textContent.includes('Revise and try again'));
 get('rBody').querySelectorAll('[data-labchoice]')[wrong[1]].click();click('labCheckChoice');assert(get('rBody').textContent.includes('Worked solution'));assert.equal(get('rReveal').textContent,'Hide solution');
 click('rReveal');assert(!get('rBody').querySelector('.rAnswer'));click('rReveal');assert(get('rBody').querySelector('.rAnswer'));
 input('rNotes','My reasoning notes');assert.equal(qa.riddle().records[qa.day()+':0'].notes,'My reasoning notes');
 qa.select(qa.day(),2);let god=qa.puzzle(qa.day(),2);god.fields.forEach((f,i)=>input('labField'+i,String(f.value)));click('labCheck');assert(get('rBody').textContent.includes('Numerical checkpoints passed'));click('labSelf');assert(qa.riddle().records[qa.day()+':2'].solved);click('rLibrary');assert(get('rBody').textContent.includes('Challenge library'));click('sidehome');
});
test('whole app: 2-hour focus, recent times, tasks, reminders and completed items',()=>{
 const {qa,get,click,input,advance}=fixture();click('sidefocus');input('focusDirect','2:00:00');click('focusStart');assert.equal(qa.focus().duration,7200);assert.deepEqual(Array.from(qa.focus().recent),[7200]);click('focusStart');click('focusReset');input('focusDirect','35');click('focusStart');assert.deepEqual(Array.from(qa.focus().recent),[2100,7200]);advance(2100001);qa.focusTick();assert(qa.focus().finished);assert(get('deskAlert').textContent.includes('Focus complete'));click('deskDismiss');click('deskNavTasks');input('deskTitle','Homework');click('deskAdd');assert.equal(qa.desk().items.length,1);let check=get('deskList').querySelector('input');check.checked=true;check.dispatch('change');assert(qa.desk().items[0].done);click('deskNavNotes');input('deskNotes','Local private note');assert.equal(get('deskNotesStatus').textContent,'Saved locally.');click('focusClose');
});

test('whole app: complete backup restores appearance and old backups preserve current theme; quiet and idle recovery',()=>{
 const {qa,get,click,input,open,advance}=fixture();click('sidesettings');open('setting-layout');input('themeBackground','#13243a');input('themeText','#f5cf68');click('themeApply');open('setting-device');click('allBackupBtn');const backup=JSON.parse(get('backupText').value);
 open('setting-layout');click('themeReset');assert.equal(qa.theme().bg,'#121416');open('setting-device');click('importBtn');input('backupText',JSON.stringify(backup));click('applyBackup');assert.equal(qa.theme().bg,'#13243a');assert.equal(qa.state().items.length,8);
 delete backup.layout;click('importBtn');input('backupText',JSON.stringify(backup));click('applyBackup');assert.equal(qa.theme().bg,'#13243a');
 open('setting-quiet');get('quietEnabled').checked=true;get('quietEnabled').dispatch('change');click('closeSettings');advance(13*3600000+1000);qa.quietTick();assert.equal(get('quietScreen').style.display,'block');click('quietWake');assert.equal(get('quietScreen').style.display,'none');click('sideinvest');assert.equal(qa.current(),1);advance(6*60000);qa.checkIdle();assert.equal(qa.current(),0);
});
test('whole app: local reminder fires once and can be acknowledged',()=>{
 const {qa,get,click,input,advance}=fixture();click('sidefocus');click('deskNavTasks');input('deskTitle','Call later');input('deskType','reminder','change');input('deskDueDate','2027-01-01');input('deskDueTime','10:05');click('deskAdd');assert.equal(qa.desk().items.length,1);advance(6*60000);qa.deskTick();assert(qa.desk().items[0].fired);assert(get('deskAlert').textContent.includes('Reminder'));const n=qa.desk().alerts.length;qa.deskTick();assert.equal(qa.desk().alerts.length,n);click('deskDismiss');
});
