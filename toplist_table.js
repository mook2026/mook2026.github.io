/* [수정이력] v1.1 stock_search.html 표 JS 복사 + tl 접두사. 저장 연결·입력 안전처리·고정열 제한만 변경. */
const tlSTORAGE_KEYS = {stock:'stock_review_v2', search:'search_review_v2'};
const tlDEFAULT_COLS_MAP = {
  stock: ['날짜','종목명','차트패턴','진입근거','결과','메모'],
  search: ['날짜','검색식명','조건','결과','메모']
};
const tlDEFAULT_W_MAP = {
  stock: {날짜:90,종목명:130,차트패턴:160,진입근거:220,결과:140,메모:220},
  search: {날짜:90,검색식명:160,조건:240,결과:160,메모:220}
};
let tlCurrentTab = 'stock';
function tlGetStorageKey(){ return tlSTORAGE_KEYS[tlCurrentTab]; }
function tlGetDefaultCols(){ return tlDEFAULT_COLS_MAP[tlCurrentTab]; }
function tlGetDefaultW(){ return tlDEFAULT_W_MAP[tlCurrentTab]; }


const tlFIXED_COLS = [];
const tlDAYS = ['일','월','화','수','목','금','토'];
let tlDragSrc = -1;
let tlRCol = '', tlRStartX = 0, tlRStartW = 0;

function tlPad(n){ return String(n).padStart(2,'0'); }
function tlTodayStr(){ const d=new Date(); return d.getFullYear()+'-'+tlPad(d.getMonth()+1)+'-'+tlPad(d.getDate()); }
function tlLs(k){ return localStorage.getItem(k); }
function tlLss(k,v){ localStorage.setItem(k,v); }
function tlShowConfirm(msg){ const el=document.getElementById('confirm-bar'); el.textContent=msg; setTimeout(()=>el.textContent='',3000); }

function tlGetData(){return tlStates[tlKey()]||{cols:[],rows:[],colWidths:{},rowHeights:{}};}
function tlSaveData(d){tlStates[tlKey()]=d;}
function tlAddRow(){
  const data = tlGetData();
  const row = {};
  data.cols.forEach(c => row[c] = '');
  row['날짜'] = tlTodayStr();
  data.rows.unshift(row);
  tlSaveData(data);
  tlRender();
  tlShowConfirm('행 추가됨');
}

function tlAddCol(){
  const name = prompt('새 열 이름:');
  if(!name || !name.trim()) return; if(!/^[가-힣A-Za-z0-9 _().%\/·-]+$/.test(name)){tlShowConfirm('열 이름은 한글·영문·숫자·기본 기호만 사용하세요');return;}
  const data = tlGetData();
  if(data.cols.includes(name.trim())){ tlShowConfirm('이미 있는 열'); return; }
  data.cols.push(name.trim());
  data.rows.forEach(r => r[name.trim()] = r[name.trim()] || '');
  tlSaveData(data);
  tlRender();
  tlShowConfirm(name.trim()+' 열 추가됨');
}

function tlRenameCol(oldName, newName){
  if(!newName || !newName.trim() || newName.trim() === oldName) return; if(!/^[가-힣A-Za-z0-9 _().%\/·-]+$/.test(newName)){tlShowConfirm('허용되지 않는 열 이름');return;}
  if(tlFIXED_COLS.includes(oldName)) return;
  const data = tlGetData();
  if(data.cols.includes(newName.trim()) && newName.trim() !== oldName){ tlShowConfirm('이미 있는 이름'); return; }
  const idx = data.cols.indexOf(oldName);
  if(idx < 0) return;
  data.cols[idx] = newName.trim();
  data.rows.forEach(r => {
    r[newName.trim()] = r[oldName] || '';
    if(newName.trim() !== oldName) delete r[oldName];
  });
  if(data.colWidths && data.colWidths[oldName]){
    data.colWidths[newName.trim()] = data.colWidths[oldName];
    delete data.colWidths[oldName];
  }
  tlSaveData(data);
  tlRender();
}

