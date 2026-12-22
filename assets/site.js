(function(){
  var b=document.querySelector('.menu-btn'),n=document.getElementById('nav');
  if(b&&n){b.addEventListener('click',function(){var o=n.classList.toggle('open');b.setAttribute('aria-expanded',o)})}
  document.querySelectorAll('a[aria-disabled=true]').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault()})});

  var PRIV_KEY='wg.privacy';
  var PIPE_DELETE='https://pipe.whiteglovegames.com/v1/capture/delete';
  // DEC-180: the Staged site deletes capture data on the isolated staging pipeline
  if(location.hostname==='staging.whiteglovegames.com')PIPE_DELETE='https://staging-pipe.whiteglovegames.com/v1/capture/delete';
  function isGpc(){try{return navigator.globalPrivacyControl===true}catch(_){return false}}
  function readPriv(){
    var d={v:1,moveCapture:false,crashReports:false,acknowledged:false,updatedAt:0};
    try{
      var raw=localStorage.getItem(PRIV_KEY);
      if(raw){
        var p=JSON.parse(raw);
        if(p&&typeof p==='object'){
          d.moveCapture=p.moveCapture===true;
          d.crashReports=p.crashReports===true;
          d.acknowledged=p.acknowledged===true;
          if(p.capturePromptAnswered===true)d.capturePromptAnswered=true;
          if(p.age13PlusConfirmed===true)d.age13PlusConfirmed=true;
          d.updatedAt=typeof p.updatedAt==='number'?p.updatedAt:0;
        }
      }
    }catch(_){}
    if(isGpc()){d.moveCapture=false;d.crashReports=false}
    return d;
  }
  function wipeCapKeys(){
    try{
      var rm=[];
      for(var i=0;i<localStorage.length;i++){
        var k=localStorage.key(i);
        if(k&&k.indexOf('wg.cap.')===0)rm.push(k);
      }
      rm.forEach(function(k){try{localStorage.removeItem(k)}catch(_){}});
    }catch(_){}
  }
  function writePriv(p){
    var gpc=isGpc();
    var out={
      v:1,
      moveCapture:gpc?false:!!p.moveCapture,
      crashReports:gpc?false:!!p.crashReports,
      acknowledged:true,
      updatedAt:Date.now()
    };
    if(p.capturePromptAnswered)out.capturePromptAnswered=true;
    if(p.age13PlusConfirmed)out.age13PlusConfirmed=true;
    try{localStorage.setItem(PRIV_KEY,JSON.stringify(out))}catch(_){}
    if(!out.moveCapture)wipeCapKeys();
    return out;
  }
  function deleteCaptureData(statusEl){
    var cid=null;
    try{cid=localStorage.getItem('wg.cap.cid')}catch(_){}
    var done=function(msg){wipeCapKeys();if(statusEl)statusEl.textContent=msg};
    if(!cid||!/^[A-Za-z0-9_-]{22}$/.test(cid)){done('No capture ID stored on this browser. Local keys cleared.');return}
    if(statusEl)statusEl.textContent='Deleting…';
    fetch(PIPE_DELETE,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cid:cid})})
      .then(function(r){return r.ok?r.json():Promise.reject(r.status)})
      .then(function(j){done('Deleted '+(j&&typeof j.matches==='number'?j.matches:0)+' stored match(es) and cleared local capture keys.')})
      .catch(function(){done('Cleared local capture keys. Server deletion could not be reached right now; try again later or email privacy@whiteglovegames.com.')});
  }

  var modal=null;
  function openModal(){
    if(!modal){
      modal=document.createElement('div');
      modal.className='wg-priv-backdrop';
      modal.setAttribute('role','dialog');
      modal.setAttribute('aria-modal','true');
      modal.setAttribute('aria-labelledby','wg-priv-title');
      modal.innerHTML=
        '<div class="wg-priv-card">'+
          '<div class="wg-priv-head"><h2 id="wg-priv-title">Privacy Settings</h2><button type="button" class="wg-priv-x" aria-label="Close">×</button></div>'+
          '<p class="wg-priv-note">All optional telemetry is <strong>OFF by default</strong>. Necessary local saves (table settings, rejoin tokens, audio) stay in your browser.</p>'+
          '<p class="wg-priv-gpc" hidden>Global Privacy Control (GPC) is active in your browser — optional telemetry is automatically forced OFF.</p>'+
          '<label class="wg-priv-row"><input type="checkbox" id="wg-priv-cap"><span><strong>Anonymous move capture</strong><small>Help tune computer players by sharing anonymous moves from human-only games (13+ only).</small></span></label>'+
          '<label class="wg-priv-row"><input type="checkbox" id="wg-priv-crash"><span><strong>Crash &amp; load reports</strong><small>Send shortened diagnostic reports if /table/ fails to load or crashes.</small></span></label>'+
          '<div class="wg-priv-actions">'+
            '<button type="button" class="wg-priv-del">Delete My Capture Data</button>'+
            '<a class="wg-priv-pol" href="/privacy/">Privacy Policy</a>'+
            '<button type="button" class="wg-priv-save">Save</button>'+
          '</div>'+
          '<p class="wg-priv-status" aria-live="polite"></p>'+
        '</div>';
      document.body.appendChild(modal);
      modal.addEventListener('click',function(e){if(e.target===modal)closeModal()});
      modal.querySelector('.wg-priv-x').addEventListener('click',closeModal);
      modal.querySelector('.wg-priv-del').addEventListener('click',function(){deleteCaptureData(modal.querySelector('.wg-priv-status'))});
      modal.querySelector('.wg-priv-save').addEventListener('click',function(){
        var cur=readPriv();
        cur.moveCapture=modal.querySelector('#wg-priv-cap').checked;
        cur.crashReports=modal.querySelector('#wg-priv-crash').checked;
        writePriv(cur);
        closeModal();
      });
      document.addEventListener('keydown',function(e){if(e.key==='Escape'&&modal&&!modal.hidden)closeModal()});
    }
    var p=readPriv(),gpc=isGpc();
    var cap=modal.querySelector('#wg-priv-cap'),cr=modal.querySelector('#wg-priv-crash'),gEl=modal.querySelector('.wg-priv-gpc');
    cap.checked=!gpc&&p.moveCapture; cap.disabled=gpc;
    cr.checked=!gpc&&p.crashReports; cr.disabled=gpc;
    gEl.hidden=!gpc;
    modal.querySelector('.wg-priv-status').textContent='';
    modal.hidden=false;
  }
  function closeModal(){if(modal)modal.hidden=true}

  // Inject permanent Privacy button into site footer
  var footerLinks=document.querySelector('footer .wrap p:last-of-type');
  if(footerLinks&&!footerLinks.querySelector('[data-wg-privacy-open]')){
    footerLinks.appendChild(document.createTextNode(' · '));
    var btn=document.createElement('button');
    btn.type='button';
    btn.className='wg-footer-priv';
    btn.setAttribute('data-wg-privacy-open','');
    btn.textContent='Privacy';
    footerLinks.appendChild(btn);
  }
  document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest?e.target.closest('[data-wg-privacy-open]'):null;
    if(t){e.preventDefault();openModal()}
  });
})();
