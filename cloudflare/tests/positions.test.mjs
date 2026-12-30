import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../public/batinvest/index.html',import.meta.url),'utf8');
const today=new Date().toISOString().slice(0,10), end=Date.parse(today+'T12:00:00Z'), start=end-2*86400000;
function setup(){
 const stamp=t=>new Date(t).toISOString().slice(0,10);
 const ctx={Date,Math,JSON,Object,Array,isFinite,stamp,isNumber:n=>typeof n==='number'&&Number.isFinite(n),state:{mode:'official'},feed:{fx:{date:today,history:{[today]:1.1,[stamp(start)]:1.1,[stamp(start+86400000)]:1.1}}},chartUnits:Object.create(null),rememberedRanges:Object.create(null),sourceText:()=> 'IEX',esc:s=>String(s),pct:v=>v.toFixed(2)+'%'};
 vm.createContext(ctx);
 vm.runInContext(html.slice(html.indexOf('function fxAt('),html.indexOf('function quoteLabel('))+'\n'+html.slice(html.indexOf('/* Each detail is a choice'),html.indexOf('function fmt(',html.indexOf('/* Each detail is a choice'))),ctx);
 const times=[start,start+86400000,end],raw=[198,209,220],series={times,raw,data:[0,5.555555555555555,11.11111111111111],source:'IEX',intraday:false};
 const q={close:220,asOf:end,dailyPct:1.5,series:{'1W':series},history:{times,prices:raw},prices:{'1W':raw}};
 return {ctx,q,series,a:{ticker:'AAPL',qty:4,eurCost:752},w:{ticker:'TSLA'}};
}
function approx(actual,expected){assert(Math.abs(actual-expected)<1e-8,actual+' != '+expected);}
test('owned starts personal, unowned starts market; switching is reversible and reset clears it',()=>{
 const {ctx,a,w}=setup();assert.equal(ctx.detailView(a),'mine');assert.equal(ctx.detailView(w),'market');assert.equal(ctx.defaultDetailMetric(a,'mine'),'gain');assert.equal(ctx.defaultDetailMetric(w,'market'),'price');
 ctx.detailModes.AAPL='market';ctx.chartUnits.AAPL='marketPct';ctx.rememberedRanges.AAPL='1W';assert.equal(ctx.detailView(a),'market');assert.equal(ctx.detailMetric(a,'market'),'marketPct');ctx.detailReset(a);assert.equal(ctx.detailView(a),'mine');assert.equal(ctx.detailMetric(a,'mine'),'gain');assert.equal(ctx.rememberedRanges.AAPL,undefined);
});
test('four shares, EUR 752 paid: EUR 800 current, EUR 48 gain, plus 6.38%; market remains USD 220',()=>{
 const {ctx,q,a}=setup();const get=m=>ctx.currentMetric(a,q,'mine',m);approx(get('value').v,800);approx(get('gain').v,48);approx(get('return').v,48/752*100);assert.equal(get('gain').c,'EUR');assert.equal(ctx.currentMetric(a,q,'market','price').v,220);assert.equal(ctx.currentMetric(a,q,'market','price').c,'USD');
});
test('watch only has no personal chart or invented returns but all market observations',()=>{
 const {ctx,q,w,series}=setup();for(const m of ['gain','return','value']){assert.equal(ctx.currentMetric(w,q,'mine',m),null);assert.equal(ctx.plotDetail(w,q,'1W',series,'mine',m),null);}assert.equal(ctx.currentMetric(w,q,'market','price').v,220);assert.equal(ctx.plotDetail(w,q,'1W',series,'market','price').data[2],220);assert.equal(ctx.plotDetail(w,q,'1W',series,'market','marketPct').data[2],series.data[2]);
});
test('historical EUR holding and return are derived from real prices, clipped at entered purchase date',()=>{
 const {ctx,q,a,series}=setup();a.buyDate=new Date(start+86400000).toISOString().slice(0,10);const p=ctx.plotDetail(a,q,'1W',series,'mine','gain');assert.equal(p.data.length,2);approx(p.data[0],8);approx(p.data[1],48);assert(p.clipped);approx(ctx.plotDetail(a,q,'1W',series,'mine','return').data[1],48/752*100);approx(ctx.plotDetail(a,q,'1W',series,'mine','value').data[1],800);
});
test('missing purchase cost never implies zero cost or zero return',()=>{
 const {ctx,q,series}=setup(),a={ticker:'NVDA',qty:3};assert.equal(ctx.currentMetric(a,q,'mine','gain'),null);assert.equal(ctx.currentMetric(a,q,'mine','return'),null);assert.equal(ctx.currentMetric(a,q,'mine','value').v,660);assert.equal(ctx.plotDetail(a,q,'1W',series,'mine','gain'),null);assert.equal(ctx.defaultDetailMetric(a,'mine'),'value');assert.match(ctx.detailOptions(a,'mine','value'),/disabled/);
});
test('help identifies five contextual measures and watch-only semantics',()=>{
 const {ctx,a}=setup();const help=ctx.detailHelp(a);for(const label of ['Profit / loss','My return (%)','My holding value','Price per share','Market change (%)','without owning any','ECB daily reference rates'])assert(help.includes(label),label);
 assert.match(html,/goTo\(0,true\);\}/);assert.match(html,/goTo\(i\+1,true\)/);assert.equal((html.match(/\/\* CLOUD_BRIDGE \*\/false/g)||[]).length,1);
});
