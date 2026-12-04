const panes=Array.from(document.querySelectorAll('.comparepane')),extent=document.querySelector('#extent');
for(const pane of panes){
  const selector=pane.querySelector('select'),map=pane.querySelector('svg');
  selector.onchange=()=>map.querySelector('image').setAttribute('href','geo/'+selector.value+'.svg');
  map.onpointerleave=()=>document.querySelectorAll('.cross').forEach(el=>el.setAttribute('visibility','hidden'));
}
const maps=panes.map(p=>p.querySelector('svg'));
let width=1000,left=0,topEdge=0;
function view(x,y,w,manual=true){
  width=Math.max(75,Math.min(1000,w));
  left=Math.max(0,Math.min(1000-width,x));topEdge=Math.max(0,Math.min(720-width*.72,y));
  for(const map of maps){
    map.setAttribute('viewBox',[left,topEdge,width,width*.72].join(' '));
    map.style.touchAction=width<1000?'none':'pan-y';
    map.style.cursor=width<1000?'grab':'zoom-in';
  }
  if(manual)extent.value=width===1000?extent.options[0].value:'free';
  document.querySelector('#pair-out').disabled=width===1000;
  document.querySelector('#pair-in').disabled=width===75;
}
function zoom(factor,x=left+width/2,y=topEdge+width*.36){
  const next=Math.max(75,Math.min(1000,width*factor));
  view(x-(x-left)*next/width,y-(y-topEdge)*next/width,next);
}
extent.onchange=()=>{const [x,y,w]=extent.value.split(' ').map(Number);view(x,y,w,false);};
document.querySelector('#pair-in').onclick=()=>zoom(.65);
document.querySelector('#pair-out').onclick=()=>zoom(1/.65);
for(const map of maps){
  let drag=null;
  const point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse());
  map.setAttribute('tabindex','0');
  map.onpointerdown=e=>{
    if(width===1000||e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,left,topEdge,scale:map.getScreenCTM().a};map.setPointerCapture(e.pointerId);
  };
  map.addEventListener('pointermove',e=>{
    if(drag){view(drag.left-(e.clientX-drag.x)/drag.scale,drag.topEdge-(e.clientY-drag.y)/drag.scale,width);map.style.cursor='grabbing';}
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse());
    for(const cross of document.querySelectorAll('.cross')){
      cross.setAttribute('visibility','visible');
      cross.setAttribute('transform',`translate(${p.x} ${p.y}) scale(${1/map.getScreenCTM().a})`);
    }
  });
  map.onlostpointercapture=()=>{drag=null;map.style.cursor=width<1000?'grab':'zoom-in';};
  map.ondblclick=e=>{const p=point(e);zoom(.5,p.x,p.y);};
  map.onkeydown=e=>{
    if(e.key==='+'||e.key==='=')zoom(.65);else if(e.key==='-')zoom(1/.65);
    else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();view(left+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)*width*.08,topEdge+(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0)*width*.08,width);
    }
  };
}
view(0,0,1000,false);
