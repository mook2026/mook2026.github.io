/* [수정이력] v1.7 PC 응답(heartbeat) 표시, 빠진 거래일 자동/수동 일괄 요청, 요청 기본일=마지막 거래일. v1.6 접속 시 오늘 데이터가 없으면 PC에 자동 요청(tlAutoRequest). v1.5 Raw/테마통일/주간 종목 화면 연결(TLX), 직접 고친(manual)·텔레그램 기준 행은 notes가 테마를 덮어쓰지 않음. v1.4 엑셀형 Summary 화면(tlSummary)·일별 한 줄 행/열 너비·숫자 서식. v1.1 Firebase 월별 누적 읽기 / 원문 보강 / PC 수집 요청 / Summary 연동. */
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
const TL_COLW={'날짜':135,'구분':85,'순위':75,'종목명':160,'코드':100,'시장':75,'우선주':90,'상승률(%)':115,'거래대금(백만원)':160,'종가':95,
 '테마1':125,'테마2':115,'섹터':115,'동시진입':115,'누적출현':100,'연속출현':100,'상승이유·출처발췌':360,'출처':200,'분류':120,'테마':120};
function tlRowsToState(cols,rows){const colWidths={};cols.forEach(c=>{if(TL_COLW[c])colWidths[c]=TL_COLW[c];});
 return {cols,rows:rows.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,tlEscape(v)]))),colWidths,rowHeights:{},compact:true};}
const tlMD=d=>d.slice(5,7)+'/'+d.slice(8,10);
function tlToggle(summary){$('tl-summary').style.display=summary?'block':'none';if(typeof TLX!=='undefined'&&!summary)TLX.hide();
 document.querySelectorAll('.tl-tablepart').forEach(el=>{el.style.display=summary?'none':'';});}
