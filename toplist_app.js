/* [수정이력] v1.1 Firebase 월별 누적 읽기 / 원문 보강 / PC 수집 요청 / Summary 연동. */
'use strict';
const T=TLCore;
let tlDays={},tlUser=null,tlDB=null,tlUnsub=null,tlBusy=false;
let tlStates={};
const tlDemo=new URLSearchParams(location.search).get('demo')==='1';
const $=id=>document.getElementById(id);
const tlEscape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tlPlain=s=>{const e=document.createElement('div');e.innerHTML=String(s??'');return e.textContent||'';};
const tlFmt=(n,d=0)=>n==null?'':Number(n).toLocaleString('ko-KR',{maximumFractionDigits:d});
function tlStatus(s){$('tl-status').textContent=s;}
function tlKey(){return [$('tl-view').value,$('tl-date').value,$('tl-kind').value,$('tl-period').value,$('tl-allocation').value,$('tl-group').value].join('|');}
function tlSelected(){return T.selectDates(tlDays,$('tl-period').value,$('tl-date').value);}
function tlRowsToState(cols,rows){return {cols,rows:rows.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,tlEscape(v)]))),colWidths:{},rowHeights:{}};}
function tlBuild(){
 const view=$('tl-view').value,date=$('tl-date').value,kind=$('tl-kind').value,ds=tlSelected();
 if(!date){tlStates[tlKey()]=tlRowsToState(['날짜','종목명'],[]);tlRender();return;}
 const opts={kind,allocation:$('tl-allocation').value};let cols,rows=[];
 if(view==='daily'){
   cols=['날짜','구분','순위','종목명','코드','시장','우선주','상승률(%)','거래대금(백만원)','종가','테마1','테마2','섹터','동시진입','누적출현','연속출현','상승이유·출처발췌','출처'];
   const day=tlDays[date]||{},stats=T.streaks(tlDays,date,kind),both=new Set(T.uniqueDaily(day).filter(r=>r.kinds.length===2).map(T.key));
   const data=kind==='both'?['gainers','value'].flatMap(k=>(day[k]||[]).map(r=>({...r,kind:k}))):(day[kind]||[]);
   for(const r of data){const st=stats[T.key(r)]||{};rows.push({'날짜':date,'구분':r.kind==='gainers'?'상승률':'거래대금','순위':r.rank,
    '종목명':r.name,'코드':r.code,'시장':r.market,'우선주':r.preferred?'우선주':'','상승률(%)':r.change_pct,
    '거래대금(백만원)':r.value_million,'종가':r.close,'테마1':r.theme1,'테마2':r.theme2,'섹터':r.sector,
    '동시진입':both.has(T.key(r))?'● 동시진입':'','누적출현':st.count||0,'연속출현':st.streak||0,
    '상승이유·출처발췌':r.reason||'출처 미확보','출처':(r.evidence||[]).map(e=>e.url).join('\n')});}
   const group=$('tl-group').value;
   if(group!=='none')rows.sort((a,b)=>String(a[group==='theme'?'테마1':'섹터']).localeCompare(String(b[group==='theme'?'테마1':'섹터']),'ko')||Number(a['순위'])-Number(b['순위']));
 }else if(view==='theme'||view==='sector'){
   cols=['분류','거래대금 합계(백만원)','출현 종목 수','출현 횟수','평균 상승률(%)','거래대금 확인 건수','종목 목록'];
   rows=T.aggregate(tlDays,ds,{...opts,by:view}).map(g=>({'분류':g.label,'거래대금 합계(백만원)':g.value,
    '출현 종목 수':g.unique,'출현 횟수':g.count,'평균 상승률(%)':g.avg==null?'':Number(g.avg.toFixed(2)),
    '거래대금 확인 건수':g.valueCount,'종목 목록':g.names.join(', ')}));
 }else if(view==='weekly'){
   cols=['테마'];const map={};
   for(let offset=0;offset<5;offset++){
    const label=offset===0?'이번 주':offset+'주 전';cols.push(label+' 순위',label+' 카운트',label+' 평균%',label+' 거래대금');
    T.aggregate(tlDays,T.weekDates(tlDays,date,offset),{...opts,by:'theme'}).forEach((g,i)=>{
     map[g.label]??={'테마':g.label};Object.assign(map[g.label],{[label+' 순위']:i+1,[label+' 카운트']:g.count,
      [label+' 평균%']:g.avg==null?'':Number(g.avg.toFixed(2)),[label+' 거래대금']:g.value});});
   }
   cols.push('한달 카운트','한달 평균%','한달 거래대금');
   T.aggregate(tlDays,T.selectDates(tlDays,'20',date),{...opts,by:'theme'}).forEach(g=>{map[g.label]??={'테마':g.label};
     Object.assign(map[g.label],{'한달 카운트':g.count,'한달 평균%':g.avg==null?'':Number(g.avg.toFixed(2)),'한달 거래대금':g.value});});
   rows=Object.values(map).sort((a,b)=>(a['이번 주 순위']??999)-(b['이번 주 순위']??999));
 }else{
   cols=['테마',...ds];rows=T.aggregate(tlDays,ds,{...opts,by:'theme'}).map(g=>Object.assign({'테마':g.label},Object.fromEntries(ds.map(d=>[d,g.days[d]||0]))));
 }
 tlStates[tlKey()]=tlRowsToState(cols,rows);
 tlRender();
 $('tl-edit-note').textContent='행·열 편집은 현재 화면의 작업용 사본에 적용됩니다. 원본과 자동 집계는 보존됩니다. 초기화로 다시 계산합니다.';
 const d=tlDays[date];
 $('tl-data-info').textContent=d?`기준일 ${date} · 수집 ${d.fetched_at||'과거자료'} · 출처 매칭 ${d.source_match_count??0}종목 · ${(d.warnings||[]).join(' / ')}`:'표시할 날짜 없음';
 $('tl-period-info').textContent=`선택 기간 ${ds[0]||'-'} ~ ${ds.at(-1)||'-'} / 저장된 ${ds.length}거래일. 연속출현은 저장된 날짜 기준.`;
}
function tlReset(){delete tlStates[tlKey()];tlBuild();}
function tlSort(column){
 const d=tlGetData();d._sort??={};const dir=d._sort[column]===1?-1:1;d._sort={[column]:dir};
 d.rows.sort((a,b)=>{const x=tlPlain(a[column]),y=tlPlain(b[column]);const nx=Number(x.replaceAll(',','')),ny=Number(y.replaceAll(',',''));
   if(x!==''&&y!==''&&Number.isFinite(nx)&&Number.isFinite(ny))return (nx-ny)*dir;
   return x.localeCompare(y,'ko',{numeric:true})*dir;});tlSaveData(d);tlRender();
}
function tlDecorate(){
 const table=$('main-table');if(!table)return;
 for(const th of table.querySelectorAll('thead th[data-col]')){
   const b=document.createElement('button');b.type='button';b.textContent='↕';b.className='tl-sort';b.title='이 열 정렬';
   b.addEventListener('click',()=>tlSort(th.dataset.col));th.append(b);
 }
 if($('tl-view').value==='heatmap'){
   for(const cell of table.querySelectorAll('tbody td[data-col]')){
    if(cell.dataset.col==='테마')continue;const n=Number(cell.textContent);if(n>0)cell.style.background=`rgba(251,191,36,${Math.min(.8,.08+n*.055)})`;
   }
 }
 for(const row of table.querySelectorAll('tr[data-ri]')){
   if(row.textContent.includes('● 동시진입'))row.classList.add('tl-both');
 }
 tlInitTableWidth('main-table');
}
function tlInstallData(days){
 const known=new Map();for(const day of Object.values(days))for(const r of T.uniqueDaily(day))if(r.code)known.set(r.name,r.code);
 for(const day of Object.values(days))for(const kind of ['gainers','value'])for(const row of day[kind]||[])if(!row.code&&known.has(row.name))row.code=known.get(row.name);
 tlDays=days;tlStates={};const current=$('tl-date').value,ds=T.dates(days).reverse();
 $('tl-date').replaceChildren(...ds.map(d=>{const o=document.createElement('option');o.value=d;o.textContent=d;return o;}));
 if(ds.includes(current))$('tl-date').value=current;
 tlBuild();
}
async function tlLoad(){
 if(tlBusy)return;tlBusy=true;
 try{
   if(tlDemo){const r=await fetch('toplist_sample.json');if(!r.ok)throw Error('샘플 읽기 실패');tlInstallData(await r.json());tlStatus('샘플 모드 · 가상 종목 · Firebase 저장/수집 요청 없음');return;}
   if(!tlUser)throw Error('로그인 확인 중');
   tlStatus('월별 누적 데이터 읽는 중…');
   const snaps=await tlDB.collection('toplists').orderBy(firebase.firestore.FieldPath.documentId()).get();
   const days={};snaps.forEach(s=>Object.assign(days,s.data().days||{}));
   const notes=await tlDB.collection('toplist_notes').get();
   notes.forEach(s=>{const n=s.data(),day=days[s.id];if(!day)return;const map=new Map((n.rows||[]).map(r=>[T.key(r),r]));
     for(const kind of ['gainers','value'])for(const row of day[kind]||[]){const x=map.get(T.key(row));if(x){row.reason=x.reason;row.evidence=x.evidence;row.theme1=x.theme1??row.theme1;row.theme2=x.theme2??row.theme2;row.sector=x.sector??row.sector;}}
     day.source_status=n.source_status;day.source_match_count=n.source_match_count??day.source_match_count;day.warnings=n.warnings||day.warnings;
   });
   tlInstallData(days);tlStatus(Object.keys(days).length?`로드 완료 · ${Object.keys(days).length}개 날짜`:'저장된 데이터 없음 · PC 수집기를 실행하세요');
 }catch(e){tlStatus('조회 실패: '+e.message);}finally{tlBusy=false;}
}
async function tlRequest(){
 if(tlDemo){tlStatus('샘플 모드에서는 수집 요청을 보내지 않습니다.');return;}
 if(!tlUser)return;
 const date=$('tl-request-date').value;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){tlStatus('수집 기준일을 선택하세요.');return;}
 try{
   const ref=tlDB.collection('toplist_jobs').doc(tlUser.uid);
   await tlDB.runTransaction(async tx=>{const snap=await tx.get(ref),old=snap.data()||{};
     if(['queued','running'].includes(old.status))throw Error('기존 요청이 대기/진행 중입니다. PC 연결창을 확인하세요.');
     tx.set(ref,{owner_uid:tlUser.uid,date,status:'queued',request_id:crypto.randomUUID(),
       requested_at:firebase.firestore.FieldValue.serverTimestamp(),message:'PC 연결 대기'});});
   tlStatus('요청됨 · 집 PC의 홈페이지 연결 대기 창이 실행 중이어야 합니다.');
 }catch(e){tlStatus('요청 실패: '+e.message);}
}
async function tlCancel(){
 if(tlDemo||!tlUser)return;try{
 await tlDB.runTransaction(async tx=>{const ref=tlDB.collection('toplist_jobs').doc(tlUser.uid),s=await tx.get(ref);
   if(s.data()?.status!=='queued')throw Error('대기 중인 요청만 취소할 수 있습니다. 진행 중이면 PC에서 중단하세요.');
   tx.update(ref,{status:'cancelled',message:'사용자 대기 취소'});});
 }catch(e){tlStatus(e.message);}
}
async function tlStart(){
 $('tl-request-date').value=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 $('tl-identity').textContent=tlDemo?'샘플 모드':'로그인 확인 중';
 if(tlDemo){await tlLoad();return;}
 try{
   // 기존 home.html의 공개 Firebase 웹 설정을 재사용. 비밀키/서비스계정은 프런트에 없음.
   const response=await fetch('home.html');if(!response.ok)throw Error('home.html 읽기 실패');
   const text=await response.text(),m=text.match(/const\s+FB_CONFIG\s*=\s*(\{[^;]+\})\s*;/);
   if(!m)throw Error('기존 Firebase 설정을 찾지 못했습니다.');
   const cfg=JSON.parse(m[1].replace(/([{,]\s*)(\w+)\s*:/g,'$1"$2":'));
   if(!firebase.apps.length)firebase.initializeApp(cfg);
   tlDB=firebase.firestore();
   firebase.auth().onAuthStateChanged(user=>{
    if(!user){location.href='home.html';return;}tlUser=user;$('tl-identity').textContent='로그인됨 · UID: '+user.uid;
    tlLoad();if(tlUnsub)tlUnsub();
    tlUnsub=tlDB.collection('toplist_jobs').doc(user.uid).onSnapshot(s=>{if(!s.exists)return;const j=s.data();
      $('tl-job').textContent=`PC 요청: ${j.status} · ${j.message||''}`;if(j.status==='done')tlLoad();},e=>{$('tl-job').textContent='요청 상태 조회 실패: '+e.message;});
   });
 }catch(e){tlStatus('초기화 실패: '+e.message);}
}
document.addEventListener('paste',e=>{if(e.target.classList.contains('ce-cell')){e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));}});
window.addEventListener('DOMContentLoaded',tlStart);