function tlDeleteCol(col){
  if(tlFIXED_COLS.includes(col)){ tlShowConfirm('날짜 열은 삭제 불가'); return; }
  if(!confirm('"'+col+'" 열을 삭제할까요?')) return;
  const data = tlGetData();
  data.cols = data.cols.filter(c => c !== col);
  data.rows.forEach(r => delete r[col]);
  tlSaveData(data);
  tlRender();
}

function tlDeleteRow(idx){
  if(!confirm('삭제할까요?')) return;
  const data = tlGetData();
  data.rows.splice(idx, 1);
  tlSaveData(data);
  tlRender();
}

function tlUpdateCell(idx, col, val){
  const data = tlGetData();
  if(!data.rows[idx]) return;
  data.rows[idx][col] = val;
  tlSaveData(data);
}
function tlUpdateCellCE(el, idx, col){
  const data = tlGetData();
  if(!data.rows[idx]) return;
  data.rows[idx][col] = tlEscape(el.textContent);
  tlSaveData(data);
}

// 드래그
function tlDragStart(e, ri){ tlDragSrc=ri; e.currentTarget.classList.add('dragging'); }
function tlDragOver(e){ e.preventDefault(); e.currentTarget.classList.add('drag-over'); }
function tlDragLeave(e){ e.currentTarget.classList.remove('drag-over'); }
function tlDragDrop(e, ri){
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  if(tlDragSrc === ri) return;
  const data = tlGetData();
  const row = data.rows.splice(tlDragSrc, 1)[0];
  data.rows.splice(ri, 0, row);
  tlSaveData(data);
  tlRender();
  tlDragSrc = -1;
}

// 열 너비 드래그
function tlStartResize(e, col){
  e.preventDefault();
  tlRCol = col; tlRStartX = e.clientX;
  const data = tlGetData();
  tlRStartW = (data.colWidths||{})[col] || tlGetDefaultW()[col] || 120;
  e.target.classList.add('active');
  const mm = ev => {
    const nw = Math.max(1, tlRStartW + (ev.clientX - tlRStartX));
    document.querySelectorAll(`[data-rcol="${tlRCol}"]`).forEach(el => {
      el.style.width = nw+'px';
      
    });
  };
  const mu = () => {
    e.target.classList.remove('active');
    document.removeEventListener('mousemove', mm);
    document.removeEventListener('mouseup', mu);
    const data2 = tlGetData();
    if(!data2.colWidths) data2.colWidths = {};
    const th = document.querySelector(`th[data-rcol="${tlRCol}"]`);
    if(th) data2.colWidths[tlRCol] = th.offsetWidth;
    tlSaveData(data2);
  };
  document.addEventListener('mousemove', mm);
  document.addEventListener('mouseup', mu);
}


