// This viewer consumes the single, tightly-packed indexed mesh produced by
// solid.py. Other glTF tools can open the same standards-compliant GLB.
const openerButton = document.querySelector('.rotate');
const dialog = document.querySelector('dialog');
const canvas = dialog.querySelector('canvas');
const statusText = dialog.querySelector('.loader');
if (window.WebGL2RenderingContext && dialog.showModal) openerButton.hidden = false;
let ready, gl, drawMesh, yaw = -.35, pitch = -.12;

function shader(kind, source) {
  const item = gl.createShader(kind);
  gl.shaderSource(item, source);
  gl.compileShader(item);
  if (!gl.getShaderParameter(item,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(item));
  return item;
}

async function init() {
  gl = canvas.getContext('webgl2',{antialias:true,alpha:true});
  if (!gl) throw Error('WebGL 2 unavailable');
  const response = await fetch('plates/alice.glb');
  if (!response.ok) throw Error('Model unavailable');
  const raw = await response.arrayBuffer(), header = new DataView(raw);
  const jsonSize = header.getUint32(12,true);
  const model = JSON.parse(new TextDecoder().decode(new Uint8Array(raw,20,jsonSize)));
  const bytes = i => {
    const v=model.bufferViews[i];
    return new Uint8Array(raw,28+jsonSize+v.byteOffset,v.byteLength);
  };
  const prog = gl.createProgram();
  gl.attachShader(prog,shader(gl.VERTEX_SHADER,`#version 300 es
  precision highp float;
  layout(location=0) in vec3 position; layout(location=1) in vec3 normal; layout(location=2) in vec2 uv;
  uniform vec2 angles,scale;out vec3 N,V;out vec2 coord;
  void main(){float c=cos(angles.x),s=sin(angles.x),a=cos(angles.y),b=sin(angles.y);
  mat3 rot=mat3(c,s*b,-s*a, 0.,a,b, s,-c*b,c*a);vec3 p=rot*position;
  float w=1.-p.z*.45;gl_Position=vec4(p.xy*scale,-p.z*.7,w);
  N=rot*normal;V=vec3(0.,0.,2.2)-p;coord=uv;}`));
  gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,`#version 300 es
  precision highp float;in vec3 N,V;in vec2 coord;uniform sampler2D base;out vec4 color;
  void main(){vec3 n=normalize(N),v=normalize(V),l=normalize(vec3(-.58,.62,1.));vec3 r=reflect(-v,n);
  float strip=exp(-pow((r.x-.43*r.y+.32)/.12,2.)); float fill=.22*exp(-pow((r.y+.38)/.28,2.));
  vec3 pigment=texture(base,coord).rgb;
  vec3 light=pigment*(.62+.42*max(dot(l,n),0.)+fill)+(.14*strip+.23*pow(max(dot(n,normalize(v+l)),0.),32.));
  color=vec4(light,1.);}`));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  for(const [i,size] of [3,3,2].entries()){
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,bytes(model.accessors[i].bufferView),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,0,0);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,bytes(model.accessors[3].bufferView),gl.STATIC_DRAW);
  const image=await createImageBitmap(new Blob([bytes(model.images[0].bufferView)],{type:'image/png'}));
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  image.close();gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
  const angles=gl.getUniformLocation(prog,'angles'),scale=gl.getUniformLocation(prog,'scale');
  drawMesh=()=>{
    if(!dialog.open) return;
    const dpr=Math.min(devicePixelRatio,2);
    const w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
    if(!w||!h)return;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const fit=Math.min(1.9,2.45*w/h);gl.uniform2f(scale,fit*h/w,fit);gl.uniform2f(angles,yaw,pitch);
    gl.drawElements(gl.TRIANGLES,model.accessors[3].count,gl.UNSIGNED_INT,0);
  };
  drawMesh();
}
openerButton.addEventListener('click',async()=>{
  dialog.showModal();canvas.focus();statusText.textContent=drawMesh?'':'正在载入浮雕…';
  try{ready ??= init();await ready;statusText.textContent='';drawMesh();}
  catch{statusText.textContent='实体视图未能载入，可下载模型查看。';ready=null;}
});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();statusText.textContent='图形上下文中断，正在等待恢复。';drawMesh=null;ready=null;});
canvas.addEventListener('webglcontextrestored',async()=>{try{ready=init();await ready;statusText.textContent='';}catch{ready=null;statusText.textContent='可下载模型查看。';}});
let last=null, pending=false;
function draw(){if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;drawMesh?.();});}}
function turn(dx,dy){yaw+=dx;pitch=Math.max(-1.5,Math.min(1.5,pitch+dy));draw();}
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);last=[e.clientX,e.clientY];});
canvas.addEventListener('pointermove',e=>{if(last){turn((e.clientX-last[0])*.011,(e.clientY-last[1])*.008);last=[e.clientX,e.clientY];}});
canvas.addEventListener('lostpointercapture',()=>{last=null;});
canvas.addEventListener('keydown',e=>{const d={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]}[e.key];
  if(d){e.preventDefault();turn(...d);}});
new ResizeObserver(()=>{if(dialog.open)draw();}).observe(canvas);
