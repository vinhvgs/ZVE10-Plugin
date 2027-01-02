function el(id){return document.getElementById(id);}
async function cameraFetch(url, options){
  const r=await fetch(url,options);
  if(r.status===401) location.reload();
  if(!r.ok) throw new Error('HTTP '+r.status);
  return r;
}
var flt='all',dateFlt='',grpDate=1,off=0,items=[],viewList=[],galSel={},sdSel={},fltTotal=0,gen=Date.now();
var sdMode=0,fsPath='A:/',fsParent='',fsFiles=[],lastGrid=null,lastGrpDate=null,pageSz=96;
var viewMode='md',favOnly=0,lastAnchor=-1,curTab=0;
var favs=loadMap('zvp_favs_v1'),dldMap=loadMap('zvp_dld_v1');
var exifCache={},dirHandle=null,dlAbort=null;
var remTmr=null,ftpTmr=null,lastLatest='',lutIds=[];
var curIdx=-1,curItem=null,modZoom=1,panX=0,panY=0,rotDeg=0,cmpPair=[null,null];
var tItem=null,tZoom=1,tPanX=0,tPanY=0,tRot=0,tHistOn=0,tStrip=[];
var recStartMs=0,recPrev=0,ivTimer=null,ivLeft=0,ivTotal=0,stTimer=null;
var THEME_HEX=['#ff8a1f','#06b6d4','#22c55e','#f43f5e'];
function loadMap(k){try{return JSON.parse(localStorage.getItem(k)||'{}')||{};}catch(e){return {};}}
function saveMap(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
function setAccent(id){document.documentElement.style.setProperty('--ac',THEME_HEX[id]||THEME_HEX[0]);}
function curSel(){return sdMode?sdSel:galSel;}
function toast(m){var t=document.getElementById('toast');t.textContent=m;t.style.display='block';clearTimeout(t._tm);t._tm=setTimeout(function(){t.style.display='none';},2400);}
function fmtSz(b){if(!b)return '0B';if(b>=1073741824)return (b/1073741824).toFixed(2)+'GB';if(b>=1048576)return (b/1048576).toFixed(1)+'MB';if(b>=1024)return (b/1024).toFixed(0)+'KB';return b+'B';}
function escHtml(s){return String(s||'').replace(/[&<>"]/g,function(c){return c==='&'?'&amp;':c==='<'?'&lt;':c==='>'?'&gt;':'&quot;';});}
function setHdBadge(el,cls,txt){if(!el)return;el.className='hd-b'+(cls?' '+cls:'');el.textContent=txt;}
function loadHiResImg(imgEl,it,badgeEl,onDone){
var tok=(imgEl._hrTok||0)+1;imgEl._hrTok=tok;
var prev='/api/thumb?preview=1&path='+encodeURIComponent(it.path)+'&v='+(it.size||0)+'_'+gen;
imgEl.src=prev;
if(it.kind==='jpg'){
setHdBadge(badgeEl,'ld','Tải HD...');
var hi=new Image();hi.crossOrigin='anonymous';
var full='/api/file?path='+encodeURIComponent(it.path);
hi.onload=function(){
if(imgEl._hrTok!==tok)return;
imgEl.src=full;
setHdBadge(badgeEl,'on','HD');
if(onDone)onDone(imgEl);
};
hi.onerror=function(){if(imgEl._hrTok!==tok)return;setHdBadge(badgeEl,'','PRV');};
hi.src=full;
}else{
setHdBadge(badgeEl,'',it.kind?it.kind.toUpperCase():'PRV');
}
}
function swTab(n){
if(!studioTab(n))return;
curTab=n;
document.getElementById('v-gal').style.display=n===0?'block':'none';
document.getElementById('v-cfg').className='panel'+(n===1?' on':'');
document.getElementById('v-rem').className='panel wide'+(n===2?' on':'');
document.getElementById('t-gal').className='tab'+(n===0?' on':'');
document.getElementById('t-cfg').className='tab'+(n===1?' on':'');
document.getElementById('t-rem').className='tab'+(n===2?' on':'');
document.getElementById('dock').style.display=(n===0)?'':'none';
if(n===1){loadCfg();pollFtp();}
if(n===2){
loadLuts();
pollRem();loadFilmstrip();
if(!remTmr)remTmr=setInterval(function(){if(curTab===2&&!document.hidden){pollRem();if(!lutBusy&&Date.now()-lastLutSync>4000)loadLuts();}},1500);
}
}
function onThemeSel(v){setAccent(v);sendCmd('theme',v);}
function sendCmd(c,v){
cameraFetch('/api/remote/cmd',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cmd:c,val:v||0})})
.then(function(r){return r.json();}).then(function(d){toast(d.ok?'Đã gửi: '+c:'Máy đang bận, thử lại');setTimeout(pollRem,450);})
.catch(function(){toast('Lỗi kết nối');});
}
let catalog=[], activeLut=0, lutBusy=false, lutRequest=0, lastLutSync=0, selectionUntil=0;
function currentLut(){return catalog.find(it=>String(it.id)===el('r-lut').value);}
function updateStar(){
  const it=currentLut(), star=el('lut-star');
  star.disabled=lutBusy||!it||!it.id||!it.key;
  star.setAttribute('aria-pressed',String(!!it&&!!it.fav));
  star.textContent=lutBusy?'Đang lưu…':it&&it.fav?'★ Bỏ yêu thích':'★ Yêu thích';
}
function syncSelection(){
  const s=el('r-lut');
  s.value=lutIds.includes(activeLut)?String(activeLut):'';
  updateStar();
}
function renderLuts(){
  const s=el('r-lut'), only=el('lut-only').checked;
  const favorites=catalog.filter(it=>it.id&&it.fav), list=only?favorites:catalog;
  el('lut-count').textContent='('+favorites.length+')';
  lutIds=list.map(it=>it.id);
  s.replaceChildren();
  if(only||!list.length){
    const empty=new Option(list.length?'Chọn LUT yêu thích':only?'Chưa có LUT yêu thích':'Không có LUT','');
    empty.disabled=true; s.add(empty);
  }
  for(const it of list) s.add(new Option((it.fav?'★ ':'')+it.id+': '+it.name,String(it.id)));
  s.disabled=!list.length;
  syncSelection();
}
async function loadLuts(){
  const request=++lutRequest;
  lastLutSync=Date.now();
  try{
    const d=await (await cameraFetch('/api/remote/luts',{cache:'no-store'})).json();
    if(request!==lutRequest||!d.ok||!Array.isArray(d.items))return false;
    if(JSON.stringify(catalog)!==JSON.stringify(d.items)||!el('r-lut').options.length){
      catalog=d.items;renderLuts();
    }
    return true;
  }catch(e){if(!catalog.length)toast('Không đọc được danh sách LUT');return false;}
}
async function setLutFavorite(){
  const it=currentLut();
  if(lutBusy||!it||!it.id||!it.key)return;
  const want=!it.fav;
  lutBusy=true; ++lutRequest; updateStar();
  try{
    const res=await cameraFetch('/api/remote/cmd',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({cmd:want?'lut_fav_add':'lut_fav_remove',val:it.id,key:it.key})});
    if(!(await res.json()).ok){await loadLuts();toast('Máy bận hoặc gói LUT đã đổi. Thử lại.');return;}
    // An accepted command has only been queued; wait for the camera's readback.
    for(const delay of [180,350,700,1200]){
      await new Promise(resolve=>setTimeout(resolve,delay));
      if(!await loadLuts())continue;
      const fresh=catalog.find(x=>x.key===it.key);
      if(fresh&&!!fresh.fav===want){toast((want?'Đã thêm: ':'Đã bỏ: ')+it.name);return;}
    }
    toast('Máy chưa xác nhận thay đổi. Kiểm tra lại danh sách.');
  }catch(e){toast('Không thể đồng bộ LUT');}
  finally{lutBusy=false;updateStar();}
}
function selectLut(value){
  if(value===''||!lutIds.includes(+value))return;
  activeLut=+value; selectionUntil=Date.now()+750; syncSelection();sendCmd('lut',activeLut);
}
function stepLut(delta){
  if(!lutIds.length)return;
  const index=lutIds.indexOf(activeLut);
  selectLut(lutIds[index<0?(delta>0?0:lutIds.length-1):(index+delta+lutIds.length)%lutIds.length]);
}
function triggerShutter(){
var sec=+(document.getElementById('r-timer').value||0);
if(sec<=0){sendCmd('shutter',0);return;}
if(stTimer)clearInterval(stTimer);
var cd=document.getElementById('t-cntdn'),left=sec;
cd.textContent=String(left);cd.style.display='flex';
stTimer=setInterval(function(){
left--;
if(left<=0){clearInterval(stTimer);stTimer=null;cd.style.display='none';sendCmd('shutter',0);}
else cd.textContent=String(left);
},1000);
}
function toggleInterval(){
var btn=document.getElementById('iv-btn');
if(ivTimer){clearInterval(ivTimer);ivTimer=null;btn.textContent='▶ Bắt đầu Intervalometer';btn.classList.remove('rec','on');toast('Đã dừng timelapse');return;}
var sec=Math.max(2,+(document.getElementById('iv-sec').value||5));
ivTotal=Math.max(1,+(document.getElementById('iv-cnt').value||10));
ivLeft=ivTotal;
btn.classList.add('rec','on');
function fire(){
sendCmd('shutter',0);ivLeft--;
btn.textContent='■ Dừng ('+(ivTotal-ivLeft)+'/'+ivTotal+')';
if(ivLeft<=0){clearInterval(ivTimer);ivTimer=null;btn.textContent='▶ Bắt đầu Intervalometer';btn.classList.remove('rec','on');toast('Hoàn tất '+ivTotal+' tấm timelapse!');}
}
fire();
if(ivLeft>0)ivTimer=setInterval(fire,sec*1000);
}
function fmtRecDur(ms){var s=Math.max(0,Math.floor(ms/1000));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function pollRem(){
cameraFetch('/api/remote/status',{cache:'no-store'}).then(function(r){return r.json();}).then(function(d){
if(!d.ok)return;
setAccent(d.theme||0);
var tb=document.getElementById('r-tbox'),tp=document.getElementById('r-tbatt');
if(d.temp_box>=0){var bc=d.temp_box/10;tb.textContent=bc.toFixed(1)+'°C';tb.style.color=bc>=52?'#ef4444':bc>=45?'#fbbf24':'#f2f4f8';}else tb.textContent='--';
if(d.temp_batt>=0){var pc=d.temp_batt/10;tp.textContent=pc.toFixed(1)+'°C';tp.style.color=pc>=48?'#ef4444':pc>=42?'#fbbf24':'#f2f4f8';}else tp.textContent='--';
var rb=document.getElementById('r-rec'),bt=document.getElementById('r-btn-rec'),rt=document.getElementById('r-rectm');
if(d.rec){if(!recPrev)recStartMs=Date.now();rb.textContent='REC';rb.style.color='#ef4444';rt.textContent=fmtRecDur(Date.now()-recStartMs);bt.className='btn rec on';}
else{rb.textContent='STBY';rb.style.color='#22c55e';rt.textContent='Trạng thái';bt.className='btn rec';}
recPrev=d.rec?1:0;
document.getElementById('r-cnt').textContent=(d.media_total!==undefined)?d.media_total:'--';
document.getElementById('r-meta').textContent='LUT #'+(d.lut_sel||0)+' '+(d.lut_name||'')+' · Video:'+d.hires;
if(Date.now()>selectionUntil&&d.lut_sel!==undefined&&d.lut_sel!==activeLut){activeLut=d.lut_sel;syncSelection();}
var mapSel=[['r-asp-pre',d.asp_pre||0,1],['r-asp-gd',d.asp_guide||0,1],['r-rlock',d.rec_lock||0,1],['r-theme',d.theme||0,1],['r-pauto',d.prof_auto!==undefined?d.prof_auto:255,1]];
mapSel.forEach(function(m){var el=document.getElementById(m[0]);if(el&&m[2]&&document.activeElement!==el)el.value=String(m[1]);});
var chkMap=[['r-tally',d.tally],['r-asp-en',d.asp_en],['r-tosd',d.temp_osd],['r-nosq',d.skip_sq]];
chkMap.forEach(function(m){var el=document.getElementById(m[0]);if(el)el.checked=!!m[1];});
var pr=document.getElementById('r-profs');
if(pr&&d.profiles){
pr.innerHTML='';
d.profiles.forEach(function(nm,i){
var rw=document.createElement('div');rw.className='prof-row';
var tags='';
if(d.prof_sq&&d.prof_sq[i])tags+=' [NoSQ]';
if(d.prof_wifi&&d.prof_wifi[i])tags+=' [WiFi]';
var ba=document.createElement('button');ba.className='btn sm'+(d.prof_act===i?' pri':'');
ba.textContent=(i+1)+'. '+nm+tags;ba.style.justifyContent='flex-start';ba.style.overflow='hidden';ba.onclick=function(){sendCmd('profile',i);};
var bs=document.createElement('button');bs.className='btn sm';bs.textContent='Lưu';bs.title='Lưu cấu hình hiện tại (gồm cả S&Q và Wi-Fi) vào Slot '+(i+1);
bs.onclick=function(){if(confirm('Lưu cài đặt hiện tại vào Slot '+(i+1)+' ('+nm+')?'))sendCmd('save_profile',i);};
var br=document.createElement('button');br.className='btn sm';br.textContent='✎';br.title='Đổi tên Slot '+(i+1);
br.onclick=function(){
var nn=prompt('Tên mới cho Slot '+(i+1)+' (tối đa 30 ký tự):',nm);
if(!nn)return;nn=nn.trim().slice(0,30);if(!nn)return;
cameraFetch('/api/remote/profile_rename',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slot:i,name:nn})})
.then(function(r){return r.json();}).then(function(res){toast(res.ok?'Đã đổi tên -> '+nn:'Lỗi đổi tên');setTimeout(pollRem,450);})
.catch(function(){toast('Lỗi kết nối');});
};
rw.appendChild(ba);rw.appendChild(bs);rw.appendChild(br);pr.appendChild(rw);
});
}
if(document.getElementById('t-on').checked&&d.latest&&d.latest.path){
var key=d.latest.path+'|'+d.latest.size;
if(key!==lastLatest){
var first=!lastLatest;lastLatest=key;
showOnTether(d.latest);
if(!first){
loadFilmstrip();
if(document.getElementById('t-dl').checked){
if(dirHandle){saveOneToDir(d.latest);}
else{var a=document.createElement('a');a.href='/api/file?dl=1&path='+encodeURIComponent(d.latest.path);a.download=d.latest.name;document.body.appendChild(a);a.click();document.body.removeChild(a);toast('Đã tải ảnh mới: '+d.latest.name);}
}
}
}
}
}).catch(function(){});
}
function loadFilmstrip(){
cameraFetch('/api/media?type=all&offset=0&limit=12&_='+Date.now(),{cache:'no-store'}).then(function(r){return r.json();}).then(function(d){
tStrip=d.items||[];
var el=document.getElementById('t-strip');el.innerHTML='';
tStrip.forEach(function(it){
var d0=document.createElement('div');
d0.className='fs-it'+(tItem&&tItem.path===it.path?' on':'');
d0.innerHTML='<img loading="lazy" src="/api/thumb?path='+encodeURIComponent(it.path)+'&v='+(it.size||0)+'"><span>'+escHtml(it.kind)+'</span>';
d0.onclick=function(){showOnTether(it);};
el.appendChild(d0);
});
if(!tItem&&tStrip.length)showOnTether(tStrip[0]);
}).catch(function(){});
}
function showOnTether(it){
tItem=it;tZoom=1;tPanX=0;tPanY=0;tRot=0;
document.getElementById('t-name').textContent=it.name+' ('+fmtSz(it.size||0)+')';
document.getElementById('t-empty').style.display='none';
var lnk=document.getElementById('t-link');lnk.href='/api/file?dl=1&path='+encodeURIComponent(it.path);lnk.download=it.name;lnk.style.display='inline-flex';
var im=document.getElementById('t-img');im.style.display='block';
applyTTransform();
loadHiResImg(im,it,document.getElementById('t-hd'),function(el){if(tHistOn)drawHist(el);});
im.onload=function(){if(tHistOn)drawHist(im);};
document.getElementById('t-fav').style.color=favs[it.path]?'var(--gd)':'var(--fg)';
document.querySelectorAll('#t-strip .fs-it').forEach(function(el,idx){el.classList.toggle('on',!!(tStrip[idx]&&tStrip[idx].path===it.path));});
fetchExif(it).then(function(ex){
if(!tItem||tItem.path!==it.path)return;
var parts=[];
if(ex){
if(ex.iso)parts.push('<b>'+escHtml(ex.iso)+'</b>');
if(ex.exp)parts.push('<b>'+escHtml(ex.exp)+'</b>');
if(ex.fnum)parts.push('<b>'+escHtml(ex.fnum)+'</b>');
if(ex.fl)parts.push('<b>'+escHtml(ex.fl)+'</b>');
if(ex.dim)parts.push(escHtml(ex.dim));
if(ex.lens)parts.push(escHtml(ex.lens));
if(ex.dt)parts.push(escHtml(ex.dt));
}
document.getElementById('t-exif').innerHTML=parts.length?parts.join(' · '):escHtml(it.path);
});
}
function applyTetherOverlay(){
var g=+document.getElementById('t-guide').value||0,ov=document.getElementById('t-ov');
if(g===0){ov.style.display='none';ov.innerHTML='';return;}
ov.style.display='block';
if(g===1)ov.innerHTML='<div class="ov-g3"></div>';
else if(g===2)ov.innerHTML='<div class="ov-916"></div>';
else ov.innerHTML='<div class="ov-tt"><div class="d-top"></div><div class="d-rt"></div><div class="d-bt"></div></div>';
}
function toggleTZoom(){tZoom=(tZoom>1)?1:2.2;if(tZoom===1){tPanX=0;tPanY=0;}applyTTransform();}
function rotTether(){tRot=(tRot+90)%360;applyTTransform();}
function applyTTransform(){
var im=document.getElementById('t-img');
document.getElementById('t-zbtn').textContent='Zoom '+(tZoom>1?'2.2x':'1x');
document.getElementById('t-rbtn').textContent='Xoay '+tRot+'°';
im.classList.toggle('zm',tZoom>1);
im.style.transform='translate('+tPanX+'px,'+tPanY+'px) scale('+tZoom+') rotate('+tRot+'deg)';
}
function toggleHist(){
tHistOn=tHistOn?0:1;
var c=document.getElementById('t-hist');c.style.display=tHistOn?'block':'none';
document.getElementById('t-hbtn').classList.toggle('pri',!!tHistOn);
if(tHistOn)drawHist(document.getElementById('t-img'));
}
function drawHist(img){
try{
if(!img||!img.naturalWidth)return;
var tmp=document.createElement('canvas');tmp.width=160;tmp.height=106;
var tx=tmp.getContext('2d');tx.drawImage(img,0,0,160,106);
var px=tx.getImageData(0,0,160,106).data;
var hr=new Uint32Array(64),hg=new Uint32Array(64),hb=new Uint32Array(64);
for(var i=0;i<px.length;i+=4){hr[px[i]>>2]++;hg[px[i+1]>>2]++;hb[px[i+2]>>2]++;}
var mx=1;for(var k=0;k<64;k++){if(hr[k]>mx)mx=hr[k];if(hg[k]>mx)mx=hg[k];if(hb[k]>mx)mx=hb[k];}
var cv=document.getElementById('t-hist'),cx=cv.getContext('2d');cx.clearRect(0,0,180,68);
[[hr,'rgba(239,68,68,.65)'],[hg,'rgba(34,197,94,.65)'],[hb,'rgba(59,130,246,.65)']].forEach(function(pair){
cx.beginPath();cx.moveTo(0,68);
for(var b=0;b<64;b++){cx.lineTo(b*(180/63),68-(pair[0][b]/mx)*62);}
cx.lineTo(180,68);cx.closePath();cx.fillStyle=pair[1];cx.fill();
});
}catch(e){}
}
function favTether(){if(!tItem)return;toggleFavPath(tItem.path,null);document.getElementById('t-fav').style.color=favs[tItem.path]?'var(--gd)':'var(--fg)';}
function openTetherInMod(){
if(!tItem)return;
var found=-1;for(var i=0;i<viewList.length;i++){if(viewList[i].path===tItem.path){found=i;break;}}
if(found>=0){openModByIdx(found);}
else{items.unshift(tItem);applyFilters();openModByIdx(0);}
}
function resetGal(){off=0;items=[];viewList=[];lastGrid=null;lastGrpDate=null;lastAnchor=-1;document.getElementById('gal-body').innerHTML='';}
function setF(f,el){
sdMode=0;flt=f;dateFlt='';document.getElementById('date-sel').value='';gen=Date.now();
document.querySelectorAll('#v-gal>.bar .chip').forEach(function(c){if(c.id!=='c-fav')c.className='chip';});
el.className='chip on';
document.getElementById('v-grid-wrap').style.display='block';
document.getElementById('v-fs').style.display='none';
resetGal();renderSel();loadMore();
}
function toggleFavOnly(){favOnly=favOnly?0:1;document.getElementById('c-fav').className='chip fav'+(favOnly?' on':'');applyFilters();}
function setDate(v){dateFlt=v||'';resetGal();loadMore();}
function toggleGrp(){grpDate=grpDate?0:1;document.getElementById('btn-grp').className='chip'+(grpDate?' on':'');rerenderGal();}
function setView(v){viewMode=v||'md';rerenderGal();}
function openSdMode(el){
sdMode=1;
document.querySelectorAll('#v-gal>.bar .chip').forEach(function(c){if(c.id!=='c-fav')c.className='chip';});
el.className='chip on';
document.getElementById('v-grid-wrap').style.display='none';
document.getElementById('v-fs').style.display='block';
renderSel();loadFs(fsPath);
}
function refreshCur(){if(sdMode){loadFs(fsPath);toast('Đã làm mới');}else{rescan();}}
function rescan(){toast('Đang quét thẻ SD...');cameraFetch('/api/scan',{method:'POST',cache:'no-store'}).then(function(){gen=Date.now();resetGal();loadMore();toast('Đã làm mới');});}
function applyFilters(){
var q=(document.getElementById('q-search').value||'').trim().toLowerCase();
var s=document.getElementById('sort-sel').value||'newest';
var matches=galleryPro.filter();
var arr=items.filter(function(it){
if(!matches(it))return false;
if(favOnly&&!favs[it.path])return false;
if(q&&(it.name||'').toLowerCase().indexOf(q)<0&&(it.path||'').toLowerCase().indexOf(q)<0)return false;
return true;
}).slice();
if(s==='rating'||s==='label')galleryPro.sort(arr,s);
else if(s==='oldest')arr.sort(function(a,b){return (a.date||'').localeCompare(b.date||'')||(a.name||'').localeCompare(b.name||'');});
else if(s==='size_desc')arr.sort(function(a,b){return (b.size||0)-(a.size||0);});
else if(s==='size_asc')arr.sort(function(a,b){return (a.size||0)-(b.size||0);});
else if(s==='name_asc')arr.sort(function(a,b){return (a.name||'').localeCompare(b.name||'');});
else arr.sort(function(a,b){return (b.date||'').localeCompare(a.date||'')||(b.name||'').localeCompare(a.name||'');});
lastAnchor=-1;viewList=arr;
var totB=0;arr.forEach(function(it){totB+=it.size||0;});
var st=document.getElementById('gal-stat');if(st)st.textContent=arr.length+' tệp · '+fmtSz(totB);
rerenderGal();
}
function toggleItemSel(path,idx,ev){
var s=curSel();
if(ev&&ev.shiftKey&&lastAnchor>=0&&!sdMode&&idx>=0){
var a=Math.min(lastAnchor,idx),b=Math.max(lastAnchor,idx),on=!s[path];
for(var i=a;i<=b;i++){if(viewList[i]){if(on)s[viewList[i].path]=1;else delete s[viewList[i].path];}}
}else{
if(s[path])delete s[path];else s[path]=1;
if(idx>=0)lastAnchor=idx;
}
renderSel();
}
function toggleFavPath(path,ev){
if(ev)ev.stopPropagation();
if(favs[path])delete favs[path];else favs[path]=1;
saveMap('zvp_favs_v1',favs);
if(favOnly)applyFilters();else syncFavButtons();
}
function syncFavButtons(){
document.querySelectorAll('[data-favpath]').forEach(function(b){
var on=!!favs[b.dataset.favpath];
b.className=b.className.replace(/\bon\b/g,'').trim()+(on?' on':'');
});
if(curItem){document.getElementById('mod-fav').style.color=favs[curItem.path]?'var(--gd)':'var(--fg)';}
}
function mkCard(it,idx){
var div=document.createElement('div');
div.className='item'+(galSel[it.path]?' sel':'');
div.dataset.path=it.path;
var bd=document.createElement('span');bd.className='badge';bd.textContent=it.kind;div.appendChild(bd);
var ck=document.createElement('div');ck.className='chk';ck.textContent='✓';
ck.onclick=function(e){e.stopPropagation();toggleItemSel(it.path,idx,e);};div.appendChild(ck);
var tw=document.createElement('div');tw.className='twrap';
tw.onclick=function(e){if(e.shiftKey)toggleItemSel(it.path,idx,e);else openModByIdx(idx);};
var im=document.createElement('img');im.className='thumb';im.loading='lazy';
im.src='/api/thumb?path='+encodeURIComponent(it.path)+'&v='+(it.size||0)+'_'+gen;
tw.appendChild(im);
if(it.kind==='mp4'){var pl=document.createElement('div');pl.className='play';pl.textContent='▶';tw.appendChild(pl);}
div.appendChild(tw);
if(dldMap[it.path+'|'+(it.size||0)]){var dl=document.createElement('span');dl.className='dld';dl.textContent='✓ Đã tải';div.appendChild(dl);}
var fb=document.createElement('button');fb.className='favb'+(favs[it.path]?' on':'');fb.dataset.favpath=it.path;fb.textContent='★';
fb.onclick=function(e){toggleFavPath(it.path,e);};div.appendChild(fb);
var mt=document.createElement('div');mt.className='meta';
var nm=document.createElement('span');nm.className='nm';nm.textContent=it.name;mt.appendChild(nm);
var sz=document.createElement('span');sz.textContent=fmtSz(it.size);mt.appendChild(sz);
div.appendChild(mt);div.appendChild(galleryPro.editor(it));return div;
}
function rerenderGal(){
var body=document.getElementById('gal-body');body.innerHTML='';lastGrid=null;lastGrpDate=null;
if(!viewList.length){body.innerHTML='<div style="color:var(--sub);font-size:13px;padding:32px;text-align:center;">Không có tệp phù hợp</div>';return;}
if(viewMode==='tbl'){
var w=document.createElement('div');w.className='tbl-wrap';
var tb=document.createElement('table');tb.className='tbl';
tb.innerHTML='<thead><tr><th></th><th>Ảnh</th><th>Tên file</th><th>Loại</th><th>Ngày</th><th>Dung lượng</th><th>★</th></tr></thead><tbody></tbody>';
var tbo=tb.querySelector('tbody');
viewList.forEach(function(it,idx){
var tr=document.createElement('tr');tr.className='trow'+(galSel[it.path]?' sel':'');tr.dataset.path=it.path;
tr.innerHTML='<td><input type="checkbox" '+(galSel[it.path]?'checked':'')+'></td>'
+'<td><img class="tth" loading="lazy" src="/api/thumb?path='+encodeURIComponent(it.path)+'&v='+(it.size||0)+'_'+gen+'"></td>'
+'<td><b>'+escHtml(it.name)+'</b>'+(dldMap[it.path+'|'+(it.size||0)]?' <span style="color:#86efac;font-size:10px;">✓ Đã tải</span>':'')+'</td>'
+'<td style="text-transform:uppercase;color:var(--sub);">'+escHtml(it.kind)+'</td>'
+'<td style="color:var(--sub);">'+escHtml(it.date||'')+'</td>'
+'<td>'+fmtSz(it.size)+'</td>'
+'<td><button class="btn sm" style="color:'+(favs[it.path]?'var(--gd)':'var(--sub)')+'" data-favpath="'+escHtml(it.path)+'">★</button></td>';
tr.querySelector('input').onclick=function(e){e.stopPropagation();toggleItemSel(it.path,idx,e);};
tr.querySelector('button').onclick=function(e){toggleFavPath(it.path,e);};
tr.onclick=function(e){if(e.shiftKey)toggleItemSel(it.path,idx,e);else openModByIdx(idx);};
tr.cells[2].appendChild(galleryPro.editor(it));
tbo.appendChild(tr);
});
w.appendChild(tb);body.appendChild(w);return;
}
var gcls='grid'+(viewMode==='sm'?' sm':viewMode==='lg'?' lg':'');
var sortVal=document.getElementById('sort-sel').value||'newest';
var useGrp=grpDate&&(sortVal==='newest'||sortVal==='oldest');
if(!useGrp){
var g=document.createElement('div');g.className=gcls;
viewList.forEach(function(it,idx){g.appendChild(mkCard(it,idx));});
body.appendChild(g);return;
}
viewList.forEach(function(it,idx){
var dk=it.date||'Khác';
if(dk!==lastGrpDate||!lastGrid){
lastGrpDate=dk;
var hd=document.createElement('div');hd.className='dgrp-hd';
var sp=document.createElement('span');sp.textContent=dk;hd.appendChild(sp);
var bt=document.createElement('button');bt.className='dgrp-sel';bt.textContent='Chọn ngày';
bt.onclick=(function(k){return function(){selByDate(k);};})(dk);
hd.appendChild(bt);body.appendChild(hd);
lastGrid=document.createElement('div');lastGrid.className=gcls;body.appendChild(lastGrid);
}
lastGrid.appendChild(mkCard(it,idx));
});
}
function selByDate(dk){
var sub=viewList.filter(function(it){return (it.date||'Khác')===dk;});
if(!sub.length)return;
var allOn=sub.every(function(it){return !!galSel[it.path];});
sub.forEach(function(it){if(allOn)delete galSel[it.path];else galSel[it.path]=1;});
renderSel();
}
function syncDateSel(dates){
var sel=document.getElementById('date-sel');if(!sel)return;var prev=dateFlt;
sel.innerHTML='<option value="">Tất cả ngày</option>';
(dates||[]).forEach(function(ds){var o=document.createElement('option');o.value=ds;o.textContent=ds;sel.appendChild(o);});
sel.value=prev;
}
function loadMore(){
var url='/api/media?type='+flt+'&offset='+off+'&limit='+pageSz+(dateFlt?'&date='+encodeURIComponent(dateFlt):'')+'&_='+gen;
cameraFetch(url,{cache:'no-store'}).then(function(r){return r.json();}).then(function(d){
document.getElementById('c-all').textContent='Tất cả('+d.total+')';
document.getElementById('c-jpg').textContent='JPG('+d.jpg+')';
document.getElementById('c-arw').textContent='ARW('+d.arw+')';
document.getElementById('c-mp4').textContent='MP4('+d.mp4+')';
if(off===0)syncDateSel(d.dates);
fltTotal=(d.filtered!==undefined)?d.filtered:d.total;
var list=d.items||[];
list.forEach(function(it){items.push(it);});
off+=list.length;
applyFilters();
var bm=document.getElementById('btn-more');
if(off<fltTotal&&list.length>0){bm.style.display='inline-flex';bm.textContent='Tải thêm ('+off+' / '+fltTotal+')';}
else{bm.style.display='none';}
}).catch(function(){toast('Lỗi tải danh sách');});
}
function getItemByPath(p){
var src=sdMode?fsFiles:items;
for(var i=0;i<src.length;i++){if(src[i].path===p)return src[i];}
return {path:p,name:p.split('/').pop(),kind:'file',size:0};
}
function renderSel(){
var s=curSel(),ks=Object.keys(s),c=ks.length,totB=0;
ks.forEach(function(p){totB+=(getItemByPath(p).size||0);});
document.querySelectorAll('.item,.trow').forEach(function(d){
var on=!!galSel[d.dataset.path];d.classList.toggle('sel',on);
var cb=d.querySelector('input[type=checkbox]');if(cb)cb.checked=on;
});
document.querySelectorAll('.fsrow').forEach(function(d){d.classList.toggle('sel',!!sdSel[d.dataset.path]);});
document.getElementById('sel-cnt').textContent='Đã chọn '+c+' tệp · '+fmtSz(totB);
var cmpItems=ks.filter(function(p){var k=getItemByPath(p).kind;return k==='jpg'||k==='arw';});
document.getElementById('btn-cmp').disabled=(cmpItems.length<2||cmpItems.length>4);
el('gp-folder').hidden=!dirHandle;
document.getElementById('btn-dl-main').textContent=dirHandle?'Lưu thư mục ('+c+')':'Tải gốc ('+c+')';
document.getElementById('dock').className='dock'+(c?' show':'');
document.getElementById('dock').style.display=(curTab===0)?'':'none';
if(curItem){document.getElementById('mod-sel').textContent=s[curItem.path]?'☑ Đã chọn':'☐ Chọn';}
}
function clearSel(){if(sdMode)sdSel={};else galSel={};renderSel();}
function toggleAll(){
var src=sdMode?fsFiles:viewList,s=curSel();
if(Object.keys(s).length===src.length&&src.length>0){clearSel();return;}
if(sdMode)sdSel={};else galSel={};s=curSel();
src.forEach(function(it){s[it.path]=1;});renderSel();
}
function fsUp(){if(fsParent)loadFs(fsParent);}
function loadFs(p){
cameraFetch('/api/fs?path='+encodeURIComponent(p||'')+'&_='+Date.now(),{cache:'no-store'}).then(function(r){return r.json();}).then(function(d){
if(!d.ok){toast(d.err||'Lỗi đọc thư mục');return;}
fsPath=d.path||'A:/';fsParent=d.parent||'';fsFiles=[];
document.getElementById('fs-path').textContent=fsPath;
document.getElementById('fs-up').disabled=!fsParent;
var dr=document.getElementById('fs-drives');dr.innerHTML='';
(d.drives||[]).forEach(function(dv){var b=document.createElement('button');b.className='chip'+(fsPath.indexOf(dv)===0?' on':'');b.textContent=dv;b.onclick=function(){loadFs(dv);};dr.appendChild(b);});
var ls=document.getElementById('fs-list');ls.innerHTML='';
if(!(d.items||[]).length){ls.innerHTML='<div style="color:var(--sub);font-size:13px;padding:24px;text-align:center;">Thư mục trống</div>';return;}
(d.items||[]).forEach(function(it){
var row=document.createElement('div');row.className='fsrow'+(sdSel[it.path]?' sel':'');row.dataset.path=it.path;
if(!it.is_dir&&(it.kind==='jpg'||it.kind==='arw'||it.kind==='mp4')){
var tw=document.createElement('div');tw.className='fsth-wrap';
var im=document.createElement('img');im.className='fsth';im.loading='lazy';
im.src='/api/thumb?path='+encodeURIComponent(it.path)+'&v='+(it.size||0)+'_'+gen;
tw.appendChild(im);
if(it.kind==='mp4'){var pl=document.createElement('div');pl.className='fsth-play';pl.textContent='▶';tw.appendChild(pl);}
row.appendChild(tw);
}else{
var ic=document.createElement('div');ic.className='fsic'+(it.is_dir?' dir':'');
ic.textContent=it.is_dir?'DIR':(it.kind==='file'?'FILE':it.kind);row.appendChild(ic);
}
var info=document.createElement('div');info.className='fsinfo';
var nm=document.createElement('div');nm.className='fsnm';nm.textContent=it.name;info.appendChild(nm);
var sz=document.createElement('div');sz.className='fssz';sz.textContent=it.is_dir?'Thư mục':(it.kind.toUpperCase()+' · '+fmtSz(it.size||0));info.appendChild(sz);
row.appendChild(info);
if(it.is_dir){row.onclick=function(){loadFs(it.path);};var ar=document.createElement('span');ar.style.color='var(--sub)';ar.textContent='>';row.appendChild(ar);}
else{
var fidx=fsFiles.length;fsFiles.push(it);
row.onclick=function(){if(it.kind==='jpg'||it.kind==='arw'||it.kind==='mp4')openModByIdx(fidx);else toggleItemSel(it.path,fidx,null);};
var dl=document.createElement('a');dl.className='btn sm';dl.textContent='Tải';dl.href='/api/file?dl=1&path='+encodeURIComponent(it.path);dl.download=it.name;dl.onclick=function(e){e.stopPropagation();markDld(it);};row.appendChild(dl);
var cb=document.createElement('div');cb.className='chk';cb.style.position='static';cb.textContent='✓';cb.onclick=function(e){e.stopPropagation();toggleItemSel(it.path,fidx,e);};row.appendChild(cb);
}
ls.appendChild(row);
});
}).catch(function(){toast('Lỗi mạng');});
}
function markDld(it){dldMap[it.path+'|'+(it.size||0)]=1;saveMap('zvp_dld_v1',dldMap);}
function pickFolder(){
if(typeof window.showDirectoryPicker==='function'){
window.showDirectoryPicker({mode:'readwrite'}).then(function(h){
dirHandle=h;var lb='📁 '+h.name;
['btn-dir','btn-dir2'].forEach(function(id){var b=document.getElementById(id);if(b){b.textContent=lb;b.classList.add('ok');}});
toast('Đã chọn thư mục lưu: '+h.name);renderSel();
}).catch(function(){});
}else{
el('tip-title').textContent='Lưu thẳng vào thư mục';
el('tip-body').textContent='Dùng Chrome/Edge trên máy tính qua HTTPS với chứng chỉ được tin cậy, hoặc dùng Tải ZIP / Tải gốc.';
document.getElementById('tip-mod').className='smod on';
}
}
function closeTip(){document.getElementById('tip-mod').className='smod';}
function copyTxt(s){
if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(s).then(function(){toast('Đã copy!');});return;}
var ta=document.createElement('textarea');ta.value=s;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');toast('Đã copy!');}catch(e){}document.body.removeChild(ta);
}
function openPsTip(){
var ks=Object.keys(curSel());if(!ks.length){toast('Chưa chọn tệp nào');return;}
const quote=v=>"'"+String(v).replace(/'/g,"''")+"'";
const lines=["$dir = 'F:\\ZVE10_Media'",'New-Item -ItemType Directory -Force -Path $dir | Out-Null',
  "$pin = Read-Host 'PIN Web 6 so' -AsSecureString",'try {',
  "  $headers = @{'X-ZVP-Token' = [Net.NetworkCredential]::new('', $pin).Password}"];
const names=Object.create(null);
ks.forEach(function(p){
  const it=getItemByPath(p), name=uniqueName(safeFilename(it.name),names);
  const url=location.origin+'/api/file?dl=1&path='+encodeURIComponent(it.path);
  lines.push('  Invoke-WebRequest -UseBasicParsing -MaximumRedirection 0 -ErrorAction Stop -Headers $headers -Uri '+quote(url)+' -OutFile (Join-Path $dir '+quote(name)+')');
});
lines.push('} finally { Remove-Variable headers,pin -ErrorAction SilentlyContinue }');
document.getElementById('tip-title').textContent='Lệnh PowerShell tải '+ks.length+' tệp thẳng vào PC';
document.getElementById('tip-body').innerHTML='<p style="color:var(--sub);font-size:12px;">Dán vào PowerShell trên PC để tải tốc độ tối đa vào <b>F:\\ZVE10_Media</b>:</p>'
+'<div class="codebox" id="ps-cmd">'+escHtml(lines.join('\n'))+'</div>'
+'<button class="btn pri" onclick="copyTxt(document.getElementById(\'ps-cmd\').textContent)">Copy lệnh PowerShell</button>';
document.getElementById('tip-mod').className='smod on';
}
function cancelDl(){if(dlAbort){dlAbort.abort();dlAbort=null;}document.getElementById('dlbar').className='dlbar';toast('Đã hủy tải');}
function saveOneToDir(it){
var ctrl=new AbortController();
return (async function(){
try{
var ex=null;try{ex=await dirHandle.getFileHandle(it.name);}catch(e){}
if(ex){var ef=await ex.getFile();if(it.size&&ef.size===it.size){markDld(it);return 'skip';}}
var res=await cameraFetch('/api/file?dl=1&path='+encodeURIComponent(it.path),{signal:ctrl.signal});
if(!res.ok)throw new Error('HTTP '+res.status);
var fh=await dirHandle.getFileHandle(it.name,{create:true});
var wr=await fh.createWritable();await res.body.pipeTo(wr);
markDld(it);toast('Tether đã lưu: '+it.name);return 'ok';
}catch(e){toast('Lỗi lưu Tether: '+it.name);return 'err';}
})();
}
/*__ZVP_ZIP__*/
function safeFilename(name){
  return (name||'').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/[. ]+$/,'')||'file';
}
async function downloadZip(){
  const list=Object.keys(curSel()).map(getItemByPath);
  if(!list.length||dlAbort)return;
  const limit=256*1024*1024;
  if(list.length>65535||list.reduce((n,it)=>n+Number(it.size||0),0)>limit){
    toast('ZIP tối đa 256 MiB. Chia nhỏ hoặc dùng Tải gốc.');return;
  }
  const ctrl=dlAbort=new AbortController(), raw=[];
  let bytes=0;
  el('dlbar').className='dlbar show';
  try{
    for(const it of list){
      el('dl-title').textContent='Gộp ZIP '+(raw.length+1)+'/'+list.length;
      el('dl-cur').textContent=it.name;
      el('dl-stat').textContent=fmtSz(bytes);
      el('dl-fill').style.width=100*raw.length/list.length+'%';
      const r=await cameraFetch('/api/file?path='+encodeURIComponent(it.path),{signal:ctrl.signal,cache:'no-store'});
      const length=Number(r.headers.get('content-length'));
      if(!(length>0)||length+bytes>limit){ctrl.abort();toast('Không rõ dung lượng hoặc quá 256 MiB. Dùng Tải gốc.');return;}
      const data=await r.arrayBuffer();
      if(data.byteLength!==length||(it.size&&data.byteLength!==+it.size))throw new Error('Size mismatch');
      raw.push(data);bytes+=data.byteLength;
    }
    const files=list.map(it=>({name:safeFilename(it.name)}));
    saveBlob(buildZip(files,raw),zipFilename());
    toast('Đã tạo ZIP · '+list.length+' tệp');
  }catch(e){if(!ctrl.signal.aborted)toast('Lỗi tải ZIP. Hãy làm mới danh sách.');}
  finally{if(dlAbort===ctrl){dlAbort=null;el('dlbar').className='dlbar';}}
}
function dlSel(retryList){
var list=retryList||Object.keys(curSel()).map(getItemByPath);if(!list.length)return;
if(dlAbort){toast('Đang tải dở, đợi xong hoặc bấm Hủy');return;}
var bar=document.getElementById('dlbar'),fill=document.getElementById('dl-fill'),ttl=document.getElementById('dl-title'),stt=document.getElementById('dl-stat'),cur=document.getElementById('dl-cur');
bar.className='dlbar show';dlAbort=new AbortController();var sig=dlAbort.signal;
var folder=dirHandle,byDate=el('gp-date').checked,totBytes=0,doneBytes=0,t0=Date.now(),skipped=0,saved=0,direct=0,failed=0;
fill.style.width='0%';stt.textContent='';
list.forEach(function(it){totBytes+=it.size||0;});
(async function(){
for(var i=0;i<list.length;i++){
if(sig.aborted)break;
var it=list[i],key=it.path+'|'+(it.size||0),rdr=null;
ttl.textContent=(folder?'Lưu thư mục ':'Đang tải ')+(i+1)+'/'+list.length;
cur.textContent=it.name+' ('+fmtSz(it.size||0)+')';
if(!folder&&(!it.size||it.size>128*1024*1024)){
const link=document.createElement('a');link.href='/api/file?dl=1&path='+encodeURIComponent(it.path);link.download=it.name;link.click();direct++;continue;
}else if(!folder&&!retryList&&dldMap[key]){skipped++;doneBytes+=it.size||0;continue;}
try{
var res=await cameraFetch('/api/file?dl=1&path='+encodeURIComponent(it.path),{signal:sig});
if(!res.ok)throw new Error('HTTP '+res.status);
var startBytes=doneBytes; rdr=res.body.getReader();
if(folder){
var wr=await galleryPro.writer(folder,it,byDate,sig);
try{
while(true){var ch=await rdr.read();if(ch.done)break;await wr.write(ch.value);doneBytes+=ch.value.byteLength;
var pct=totBytes>0?Math.min(100,Math.round(doneBytes*100/totBytes)):0;
var spd=(doneBytes/1048576)/Math.max(0.1,(Date.now()-t0)/1000);
fill.style.width=pct+'%';stt.textContent=pct+'% · '+spd.toFixed(1)+' MB/s';}
if(sig.aborted||(it.size&&doneBytes-startBytes!==it.size))throw Error('Thiếu dữ liệu');
await wr.close();
}catch(err){await wr.abort().catch(()=>{});throw err;}
}else{
var chunks=[];
while(true){var c2=await rdr.read();if(c2.done)break;chunks.push(c2.value);doneBytes+=c2.value.byteLength;
var p2=totBytes>0?Math.min(100,Math.round(doneBytes*100/totBytes)):0;
var s2=(doneBytes/1048576)/Math.max(0.1,(Date.now()-t0)/1000);
fill.style.width=p2+'%';stt.textContent=p2+'% · '+s2.toFixed(1)+' MB/s';}
if(sig.aborted||doneBytes-startBytes!==it.size)throw Error('Thiếu dữ liệu');
var bu=URL.createObjectURL(new Blob(chunks));
var a=document.createElement('a');a.href=bu;a.download=it.name;document.body.appendChild(a);a.click();document.body.removeChild(a);
setTimeout(function(u){URL.revokeObjectURL(u);},4000,bu);
}
markDld(it);galleryPro.failure(it,false);saved++;
}catch(e){if(rdr)await rdr.cancel().catch(()=>{});if(sig.aborted)break;failed++;galleryPro.failure(it,true);toast('Lỗi tải '+it.name);}
}
if(dlAbort&&dlAbort.signal===sig){dlAbort=null;bar.className='dlbar';}
if(!sig.aborted){toast('Đã lưu: '+saved+(direct?' · Chuyển trình duyệt: '+direct:'')+(skipped?' · Trùng: '+skipped:'')+(failed?' · Lỗi: '+failed:''));if(!sdMode)rerenderGal();}
})();
}
function openModByIdx(idx){
var src=sdMode?fsFiles:viewList;
if(idx<0||idx>=src.length)return;
curIdx=idx;curItem=src[idx];
modZoom=1;panX=0;panY=0;rotDeg=0;
var it=curItem,v='&v='+(it.size||0)+'_'+gen;
document.getElementById('mod-name').textContent=it.name+' ('+fmtSz(it.size||0)+')';
document.getElementById('mod-idx').textContent=(idx+1)+'/'+src.length;
var dl=document.getElementById('mod-dl');dl.href='/api/file?dl=1&path='+encodeURIComponent(it.path);dl.download=it.name;
dl.onclick=function(){markDld(it);};dl.textContent=(it.kind==='mp4')?'Tải video':'Tải ảnh gốc';
var im=document.getElementById('mod-img'),vd=document.getElementById('mod-vid'),vt=document.getElementById('vid-tools');
document.getElementById('mod-zoom').style.display=(it.kind==='mp4')?'none':'inline-flex';
if(it.kind==='mp4'){
im.style.display='none';im.src='';vt.style.display='inline-flex';setHdBadge(document.getElementById('mod-hd'),'','MP4');
vd.style.display='block';vd.poster='/api/thumb?preview=1&path='+encodeURIComponent(it.path)+v;
vd.src='/api/file?path='+encodeURIComponent(it.path);vd.playbackRate=+(document.getElementById('vid-spd').value||1);
}else{
vd.pause();vd.removeAttribute('src');vd.load();vd.style.display='none';vt.style.display='none';
im.style.display='block';
loadHiResImg(im,it,document.getElementById('mod-hd'),null);
}
applyMediaTransform();syncFavButtons();renderSel();
document.getElementById('mod').className='modal on';
renderExifLoading(it);
fetchExif(it).then(function(ex){if(curItem&&curItem.path===it.path)renderExif(it,ex);});
}
function closeMod(){
document.getElementById('mod').className='modal';
var im=document.getElementById('mod-img');im._hrTok=(im._hrTok||0)+1;im.src='';
var vd=document.getElementById('mod-vid');vd.pause();vd.removeAttribute('src');vd.load();vd.style.display='none';
curItem=null;curIdx=-1;
}
function stepMod(d){var src=sdMode?fsFiles:viewList;if(!src.length)return;openModByIdx((curIdx+d+src.length)%src.length);}
function toggleCurFav(){if(curItem)toggleFavPath(curItem.path,null);}
function toggleCurSel(){if(curItem)toggleItemSel(curItem.path,curIdx,null);}
function toggleZoom(){if(!curItem||curItem.kind==='mp4')return;modZoom=(modZoom>1)?1:2.2;if(modZoom===1){panX=0;panY=0;}applyMediaTransform();}
function rotateMedia(){rotDeg=(rotDeg+90)%360;applyMediaTransform();}
function applyMediaTransform(){
var im=document.getElementById('mod-img'),vd=document.getElementById('mod-vid');
document.getElementById('mod-zoom').textContent='Zoom '+(modZoom>1?'2.2x':'1x');
document.getElementById('mod-rot').textContent='Xoay '+rotDeg+'°';
im.classList.toggle('zm',modZoom>1);
im.style.transform='translate('+panX+'px,'+panY+'px) scale('+modZoom+') rotate('+rotDeg+'deg)';
var sc=(rotDeg===90||rotDeg===270)?0.72:1;
vd.style.transform='rotate('+rotDeg+'deg) scale('+sc+')';
}
function setVidSpd(v){document.getElementById('mod-vid').playbackRate=v;}
function snapVideoFrame(){
var vd=document.getElementById('mod-vid');
if(!vd.videoWidth){toast('Chờ video tải frame đầu rồi bấm lại');return;}
var c=document.createElement('canvas'),rot=(rotDeg===90||rotDeg===270);
c.width=rot?vd.videoHeight:vd.videoWidth;c.height=rot?vd.videoWidth:vd.videoHeight;
var ctx=c.getContext('2d');ctx.translate(c.width/2,c.height/2);ctx.rotate(rotDeg*Math.PI/180);
ctx.drawImage(vd,-vd.videoWidth/2,-vd.videoHeight/2);
c.toBlob(function(b){
if(!b){toast('Không chụp được frame');return;}
var u=URL.createObjectURL(b),a=document.createElement('a');
a.href=u;a.download=(curItem?curItem.name.replace(/\.[^.]+$/,''):'frame')+'_cover.png';
document.body.appendChild(a);a.click();document.body.removeChild(a);
setTimeout(function(){URL.revokeObjectURL(u);},3000);toast('Đã tải ảnh bìa PNG!');
},'image/png');
}
(function bindGestures(){
var st=document.getElementById('mstage'),dragging=false,sx=0,sy=0,ox=0,oy=0,tx0=0;
st.addEventListener('mousedown',function(e){if(modZoom<=1||e.target.id!=='mod-img')return;dragging=true;sx=e.clientX;sy=e.clientY;ox=panX;oy=panY;e.preventDefault();});
window.addEventListener('mousemove',function(e){if(dragging){panX=ox+(e.clientX-sx);panY=oy+(e.clientY-sy);applyMediaTransform();}});
window.addEventListener('mouseup',function(){dragging=false;});
st.addEventListener('dblclick',function(e){if(e.target.id==='mod-img')toggleZoom();});
st.addEventListener('touchstart',function(e){if(e.touches.length===1)tx0=e.touches[0].clientX;},{passive:true});
st.addEventListener('touchend',function(e){if(modZoom>1)return;var dx=e.changedTouches[0].clientX-tx0;if(Math.abs(dx)>60)stepMod(dx<0?1:-1);},{passive:true});
var ts=document.getElementById('tstage'),td=false,tsx=0,tsy=0,tox=0,toy=0;
ts.addEventListener('mousedown',function(e){if(tZoom<=1||e.target.id!=='t-img')return;td=true;tsx=e.clientX;tsy=e.clientY;tox=tPanX;toy=tPanY;e.preventDefault();});
window.addEventListener('mousemove',function(e){if(td){tPanX=tox+(e.clientX-tsx);tPanY=toy+(e.clientY-tsy);applyTTransform();}});
window.addEventListener('mouseup',function(){td=false;});
ts.addEventListener('dblclick',function(e){if(e.target.id==='t-img')toggleTZoom();});
window.addEventListener('keydown',function(e){
if(document.getElementById('mod').className.indexOf('on')<0){if(e.key==='Escape'){closeCompare();closeTip();}return;}
if(e.key==='Escape')closeMod();
else if(e.key==='ArrowLeft')stepMod(-1);
else if(e.key==='ArrowRight')stepMod(1);
else if(e.key==='f'||e.key==='F')toggleCurFav();
else if(e.key==='z'||e.key==='Z')toggleZoom();
else if(e.key==='r'||e.key==='R')rotateMedia();
else if(e.key===' '){e.preventDefault();toggleCurSel();}
});
})();
function openCompare(){
var imgs=Object.keys(curSel()).map(getItemByPath).filter(function(it){return it.kind==='jpg'||it.kind==='arw';});
if(imgs.length<2||imgs.length>4){toast('Chọn từ 2 đến 4 ảnh để so sánh');return;}
cmpPair=imgs;
galleryPro.panes(imgs.length);
for(var i=0;i<imgs.length;i++){
var it=cmpPair[i],im=document.getElementById('cmp-img-'+i);
im.classList.remove('zm');
loadHiResImg(im,it,document.getElementById('cmp-hd-'+i),null);
document.getElementById('cmp-meta-'+i).textContent=it.name+' · '+fmtSz(it.size||0);
var dl=document.getElementById('cmp-dl-'+i);dl.href='/api/file?dl=1&path='+encodeURIComponent(it.path);dl.download=it.name;
document.getElementById('cmp-fav-'+i).style.color=favs[it.path]?'var(--gd)':'var(--fg)';
}
document.getElementById('cmp-mod').className='modal on';
}
function closeCompare(){document.getElementById('cmp-mod').className='modal';}
function cmpFav(i){if(!cmpPair[i])return;toggleFavPath(cmpPair[i].path,null);document.getElementById('cmp-fav-'+i).style.color=favs[cmpPair[i].path]?'var(--gd)':'var(--fg)';}
function renderExifLoading(it){
document.getElementById('exif-body').innerHTML='<div class="exrow"><span>File</span><b>'+escHtml(it.name)+'</b></div>'
+'<div class="exrow"><span>Dung lượng</span><b>'+fmtSz(it.size||0)+'</b></div>'
+'<div class="exrow"><span>Ngày</span><b>'+escHtml(it.date||'--')+'</b></div>'
+'<div style="color:var(--sub);margin-top:6px;">Đang đọc EXIF...</div>';
}
function renderExif(it,ex){
var rows=[['File',it.name],['Loại',(it.kind||'').toUpperCase()],['Dung lượng',fmtSz(it.size||0)]];
if(ex){
if(ex.dt)rows.push(['Chụp lúc',ex.dt]);
if(ex.iso)rows.push(['ISO',ex.iso]);
if(ex.exp)rows.push(['Tốc độ',ex.exp]);
if(ex.fnum)rows.push(['Khẩu độ',ex.fnum]);
if(ex.fl)rows.push(['Tiêu cự',ex.fl]);
if(ex.dim)rows.push(['Kích thước',ex.dim]);
if(ex.lens)rows.push(['Ống kính',ex.lens]);
if(ex.model)rows.push(['Máy ảnh',ex.model]);
}else if(it.date){rows.push(['Ngày',it.date]);}
rows.push(['Đường dẫn',it.path]);
document.getElementById('exif-body').innerHTML=rows.map(function(r){return '<div class="exrow"><span>'+escHtml(r[0])+'</span><b>'+escHtml(r[1])+'</b></div>';}).join('');
}
function fetchExif(it){
if(exifCache[it.path]!==undefined)return Promise.resolve(exifCache[it.path]);
if(it.kind!=='jpg'&&it.kind!=='arw'){exifCache[it.path]=null;return Promise.resolve(null);}
return cameraFetch('/api/file?path='+encodeURIComponent(it.path),{headers:{Range:'bytes=0-65535'}})
.then(function(r){return r.arrayBuffer();})
.then(function(ab){var ex=parseExif(ab);exifCache[it.path]=ex;return ex;})
.catch(function(){exifCache[it.path]=null;return null;});
}
function parseExif(ab){
try{
var dv=new DataView(ab),len=dv.byteLength,tiff=-1;
if(len<16)return null;
if(dv.getUint16(0,false)===0xFFD8){
var p=2;
while(p+4<len){
if(dv.getUint8(p)!==0xFF)break;
var mk=dv.getUint8(p+1);p+=2;
if(mk===0xDA||mk===0xD9)break;
var seg=dv.getUint16(p,false);if(seg<2||p+seg>len)break;
if(mk===0xE1&&dv.getUint32(p+2,false)===0x45786966){tiff=p+8;break;}
p+=seg;
}
}else if((dv.getUint16(0,false)===0x4949&&dv.getUint16(2,true)===42)||(dv.getUint16(0,false)===0x4D4D&&dv.getUint16(2,false)===42)){tiff=0;}
if(tiff<0||tiff+8>len)return null;
var le=dv.getUint16(tiff,false)===0x4949;
function u16(o){return dv.getUint16(tiff+o,le);}
function u32(o){return dv.getUint32(tiff+o,le);}
function strAt(o,n){var s='';for(var i=0;i<n&&(tiff+o+i)<len;i++){var c=dv.getUint8(tiff+o+i);if(!c)break;s+=String.fromCharCode(c);}return s.trim();}
function readIfd(ifdOff,out){
if(!ifdOff||tiff+ifdOff+2>len)return 0;
var cnt=u16(ifdOff),exifPtr=0;
for(var i=0;i<cnt;i++){
var e=ifdOff+2+i*12;if(tiff+e+12>len)break;
var tag=u16(e),tp=u16(e+2),c=u32(e+4),vo=e+8;
if(tag===0x8769)exifPtr=u32(vo);
else if(tag===0x0110)out.model=strAt(c>4?u32(vo):vo,c);
else if(tag===0xA434)out.lens=strAt(c>4?u32(vo):vo,c);
else if(tag===0x0132||tag===0x9003)out.dt=strAt(c>4?u32(vo):vo,c);
else if(tag===0x8827)out.iso='ISO '+u16(vo);
else if(tag===0x829A&&tp===5){var r0=u32(vo);if(tiff+r0+8<=len){var nu=u32(r0),de=u32(r0+4);if(nu&&de)out.exp=(nu<de)?('1/'+Math.round(de/nu)+' s'):((nu/de).toFixed(1)+' s');}}
else if(tag===0x829D&&tp===5){var r1=u32(vo);if(tiff+r1+8<=len){var n1=u32(r1),d1=u32(r1+4);if(d1)out.fnum='f/'+(n1/d1).toFixed(1).replace(/\.0$/,'');}}
else if(tag===0x920A&&tp===5){var r2=u32(vo);if(tiff+r2+8<=len){var n2=u32(r2),d2=u32(r2+4);if(d2)out.fl=Math.round(n2/d2)+' mm';}}
else if(tag===0xA002)out.w=(tp===3)?u16(vo):u32(vo);
else if(tag===0xA003)out.h=(tp===3)?u16(vo):u32(vo);
}
return exifPtr;
}
var out={},ep=readIfd(u32(4),out);
if(ep)readIfd(ep,out);
if(out.w&&out.h)out.dim=out.w+'×'+out.h;
return out;
}catch(e){return null;}
}
function pushSel(){
var ks=Object.keys(curSel());if(!ks.length)return;
cameraFetch('/api/ftp_push',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({paths:ks})})
.then(function(r){return r.json();}).then(function(res){if(!res.ok){toast(res.err||'Thiếu FTP URL');return;}toast('Đã xếp hàng '+res.queued+' tệp');clearSel();});
}
function pushPending(){
cameraFetch('/api/ftp_push',{method:'POST',body:'{}'}).then(function(r){return r.json();})
.then(function(res){if(!res.ok){toast(res.err||'Thiếu FTP URL');return;}toast('Đã xếp hàng '+res.queued+' tệp');pollFtp();});
}
function pollFtp(){
cameraFetch('/api/ftp_status').then(function(r){return r.json();}).then(function(s){
var el=document.getElementById('ftp-st');
if(el){var sp=(s.kbps>0)?(' · '+s.kbps+'KB/s'):'';el.textContent='FTP: '+(s.status||'Ready')+' | OK:'+s.sent_ok+' Q:'+s.queued+(s.uploading?' ('+s.pct+'%)':'')+sp;}
if(!ftpTmr)ftpTmr=setInterval(function(){if(curTab===1)pollFtp();},1800);
});
}
function fillMyIp(){
cameraFetch('/api/myip').then(function(r){return r.json();}).then(function(d){
if(!d.ok||!d.ip){toast('Không đọc được IP');return;}
document.getElementById('ftp_url').value='ftp://'+d.ip+':2121';toast('IP: '+d.ip);
});
}
const passKeys=['ap_pass','sta_pass','ftp_pass'];
const textKeys=['ap_ssid','sta_ssid','ftp_url','ftp_user','ftp_remote_dir'];
const switches=['ftp_enabled','ftp_auto_push','ftp_include_raw','auto_start'];
let cfgReady=false;
function togglePass(id,btn){
  const inp=el(id);if(!inp)return;
  const show=inp.type==='password';inp.type=show?'text':'password';
  if(btn)btn.textContent=show?'Ẩn':'Hiện';
}
async function loadCfg(){
  cfgReady=false;
  cameraFetch('/api/status',{cache:'no-store'}).then(r=>r.json()).then(d=>{
    const pinMode=el('http_pin').value?'PIN cố định':'PIN ngẫu nhiên';
    el('share-state').textContent=location.protocol.slice(0,-1).toUpperCase()+' · '+(d.ssid||'Wi-Fi')+' · '+(d.media_total||0)+' tệp · '+pinMode;
  }).catch(()=>{});
  try{
    const c=await (await cameraFetch('/api/config',{cache:'no-store'})).json();
    if(c.wifi_mode===undefined)throw new Error('config');
    for(const k of textKeys.concat(['wifi_mode','ap_channel','http_pin']))el(k).value=c[k]??'';
    for(const k of switches)el(k).checked=!!c[k];
    for(const k of passKeys){el(k).value='';el(k).placeholder=c[k+'_set']?'Đã lưu · để trống để giữ nguyên':'';}
    cameraFetch('/api/status',{cache:'no-store'}).then(r=>r.json()).then(d=>{
      const pinMode=c.http_pin?'PIN cố định':'PIN ngẫu nhiên';
      el('share-state').textContent=location.protocol.slice(0,-1).toUpperCase()+' · '+(d.ssid||'Wi-Fi')+' · '+(d.media_total||0)+' tệp · '+pinMode;
    }).catch(()=>{});
    cfgReady=true;
  }catch(e){toast('Không đọc được cấu hình');}
}
async function saveCfg(apply){
  if(!cfgReady){toast('Chưa đọc được cấu hình');return;}
  const o={wifi_mode:+el('wifi_mode').value,ap_channel:+el('ap_channel').value,http_pin:el('http_pin').value.trim()};
  for(const k of textKeys)o[k]=el(k).value;
  for(const k of switches)o[k]=+el(k).checked;
  for(const k of passKeys)if(el(k).value)o[k]=el(k).value;
  if(o.http_pin&&!/^[0-9]{6}$/.test(o.http_pin)){toast(window.ZVP_I18N['toast.pinInvalid']);return;}
  if(o.ap_pass&&o.ap_pass.length<8){toast(window.ZVP_I18N['toast.apPassShort']);return;}
  if(apply&&!confirm('Lưu và khởi động lại Wi-Fi? Kết nối hiện tại sẽ ngắt.'))return;
  cfgReady=false;
  try{
    const r=await cameraFetch('/api/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)});
    if(!(await r.json()).ok)throw new Error('config');
    for(const k of passKeys)el(k).value='';
    if(!apply){toast('Đã lưu cấu hình');await loadCfg();return;}
    toast('Đang khởi động lại Wi-Fi...');cameraFetch('/api/apply_wifi',{method:'POST'}).catch(()=>{});
  }catch(e){cfgReady=true;toast('Lỗi lưu cấu hình');}
}
cameraFetch('/api/remote/status',{cache:'no-store'}).then(function(r){return r.json();}).then(function(d){if(d&&d.ok)setAccent(d.theme||0);}).catch(function(){});
loadMore();
