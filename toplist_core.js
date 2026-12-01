/* [수정이력] v1.1 TOP30 원본/집계 공통 순수 함수. 단위: 백만원. */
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
 const api={num,key,uniqueDaily,dates,selectDates,aggregate,streaks,weekDates};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.TLCore=api;
})(typeof window!=='undefined'?window:globalThis);