function tlSummary(date,kind){
 const box=$('tl-summary'),opts={kind,allocation:$('tl-allocation').value};
 const BH=['4BACC6','77933C','F79646','C0504D','1F4E79'],GH=['4BACC6','77933C','F79646','C0504D','7030A0'],GS=['DAEEF3','EBF1DE','FFFAC0','FCE4D6','E8D5F5'];
 const blocks=T.summaryBlocks(tlDays,date,opts,10),grid=T.summaryGrid(tlDays,date,opts);
 const fmt=v=>v==null?'-':Number(v).toFixed(1),cell=(t,cls,st='')=>`<td class="${cls}" style="${st}">${tlEscape(t)}</td>`;
 let h='<table class="xl"><tr><td class="banner" style="background:#BDD7EE;color:#1F4E79" colspan="24">📊 테마 강도 분석  |  기준일 '+tlEscape(date)+'</td></tr><tr>';
 blocks.forEach((b,i)=>{h+=`<td class="hd" colspan="4" style="background:#${BH[i]}">📅 ${tlEscape(b.label)}</td>`+(i<4?'<td class="gap"></td>':'');});
 h+='</tr><tr>';
 blocks.forEach((b,i)=>{h+=cell('순위','sub')+cell('테마','sub')+cell('카운트','sub')+cell('평균%','sub2')+(i<4?'<td class="gap"></td>':'');});
 h+='</tr>';
 for(let r=0;r<10;r++){h+='<tr>';blocks.forEach((b,i)=>{const x=b.rows[r];
   h+=cell(r+1,'body')+cell(x?x.theme:'-','body l')+cell(x?x.count:'-','body')+cell(x?fmt(x.avg):'-','body')+(i<4?'<td class="gap"></td>':'');});h+='</tr>';}
 h+='</table>';
 h+='<table class="xl"><tr><td class="banner" style="background:#1F4E79;color:#fff" colspan="31">📅 주차별 테마 카운트  |  0주(이번주) ~ 4주 전  |  영업일 기준 주차별 색상 구분</td></tr><tr>';
 h+=cell('테마','sub l','text-align:center');
 ['0주합계','1주합계','2주합계','3주합계','4주합계'].forEach((t,w)=>{h+=`<td class="hd" style="background:#${GH[w]}">${t}</td>`;});
 grid.weeks.forEach((wk,w)=>wk.forEach(d=>{h+=`<td class="hd" style="background:#${GH[w]}">${tlMD(d)}</td>`;}));
 h+='</tr>';
 grid.rows.forEach(r=>{h+='<tr>'+cell(r.theme,'body l','font-weight:700;color:#1F4E79');
   r.sums.forEach((s,w)=>{h+=cell(s,'',`background:#${GS[w]};font-weight:700`);});
   r.per.forEach((n,i)=>{const w=Math.floor(i/5);h+=n>0?cell(n,'hit'):cell(0,'zero',`background:#${GS[w]}`);});h+='</tr>';});
 h+='</table>';
 box.innerHTML=h;
 $('tl-period-info').textContent='집계 창(엑셀과 동일): '+blocks.map(b=>`${b.label} ${tlMD(b.from)}~${tlMD(b.to)}(저장 ${b.dayCount}일)`).join(' / ');
 const d=tlDays[date];
 $('tl-data-info').textContent=d?`기준일 ${date} · ${d.price_basis||'가격 기준 미기록'} · ${(d.warnings||[]).join(' / ')}`:'표시할 날짜 없음';
 $('tl-edit-note').textContent='';
}
function tlBuild(){
 const view=$('tl-view').value,date=$('tl-date').value,kind=$('tl-kind').value,ds=tlSelected();
 if(['raw','themeedit','stockweek'].includes(view)){tlToggle(true);$('tl-summary').style.display='none';
   if(view==='stockweek'||date||view==='themeedit'){TLX.render(view);}else{TLX.render('raw');}
   $('tl-period-info').textContent='';const d0=tlDays[date];$('tl-data-info').textContent=d0?`기준일 ${date} · ${d0.price_basis||''} · ${(d0.warnings||[]).join(' / ')}`:'';return;}
 tlToggle(view==='summary');
 if(!date){if(view==='summary'){$('tl-summary').innerHTML='<div class="empty-msg">저장된 데이터가 없습니다.</div>';return;}tlStates[tlKey()]=tlRowsToState(['날짜','종목명'],[]);tlRender();return;}
 if(view==='summary'){tlSummary(date,kind);return;}
 const opts={kind,allocation:$('tl-allocation').value};let cols,rows=[];
 if(view==='daily'){
   cols=['날짜','구분','순위','종목명','테마1','테마2','상승률(%)','거래대금(백만원)','코드','시장','우선주','종가','섹터','동시진입','누적출현','연속출현','상승이유·출처발췌','출처'];
   const day=tlDays[date]||{},stats=T.streaks(tlDays,date,kind),both=new Set(T.uniqueDaily(day).filter(r=>r.kinds.length===2).map(T.key));
   const data=kind==='both'?['gainers','value'].flatMap(k=>(day[k]||[]).map(r=>({...r,kind:k}))):(day[kind]||[]);
   for(const r of data){const st=stats[T.key(r)]||{};rows.push({'날짜':date,'구분':r.kind==='gainers'?'상승률':'거래대금','순위':r.rank,
    '종목명':r.name,'코드':r.code,'시장':r.market,'우선주':r.preferred?'우선주':'','상승률(%)':r.change_pct==null?'':Number(r.change_pct).toFixed(2),
    '거래대금(백만원)':tlFmt(r.value_million),'종가':tlFmt(r.close),'테마1':r.theme1,'테마2':r.theme2,'섹터':r.sector,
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
 $('main-table').classList.add('ex-compact');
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
     for(const kind of ['gainers','value'])for(const row of day[kind]||[]){const x=map.get(T.key(row));if(x){row.reason=x.reason;row.evidence=x.evidence;if(!row.manual&&row.theme_origin!=='telegram'){row.theme1=x.theme1??row.theme1;row.theme2=x.theme2??row.theme2;row.sector=x.sector??row.sector;}}}
     day.source_status=n.source_status;day.source_match_count=n.source_match_count??day.source_match_count;day.warnings=n.warnings||day.warnings;
   });
   tlInstallData(days);tlStatus(Object.keys(days).length?`로드 완료 · ${Object.keys(days).length}개 날짜`:'저장된 데이터 없음 · PC 수집기를 실행하세요');
   tlAutoRequest();
 }catch(e){tlStatus('조회 실패: '+e.message);}finally{tlBusy=false;}
}
/* ===== v1.7 요청 로직: 마지막 거래일 계산 · 빠진 날 찾기 · PC 응답 표시 ===== */
let tlSkipped=new Set(),tlWorkerSeen=null,tlJobStatus='';
function tlKst(){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false,weekday:'short'}).formatToParts(new Date()),g=t=>p.find(x=>x.type===t).value;
 return {date:g('year')+'-'+g('month')+'-'+g('day'),hm:(Number(g('hour'))%24)*60+Number(g('minute')),wd:g('weekday')};}
