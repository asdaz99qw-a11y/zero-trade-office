(function(){
  'use strict';
  var DD={static:'靜態（固定）',trailing_eod:'收盤追蹤（EOD）',trailing_intraday:'盤中追蹤',dynamic:'動態（官網用語）'};
  var CUR={USD:'$',EUR:'€'};
  var state={tab:'cfd',size:'',compare:[],plans:[],fx:null};
  var $=function(id){return document.getElementById(id);};
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function val(s){if(s==null||s===''){return '<span class="tbd">待查</span>';}var t=esc(s);return t.indexOf('待查')>=0?t.replace(/待查/g,'<span class="tbd">待查</span>'):t;}
  function favKey(){return 'zt_propfirm_fav_'+state.tab;}
  function getFav(){try{return JSON.parse(localStorage.getItem(favKey())||'[]');}catch(e){return [];}}
  function setFav(a){try{localStorage.setItem(favKey(),JSON.stringify(a));}catch(e){}}
  function sizeLabel(n){return n>=1000?('$'+(n/1000)+'K'):('$'+n);}
  function priceText(p){if(p.price==null)return '<span class="tbd">待查</span>';var c=CUR[p.currency]||'';var n=Number(p.price);return c+(n%1?n.toFixed(2):n.toLocaleString('en-US'));}
  function cleanUrl(u){try{var x=new URL(u);['ref','aff','affiliate','affiliates','utm_source','utm_medium','utm_campaign','utm_term','utm_content','via','coupon'].forEach(function(k){x.searchParams.delete(k);});return x.toString();}catch(e){return '#';}}
  function host(u){try{return new URL(u).hostname.replace(/^www\./,'');}catch(e){return u;}}
  function tabPlans(){return state.plans.filter(function(p){return p.tab===state.tab&&p.hidden!==true;});}
  function usdPrice(p){if(p.price==null)return null;if(p.currency==='EUR'){return state.fx&&state.fx.rate?Number(p.price)*Number(state.fx.rate):null;}return Number(p.price);}

  function renderSizes(){
    var sizes=[];tabPlans().forEach(function(p){if(sizes.indexOf(p.size)<0)sizes.push(p.size);});
    sizes.sort(function(a,b){return a-b;});
    var h='<button class="chip" type="button" data-size="" aria-pressed="'+(state.size===''?'true':'false')+'">全部</button>';
    sizes.forEach(function(s){h+='<button class="chip" type="button" data-size="'+s+'" aria-pressed="'+(String(state.size)===String(s)?'true':'false')+'">'+sizeLabel(s)+'</button>';});
    $('sizes').innerHTML=h;
  }
  function renderFilterOptions(){
    var firms=[],dds=[];tabPlans().forEach(function(p){if(firms.indexOf(p.firm)<0)firms.push(p.firm);if(dds.indexOf(p.dd_type)<0)dds.push(p.dd_type);});
    firms.sort();
    $('fFirm').innerHTML='<option value="">全部</option>'+firms.map(function(f){return '<option>'+esc(f)+'</option>';}).join('');
    $('fDd').innerHTML='<option value="">全部</option>'+dds.map(function(d){return '<option value="'+esc(d)+'">'+esc(DD[d]||d)+'</option>';}).join('');
    $('fPhases').disabled=state.tab==='futures';
  }
  function filtered(){
    var ph=$('fPhases').value,dd=$('fDd').value,pr=$('fPrice').value,fi=$('fFirm').value,fo=$('fFav').checked,fav=getFav();
    var list=tabPlans().filter(function(p){
      if(state.size!==''&&String(p.size)!==String(state.size))return false;
      if(ph&&state.tab!=='futures'&&String(p.phases)!==ph)return false;
      if(dd&&p.dd_type!==dd)return false;
      if(pr&&(usdPrice(p)==null||usdPrice(p)>Number(pr)))return false;
      if(fi&&p.firm!==fi)return false;
      if(fo&&fav.indexOf(p.id)<0)return false;
      return true;});
    var s=$('fSort').value;
    function num(v,big){return v==null?(big?1e12:-1e12):Number(v);}
    list.sort(function(a,b){
      switch(s){
        case 'price-desc':return num(usdPrice(b),false)-num(usdPrice(a),false);
        case 'split-desc':return num(b.split_pct,false)-num(a.split_pct,false);
        case 'target-asc':return num(a.target_pct,true)-num(b.target_pct,true);
        case 'max-desc':return num(b.max_pct,false)-num(a.max_pct,false);
        case 'firm':return a.firm.localeCompare(b.firm)||a.size-b.size;
        default:return num(usdPrice(a),true)-num(usdPrice(b),true);}
    });
    return list;
  }
  function card(p,fav){
    var isFav=fav.indexOf(p.id)>=0,inCmp=state.compare.indexOf(p.id)>=0;
    var tgt=(p.targets||[]).map(function(t,i){return (p.targets.length>1?('第'+(i+1)+'階段 '):'')+esc(t);}).join('／');
    var srcs=(p.sources||[]).map(function(u){var c=cleanUrl(u);return '<a href="'+esc(c)+'" target="_blank" rel="noopener noreferrer nofollow">'+esc(host(c)+new URL(c).pathname)+'</a>';}).join('<br>');
    var FL={price:'價格',price_note:'價格說明',min_days:'最少交易天數',time_limit:'時間限制',split:'分潤比例',first_payout:'首次出金',payout_freq:'出金頻率',consistency:'一致性規則'};
    var fsrc=Object.keys(p.field_sources||{}).map(function(k){return '<div class="fs"><b>'+esc(FL[k]||k)+'</b>：'+p.field_sources[k].map(function(u){var c=cleanUrl(u);return '<a href="'+esc(c)+'" target="_blank" rel="noopener noreferrer nofollow">'+esc(host(c)+new URL(c).pathname)+'</a>';}).join('、')+'</div>';}).join('');
    var alert=/U\.S\. users only/.test(p.notes||'');
    return '<article class="card'+(inCmp?' sel':'')+'" data-id="'+esc(p.id)+'">'+
      '<div class="c-top"><div><div class="firm">'+esc(p.firm)+'</div><div class="prog">'+esc(p.program)+(p.phases?(' · '+(p.phases===1?'一階段':'兩階段')):'')+'</div></div>'+
      '<button class="fav" type="button" data-fav="'+esc(p.id)+'" aria-pressed="'+isFav+'" aria-label="收藏">'+(isFav?'★':'☆')+'</button></div>'+
      '<div class="price"><span class="size">'+sizeLabel(p.size)+'</span><b>'+priceText(p)+'</b><span class="bill">'+esc(p.billing||'')+'</span>'+(p.currency==='EUR'&&usdPrice(p)!=null?'<span class="approx">≈ US$'+Math.round(usdPrice(p))+'</span>':'')+'</div>'+
      (p.price_note?'<div class="prog">'+val(p.price_note)+'</div>':'')+
      '<div class="sub">風控規則</div><dl>'+
        '<dt>獲利目標</dt><dd>'+(tgt||val(''))+'</dd>'+
        '<dt>每日回撤</dt><dd>'+val(p.daily)+'</dd>'+
        '<dt>最大回撤</dt><dd>'+val(p.maxdd)+'（'+esc(DD[p.dd_type]||'待查')+'）</dd>'+
        '<dt>最少交易天數</dt><dd>'+val(p.min_days)+'</dd>'+
        '<dt>時間限制</dt><dd>'+val(p.time_limit)+'</dd>'+
        '<dt>一致性</dt><dd>'+val(p.consistency)+'</dd></dl>'+
      '<div class="sub">出金條件</div><dl>'+
        '<dt>分潤比例</dt><dd>'+val(p.split)+'</dd>'+
        '<dt>首次出金</dt><dd>'+val(p.first_payout)+'</dd>'+
        '<dt>出金頻率</dt><dd>'+val(p.payout_freq)+'</dd></dl>'+
      (p.data_note?'<div class="note datanote">'+esc(p.data_note)+'</div>':'')+(p.notes?'<div class="note'+(alert?' alert':'')+'">'+esc(p.notes)+'</div>':'')+
      '<div class="src">官網來源（查核日期 '+esc(p.checked_at)+'，台北時間）：<br>'+srcs+(fsrc?'<details class="fsrc"><summary>各欄位來源</summary>'+fsrc+'</details>':'')+'</div>'+
      '<div class="c-actions"><button class="btn cmpbtn" type="button" data-cmp="'+esc(p.id)+'" aria-pressed="'+inCmp+'">'+(inCmp?'✓ 已加入比較':'加入比較')+'</button></div>'+
    '</article>';
  }
  function render(){
    var list=filtered(),fav=getFav();
    $('countLine').textContent='共 '+list.length+' 個方案 · 收藏 '+fav.length+' 個（存在這個瀏覽器）';
    $('cards').innerHTML=list.length?list.map(function(p){return card(p,fav);}).join(''):'<div class="empty">沒有符合條件的方案，試著放寬篩選。</div>';
    renderTray();
  }
  function renderTray(){
    var n=state.compare.length;$('tray').hidden=n===0;
    $('trayText').textContent='已選 '+n+'/4 個方案'+(n<2?'（至少 2 個）':'');
    $('trayGo').disabled=n<2;
  }
  function renderCompare(){
    var ps=state.compare.map(function(id){return state.plans.filter(function(p){return p.id===id;})[0];}).filter(Boolean);
    var rows=[['方案',function(p){return esc(p.program);}],['帳戶規模',function(p){return sizeLabel(p.size);}],['價格',function(p){return priceText(p)+' '+esc(p.billing||'');}],
      ['獲利目標',function(p){return esc((p.targets||[]).join(' → '));}],['每日回撤',function(p){return val(p.daily);}],['最大回撤',function(p){return val(p.maxdd);}],
      ['回撤類型',function(p){return esc(DD[p.dd_type]||'待查');}],['最少交易天數',function(p){return val(p.min_days);}],['時間限制',function(p){return val(p.time_limit);}],
      ['一致性',function(p){return val(p.consistency);}],['分潤比例',function(p){return val(p.split);}],['首次出金',function(p){return val(p.first_payout);}],
      ['出金頻率',function(p){return val(p.payout_freq);}],['查核日期',function(p){return esc(p.checked_at);}]];
    var h='<thead><tr><th scope="col"></th>'+ps.map(function(p){return '<th scope="col">'+esc(p.firm)+'</th>';}).join('')+'</tr></thead><tbody>';
    rows.forEach(function(r){h+='<tr><th scope="row">'+r[0]+'</th>'+ps.map(function(p){return '<td>'+r[1](p)+'</td>';}).join('')+'</tr>';});
    $('cmpTable').innerHTML=h+'</tbody>';$('compareSec').hidden=false;
    $('compareSec').scrollIntoView({behavior:'smooth',block:'start'});
  }
  function switchTab(t){
    state.tab=t;state.size='';state.compare=[];$('compareSec').hidden=true;
    document.querySelectorAll('.tab').forEach(function(b){b.setAttribute('aria-selected',b.dataset.tab===t?'true':'false');});
    $('fPhases').value='';$('fDd').value='';$('fFirm').value='';$('fPrice').value='';
    renderFilterOptions();renderSizes();render();
  }
  function renderFx(){var f=state.fx,t=f&&f.rate?('排序用固定匯率：1 '+f.base+' = '+Number(f.rate).toFixed(4)+' '+f.quote+'（'+f.source_name.replace('（euro foreign exchange reference rates）','')+'，'+f.date+'）'):'匯率資料未載入，外幣價格不參與排序與價格篩選';['fxNote','fxNoteFoot'].forEach(function(id){var e=$(id);if(e){e.textContent=t+(f&&f.source_url?' ':'');if(f&&f.source_url){var a=document.createElement('a');a.href=f.source_url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='來源';e.appendChild(a);}}});}
  document.addEventListener('click',function(e){
    var t=e.target.closest('button');if(!t)return;
    if(t.classList.contains('tab')){switchTab(t.dataset.tab);return;}
    if(t.hasAttribute('data-size')){state.size=t.dataset.size;renderSizes();render();return;}
    if(t.hasAttribute('data-fav')){var f=getFav(),id=t.dataset.fav,i=f.indexOf(id);if(i>=0)f.splice(i,1);else f.push(id);setFav(f);render();return;}
    if(t.hasAttribute('data-cmp')){var c=state.compare,j=c.indexOf(t.dataset.cmp);if(j>=0)c.splice(j,1);else{if(c.length>=4){alert('最多比較 4 個方案');return;}c.push(t.dataset.cmp);}render();if(!$('compareSec').hidden)renderCompare();return;}
    if(t.id==='trayGo'){renderCompare();return;}
    if(t.id==='trayClear'){state.compare=[];$('compareSec').hidden=true;render();return;}
    if(t.id==='cmpClose'){$('compareSec').hidden=true;return;}
  });
  ['fPhases','fDd','fPrice','fFirm','fSort','fFav'].forEach(function(id){$(id).addEventListener('change',render);});
  fetch('./data/firms.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();}).then(function(d){
    state.plans=d.plans||[];state.fx=d.fx||null;renderFx();switchTab('cfd');
  }).catch(function(){$('cards').innerHTML='<div class="empty">資料暫時無法載入，請稍後再試。</div>';});
})();
