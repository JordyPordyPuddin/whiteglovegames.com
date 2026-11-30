(function(){
  var K='wg-review-checkin',gate=document.getElementById('checkin'),page=document.getElementById('review'),f=document.getElementById('checkin-form'),inp=document.getElementById('checkin-word'),msg=document.getElementById('checkin-msg');
  function show(){gate.hidden=true;page.hidden=false;}
  var ok=false;try{ok=sessionStorage.getItem(K)==='1'}catch(e){}
  if(ok){show();return}
  f.addEventListener('submit',function(e){
    e.preventDefault();
    if(inp.value.trim()==='ID'){try{sessionStorage.setItem(K,'1')}catch(e){}show();window.scrollTo(0,0);}
    else{msg.textContent='Try again.';inp.select();}
  });
})();
