/* [수정이력] v1.6 종목명 클릭 → 스크리닝 차트 창(ianChart) 재사용. v1.5 신규: Raw 시트(테마 직접 수정·저장) / 테마 통일 / 주간 상승률 종목. 수정은 Firestore toplists·toplist_meta에 저장(본인 계정만, 규칙 v1.5 필요). */
'use strict';
const TL_SCREEN_URL='screening.html'; /* 스크리닝 페이지 파일명이 다르면 여기만 고치세요 */
const TLX=(function(){
 const IDS={raw:'tl-raw',themeedit:'tl-themeedit',stockweek:'tl-stockweek'};
 const el=id=>document.getElementById(id);
 let rawQ='',weekly=null,weeklyDate='',note='';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=(n,d=0)=>n==null||n===''?'':Number(n).toLocaleString('ko-KR',{maximumFractionDigits:d});
 function ensure(){
  Object.values(IDS).forEach(id=>{if(el(id))return;const d=document.createElement('div');d.id=id;d.className='tl-extra';el('tl-summary').after(d);});
 }
 function hide(){Object.values(IDS).forEach(id=>{const e=el(id);if(e)e.style.display='none';});}
 function render(view){
  ensure();hide();const e=el(IDS[view]);e.style.display='block';
  if(view==='raw')renderRaw(e);else if(view==='themeedit')renderThemeEdit(e);else renderWeekly(e);
 }
 /* ---------- 공통: 테마 목록 / 섹터 추정 ---------- */
 function themeStats(){
  const cnt=new Map(),sector=new Map();
  for(const d of Object.values(tlDays))for(const k of ['gainers','value'])for(const r of d[k]||[]){
   for(const t of [r.theme1,r.theme2]){if(!t)continue;cnt.set(t,(cnt.get(t)||0)+1);}
   if(r.theme1&&r.sector&&r.sector!=='기타'&&!sector.has(r.theme1))sector.set(r.theme1,r.sector);
  }
  return {cnt,sector};
 }
 function setNote(t){note=t;const n=el('tlx-note');if(n)n.textContent=t;tlStatus(t);}
 function explain(e){
  const m=String(e&&e.message||e);
  return /permission|insufficient/i.test(m)?'저장 권한이 없습니다. Firebase 콘솔의 Firestore 규칙을 v1.5 규칙(클로드_firestore규칙_v1.5.txt)으로 바꿔 게시하세요.':m;
 }
 /* ---------- Raw 시트 ---------- */
 function rawRows(){
  const kind=el('tl-kind').value,ds=tlSelected().slice().reverse(),out=[];
  for(const date of ds){
   for(const k of (kind==='both'?['gainers','value']:[kind])){
    (tlDays[date][k]||[]).forEach(r=>out.push({date,k,r}));
   }
  }
  const q=rawQ.trim().toLowerCase();
  return q?out.filter(x=>[x.r.name,x.r.theme1,x.r.theme2,x.r.code].join(' ').toLowerCase().includes(q)):out;
 }
 function renderRaw(box){
  if(!Object.keys(tlDays).length){box.innerHTML='<div class="empty-msg">저장된 데이터가 없습니다.</div>';return;}
  const rows=rawRows(),{cnt}=themeStats();
  const themes=[...cnt.entries()].sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
  const LIM=1500,shown=rows.slice(0,LIM);
  let h='<datalist id="tlx-themes">'+themes.map(t=>`<option value="${esc(t)}">`).join('')+'</datalist>';
  h+='<div class="controls" style="margin-bottom:8px"><label>검색 <input id="tlx-q" value="'+esc(rawQ)+'" placeholder="종목·테마·코드" style="padding:6px 8px;background:var(--bg2);color:var(--text);border:1px solid var(--border2);border-radius:6px"></label>'
   +'<label><input type="checkbox" id="tlx-all"> 이 종목의 다른 날짜(현재 표시 범위)도 같이 바꾸기</label>'
   +'<span class="hint" id="tlx-note">'+esc(note)+'</span></div>';
  h+='<p class="hint">테마1·테마2 칸을 직접 고치고 칸을 벗어나면(Enter/Tab) 저장됩니다. ✎ 표시는 직접 고친 행이며 이후 텔레그램 재분류가 덮어쓰지 않습니다. 총 '+rows.length+'행'+(rows.length>LIM?' (앞 '+LIM+'행만 표시 · 검색/기간으로 좁히세요)':'')+'</p>';
  h+='<table class="rw"><thead><tr><th>날짜</th><th>구분</th><th>순위</th><th>종목명</th><th>상승률%</th><th>거래대금(백만)</th><th>종가</th><th>테마1</th><th>테마2</th><th>섹터</th><th>원문 요약</th></tr></thead><tbody>';
  shown.forEach((x,i)=>{
   const r=x.r;
   h+=`<tr data-i="${i}"><td>${x.date}</td><td>${x.k==='gainers'?'상승률':'거래대금'}</td><td>${esc(r.rank)}</td><td class="nm">${r.manual?'✎ ':''}<a href="#" class="rw-chart" title="차트 보기">${esc(r.name)}</a><small> ${esc(r.code||'')}</small></td>`
    +`<td class="num">${r.change_pct==null?'':Number(r.change_pct).toFixed(2)}</td><td class="num">${fmt(r.value_million)}</td><td class="num">${fmt(r.close)}</td>`
    +`<td><input class="rw-in" data-f="theme1" list="tlx-themes" value="${esc(r.theme1)}"></td><td><input class="rw-in" data-f="theme2" list="tlx-themes" value="${esc(r.theme2)}"></td>`
    +`<td>${esc(r.sector||'')}</td><td class="rs" title="${esc(r.reason||'')}">${esc((r.reason||'').slice(0,60))}</td></tr>`;
  });
  box.innerHTML=h+'</tbody></table>';
  box._rows=shown;
  el('tlx-q').addEventListener('input',e=>{rawQ=e.target.value;clearTimeout(box._t);box._t=setTimeout(()=>{renderRaw(box);const q=el('tlx-q');q.focus();q.setSelectionRange(q.value.length,q.value.length);},250);});
  box.querySelectorAll('.rw-in').forEach(inp=>inp.addEventListener('change',()=>onEdit(box,inp)));
  box.querySelectorAll('.rw-chart').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();openChart(box._rows[Number(a.closest('tr').dataset.i)].r);}));
 }
 async function onEdit(box,inp){
  const tr=inp.closest('tr'),x=box._rows[Number(tr.dataset.i)],r=x.r;
  const inputs=tr.querySelectorAll('.rw-in');
  const t1=inputs[0].value.trim()||'미분류',t2=inputs[1].value.trim();
  if(t1===r.theme1&&t2===(r.theme2||''))return;
  const sec=themeStats().sector.get(t1)||'기타';
  const targets=[{date:x.date,k:x.k,r}];
  if(el('tlx-all').checked)for(const y of box._rows)if(y.r.name===r.name&&y.r!==r)targets.push(y);
  try{
   await saveThemes(targets.map(y=>({date:y.date,k:y.k,name:y.r.name,rank:y.r.rank})),t1,t2,sec,r.name);
   for(const y of targets){Object.assign(y.r,{theme1:t1,theme2:t2,sector:sec,manual:true});}
   setNote(targets.length+'행 저장: '+r.name+' → '+t1+(t2?' / '+t2:''));
   renderRaw(box);
  }catch(e){setNote('저장 실패: '+explain(e));inputs[0].value=r.theme1;inputs[1].value=r.theme2||'';}
 }
 async function saveThemes(items,t1,t2,sec,stockName){
  if(tlDemo)return;
  if(!tlDB)throw Error('로그인 확인 중');
  const byMonth={};items.forEach(it=>{(byMonth[it.date.slice(0,7)]??=[]).push(it);});
  for(const [month,list] of Object.entries(byMonth)){
   const ref=tlDB.collection('toplists').doc(month);
   await tlDB.runTransaction(async tx=>{
    const s=await tx.get(ref);if(!s.exists)throw Error(month+' 문서가 없습니다.');
    const days=s.data().days||{};
    for(const it of list){
     const row=((days[it.date]||{})[it.k]||[]).find(q=>q.name===it.name&&q.rank===it.rank);
     if(!row)throw Error(it.date+' '+it.name+' 행을 찾지 못했습니다(다른 곳에서 바뀐 듯). 새로고침 후 다시 시도하세요.');
     Object.assign(row,{theme1:t1,theme2:t2,sector:sec,manual:true});
    }
    tx.update(ref,{days});
   });
  }
  await tlDB.collection('toplist_meta').doc('overrides').set({stocks:{[stockName]:{theme1:t1,theme2:t2}}},{merge:true});
 }
 /* ---------- 차트 창 (한 번 열면 계속 같은 창에서 종목만 바뀜) ---------- */
 function chartUrl(sym,name){return TL_SCREEN_URL+'?'+new URLSearchParams(sym?{sym,name}:{name}).toString();}
 function openChart(r){
  const sym=r.code?(r.code+'.'+(r.market||'KS')):'';
  const w=window.open('','ianChart');   /* 이미 열린 ianChart 창이 있으면 그 창을 돌려줌(주소 이동 없음) */
  if(!w){setNote('팝업이 차단되었습니다. 주소창 오른쪽의 팝업 허용을 눌러 주세요.');return;}
  let ready=false;
  try{ready=typeof w.ianShow==='function';}catch(e){ready=false;}
  if(ready&&w.ianShow(sym,r.name)){w.focus();return;}
  w.location.href=chartUrl(sym,r.name);w.focus();
 }
 /* ---------- 테마 통일 ---------- */
 function similar(cnt){
  const names=[...cnt.keys()].filter(n=>n.length>=2),out=[];
  for(const a of names)for(const b of names){
   if(a!==b&&b.includes(a)&&a.length>=2)out.push([b,a]);
  }
  return out.sort((x,y)=>(cnt.get(y[0])+cnt.get(y[1]))-(cnt.get(x[0])+cnt.get(x[1]))).slice(0,30);
 }
 function renderThemeEdit(box){
  const {cnt}=themeStats(),list=[...cnt.entries()].sort((a,b)=>b[1]-a[1]);
  const sims=similar(cnt);
  let h='<datalist id="tlx-themes2">'+list.map(([t])=>`<option value="${esc(t)}">`).join('')+'</datalist>';
  h+='<p class="hint">여러 이름을 쉼표로 적으면 한꺼번에 바꿉니다. 예) <b>AI보안, 사이버보안 → 보안</b>. 저장된 모든 날짜의 테마1·테마2에 적용되고, 앞으로 수집할 때도 같은 이름으로 들어오도록 별칭표에 저장됩니다.</p>';
  h+='<div class="controls"><label>바꿀 이름 <input id="tlx-from" list="tlx-themes2" style="width:260px;padding:6px 8px;background:var(--bg2);color:var(--text);border:1px solid var(--border2);border-radius:6px"></label>'
   +'<label>→ 통일할 이름 <input id="tlx-to" list="tlx-themes2" style="width:180px;padding:6px 8px;background:var(--bg2);color:var(--text);border:1px solid var(--border2);border-radius:6px"></label>'
   +'<button class="btn" id="tlx-prev">영향 행 수 보기</button><button class="btn primary" id="tlx-do">통일 적용</button><span class="hint" id="tlx-note">'+esc(note)+'</span></div>';
  if(sims.length)h+='<p class="hint" style="margin-top:12px">비슷한 이름 후보(클릭하면 입력칸에 채워짐): '+sims.map(([a,b])=>`<a href="#" class="tlx-s" data-a="${esc(a)}" data-b="${esc(b)}">${esc(a)}→${esc(b)}</a>`).join(' · ')+'</p>';
  h+='<table class="rw" style="margin-top:12px"><thead><tr><th>테마</th><th>출현 행 수</th></tr></thead><tbody>'
    +list.map(([t,c])=>`<tr><td><a href="#" class="tlx-t" data-t="${esc(t)}">${esc(t)}</a></td><td class="num">${c}</td></tr>`).join('')+'</tbody></table>';
  box.innerHTML=h;
  const parse=()=>({from:el('tlx-from').value.split(/[,，]/).map(s=>s.trim()).filter(Boolean),to:el('tlx-to').value.trim()});
  box.querySelectorAll('.tlx-s').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();const f=el('tlx-from');f.value=f.value?f.value+', '+a.dataset.a:a.dataset.a;el('tlx-to').value=a.dataset.b;}));
  box.querySelectorAll('.tlx-t').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();const f=el('tlx-from');f.value=f.value?f.value+', '+a.dataset.t:a.dataset.t;}));
  el('tlx-prev').addEventListener('click',()=>{const {from,to}=parse();setNote(from.length&&to?countAffected(from).rows+'행 · '+countAffected(from).days+'일에 적용됩니다':'바꿀 이름과 통일할 이름을 입력하세요');});
  el('tlx-do').addEventListener('click',async()=>{
   const {from,to}=parse();if(!from.length||!to){setNote('바꿀 이름과 통일할 이름을 입력하세요');return;}
   const f=from.filter(x=>x!==to),a=countAffected(f);
   if(!a.rows){setNote('해당 이름이 저장된 데이터에 없습니다.');return;}
   if(!confirm(f.join(', ')+' → '+to+'\n'+a.rows+'행('+a.days+'일)을 바꿉니다. 진행할까요?'))return;
   try{const n=await unify(f,to);setNote('통일 완료: '+n+'행 변경 · 별칭표 저장'+(tlDemo?' (샘플 모드: 화면만)':''));renderThemeEdit(box);}
   catch(e){setNote('실패: '+explain(e));}
  });
 }
 function countAffected(from){
  const set=new Set(from);let rows=0,days=0;
  for(const [date,d] of Object.entries(tlDays)){let hit=false;
   for(const k of ['gainers','value'])for(const r of d[k]||[])if(set.has(r.theme1)||set.has(r.theme2)){rows++;hit=true;}
   if(hit)days++;}
  return {rows,days};
 }
 function applyUnify(days,set,to){
  let n=0;
  for(const d of Object.values(days))for(const k of ['gainers','value'])for(const r of d[k]||[]){
   let ch=false;
   if(set.has(r.theme1)){r.theme1=to;ch=true;}
   if(set.has(r.theme2)){r.theme2=to;ch=true;}
   if(r.theme2&&r.theme2===r.theme1)r.theme2='';
   if(ch)n++;
  }
  return n;
 }
 async function unify(from,to){
  const set=new Set(from);
  if(tlDemo)return applyUnify(tlDays,set,to);
  if(!tlDB)throw Error('로그인 확인 중');
  const months=[...new Set(Object.keys(tlDays).map(d=>d.slice(0,7)))];
  for(const month of months){
   const ref=tlDB.collection('toplists').doc(month);
   await tlDB.runTransaction(async tx=>{
    const s=await tx.get(ref);if(!s.exists)return;
    const days=s.data().days||{};
    if(applyUnify(days,set,to))tx.update(ref,{days});
   });
  }
  const aliases={};from.forEach(f=>{aliases[f]=to;});
  await tlDB.collection('toplist_meta').doc('overrides').set({aliases},{merge:true});
  return applyUnify(tlDays,set,to);
 }
 /* ---------- 주간 상승률 종목 ---------- */
 async function loadWeekly(){
  if(weekly)return weekly;
  const out={};
  if(tlDemo){const r=await fetch('toplist_weekly_sample.json');if(r.ok)Object.assign(out,await r.json());}
  else{if(!tlDB)throw Error('로그인 확인 중');(await tlDB.collection('toplist_weekly').get()).forEach(s=>{out[s.id]=s.data();});}
  weekly=out;return out;
 }
 async function renderWeekly(box){
  box.innerHTML='<div class="empty-msg">불러오는 중…</div>';
  let docs;try{docs=await loadWeekly();}catch(e){box.innerHTML='<div class="empty-msg">조회 실패: '+esc(explain(e))+'</div>';return;}
  const dates=Object.keys(docs).sort().reverse();
  if(!dates.length){box.innerHTML='<div class="empty-msg">저장된 주간 데이터가 없습니다. 집 PC 실행 메뉴의 I(주간 상승률)를 실행하세요.</div>';return;}
  if(!dates.includes(weeklyDate))weeklyDate=dates[0];
  const doc=docs[weeklyDate];
  const BH=['4BACC6','77933C','F79646','C0504D','1F4E79'];
  let h='<div class="controls" style="margin-bottom:8px"><label>기준일 <select id="tlx-wdate">'+dates.map(d=>`<option value="${d}"${d===weeklyDate?' selected':''}>${d}</option>`).join('')+'</select></label>'
   +'<span class="hint">'+esc(doc.basis||'')+' · 생성 '+esc((doc.generated_at||'').slice(0,16))+'</span></div>';
  h+='<table class="xl"><tr><td class="banner" style="background:#BDD7EE;color:#1F4E79" colspan="'+(doc.blocks.length*5)+'">📈 주간 상승률 TOP30 (종목) | 기준일 '+esc(doc.date)+' | 전주 금요일(마지막 거래일) 종가 대비</td></tr><tr>';
  doc.blocks.forEach((b,i)=>{h+=`<td class="hd" colspan="4" style="background:#${BH[i]}">📅 ${esc(b.label)}<br><small>${esc(b.start.slice(5))} → ${esc(b.end.slice(5))} · ${esc(b.stock_count)}종목 중</small></td>`+(i<doc.blocks.length-1?'<td class="gap"></td>':'');});
  h+='</tr><tr>';
  doc.blocks.forEach((b,i)=>{h+='<td class="sub">순위</td><td class="sub">종목</td><td class="sub">테마</td><td class="sub2">상승률%</td>'+(i<doc.blocks.length-1?'<td class="gap"></td>':'');});
  h+='</tr>';
  for(let r=0;r<30;r++){h+='<tr>';doc.blocks.forEach((b,i)=>{const x=b.rows[r];
   h+=`<td class="body">${r+1}</td><td class="body l"><b>${esc(x?x.name:'-')}</b></td><td class="body l">${x?esc(x.theme1)+(x.theme2?' / '+esc(x.theme2):''):'-'}</td><td class="body" style="color:#c0392b;font-weight:700">${x?'+'+Number(x.pct).toFixed(1):'-'}</td>`+(i<doc.blocks.length-1?'<td class="gap"></td>':'');});h+='</tr>';}
  box.innerHTML=h+'</table>';
  el('tlx-wdate').addEventListener('change',e=>{weeklyDate=e.target.value;renderWeekly(box);});
 }
 return {render,hide,_applyUnify:applyUnify,_similar:similar};
})();