function tlRender(){
  const data = tlGetData();
  const cw = data.colWidths || {};
  const cols = data.cols;
  const DEFAULT_W = tlGetDefaultW();
  const sfx = tlCurrentTab==='search'?'-s':'';
  const tblId = tlCurrentTab==='search'?'main-table-s':'main-table';
  const thead = document.getElementById('main-thead'+sfx);
  const tbody = document.getElementById('main-tbody'+sfx);
  const empty = document.getElementById('main-empty'+sfx);

  // 헤더
  thead.innerHTML = '<tr>' +
    '<th style="width:28px;">↕</th>' +
    cols.map(c => {
      const w = cw[c] || DEFAULT_W[c] || 180;
      const canDel = !tlFIXED_COLS.includes(c);
      const cE = c.replace(/"/g,'&quot;');
      const cJ = c.replace(/'/g,"\\'");
      return `<th data-col="${cE}" style="width:${w}px;">
        <input style="background:transparent;border:none;color:var(--text2);font-family:'DM Mono',monospace;font-size:12px;outline:none;width:calc(100% - 22px);cursor:text;"
          value="${cE}" onblur="tlRenameCol('${cJ}',this.value)" onclick="event.stopPropagation()" ${tlFIXED_COLS.includes(c)?'readonly':''}/>
        ${canDel?`<span onclick="tlDeleteCol('${cJ}')" style="cursor:pointer;color:var(--text3);font-size:11px;position:absolute;right:18px;top:50%;transform:translateY(-50%);">✕</span>`:''}
        <div class="col-rz" onmousedown="tlStartColResize(event,'${tblId}','${cJ}')"></div>
      </th>`;
    }).join('') +
    '<th style="width:52px;"></th>' +
  '</tr>';

  if(!data.rows.length){
    tbody.innerHTML = '';
    if(empty) empty.style.display = 'block';
    return;
  }
  if(empty) empty.style.display = 'none';

  tbody.innerHTML = data.rows.map((row, ri) => {
    const rh = (data.rowHeights||{})[ri] || (data.compact ? 34 : 80);
    const cells = cols.map(c => {
      const val = row[c] || '';
      const w = cw[c] || DEFAULT_W[c] || 180;
      const cE = c.replace(/"/g,'&quot;');
      const cJ = c.replace(/'/g,"\\'");
      if(c === '날짜'){
        return `<td data-col="${cE}" style="width:${w}px;height:${rh}px;vertical-align:middle;border:2px solid var(--border2);">
          <input type="date" value="${val}" onchange="tlUpdateCell(${ri},'${cJ}',this.value)">
        </td>`;
      }
      return `<td data-col="${cE}" style="width:${w}px;height:${rh}px;border:2px solid var(--border2);">
        <div class="ce-cell" contenteditable="true"
          data-ri="${ri}" data-col="${cE}"
          onblur="tlUpdateCellCE(this,${ri},'${cJ}')"
          placeholder="${cE}...">${val}</div>
      </td>`;
    }).join('');
    return `<tr data-ri="${ri}" draggable="true"
      ondragstart="tlDragStart(event,${ri})"
      ondragover="tlDragOver(event)"
      ondragleave="tlDragLeave(event)"
      ondrop="tlDragDrop(event,${ri})">
      <td style="width:28px;height:${rh}px;text-align:center;vertical-align:middle;border:2px solid var(--border2);padding:2px;">
        <span class="drag-handle">⠿</span>
      </td>
      ${cells}
      <td style="width:52px;height:${rh}px;text-align:center;vertical-align:middle;border:2px solid var(--border2);padding:4px;">
        <button class="del-btn" onclick="tlDeleteRow(${ri})">삭제</button>
      </td>
    </tr>
    <tr class="rh-row">
      <td colspan="${cols.length+2}" onmousedown="tlStartRowResize(event,'${tblId}',${ri})"></td>
    </tr>`;
  }).join('');
  setTimeout(function(){if(window.initAllTopScrolls)window.initAllTopScrolls();},50);
}

let tl_CZ_col='', tl_CZ_startX=0, tl_CZ_startW=0, tl_CZ_tableId='', tl_CZ_el=null;
function tlStartColResize(e, tableId, col) {
  e.preventDefault(); e.stopPropagation();
  tl_CZ_col=col; tl_CZ_startX=e.clientX; tl_CZ_tableId=tableId; tl_CZ_el=e.target;
  const tbl=document.getElementById(tableId);
  const th=tbl?tbl.querySelector('th[data-col="'+col+'"]'):null;
  tl_CZ_startW=th?th.offsetWidth:120;
  tl_CZ_el.classList.add('rz-active');
  const mm=ev=>{
    const nw=Math.max(30, tl_CZ_startW+(ev.clientX-tl_CZ_startX));
    const t=document.getElementById(tl_CZ_tableId);
    if(!t)return;
    // 해당 열만 변경
    t.querySelectorAll('[data-col="'+tl_CZ_col+'"]').forEach(el=>{ el.style.width=nw+'px'; });
    // 테이블 전체 width = 모든 th 너비 합산 → 다른 열 절대 영향 없음
    let total=0;
    t.querySelectorAll('thead th').forEach(th=>{ total+=th.offsetWidth; });
    t.style.width=total+'px';
  };
  const mu=()=>{
    tl_CZ_el.classList.remove('rz-active');
    document.removeEventListener('mousemove',mm);
    document.removeEventListener('mouseup',mu);
    const t=document.getElementById(tl_CZ_tableId);
    const th2=t?t.querySelector('th[data-col="'+tl_CZ_col+'"]'):null;
    if(!th2)return;
    const data=tlGetData(); if(!data.colWidths)data.colWidths={};
    data.colWidths[tl_CZ_col]=th2.offsetWidth; tlSaveData(data);
  };
  document.addEventListener('mousemove',mm);
  document.addEventListener('mouseup',mu);
}

// ---- 행 높이 드래그 ----
// rh-row의 td에 onmousedown="tlStartRowResize(event, tableId, rowDataIdx)"
// rowDataIdx: 데이터 배열의 인덱스 (rh-row 위 데이터 행의 논리 인덱스)
let tl_RZ_rowIdx=-1, tl_RZ_startY=0, tl_RZ_startH=0, tl_RZ_tableId='';
function tlStartRowResize(e, tableId, rowDataIdx) {
  e.preventDefault();
  tl_RZ_rowIdx=rowDataIdx; tl_RZ_startY=e.clientY; tl_RZ_tableId=tableId;
  // 현재 높이: 해당 rh-row 바로 위 tr의 첫번째 td height
  const tbl=document.getElementById(tableId);
  // id로 정확히 찾음: tr[data-ri="rowDataIdx"]
  const dataTr=tbl?tbl.querySelector('tr[data-ri="'+rowDataIdx+'"]'):null;
  const firstTd=dataTr?dataTr.querySelector('td'):null;
  tl_RZ_startH=firstTd?firstTd.offsetHeight:80;

  const mm=ev=>{
    const newH=Math.max(32, tl_RZ_startH+(ev.clientY-tl_RZ_startY));
    const t=document.getElementById(tl_RZ_tableId);
    const dTr=t?t.querySelector('tr[data-ri="'+tl_RZ_rowIdx+'"]'):null;
    if(dTr){
      // 모든 td에 height 적용
      dTr.querySelectorAll('td').forEach(td=>{ td.style.height=newH+'px'; });
      // textarea는 height:100%로 자동 따라옴 (CSS에서 설정)
    }
  };
  const mu=()=>{
    document.removeEventListener('mousemove',mm);
    document.removeEventListener('mouseup',mu);
    const t=document.getElementById(tl_RZ_tableId);
    const dTr=t?t.querySelector('tr[data-ri="'+tl_RZ_rowIdx+'"]'):null;
    const td1=dTr?dTr.querySelector('td'):null;
    if(td1){
      const data=tlGetData(); if(!data.rowHeights)data.rowHeights={};
      data.rowHeights[tl_RZ_rowIdx]=td1.offsetHeight; tlSaveData(data);
    }
    tl_RZ_rowIdx=-1;
  };
  document.addEventListener('mousemove',mm);
  document.addEventListener('mouseup',mu);
}

// 렌더 직후 호출: 테이블 초기 width를 열 합산으로 설정 (이후 열 드래그 시 자동 갱신됨)
function tlInitTableWidth(tableId) {
  const t = document.getElementById(tableId);
  if (!t) return;
  let total = 0;
  t.querySelectorAll('thead th').forEach(th => { total += th.offsetWidth; });
  if (total > 0) t.style.width = total + 'px';
}


const tlMasterRender=tlRender;tlRender=function(){tlMasterRender();tlDecorate();};
