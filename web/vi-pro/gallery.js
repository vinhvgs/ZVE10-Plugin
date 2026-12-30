;const galleryPro = (() => {
  const storage = 'zvp_gallery_marks_v2';
  const marks = new Map(Object.entries(loadMap(storage)));
  const scanned = new Map(), failures = new Map();
  const key = it => JSON.stringify([it.path,it.size,it.date,it.time]);
  const stars = ['0 ★','1 ★','2 ★','3 ★','4 ★','5 ★'];
  const colors = ['Nhãn','Đỏ','Vàng','Lục','Lam','Tím'];
  const fields = ['gp-rating','gp-color','gp-iso','gp-lens'].map(el);
  function options(select, labels, title) {
    if(title) select.add(new Option(title,''));
    labels.forEach((label,i) => select.add(new Option(label,String(i))));
  }
  options(fields[0], stars, 'Mọi mức sao');
  options(fields[1], ['Không nhãn',...colors.slice(1)], 'Mọi màu');
  function mark(it) {
    const m = marks.get(key(it));
    return Array.isArray(m) && stars[m[0]] && colors[m[1]] ? m : [0,0];
  }
  function editor(it) {
    const row = document.createElement('div');
    row.className = 'gp-edit';
    row.onclick = e => e.stopPropagation();
    const values = mark(it);
    [stars,colors].forEach((labels,i) => {
      const s = document.createElement('select');
      s.className = i ? 'gp-label' : 'gp-stars';
      s.setAttribute('aria-label',(i?'Nhãn màu ':'Số sao ')+it.name);
      options(s,labels);
      s.value = s.dataset.level = String(values[i]);
      s.onchange = () => {
        const next = mark(it).slice();
        next[i] = Number(s.value);
        if(next[0] || next[1]) marks.set(key(it),next); else marks.delete(key(it));
        try { localStorage.setItem(storage,JSON.stringify(Object.fromEntries(marks))); }
        catch { toast('Không thể lưu lâu dài. Chỉ giữ trong phiên này.'); }
        s.dataset.level = s.value;
        if(fields[i].value || ['rating','label'].includes(el('sort-sel').value)) applyFilters();
      };
      row.appendChild(s);
    });
    return row;
  }
  function filter() {
    const [rating,color,iso,lens] = fields.map(s => s.value);
    el('gp-active').textContent = fields.filter(s => s.value).map(s => s.selectedOptions[0].text).join(' · ');
    return it => {
      const [r,c] = mark(it), ex = scanned.get(key(it));
      return (!rating || r===Number(rating)) && (!color || c===Number(color)) &&
        (!iso || ex?.iso===iso) && (!lens || ex?.lens===lens);
    };
  }
  function sort(list,mode) {
    const rank = it => mode==='rating' ? -mark(it)[0] : mark(it)[1] || 6;
    list.sort((a,b) => rank(a)-rank(b) || a.name.localeCompare(b.name));
  }
  function reset() { fields.forEach(s => s.value=''); applyFilters(); }

  // Never buffer an entire original if the server ignores Range.
  async function readPrefix(it,signal) {
    const res = await cameraFetch('/api/file?path='+encodeURIComponent(it.path),{
      headers:{Range:'bytes=0-65535'},signal
    });
    const reader = res.body.getReader(), bytes = new Uint8Array(65536);
    let n = 0;
    try {
      if(res.status!==206 && !(Number(res.headers.get('Content-Length'))>0 && Number(res.headers.get('Content-Length'))<=bytes.length)) throw Error('Range');
      while(n<bytes.length){
        const {done,value} = await reader.read();
        if(done) break;
        const part = value.subarray(0,bytes.length-n);
        bytes.set(part,n); n+=part.length;
      }
      return parseExif(bytes.buffer.slice(0,n));
    } finally { await reader.cancel().catch(()=>{}); }
  }
  let scanning = null;
  async function scan() {
    if(scanning){ scanning.abort(); return; }
    const list = viewList.filter(it => ['jpg','arw'].includes(it.kind) && !scanned.has(key(it))).slice(0,24);
    const btn = el('gp-scan'), status = el('gp-status'), title = btn.textContent;
    if(!list.length){status.textContent='Không còn ảnh mới trong kết quả này.';return;}
    scanning = new AbortController();
    const timer = setTimeout(()=>scanning.abort(),30000);
    btn.textContent = 'Dừng quét';
    let count=0, errors=0, found=0;

    try {
      for(const it of list){
        if(scanning.signal.aborted) break;
        status.textContent = `Quét ${++count}/${list.length}`;
        try {
          const ex = await readPrefix(it,scanning.signal);
          scanned.set(key(it),ex);
          if(ex?.iso || ex?.lens) found++;
          [ex?.iso,ex?.lens].forEach((v,i) => {
            const s = fields[2+i];
            if(v && !Array.from(s.options).some(o=>o.value===v)) s.add(new Option(v,v));
          });
        } catch { if(!scanning.signal.aborted){errors++;} }
      }
      status.textContent = (scanning.signal.aborted?'Đã dừng · ':'')+`${found}/${count} có ISO hoặc ống kính · ${errors} lỗi`;
      applyFilters();
    } finally { clearTimeout(timer); scanning=null; btn.textContent=title; }
  }
  function panes(n) {
    const grid = el('cmp-mod').querySelector('.cmp-grid');
    el('gp-title').textContent = `So sánh ${n} ảnh HD · Chạm để phóng 2.2×`;
    grid.classList.toggle('gp-many',n>2);
    while(grid.children.length>n) grid.lastElementChild.remove();
    while(grid.children.length<n){
      const i = grid.children.length, pane = grid.firstElementChild.cloneNode(true);
      pane.querySelectorAll('[id]').forEach(node => node.id=node.id.replace(/-0$/,'-'+i));
      pane.querySelector('button').onclick = () => cmpFav(i);
      grid.appendChild(pane);
    }
  }
  async function writer(root,it,byDate,signal) {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(it.date) ? it.date : 'Khac';
    const dir = byDate ? await root.getDirectoryHandle(day,{create:true}) : root;
    const name = it.name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/[. ]+$/,'') || 'media';
    const dot = name.lastIndexOf('.'), base = dot>0 ? name.slice(0,dot) : name, ext=name.slice(base.length);
    // Equal lengths do not prove equal content. Never open a known existing file for writing.
    for(let i=0;i<1000;i++){
      if(signal.aborted) throw Error('Đã hủy');
      const candidate = i ? `${base} (${i})${ext}` : name;
      try { await dir.getFileHandle(candidate); continue; }
      catch(e){ if(e.name==='TypeMismatchError') continue; if(e.name!=='NotFoundError') throw e; }
      const handle = await dir.getFileHandle(candidate,{create:true});
      const stream = await handle.createWritable({mode:'exclusive'});
      try {
        if(!(await handle.getFile()).size && !signal.aborted) return stream;
      } catch(err) { await stream.abort(); throw err; }
      await stream.abort();
    }
    throw Error('Quá nhiều tên trùng');
  }
  function failure(it,failed) {
    if(failed) failures.set(key(it),it); else failures.delete(key(it));
    const btn = el('gp-retry');
    btn.hidden = !failures.size;
    btn.textContent = `Thử lại (${failures.size})`;
  }
  function retry() { if(failures.size) dlSel(Array.from(failures.values())); }
  return {editor,filter,sort,reset,scan,panes,writer,failure,retry};
})();
