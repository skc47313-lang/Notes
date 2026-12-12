(function(){
  var KEY='nb_fab_xy',HIDE='nb_fab_until',WAIT=150000;
  var fab,btn,bar,timer,drag=null;
  function $(i){return document.getElementById(i)}
  function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
  function lsSet(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}
  function topLimit(){var h=$('nbHeader');return (h?h.getBoundingClientRect().bottom:60)+4}
  function place(x,y){
    var w=fab.offsetWidth,hh=fab.offsetHeight;
    x=Math.max(4,Math.min(innerWidth-w-4,x));y=Math.max(topLimit(),Math.min(innerHeight-hh-4,y));
    fab.style.setProperty('left',x+'px','important');fab.style.setProperty('top',y+'px','important');
    fab.style.setProperty('right','auto','important');fab.style.setProperty('bottom','auto','important');
    return [x,y];
  }
  function reset(){['left','top','right','bottom'].forEach(function(p){fab.style.removeProperty(p)});lsSet(KEY,null)}
  function hideFab(){
    fab.style.display='none';lsSet(HIDE,String(Date.now()+WAIT));
    clearTimeout(timer);timer=setTimeout(showFab,WAIT);
  }
  function showFab(){lsSet(HIDE,null);reset();fab.style.display='';fab.style.opacity='0';requestAnimationFrame(function(){fab.style.transition='opacity .5s';fab.style.opacity='1';setTimeout(function(){fab.style.transition=''},600)})}
  function makeBar(){
    bar=document.createElement('div');bar.id='nbFabBin';
    bar.textContent='Drop here to hide the assistant for a few minutes';
    bar.style.cssText='position:fixed;left:0;right:0;bottom:0;height:84px;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(15,23,42,.78);color:#fff;font:600 13px/1.3 Inter,system-ui,sans-serif;text-align:center;padding:0 16px;pointer-events:none';
    document.body.appendChild(bar);
  }
  function inBin(cy){return cy>innerHeight-84}
  function down(e){
    if(e.button&&e.button!==0)return;
    var r=fab.getBoundingClientRect();
    drag={sx:e.clientX,sy:e.clientY,ox:e.clientX-r.left,oy:e.clientY-r.top,moved:false,id:e.pointerId};
    try{btn.setPointerCapture(e.pointerId)}catch(x){}
  }
  function move(e){
    if(!drag||e.pointerId!==drag.id)return;
    if(!drag.moved){if(Math.abs(e.clientX-drag.sx)+Math.abs(e.clientY-drag.sy)<8)return;drag.moved=true;window.__fabMoved=true;fab.style.zIndex='70';bar.style.display='flex'}
    e.preventDefault();
    var x=e.clientX-drag.ox,y=e.clientY-drag.oy;
    fab.style.setProperty('left',x+'px','important');fab.style.setProperty('top',y+'px','important');
    fab.style.setProperty('right','auto','important');fab.style.setProperty('bottom','auto','important');
    var cy=y+fab.offsetHeight/2;bar.style.background=inBin(cy)?'rgba(220,38,38,.88)':'rgba(15,23,42,.78)';
  }
  function up(e){
    if(!drag||e.pointerId!==drag.id)return;
    var d=drag;drag=null;try{btn.releasePointerCapture(e.pointerId)}catch(x){}
    bar.style.display='none';fab.style.zIndex='';
    if(!d.moved)return;
    setTimeout(function(){window.__fabMoved=false},80);
    var r=fab.getBoundingClientRect(),cy=r.top+r.height/2;
    if(inBin(cy)){hideFab();return}
    var p=place(r.left,r.top);lsSet(KEY,p[0]+','+p[1]);
  }
  function init(){
    fab=$('aiFab');btn=$('aiFabBtn');if(!fab||!btn)return;
    btn.style.touchAction='none';btn.style.cursor='grab';
    makeBar();
    btn.addEventListener('pointerdown',down);btn.addEventListener('pointermove',move,{passive:false});
    btn.addEventListener('pointerup',up);btn.addEventListener('pointercancel',up);
    var until=+lsGet(HIDE)||0;
    if(until>Date.now()){fab.style.display='none';clearTimeout(timer);timer=setTimeout(showFab,until-Date.now())}
    else{lsSet(HIDE,null);var restore=function(){if(drag)return;var s=(lsGet(KEY)||'').split(',');if(s.length===2&&!isNaN(+s[0])&&!isNaN(+s[1]))place(+s[0],+s[1])};restore();setTimeout(restore,1500);setTimeout(restore,4000)}
    addEventListener('resize',function(){var r=fab.getBoundingClientRect();if(fab.style.left)place(r.left,r.top)});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
