/* The camera owns every setting. A queue receipt never substitutes for a readback. */
const studioTab=(()=>{
  const text=(id,v)=>{el(id).textContent=v;};
  const badge=(id,v,good)=>{text(id,v);el(id).dataset.good=String(good);};
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const id=()=>1+crypto.getRandomValues(new Uint32Array(1))[0]%2147483646;
  const owner=id();
  async function api(path,body){
    const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),4200);
    try{
      const options={cache:'no-store',signal:ctl.signal};
      if(body)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      const d=await (await cameraFetch('/api/remote/'+path,options)).json();
      if(!d.ok)throw Error('Máy bận hoặc thông số đã thay đổi. Đọc lại trước khi thử.');
      return d;
    }catch(e){throw Error(e.name==='AbortError'||e instanceof TypeError?'Mất kết nối máy ảnh':e.message);}
    finally{clearTimeout(timeout);}
  }
  async function ack(path,cmd,payload={},query=''){
    const seq=id();
    await api(path,{cmd,seq,...payload});
    for(const ms of [140,220,350,480,720]){
      await wait(ms);
      const d=await api(path+query);
      if(d.last!==seq)continue;
      if(d.rc!==0)throw Error(d.rc===-34?'Ống kính đã tới giới hạn.':'Máy từ chối thao tác ('+d.rc+'). Kiểm tra trạng thái máy.');
      return d;
    }
    throw Error('Máy chưa xác nhận. Đọc lại trước khi thử.');
  }
  const names=['Cường độ','Tương phản','Vùng sáng','Vùng tối','Độ phai','Bão hòa','Độ nét','Hạt phim','Làm mềm','Xanh lam / Hổ phách','Xanh lục / Đỏ tím','Tông vùng tối','Tông vùng sáng'];
  const groups=[['Ánh sáng & màu',[0,1,2,3,4,5]],['Chi tiết & sắc độ',[6,7,8,9,10,11,12]]];
  const valueLabel=(n,x)=>n===0?x*10+'%':x>0?'+'+x:String(x);
  const query='?owner='+owner;
  let state=null,sending=false,syncing=false,offline=false,changing=false,epoch=0,hold=0,lastKeep=0;
  const pending=new Map();
  function buttons(){
    const locked=!state||offline||state.blocked||(state.editing&&!state.mine);
    const busy=sending||pending.size>0||changing;
    for(const name of ['save','cancel'])el('cs-'+name).disabled=busy||!state?.mine||offline;
    el('cs-reset').disabled=busy||locked||!state?.slot;
    el('cs-lut').disabled=busy||locked||state?.editing||!el('cs-lut').options.length;
    el('cs-refresh').disabled=busy;
    for(const r of el('cs-sliders').querySelectorAll('input'))r.disabled=locked||changing||(sending&&sending!=='preview');
  }
  function drawColor(d){
    const rebuild=state?.key!==d.key||state?.slot!==d.slot||!el('cs-sliders').children.length;
    state=d;offline=false;
    if(rebuild){
      el('cs-sliders').replaceChildren();
      for(const [title,ids] of groups){
        const box=document.createElement('div'),heading=document.createElement('h3');box.className='card';heading.textContent=title;box.append(heading);
        for(const n of ids){
          const p=d.params.find(x=>x.id===n);if(!p)continue;
          const label=document.createElement('label'),r=document.createElement('input'),out=document.createElement('output');
          label.htmlFor=r.id='cs-p'+n;out.id='cs-o'+n;label.append(names[n],out);
          Object.assign(r,{type:'range',min:p.min,max:p.max,step:1,value:p.value});
          r.oninput=()=>{
            out.textContent=valueLabel(n,+r.value);pending.set(n,+r.value);buttons();
            clearTimeout(hold);hold=setTimeout(flush,170);
          };
          box.append(label,r);
        }
        if(box.children.length>1)el('cs-sliders').append(box);
      }
    }
    for(const p of d.params){
      const r=el('cs-p'+p.id);if(!r||pending.has(p.id))continue;
      r.value=p.value;text('cs-o'+p.id,valueLabel(p.id,p.value));
    }
    el('cs-lut').value=String(d.slot);
    badge('cs-state',d.blocked?'Máy bận':d.editing?(d.mine?'Đang xem thử':'Phiên khác đang chỉnh'):d.slot?'Đã đồng bộ':'Màu gốc',!d.blocked&&(!d.editing||d.mine));
    text('cs-info',d.blocked?'Đóng menu hoặc ngăn LUT trên máy để chỉnh.':d.editing&&!d.mine?'Chờ thiết bị kia lưu hoặc hoàn tác.':d.slot?'#'+d.slot+' · '+d.name+' — xem màu trực tiếp trên màn hình máy ảnh.':'Chọn một LUT để bắt đầu. LUT #0 là màu gốc.');
    buttons();
  }
  function colorError(e){offline=true;pending.clear();badge('cs-state','Chưa đồng bộ',false);text('cs-info',e.message);buttons();}
  async function refreshColor(full=false){
    if(syncing||sending||changing||pending.size)return;
    syncing=true;const stamp=epoch;
    try{
      if(full){
        const d=await api('luts');
        if(stamp!==epoch)return;
        el('cs-lut').replaceChildren(...d.items.map(i=>new Option((i.fav?'★ ':'')+i.id+' · '+i.name,i.id)));
      }
      const d=await api('color'+query);
      if(stamp===epoch&&!sending&&!pending.size&&!changing)drawColor(d);
    }catch(e){if(stamp===epoch)colorError(e);}
    finally{syncing=false;}
  }
  async function colorCommand(cmd,param=0,value=0){
    if(sending||!state||!state.slot)return;
    sending=cmd;epoch++;buttons();
    try{
      const d=await ack('color',cmd,{slot:state.slot,key:state.key,owner,param,value},query);
      if(d.key!==state.key||(['save','cancel'].includes(cmd)?d.editing:!d.mine))throw Error('Phiên màu đã thay đổi. Hãy đọc lại.');
      lastKeep=Date.now();drawColor(d);
      if(cmd==='save'||cmd==='cancel')toast(cmd==='save'?'Đã lưu tinh chỉnh LUT':'Đã hoàn tác');
    }catch(e){colorError(e);}
    finally{sending=false;buttons();if(pending.size){clearTimeout(hold);hold=setTimeout(flush,170);}}
  }
  function flush(){
    if(sending||!pending.size)return;
    const [n,v]=pending.entries().next().value;pending.delete(n);colorCommand('preview',n,v);
  }
  for(const cmd of ['reset','save','cancel'])el('cs-'+cmd).onclick=()=>colorCommand(cmd);
  el('cs-refresh').onclick=()=>refreshColor(true);
  el('cs-lut').onchange=async e=>{
    const slot=+e.target.value;epoch++;changing=true;buttons();
    try{
      await api('cmd',{cmd:'lut',val:slot});
      for(const ms of [220,320,500,800]){
        await wait(ms);const d=await api('color'+query);if(d.slot===slot){drawColor(d);return;}
      }
      throw Error('Chưa xác nhận đổi LUT. Đọc lại.');
    }catch(e){colorError(e);}finally{changing=false;buttons();}
  };
  el('lens-controls').append(el('lens-template').content.cloneNode(true));
  let lensData=null,lensBusy=false,lensRead=false;
  function showLens(d){
    lensData=d;
    const fresh=!!d?.fresh,ready=fresh&&d.ready;
    badge('lens-state',!fresh?'Chưa có dữ liệu':d.rec?'Đang REC':ready?'Sẵn sàng':'Máy bận',ready);
    const vals=[];
    if(ready){
      if(d.focal>0)vals.push(d.focal/10+' mm');
      if(d.mode)vals.push(d.mode===1?'MF':d.mode===2?'AF':'Nét · '+d.mode);
      if(d.bar>0)vals.push('Thang nét '+d.bar+'/10');
      if(d.wb)vals.push(d.wb===1?'AWB':d.kelvin>0?d.kelvin+' K':'WB · '+d.wb);
      if(d.awb===1)vals.push('AWB đã khóa');
    }
    text('lens-meta',vals.join(' · ')||'Chưa đọc được thông số ống kính.');
    for(const k of ['near','far'])el('lens-'+k).disabled=lensBusy||!ready||!d.can_step;
    el('lens-awb').disabled=lensBusy||!ready||!d.can_awb;
    text('lens-awb',ready&&d.awb===1?'Mở khóa AWB':'Khóa AWB');
    text('lens-note',!ready?'Chỉ chỉnh khi máy ở chế độ chờ, không quay, không mở menu.':(d.can_step?'Bước nét '+d.step+'/10. ':'Chọn MF trên ống kính điện tử. ')+'Khóa màu yêu cầu WB tự động. ISO, khẩu và tốc độ xem trong EXIF ảnh, không phải thông số trực tiếp.');
  }
  async function readLens(){
    if(lensBusy||lensRead)return;lensRead=true;
    try{const d=await api('lens');if(!lensBusy)showLens(d);}catch{showLens(null);}finally{lensRead=false;}
  }
  async function lensCmd(cmd){
    if(lensBusy)return;
    lensBusy=true;showLens(lensData);text('lens-result','Đang đợi máy ảnh…');
    try{
      await ack('lens',cmd);await wait(740);await api('lens');await wait(220);const d=await api('lens');lensData=d;
      const focus=cmd==='near'||cmd==='far';
      text('lens-result',focus?'Đã gửi một bước. Kiểm tra nét trên màn hình máy.':d.fresh&&d.awb===Number(cmd==='lock')?'Đã xác nhận trạng thái AWB.':'Chưa xác nhận khóa AWB.');
    }catch(e){lensData=null;text('lens-result',e.message);}
    finally{lensBusy=false;showLens(lensData);}
  }
  for(const cmd of ['near','far'])el('lens-'+cmd).onclick=()=>lensCmd(cmd);
  el('lens-awb').onclick=()=>lensCmd(lensData.awb===1?'unlock':'lock');
  let liveBusy=false,lastData=0,history=[],quickAt=0,clock=0,carry=0,audio=null,lastAlarm=0;
  const prefs=loadMap('zvp_live_thresholds');
  for(const name of ['box','batt']){
    const input=el('live-'+name+'-max');
    if(prefs[name]>=25&&prefs[name]<=80)input.value=prefs[name];
    input.onchange=()=>{
      input.value=Math.max(25,Math.min(80,Math.round(+input.value||+input.defaultValue)));
      prefs[name]=+input.value;saveMap('zvp_live_thresholds',prefs);alerts();
    };
  }
  function tickClock(){
    const s=Math.floor((carry+(clock?Date.now()-clock:0))/1000);
    text('live-clock',[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':'));
  }
  el('live-start').onclick=()=>{
    if(clock){carry+=Date.now()-clock;clock=0;}else clock=Date.now();
    text('live-start',clock?'Tạm dừng':'Tiếp tục');tickClock();
  };
  el('live-clear').onclick=()=>{clock=carry=0;tickClock();text('live-start','Bắt đầu');};
  function beep(){
    if(!el('live-sound').checked||!audio||audio.state!=='running')return;
    const osc=audio.createOscillator(),gain=audio.createGain();
    osc.frequency.value=770;gain.gain.value=0.055;osc.connect(gain);gain.connect(audio.destination);
    osc.start();gain.gain.exponentialRampToValueAtTime(0.001,audio.currentTime+.28);osc.stop(audio.currentTime+.3);
  }
  el('live-sound').onchange=async e=>{
    if(!e.target.checked)return;
    try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();await audio.resume();beep();}
    catch{e.target.checked=false;toast('Không thể phát cảnh báo âm thanh');}
  };
  function alerts(lost=false){
    const p=history.at(-1),msg=[];
    if(lost)msg.push('Mất kết nối · Kiểm tra Wi-Fi và nguồn máy ảnh.');
    else if(p){
      if(p.box===null&&p.batt===null)msg.push('Không có dữ liệu nhiệt độ.');
      if(p.box!==null&&p.box>=+el('live-box-max').value)msg.push('Thân máy đạt ngưỡng nhắc.');
      if(p.batt!==null&&p.batt>=+el('live-batt-max').value)msg.push('Pin đạt ngưỡng nhắc.');
      const base=history.find(x=>x.t>=p.t-300000&&x.t<=p.t-290000&&x.box!==null);
      const delta=base&&p.box!==null?p.box-base.box:null;
      text('live-rate',delta===null?'Chưa đủ 5 phút':(delta>0?'+':'')+delta.toFixed(1)+' °C / 5 phút');
      if(delta!==null&&delta>=3)msg.push('Nhiệt thân máy tăng nhanh.');
    }
    const banner=el('live-alert');
    if(msg.length&&(banner.hidden||Date.now()-lastAlarm>=60000)){beep();lastAlarm=Date.now();}
    banner.hidden=!msg.length;banner.textContent=msg.join(' ');
  }
  function chart(){
    const canvas=el('live-chart'),w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ctx=canvas.getContext('2d'),scale=Math.min(2,devicePixelRatio||1);
    canvas.width=w*scale;canvas.height=h*scale;ctx.scale(scale,scale);
    const now=Date.now(),mins=+el('live-range').value,span=mins*60000;
    const data=history.filter(p=>p.t>=now-span),temps=data.flatMap(p=>[p.box,p.batt]).filter(Number.isFinite);
    const lo=Math.floor(Math.min(25,...temps)/5)*5,hi=Math.ceil(Math.max(55,...temps)/5)*5;
    const x=t=>38+(w-49)*(1-(now-t)/span),y=v=>12+(h-39)*(hi-v)/(hi-lo);
    ctx.font='11px sans-serif';ctx.fillStyle='#aeb6c3';ctx.strokeStyle='#303646';
    for(let i=0;i<=4;i++){
      const v=lo+(hi-lo)*i/4;ctx.fillText(+v.toFixed(1)+'°',0,y(v)+4);
      ctx.beginPath();ctx.moveTo(38,y(v));ctx.lineTo(w-10,y(v));ctx.stroke();
    }
    ctx.fillText('−'+mins+' phút',38,h-5);ctx.fillText('Hiện tại',w-48,h-5);
    for(const [k,color] of [['box','#ff9e4d'],['batt','#45ced4']]){
      ctx.strokeStyle=ctx.fillStyle=color;ctx.lineWidth=2;ctx.beginPath();let prev=null;
      for(const p of data){
        if(p[k]===null){prev=null;continue;}
        if(!prev||p.t-prev.t>12000){ctx.moveTo(x(p.t),y(p[k]));ctx.fillRect(x(p.t)-2,y(p[k])-2,4,4);}
        else ctx.lineTo(x(p.t),y(p[k]));prev=p;
      }
      ctx.stroke();
    }
  }
  el('live-range').onchange=chart;window.addEventListener('resize',()=>{if(curTab===4)chart();});
  async function quickLooks(){
    quickAt=Date.now();
    try{
      const d=await api('luts');el('live-quick').replaceChildren();
      for(const it of d.items.filter(it=>it.id===0||it.fav)){
        const b=document.createElement('button');b.className='btn sm';b.textContent=it.id?'★ '+it.name:'Màu gốc';
        b.onclick=async()=>{
          b.disabled=true;
          try{await api('cmd',{cmd:'lut',val:it.id});await wait(450);await readLive();}
          catch(e){toast(e.message);}finally{b.disabled=false;}
        };
        el('live-quick').append(b);
      }
    }catch{el('live-quick').replaceChildren();}
  }
  async function readLive(){
    if(liveBusy)return;liveBusy=true;
    try{
      const d=await api('status'),now=Date.now();lastData=now;
      badge('live-link','Đã kết nối',true);
      const point={t:now};
      for(const k of ['box','batt']){
        const val=d['temp_'+k];point[k]=Number.isFinite(val)&&val!==-1?val/10:null;
        text('live-'+k,point[k]===null?'—':point[k].toFixed(1)+' °C');
      }
      history=history.filter(p=>now-p.t<=3600000).slice(-1799);
      if(history.length&&now-history.at(-1).t<1900)history.pop();history.push(point);
      text('live-profile','Profile · '+(d.profiles?.[d.prof_act]||'Chưa chọn'));
      text('live-look',d.lut_sel?'#'+d.lut_sel+' · '+d.lut_name:'LUT · Màu gốc');
      text('live-rec',d.rec?'● Đang ghi hình':'REC · Chờ');
      alerts();chart();if(now-quickAt>20000)quickLooks();
    }catch{
      badge('live-link','Ngoại tuyến',false);alerts(true);
      for(const k of ['box','batt','rec','rate','profile','look'])text('live-'+k,'—');
      el('live-quick').replaceChildren();quickAt=0;
    }finally{liveBusy=false;}
  }
  let lastLens=0,lastColor=0;
  setInterval(()=>{
    const now=Date.now();
    if(curTab===4)tickClock();
    if((curTab===4||clock)&&now-lastData>=2500)readLive();
    if(document.hidden)return;
    if(curTab===2&&now-lastLens>=2000){lastLens=now;readLens();}
    if(curTab===3&&!sending&&!pending.size&&!changing&&!syncing&&now-lastColor>=2000){
      lastColor=now;
      if(state?.mine&&!offline&&now-lastKeep>10000)colorCommand('keep');else refreshColor();
    }
  },500);
  return n=>{
    if(curTab===3&&n!==3&&(sending||changing||pending.size||state?.mine&&!offline)){
      toast('Hãy lưu hoặc hoàn tác màu trước khi chuyển tab.');return false;
    }
    for(const [key,i] of [['color',3],['live',4]]){
      el('t-'+key).classList.toggle('on',n===i);el('v-'+key).classList.toggle('on',n===i);
    }
    if(n===2){lastLens=Date.now();showLens(null);readLens();}
    if(n===3){lastColor=Date.now();offline=true;buttons();refreshColor(true);}
    if(n===4){quickAt=0;readLive();tickClock();chart();}
    return true;
  };
})();