function tlShift(d,n){const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10);}
function tlIsWeekend(d){const w=new Date(d+'T00:00:00Z').getUTCDay();return w===0||w===6;}
function tlPrevWeekday(d){let x=tlShift(d,-1);while(tlIsWeekend(x))x=tlShift(x,-1);return x;}
/* 지금 시각 기준 가장 최근 '확정 가능한' 거래일(평일 15:40 이후면 오늘, 아니면 직전 평일) */
function tlLastTradingDay(){const k=tlKst();let d=k.date;if(tlIsWeekend(d)||k.hm<15*60+40)d=tlPrevWeekday(d);while(tlIsWeekend(d))d=tlPrevWeekday(d);return d;}
/* 마지막 거래일부터 거슬러 올라가며 저장 안 된 평일(최대 5일, 저장된 가장 이른 날짜 이후만). 휴장일로 판정된 날은 제외 */
function tlMissingDates(){
 const have=Object.keys(tlDays).sort();if(!have.length)return [];
 const first=have[0],out=[];let d=tlLastTradingDay();
 for(let i=0;i<12&&out.length<5&&d>first;i++){if(!tlDays[d]&&!tlSkipped.has(d))out.push(d);d=tlPrevWeekday(d);}
 return out.reverse();
}
function tlWorkerText(){
 if(!tlWorkerSeen)return 'PC 응답 기록 없음 (집 PC 요청 대기가 아직 한 번도 켜지지 않았거나 v1.7 미적용)';
 const sec=Math.round((Date.now()-tlWorkerSeen)/1000);
 if(sec<=120)return 'PC 연결됨 ✔ (대기 중 · '+sec+'초 전 응답)';
 const m=Math.round(sec/60),t=m<90?m+'분 전':m<2880?Math.round(m/60)+'시간 전':Math.round(m/1440)+'일 전';
 return 'PC 응답 없음 ✖ (마지막 응답 '+t+') · 집 PC를 켜고 요청 대기(자동시작/메뉴 5)를 확인하세요';
}
function tlShowJob(j){
 const el=$('tl-job');if(!el)return;
 el.textContent=(j?`PC 요청: ${j.status} · ${j.message||''}`:'PC 요청 없음')+'  |  '+tlWorkerText();
 const live=tlWorkerSeen&&(Date.now()-tlWorkerSeen)<=120000;
 el.style.color=live?'':'#f59e0b';
}
async function tlRequest(auto,dates){
 if(tlDemo){tlStatus('샘플 모드에서는 수집 요청을 보내지 않습니다.');return;}
 if(!tlUser)return;
 dates=Array.isArray(dates)&&dates.length?dates:[$('tl-request-date').value];
 if(dates.some(d=>!/^\d{4}-\d{2}-\d{2}$/.test(d))){tlStatus('수집 기준일을 선택하세요.');return;}
 try{
   const ref=tlDB.collection('toplist_jobs').doc(tlUser.uid);
   await tlDB.runTransaction(async tx=>{const snap=await tx.get(ref),old=snap.data()||{};
     if(old.status==='running')throw Error('PC가 지금 수집 중입니다. 끝난 뒤 다시 요청하세요.');
     tx.set(ref,{owner_uid:tlUser.uid,date:dates[dates.length-1],dates,status:'queued',request_id:crypto.randomUUID(),
       requested_at:firebase.firestore.FieldValue.serverTimestamp(),message:'PC 연결 대기 · '+dates.join(', ')},{merge:true});});
   tlStatus((auto?'빠진 날이 있어 자동으로 ':'')+'요청됨('+dates.join(', ')+') · '+(tlWorkerSeen&&Date.now()-tlWorkerSeen<=120000?'PC가 곧 처리합니다.':'PC가 응답하지 않습니다. 집 PC를 켜면 처리됩니다.'));
 }catch(e){tlStatus((auto?'자동 요청 건너뜀: ':'요청 실패: ')+e.message);}
}
function tlRequestMissing(){const m=tlMissingDates();if(!m.length){tlStatus('빠진 거래일이 없습니다. (마지막 거래일 '+tlLastTradingDay()+')');return;}tlRequest(false,m);}
/* 접속하면 빠진 거래일이 있을 때 1회 자동 요청(같은 탭에서 같은 목록은 1번만) */
async function tlAutoRequest(){
 if(tlDemo||!tlUser||!tlDB)return;
 const m=tlMissingDates();if(!m.length)return;
 const key='tl_auto_'+m.join(',');
 try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1');}catch(e){}
 try{await tlRequest(true,m);}catch(e){}
}
async function tlCancel(){
 if(tlDemo||!tlUser)return;try{
 await tlDB.runTransaction(async tx=>{const ref=tlDB.collection('toplist_jobs').doc(tlUser.uid),s=await tx.get(ref);
   if(s.data()?.status!=='queued')throw Error('대기 중인 요청만 취소할 수 있습니다. 진행 중이면 PC에서 중단하세요.');
   tx.update(ref,{status:'cancelled',message:'사용자 대기 취소'});});
 }catch(e){tlStatus(e.message);}
}
async function tlStart(){
 $('tl-request-date').value=tlLastTradingDay();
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
    tlUnsub=tlDB.collection('toplist_jobs').doc(user.uid).onSnapshot(s=>{
      const j=s.exists?s.data():null;
      if(j){tlSkipped=new Set(j.skipped_dates||[]);tlWorkerSeen=j.worker_seen_at&&j.worker_seen_at.toMillis?j.worker_seen_at.toMillis():null;}
      tlShowJob(j);if(j&&j.status==='done'&&tlJobStatus!=='done')tlLoad();tlJobStatus=j?j.status:'';},e=>{$('tl-job').textContent='요청 상태 조회 실패: '+e.message;});
    if(!window._tlBeat)window._tlBeat=setInterval(()=>{if($('tl-job')&&tlUser)tlShowJob({status:tlJobStatus||'-',message:''});},30000);
   });
 }catch(e){tlStatus('초기화 실패: '+e.message);}
}
document.addEventListener('paste',e=>{if(e.target.classList.contains('ce-cell')){e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));}});
window.addEventListener('DOMContentLoaded',tlStart);
