// Compact support in grid units; endpoint slope is zero at both ends.
function attachField(svg, points, pitch, mode = () => 'size') {
  const cells = new Map(), active = new Set();
  for (const point of points) {
    const key = Math.floor(point.x/pitch)+','+Math.floor(point.y/pitch);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(point);
    point.weight = 0;
  }
  let pointer, frame = 0, previous = 0, visible = true;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function paint(time) {
    frame = 0;
    const alpha = reduced.matches ? 1 : 1-Math.exp(-Math.min(64,time-previous)/24);
    previous = time;
    let moving = false;
    for (const p of active) {
      const dist = pointer ? Math.hypot(p.x-pointer.x,p.y-pointer.y)/(2.45*pitch) : 1;
      const t = Math.max(0,1-dist), target=t*t*(3-2*t);
      p.weight += (target-p.weight)*alpha;
      if (Math.abs(target-p.weight)<0.002) p.weight=target;
      else moving=true;
      if(p.make && !p.weight && !target){
        p.el?.remove();p.el=null;active.delete(p);continue;
      }
      if(!p.el)p.el=p.make();
      p.el.setAttribute('r', (p.r*(1+1.18*p.weight)).toFixed(3));
      if (mode()==='lift' || p.lift) {
        p.lift=mode()==='lift' ? p.weight : 0;
        p.el.setAttribute('cy',(p.y-0.055*pitch*p.lift).toFixed(3));
      }
      if (!p.weight && !target) active.delete(p);
    }
    if (moving && visible) frame=requestAnimationFrame(paint);
  }
  function move(event) {
    const m=svg.getScreenCTM();
    if (!m || !visible) return;
    pointer=new DOMPoint(event.clientX,event.clientY).matrixTransform(m.inverse());
    const i=Math.floor(pointer.x/pitch),j=Math.floor(pointer.y/pitch);
    for(let a=i-3;a<=i+3;a++) for(let b=j-3;b<=j+3;b++)
      for(const p of cells.get(a+','+b)||[]) active.add(p);
    wake();
  }
  function wake() {
    if (!frame && visible) {previous=performance.now()-16;frame=requestAnimationFrame(paint);}
  }
  function leave(){pointer=null;wake();}
  const target=svg.ownerSVGElement || svg;
  let touchTimer;
  const start=e=>{clearTimeout(touchTimer);move(e);};
  const endTouch=e=>{if(e.pointerType!=='mouse'){clearTimeout(touchTimer);touchTimer=setTimeout(leave,135);}};
  const exit=e=>{if(e.pointerType==='mouse')leave();else endTouch(e);};
  target.addEventListener('pointerdown',start);
  target.addEventListener('pointerup',endTouch);
  target.addEventListener('pointermove',move);
  target.addEventListener('pointerleave',exit);
  target.addEventListener('pointercancel',leave);
  function pause(isVisible){
    visible=isVisible;pointer=null;
    if (!visible){cancelAnimationFrame(frame);frame=0;paint(performance.now()+1000);}
    else wake();
  }
  const observer=new IntersectionObserver(([e])=>pause(e.isIntersecting && !document.hidden));
  observer.observe(target);
  const visibility=()=>pause(!document.hidden && target.getBoundingClientRect().bottom>0);
  document.addEventListener('visibilitychange',visibility);
  return ()=>{observer.disconnect();clearTimeout(touchTimer);cancelAnimationFrame(frame);target.removeEventListener('pointerdown',start);target.removeEventListener('pointerup',endTouch);target.removeEventListener('pointermove',move);target.removeEventListener('pointerleave',exit);target.removeEventListener('pointercancel',leave);document.removeEventListener('visibilitychange',visibility);};
}
