'use strict';
(()=>{
data.shifts=data.shifts||[];data.activity=data.activity||[];
const openShift=()=>data.shifts.find(s=>!s.closedAt);
const sum=(f)=>data.sales.filter(f).reduce((a,s)=>a+s.total,0);
const expected=h=>h.opening+sum(s=>s.shiftId===h.id&&s.payment==='Tunai')-sum(s=>s.voidShiftId===h.id&&s.payment==='Tunai');
const add=(sel,pos,html)=>$(sel).insertAdjacentHTML(pos,html);
const panel=(title,body)=>`<article class="panel"><div class="panel-head"><h3>${title}</h3></div>${body}</article>`;
const table=(head,rows)=>rows.length?`<div class="table-wrap"><table><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'<div class="empty-state">Belum ada data.</div>';

/* Halaman shift */
add('[data-page="kasir"]','afterend','<button class="nav-btn" data-page="shift"><span>◷</span>Shift</button>');
add('.footer','beforebegin','<section class="page" id="shift"></section>');
$('[data-page="shift"]').onclick=()=>go('shift');
function renderShift(){const h=openShift();
 $('#shift').innerHTML=panel(h?'Shift sedang dibuka':'Buka shift',h?`<p>Dibuka ${dateFmt(h.openedAt)} · Modal ${money(h.opening)}</p><p>Penjualan QRIS: ${money(sum(s=>!s.void&&s.shiftId===h.id&&s.payment==='QRIS'))}</p><p><strong>Kas seharusnya: ${money(expected(h))}</strong></p><label class="field-label">Uang aktual di laci<input id="actualCash" class="field" type="number" min="0"></label><button id="closeShift" class="btn danger">Tutup shift</button>`:'<label class="field-label">Modal kas awal<input id="openingCash" class="field" type="number" min="0"></label><button id="openShiftBtn" class="btn primary">Buka shift</button>')
 +panel('Riwayat shift',table(['Buka','Tutup','Modal','Seharusnya','Aktual','Selisih'],data.shifts.filter(s=>s.closedAt).map(s=>[dateFmt(s.openedAt),dateFmt(s.closedAt),money(s.opening),money(s.expected),money(s.actual),(s.diff<0?'-':'+')+money(Math.abs(s.diff))])));
 const num=id=>{const v=$(id).value;return v!==''&&Number(v)>=0?Number(v):null};
 if(h)$('#closeShift').onclick=()=>{const v=num('#actualCash');if(v===null)return toast('Isi uang aktual');if(!confirm('Tutup shift sekarang?'))return;Object.assign(h,{closedAt:new Date().toISOString(),actual:v,expected:expected(h),diff:v-expected(h)});logAct('Tutup shift, selisih Rp'+h.diff);save();renderShift()};
 else $('#openShiftBtn').onclick=()=>{const v=num('#openingCash');if(v===null)return toast('Isi modal awal (boleh 0)');data.shifts.unshift({id:'SH-'+Date.now(),openedAt:new Date().toISOString(),opening:v});logAct('Buka shift, modal '+money(v));if(save()){renderShift();go('kasir')}}}

/* Transaksi wajib shift + peringatan stok */
const pay=$('#checkout').onclick;
$('#checkout').onclick=e=>{const h=openShift();if(!h){toast('Buka shift dulu');return go('shift')}const first=data.sales[0];pay.call($('#checkout'),e);const s=data.sales[0];if(s&&s!==first){s.shiftId=h.id;save();const low=s.items.filter(i=>(data.products.find(p=>p.id===i.productId)?.stock??99)<=data.settings.lowStock);if(low.length)toast('Stok menipis: '+low.map(i=>i.name).join(', '))}};

/* Batalkan transaksi */
const baseTx=renderTransactions;
renderTransactions=function(){baseTx();$$('[data-reprint]').forEach(b=>{const s=data.sales.find(x=>x.id===b.dataset.reprint);if(s.void){b.insertAdjacentHTML('afterend',`<span class="badge red" title="${esc(s.void.reason)}">Batal: ${esc(s.void.reason)}</span>`);return}if(data.cashierMode)return;const v=document.createElement('button');v.className='btn danger';v.textContent='Batalkan';v.onclick=()=>voidSale(s);b.after(v)})};
function voidSale(s){const h=openShift();if(s.payment==='Tunai'&&!h)return toast('Buka shift dulu untuk mencatat uang keluar');const reason=(prompt('Alasan pembatalan '+s.id)||'').trim();if(!reason)return;s.void={reason,date:new Date().toISOString()};s.voidShiftId=h?.id;s.items.forEach(i=>{const p=data.products.find(p=>p.id===i.productId);if(!p)return;const before=p.stock;p.stock+=i.qty;data.stockLogs.unshift({id:Date.now()+Math.random(),date:s.void.date,productId:p.id,name:p.name,type:'in',qty:i.qty,before,after:p.stock,note:'Batal '+s.id})});logAct('Batalkan '+s.id+': '+reason);if(save()){renderTransactions();renderStock();renderProducts()}}
['#transactionSearch','#transactionDate','#transactionPayment'].forEach(i=>{$(i).oninput=$(i).onchange=()=>renderTransactions()});
const baseExport=exportSales;
exportSales=(list,name)=>baseExport(list.filter(s=>!s.void),name);
const baseReceipt=receiptText;
receiptText=s=>(s.void?'*** DIBATALKAN ***\n':'')+baseReceipt(s);

/* Diskon per produk */
add('#pCost','afterend','<span>Diskon produk (%)</span><input id="pDisc" class="field" type="number" min="0" max="100" value="0">');
const baseModal=openProductModal;
openProductModal=(p=null)=>{baseModal(p);$('#pDisc').value=p?.disc||0};
$('#addProductBtn').onclick=()=>openProductModal();
const submit=$('#productForm').onsubmit;
$('#productForm').onsubmit=e=>{const id=$('#pId').value,d=Math.min(100,Math.max(0,Number($('#pDisc').value)||0));submit(e);if(!$('#productModal').hidden)return;const p=id?data.products.find(x=>String(x.id)===id):data.products.at(-1);if(p){p.disc=d;save();renderProducts();renderCatalog()}};

/* Barcode: scanner USB (Enter) atau kamera */
const byCode=c=>{const p=data.products.find(p=>p.code&&p.code.toLowerCase()===c.trim().toLowerCase());if(!p)return toast('Kode tidak ditemukan: '+c);addToCart(p.id);$('#productSearch').value='';renderCatalog()};
$('#productSearch').onkeydown=e=>{if(e.key==='Enter'&&e.target.value.trim())byCode(e.target.value)};
add('.catalog-tools','beforeend','<button id="scanBtn" class="btn subtle">Scan kamera</button>');
$('#scanBtn').onclick=async()=>{if(!('BarcodeDetector' in window))return toast('Browser ini belum mendukung scan kamera. Pakai Chrome Android atau scanner USB.');let stream;try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});const box=document.createElement('div');box.className='modal';box.innerHTML='<div class="modal-card"><video playsinline muted style="width:100%"></video><button class="btn danger">Tutup</button></div>';document.body.appendChild(box);let on=true;const stop=()=>{on=false;stream.getTracks().forEach(t=>t.stop());box.remove()};box.querySelector('button').onclick=stop;const v=box.querySelector('video');v.srcObject=stream;await v.play();const det=new BarcodeDetector();while(on){const r=await det.detect(v);if(r.length){stop();byCode(r[0].rawValue);break}await new Promise(r=>setTimeout(r,250))}}catch(_){stream?.getTracks().forEach(t=>t.stop());toast('Kamera tidak bisa dipakai')}};

/* Periode laporan */
add('.filter-dates','beforeend','<button class="btn subtle" data-range="0">Hari ini</button><button class="btn subtle" data-range="6">7 hari</button><button class="btn subtle" data-range="m">Bulan ini</button>');
$$('[data-range]').forEach(b=>b.onclick=()=>{const d=new Date(),r=b.dataset.range;if(r==='m')d.setDate(1);else d.setDate(d.getDate()-Number(r));$('#reportFrom').value=dayKey(d);$('#reportTo').value=dayKey(new Date());applyReport()});

/* Foto struk (PNG) untuk WhatsApp */
add('.receipt-actions','beforeend','<button id="imageReceipt" class="btn subtle">Foto struk</button>');
$('#imageReceipt').onclick=()=>{if(!lastReceipt)return;const lines=receiptText(lastReceipt).split('\n').flatMap(l=>l.match(/.{1,34}/g)||['']),c=document.createElement('canvas'),x=c.getContext('2d');c.width=600;c.height=lines.length*30+60;x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#111';x.font='24px monospace';lines.forEach((l,i)=>x.fillText(l,40,50+i*30));c.toBlob(async b=>{const f=new File([b],'struk-'+lastReceipt.id+'.png',{type:'image/png'});if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]})}catch(_){}}else{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=f.name;a.click()}})};

/* Mode Kasir (kunci tampilan dengan PIN) + riwayat aktivitas */
add('.settings-grid','beforeend',panel('Mode Admin / Kasir','<p class="muted-text">Atur PIN lalu aktifkan Mode Kasir. Ini kunci tampilan di perangkat ini, bukan keamanan server.</p><label class="field-label">PIN admin (4-8 angka)<input id="adminPin" class="field" type="password" inputmode="numeric"></label><button id="lockBtn" class="btn primary">Aktifkan Mode Kasir</button>')+panel('Riwayat aktivitas','<div id="activityList"></div>'));
add('.top-actions','afterbegin','<button id="unlockBtn" class="btn subtle small">Buka Mode Admin</button>');
const locked=['produk','stok','laporan','pengaturan'];
function applyRole(){$$('.nav-btn').forEach(b=>b.hidden=data.cashierMode&&locked.includes(b.dataset.page));$$('[data-go="stok"]').forEach(b=>b.hidden=data.cashierMode);$('#unlockBtn').hidden=!data.cashierMode}
const baseGo=go;
go=page=>{if(data.cashierMode&&locked.includes(page))return toast('Hanya untuk Admin');baseGo(page);if(page==='shift')renderShift();if(page==='pengaturan')$('#activityList').innerHTML=table(['Waktu','Akun','Mode','Aktivitas'],data.activity.slice(0,50).map(a=>[dateFmt(a.date),esc(a.by),a.mode,esc(a.text)]))};
$('#lockBtn').onclick=()=>{const pin=$('#adminPin').value;if(!/^\d{4,8}$/.test(pin))return toast('PIN harus 4-8 angka');data.settings.pin=pin;data.cashierMode=true;save();$('#adminPin').value='';applyRole();go('kasir')};
$('#unlockBtn').onclick=()=>{if(prompt('PIN admin')!==data.settings.pin)return toast('PIN salah');data.cashierMode=false;logAct('Buka Mode Admin');save();applyRole()};
applyRole();if(data.cashierMode)baseGo('kasir');
})();
