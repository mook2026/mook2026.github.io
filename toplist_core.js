/* [수정이력] v1.1 TOP30 원본/집계 공통 순수 함수. 단위: 백만원.
 v1.4 엑셀 Summary 시트 재현용 summaryBlocks/summaryGrid 추가(주 기준 월~금, 블록은 기준일 기준 누적 일수 창). */
(function(root){
 'use strict';
 const num=v=>v==null||v===''?null:(Number.isFinite(Number(v))?Number(v):null);
 const key=r=>r.code||r.name;
 function uniqueDaily(day,kind='both'){
   const map=new Map();
   for(const type of (kind==='both'?['gainers','value']:[kind])){
     for(const raw of day[type]||[]){
       const id=key(raw),old=map.get(id);
       if(old){old.kinds=[...new Set(old.kinds.concat(type))];}
       else map.set(id,{...raw,kinds:[type]});
     }
   }
   return [...map.values()];
 }
 function dates(days){return Object.keys(days).sort();}
 function selectDates(days,period='20',end=''){
   const ds=dates(days).filter(d=>!end||d<=end);
   return period==='all'?ds:ds.slice(-Number(period));
 }
 function aggregate(days,selected,{kind='both',by='theme',allocation='primary'}={}){
   const groups=new Map();
   for(const date of selected){
     for(const r of uniqueDaily(days[date],kind)){
       let labels=by==='sector'?[r.sector||'기타']:[r.theme1||'미분류'];
       if(by==='theme'&&allocation==='split'&&r.theme2) labels.push(r.theme2);
       labels=[...new Set(labels)];
       for(const label of labels){
         if(!groups.has(label))groups.set(label,{label,names:new Set(),codes:new Set(),count:0,
           value:0,valueCount:0,pctSum:0,pctCount:0,days:{}});
         const g=groups.get(label),v=num(r.value_million),pct=num(r.change_pct);
         g.names.add(r.name);g.codes.add(key(r));g.count++;g.days[date]=(g.days[date]||0)+1;
         if(v!==null){g.value+=v/labels.length;g.valueCount++;}
         if(pct!==null){g.pctSum+=pct;g.pctCount++;}
       }
     }
   }
   return [...groups.values()].map(g=>({...g,names:[...g.names],unique:g.codes.size,
      codes:undefined,value:g.valueCount?g.value:null,avg:g.pctCount?g.pctSum/g.pctCount:null}))
      .sort((a,b)=>(b.value??-1)-(a.value??-1)||b.count-a.count||a.label.localeCompare(b.label,'ko'));
 }
 function streaks(days,end,kind='both'){
   const ds=dates(days).filter(d=>d<=end),out={};
   for(const d of ds){for(const r of uniqueDaily(days[d],kind)){
     const id=key(r);out[id]??={count:0,streak:0};out[id].count++;
   }}
   for(const id of Object.keys(out)){
     for(let i=ds.length-1;i>=0;i--){
       if(uniqueDaily(days[ds[i]],kind).some(r=>key(r)===id))out[id].streak++;
       else break;
     }
   }
   return out;
 }
 function weekDates(days,end,offset){
   // 날짜는 UTC로 계산하여 실행 기기의 시간대/DST 영향 제거.
   const anchor=new Date(end+'T00:00:00Z');
   const monday=new Date(anchor);monday.setUTCDate(anchor.getUTCDate()-((anchor.getUTCDay()+6)%7)-7*offset);
   const next=new Date(monday);next.setUTCDate(monday.getUTCDate()+7);
   const a=monday.toISOString().slice(0,10),b=next.toISOString().slice(0,10);
   return dates(days).filter(d=>a<=d&&d<b&&d<=end);
 }
 function shiftDate(d,n){const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10);}
 function mondayOf(d){const t=new Date(d+'T00:00:00Z');return shiftDate(d,-((t.getUTCDay()+6)%7));}
 // 엑셀 _CALC와 같은 순위: 카운트 많은 순, 같으면 평균 상승률 높은 순.
 function rankThemes(days,selected,opts){
   return aggregate(days,selected,{...opts,by:'theme'}).sort((a,b)=>b.count-a.count||((b.avg??-1e9)-(a.avg??-1e9))||a.label.localeCompare(b.label,'ko'));
 }
 // 엑셀 Summary 상단 5블록: 0주(이번 주 월요일~기준일), 1주 전(기준일-7일~), 2주 전(-14일~), 3주 전(-21일~), 한달(-28일~).
 function summaryBlocks(days,end,opts,top=10){
   const ds=dates(days),defs=[['0주 (이번주)',mondayOf(end)],['1주 전',shiftDate(end,-7)],['2주 전',shiftDate(end,-14)],
     ['3주 전',shiftDate(end,-21)],['한달',shiftDate(end,-28)]];
   return defs.map(([label,from])=>{
     const sel=ds.filter(d=>d>=from&&d<=end);
     return {label,from,to:end,dayCount:sel.length,
       rows:rankThemes(days,sel,opts).slice(0,top).map((g,i)=>({rank:i+1,theme:g.label,count:g.count,avg:g.avg}))};
   });
 }
 // 엑셀 Summary 하단 표: 테마 x (0~4주 합계 + 5주 x 영업일 25칸, 각 주는 금→월 순서).
 function summaryGrid(days,end,opts){
   const mon=mondayOf(end),weeks=[];
   for(let w=0;w<5;w++){const m=shiftDate(mon,-7*w);weeks.push([4,3,2,1,0].map(k=>shiftDate(m,k)));}
   const all=weeks.flat(),present=all.filter(d=>days[d]&&d<=end);
   const rows=aggregate(days,present,{...opts,by:'theme'}).map(g=>{
     const per=all.map(d=>(d<=end&&g.days[d])||0);
     return {theme:g.label,per,sums:weeks.map((_,w)=>per.slice(w*5,w*5+5).reduce((a,b)=>a+b,0))};
   }).sort((a,b)=>{for(let i=0;i<5;i++){if(b.sums[i]!==a.sums[i])return b.sums[i]-a.sums[i];}return a.theme.localeCompare(b.theme,'ko');});
   return {weeks,rows};
 }
 const api={num,key,uniqueDaily,dates,selectDates,aggregate,streaks,weekDates,shiftDate,mondayOf,rankThemes,summaryBlocks,summaryGrid};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.TLCore=api;
})(typeof window!=='undefined'?window:globalThis);
