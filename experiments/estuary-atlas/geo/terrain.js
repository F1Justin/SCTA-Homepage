/* Orthographic projection of a metric x-y grid with measured DSM height. */
(async function () {
  const canvas = document.querySelector('canvas');
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
  if (!gl) return;
  const fields = ['az', 'el', 'amp'].map(id => document.getElementById(id));
  const image = new Image();
  image.src = 'source/terrain-texture.jpg';
  const [data] = await Promise.all([fetch('source/dsm.bin').then(r => r.arrayBuffer()), image.decode()]);
  const z = new Int16Array(data);
  const nx = 250, ny = 180;
  const vertices = new Float32Array(z.length * 7);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const dx=(z[j*nx+Math.min(nx-1,i+1)]-z[j*nx+Math.max(0,i-1)])/(2*2*4*226.9);
      const dy=(z[Math.max(0,j-1)*nx+i]-z[Math.min(ny-1,j+1)*nx+i])/(2*2*4*226.9);
      vertices.set([i*4-500, 360-j*4, z[k]/2/226.9, i*4/1000, j*4/720, dx, dy], k*7);
    }
  }
  const indices = [];
  for (let j = 0; j < ny-1; j++) for (let i = 0; i < nx-1; i++) {
    const k=j*nx+i;
    indices.push(k,k+1,k+nx,k+nx,k+1,k+nx+1);
  }
  function shader(type, source) {
    const s=gl.createShader(type);
    gl.shaderSource(s,source);gl.compileShader(s);
    if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  const p=gl.createProgram();
  gl.attachShader(p,shader(gl.VERTEX_SHADER,`
    attribute vec3 pos; attribute vec2 tex; attribute vec2 slope; varying float light;
    uniform vec4 camera;
    uniform float magnification;
    uniform vec2 extent;
    varying vec2 uv;
    void main() {
      vec2 r=vec2(pos.x*camera.x-pos.y*camera.y, pos.x*camera.y+pos.y*camera.x);
      float h=pos.z*magnification;
      gl_Position=vec4(r.x/extent.x,(r.y*camera.z+h*camera.w)/extent.y,(r.y*camera.w-h*camera.z)/1200.,1.);
      vec3 normal=normalize(vec3(-slope*magnification,1.));
      light=.64+.48*dot(normal,normalize(vec3(-.55,.6,.82)));
      uv=tex;
    }`));
  gl.attachShader(p,shader(gl.FRAGMENT_SHADER,`
    precision mediump float; uniform sampler2D paper; varying vec2 uv; varying float light;
    void main(){gl_FragColor=vec4(texture2D(paper,uv).rgb*light,1.);}`));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  const buf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  for (const [name,len,offset] of [['pos',3,0],['tex',2,12],['slope',2,20]]) {
    const at=gl.getAttribLocation(p,name);gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,len,gl.FLOAT,false,28,offset);
  }
  const elements=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
  for (const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(.933,.918,.875,1);
  const [az,el,amp]=fields;
  document.querySelector('form').hidden=false;canvas.hidden=false;
  function paint() {
    const ratio=Math.min(devicePixelRatio,2);
    const width=Math.round(canvas.clientWidth*ratio),height=Math.round(canvas.clientHeight*ratio);
    if (!width||!height) return;
    if (canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const a=az.value*Math.PI/180,e=el.value*Math.PI/180;
    // Fit rotated corners around their actual extent at every azimuth.
    const halfX=Math.abs(500*Math.cos(a))+Math.abs(360*Math.sin(a));
    const halfY=(Math.abs(500*Math.sin(a))+Math.abs(360*Math.cos(a)))*Math.sin(e)+48;
    const aspect=width/height,scale=Math.max(halfX/aspect,halfY)*1.055;
    gl.viewport(0,0,width,height);
    gl.uniform4f(gl.getUniformLocation(p,'camera'),Math.cos(a),Math.sin(a),Math.sin(e),Math.cos(e));
    gl.uniform1f(gl.getUniformLocation(p,'magnification'),+amp.value);
    gl.uniform2f(gl.getUniformLocation(p,'extent'),scale*aspect,scale);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    for(const f of fields) f.nextElementSibling.textContent=f.value+(f===amp?'×':'°');
  }
  fields.forEach(f=>f.addEventListener('input',paint));
  let drag=null;
  canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,+az.value,+el.value];canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(!drag)return;az.value=((drag[2]+(e.clientX-drag[0])*.35+540)%360)-180;el.value=drag[3]-(e.clientY-drag[1])*.22;paint()};
  canvas.onpointercancel=canvas.onpointerup=()=>{drag=null};
  new ResizeObserver(paint).observe(canvas);
  paint();
}()).catch(()=>{document.querySelector('canvas').remove();document.querySelector('form').remove()});
