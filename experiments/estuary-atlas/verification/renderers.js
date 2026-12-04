// Same plate and instantaneous radius law for all three drawing backends.
// The atlas uses exponential smoothing as well; this bench isolates the drawing cost.
const surface=document.querySelector('#surface'),picker=document.querySelector('select'),report=document.querySelector('output');
const points=window.screenPoints,radius=14.7;
let draw,dispose,frame,runToken=0;
function gain(x,y,p){
  const a=Math.max(0,1-Math.hypot(x-p.x,y-p.y)/radius);
  return 1+1.18*a*a*(3-2*a);
}
function setup(){
  cancelAnimationFrame(frame);runToken++;dispose?.();surface.querySelector('svg,canvas')?.remove();report.textContent='';
  const mode=picker.value;
  if(mode==='SVG'){
    const ns='http://www.w3.org/2000/svg',overlay=document.createElementNS(ns,'svg');
    overlay.setAttribute('viewBox','0 0 1000 720');overlay.style.fill='#555c57';surface.append(overlay);
    const cells=new Map();
    for(const p of points){
      const key=Math.floor(p[0]/radius)+','+Math.floor(p[1]/radius);
      if(!cells.has(key))cells.set(key,[]);cells.get(key).push(p);
    }
    draw=p=>{
      const used=[];const i=Math.floor(p.x/radius),j=Math.floor(p.y/radius);
      for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)
        for(const [x,y,r] of cells.get(a+','+b)||[]){
          const g=gain(x,y,p);if(g===1)continue;
          const el=overlay.children[used.length]||document.createElementNS(ns,'circle');
          el.setAttribute('cx',x);el.setAttribute('cy',y);el.setAttribute('r',r*g);
          if(!el.isConnected)overlay.append(el);used.push(el);
        }
      while(overlay.children.length>used.length)overlay.lastChild.remove();
    };dispose=null;return;
  }
  const canvas=document.createElement('canvas');surface.append(canvas);
  canvas.width=Math.round(surface.clientWidth*devicePixelRatio);canvas.height=Math.round(canvas.width*.72);
  const sx=canvas.width/1000,sy=canvas.height/720;
  if(mode==='Canvas 2D'){
    const ctx=canvas.getContext('2d');ctx.scale(sx,sy);ctx.fillStyle='#555c57';
    draw=p=>{ctx.clearRect(0,0,1000,720);ctx.beginPath();for(const [x,y,r] of points){
      const g=gain(x,y,p);if(g===1)continue;
      ctx.moveTo(x+r*g,y);ctx.arc(x,y,r*g,0,Math.PI*2);
    }ctx.fill();};dispose=null;return;
  }
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true});
  if(!gl){draw=()=>{};report.textContent='此设备无法初始化 WebGL。';return;}
  const program=gl.createProgram();
  const vs='attribute vec3 a;uniform vec2 pointer;uniform float ratio;varying float affected;void main(){float t=clamp(1.-distance(a.xy,pointer)/14.7,0.,1.);affected=t;float g=1.+1.18*t*t*(3.-2.*t);gl_Position=vec4(a.x/500.-1.,1.-a.y/360.,0.,1.);gl_PointSize=2.*ratio*g*a.z;}';
  const fs='precision mediump float;varying float affected;void main(){float d=length(gl_PointCoord-.5);if(d>.5||affected==0.)discard;gl_FragColor=vec4(.333,.361,.341,1.-smoothstep(.36,.50,d));}';
  for(const [type,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const sh=gl.createShader(type);gl.shaderSource(sh,code);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(program,sh);gl.deleteShader(sh);
  }
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points.flat()),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,0,0);
  const uniform=gl.getUniformLocation(program,'pointer');gl.uniform1f(gl.getUniformLocation(program,'ratio'),sx);
  draw=p=>{gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(uniform,p.x,p.y);gl.drawArrays(gl.POINTS,0,points.length);};
  dispose=()=>{gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.getExtension('WEBGL_lose_context')?.loseContext();};
}
function run(){
  const token=++runToken,intervals=[],work=[];let last;
  function step(t){
    if(token!==runToken||document.hidden)return;
    const f=work.length/119;if(last)intervals.push(t-last);last=t;
    const start=performance.now();draw({x:250+f*360,y:240+Math.sin(f*Math.PI*3)*82});work.push(performance.now()-start);
    if(work.length<120){frame=requestAnimationFrame(step);return;}
    draw({x:-100,y:-100});
    const p95=vals=>vals.sort((a,b)=>a-b)[Math.floor(vals.length*.95)];
    const r={mode:picker.value,points:points.length,frameP95:p95(intervals),submitP95:p95(work),dpr:devicePixelRatio};
    window.lastRun=r;report.textContent='帧间隔 P95 '+r.frameP95.toFixed(1)+' ms · JS 绘制提交 P95 '+r.submitP95.toFixed(2)+' ms';
  }window.lastRun=null;cancelAnimationFrame(frame);frame=requestAnimationFrame(step);
}
picker.onchange=setup;document.querySelector('#run').onclick=run;surface.onpointermove=e=>{runToken++;const b=surface.getBoundingClientRect();draw({x:1000*(e.clientX-b.x)/b.width,y:720*(e.clientY-b.y)/b.height});};
surface.onpointerleave=()=>draw({x:-100,y:-100});new ResizeObserver(setup).observe(surface);setup();
