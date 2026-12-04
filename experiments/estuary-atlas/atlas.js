document.documentElement.classList.add('ready');
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
const map=$('#map'), pins=all('.pin'), picker=$('#school'), articles=all('.roster article'), ns=map.namespaceURI;
const state=new URLSearchParams(location.search);
let venue=null,layerMode='campus',selectedSite='';
const sites=Array.from($('#venue-records').content.querySelectorAll('article'));
function setLayer(mode,siteId){
  layerMode=mode==='venue'?'venue':'campus';
  const isVenue=layerMode==='venue';
  $('#campus-mode').setAttribute('aria-pressed',!isVenue);
  $('#venue-mode').setAttribute('aria-pressed',isVenue);
  $('.schoolpicker').style.setProperty('display',isVenue?'none':'flex','important');
  $('.asidebar h2').textContent=isVenue?'场地档案':'高校档案';
  const jump=$('.asidebar a');jump.href=isVenue?'events.html':'#directory';jump.textContent=isVenue?'场地总录 ↗':'名录 ↓';
  $('#legend').innerHTML=isVenue?'◆ 活动场地 · 数字为相邻场所数':'<b class="key"></b>校区 · 数字为邻近校区数';
  for(const id of ['pins','aggregates','names','footprints'])document.getElementById(id).style.visibility=isVenue?'hidden':'';
  if(isVenue){const card=sites.find(c=>c.dataset.site===siteId)||sites[0];if(card){selectedSite=card.dataset.site;$('#detail').replaceChildren(card.cloneNode(true));}}
  else openSchool(currentSchool,selected);
}
$('#campus-mode').onclick=()=>{setLayer('campus');frame();save();};
$('#venue-mode').onclick=()=>{zoom=1;setLayer('venue',selectedSite);frame();save();};
let zoom=1, cx=500, cy=360, selected='',currentSchool='',currentPlate='',releaseField,drag;
const svg=(tag,attrs)=>{const el=document.createElementNS(ns,tag);for(const [key,val] of Object.entries(attrs))el.setAttribute(key,val);return el;};
function save(){
  const params=new URLSearchParams({school:currentSchool,plate:currentPlate,z:zoom.toFixed(2),x:cx.toFixed(1),y:cy.toFixed(1)});
  if(selected)params.set('campus',selected);
  if(layerMode==='venue'){params.set('layer','venue');params.set('site',selectedSite);}
  history.replaceState(null,'','?'+params+location.hash);
}
function openSchool(id,campus=''){
  const card=document.getElementById('s-'+id);if(!card)return;
  currentSchool=id;selected=campus;venue=null;$('#venue-layer').replaceChildren();picker.value=id;
  const copy=card.cloneNode(true);copy.removeAttribute('id');copy.hidden=false;
  copy.querySelector('h3').textContent=card.querySelector('h3').textContent;
  $('#detail').replaceChildren(copy);
  for(const el of pins)el.classList.toggle('selected',campus?el.dataset.campus===campus:el.dataset.school===id);
}
function plabel(pin){
  const tip=$('#tip');tip.replaceChildren();
  if(!pin || !pin.isConnected)return;
  const k=markerScale(),title=pin.getAttribute('aria-label').replace(/(.+) \1/,'$1');
  const label=svg('text',{'font-size':12*k,'font-family':'system-ui',fill:'#fff'});
  label.textContent=title;tip.append(label);
  const w=label.getBBox().width+14*k,h=24*k,box=map.viewBox.baseVal;
  const x=Math.max(box.x+2*k,Math.min(box.x+box.width-w-2*k,Number(pin.dataset.x)-w/2));
  const y=Math.max(box.y+2*k,Number(pin.dataset.y)-36*k);
  const rect=svg('rect',{x,y,width:w,height:h,fill:'#412236',rx:1*k});
  label.setAttribute('x',x+7*k);label.setAttribute('y',y+16*k);tip.prepend(rect);
}
const markerScale=()=>1000/(map.clientWidth||1000)/zoom;
const tileIndex=JSON.parse($('#tile-index').textContent),tiles=new Map();
function nearTiles(box){
  const visible=zoom<6?[]:tileIndex.filter(t=>t.x<box.x+box.width&&t.x+t.width>box.x&&t.y<box.y+box.height&&t.y+t.height>box.y);
  const urls=new Set(visible.map(t=>t.url));
  for(const [url,node] of tiles)if(!urls.has(url)){node.remove();tiles.delete(url);}
  for(const t of visible)if(!tiles.has(t.url)){
    const image=svg('image',{x:t.x,y:t.y,width:t.width,height:t.height,href:t.url});
    $('#nearby').append(image);tiles.set(t.url,image);
  }
}
function frame(){
  zoom=Math.max(1,Math.min(24,zoom));
  const w=1000/zoom,h=720/zoom;
  cx=Math.max(w/2,Math.min(1000-w/2,cx));cy=Math.max(h/2,Math.min(720-h/2,cy));
  map.setAttribute('viewBox',[cx-w/2,cy-h/2,w,h].join(' '));
  nearTiles(map.viewBox.baseVal);
  $('#scale').textContent=zoom<=1?'河口全域':zoom.toFixed(1)+(zoom>=3?' × · 位置详图':' ×');
  const km=zoom<2?20:zoom<5?10:zoom<12?5:2;
  $('#bar').textContent=km+' km';$('#bar').style.width=(km*490/111.2/markerScale())+'px';
  map.style.touchAction=zoom>1?'none':'pan-y';
  $('#basemap').setAttribute('href',zoom>=3?'geo/detail.svg':'geo/'+currentPlate+'.svg');
  $('#out').disabled=zoom<=1;$('#in').disabled=zoom>=24;
  $('#field-overlay').style.display=zoom>=3?'none':'';
  const k=markerScale(), clusters=[];
  for(const pin of pins){
    const x=+pin.dataset.x,y=+pin.dataset.y;
    pin.setAttribute('transform',`translate(${x} ${y}) scale(${k})`);
    if(x<cx-w/2||x>cx+w/2||y<cy-h/2||y>cy+h/2){pin.style.display='none';continue;}
    const match=clusters.find(c=>Math.hypot(x-c.x,y-c.y)<25*k && c.items.every(p=>Math.hypot(x-p.dataset.x,y-p.dataset.y)<32*k));
    if(!match){clusters.push({x,y,items:[pin]});continue;}
    match.items.push(pin);match.x+=(x-match.x)/match.items.length;match.y+=(y-match.y)/match.items.length;
  }
  const group=$('#aggregates');group.replaceChildren();plabel(null);
  for(const c of clusters){
    const merged=c.items.length>1;
    for(const pin of c.items)pin.style.display=merged?'none':'';
    if(!merged)continue;
    const button=svg('g',{transform:`translate(${c.x} ${c.y}) scale(${k})`,class:'cluster',role:'button',tabindex:0,'aria-label':`查看相邻的 ${c.items.length} 个校区`});
    const title=svg('title',{});title.textContent=c.items.map(p=>p.getAttribute('aria-label')).join(' · ');
    const count=svg('text',{});count.textContent=c.items.length;
    button.append(title,svg('circle',{r:11}),count);group.append(button);
    const expand=()=>{cx=c.x;cy=c.y;zoom=Math.min(24,zoom*2.7);frame();save();};
    if(c.items.some(p=>p.classList.contains('selected')))button.classList.add('has-selection');
    button.onclick=expand;button.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();expand();map.focus();}};
  }
  const footprints=$('#footprints');footprints.setAttribute('display',zoom>=3?'inline':'none');
  for(const outline of footprints.children)outline.classList.toggle('active',outline.dataset.id===selected);
  const names=$('#names');names.replaceChildren();
  const taken=[];
  const singles=clusters.filter(c=>c.items.length===1).map(c=>c.items[0]);
  singles.sort((a,b)=>Number(b.dataset.campus===selected)-Number(a.dataset.campus===selected));
  if(zoom>=2)for(const pin of singles){
    const value=pin.getAttribute('aria-label'),x=+pin.dataset.x+8*k,y=+pin.dataset.y;
    const width=value.length*12*k, height=17*k;
    if(x+width>cx+w/2 || y-height<cy-h/2 || taken.some(r=>x<r.x+r.width && x+width>r.x && y>r.y-height && y-height<r.y))continue;
    const label=svg('text',{x,y,'font-size':11.5*k,'stroke-width':3*k});
    label.textContent=value;names.append(label);taken.push({x,y,width});
  }
  const layer=$('#venue-layer');layer.replaceChildren();
  if(layerMode==='venue'){
    const buckets=[];
    for(const item of sites){
      const x=+item.dataset.x,y=+item.dataset.y;
      const bucket=buckets.find(b=>Math.hypot(b.x-x,b.y-y)<26*k);
      if(!bucket)buckets.push({items:[item],x,y});
      else{bucket.items.push(item);bucket.x+=(x-bucket.x)/bucket.items.length;bucket.y+=(y-bucket.y)/bucket.items.length;}
    }
    for(const b of buckets){
      if(b.items.length>1){
        const node=svg('g',{class:'site-cluster cluster',tabindex:0,role:'button',transform:`translate(${b.x} ${b.y}) scale(${k})`,'aria-label':'展开相邻的 '+b.items.length+' 个场所'});
        const title=svg('title',{});title.textContent=b.items.map(el=>el.dataset.name).join(' · ');
        const n=svg('text',{});n.textContent=b.items.length;node.append(title,svg('circle',{r:11}),n);
        const expand=()=>{cx=b.x;cy=b.y;zoom=Math.min(24,zoom*3);frame();save();};
        node.onclick=expand;node.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();expand();map.focus();}};layer.append(node);continue;
      }
      const site=b.items[0];
      const sx=+site.dataset.x,sy=+site.dataset.y;
      const node=svg('g',{class:'site',transform:`translate(${sx} ${sy}) scale(${k})`,role:'button',tabindex:0,'aria-label':site.dataset.name});
      const title=svg('title',{});title.textContent=site.dataset.name;node.append(title,svg('circle',{r:13,fill:'transparent'}),svg('path',{d:'M0 -7L7 0 0 7 -7 0Z',fill:site.dataset.site===selectedSite?'#eab13e':'#43576d',stroke:'#fffae8','stroke-width':1.8}));
      const choose=()=>{setLayer('venue',site.dataset.site);cx=sx;cy=sy;zoom=8;frame();save();};
      node.onclick=choose;node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose();map.focus();}};layer.append(node);
    }
  }else if(venue){
    const dot=svg('path',{d:'M0 -7L7 0 0 7 -7 0Z',fill:'#ffba32',stroke:'#4e2c40','stroke-width':1.6,transform:`translate(${venue.x} ${venue.y}) scale(${k})`});
    const title=svg('title',{});title.textContent=venue.name;dot.append(title);layer.append(dot);
    const label=svg('text',{x:venue.x+10*k,y:venue.y+16*k,'stroke-width':3*k,'font-size':12*k});label.textContent=venue.name.split(/[，、（]/)[0];layer.append(label);
  }

}
function locate(id,focus=true){
  const pin=pins.find(p=>p.dataset.campus===id);if(!pin)return;
  openSchool(pin.dataset.school,id);cx=+pin.dataset.x;cy=+pin.dataset.y;zoom=8;frame();plabel(pin);save();
  if(focus && map.getBoundingClientRect().bottom<100)map.scrollIntoView({block:'center'});
}
for(const p of pins){p.onpointerenter=()=>plabel(p);p.onpointerleave=()=>plabel(null);p.onfocus=()=>plabel(p);p.onblur=()=>plabel(null);
p.onclick=e=>{e.preventDefault();openSchool(p.dataset.school,p.dataset.campus);frame();plabel(p);save();};}
function chooseSchool(id){
  if(layerMode==='venue')setLayer('campus');
  const anchors=pins.filter(p=>p.dataset.school===id);
  openSchool(id);
  if(anchors.length){
    const xs=anchors.map(p=>+p.dataset.x),ys=anchors.map(p=>+p.dataset.y);
    cx=(Math.min(...xs)+Math.max(...xs))/2;cy=(Math.min(...ys)+Math.max(...ys))/2;
    zoom=Math.min(8,760/Math.max(1,Math.max(...xs)-Math.min(...xs)),520/Math.max(1,Math.max(...ys)-Math.min(...ys)));
  }else zoom=1;
  frame();save();
}
picker.onchange=()=>chooseSchool(picker.value);
document.addEventListener('click',e=>{
  const b=e.target.closest('.to-campus');if(b)locate(b.dataset.id);
  const v=e.target.closest('.to-venue');
  if(v){const site=sites.find(s=>Math.abs(s.dataset.x-v.dataset.x)<.001&&Math.abs(s.dataset.y-v.dataset.y)<.001);
    if(site){setLayer('venue',site.dataset.site);cx=+site.dataset.x;cy=+site.dataset.y;zoom=10;frame();save();map.scrollIntoView({block:'center'});return;}venue={x:+v.dataset.x,y:+v.dataset.y,name:v.textContent.replace(' ↗','')};cx=venue.x;cy=venue.y;zoom=10;frame();save();map.scrollIntoView({block:'center'});}
});
for(const card of articles){
  const h=card.querySelector('h3'),name=h.textContent,body=document.createElement('div');body.className='cardbody';
  while(h.nextSibling)body.append(h.nextSibling);card.append(body);
  const a=document.createElement('a');a.href='#map';a.textContent=name;h.replaceChildren(a);
  a.onclick=e=>{e.preventDefault();chooseSchool(card.id.slice(2));$('.spread').scrollIntoView();picker.focus({preventScroll:true});};
}
$('#filter').oninput=e=>{let matches=0;for(const card of articles){card.hidden=!card.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase());if(!card.hidden)matches++;}$('#nomatch').hidden=!!matches;};
function changeZoom(factor,point){
  const next=Math.max(1,Math.min(24,zoom*factor));
  if(point){cx=point.x+(cx-point.x)*zoom/next;cy=point.y+(cy-point.y)*zoom/next;}
  zoom=next;frame();save();
}
$('#in').onclick=()=>changeZoom(1.8);$('#out').onclick=()=>changeZoom(1/1.8);
$('#reset').onclick=()=>{zoom=1;frame();save();};
const coords=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse());
map.setAttribute('tabindex',0);
map.onkeydown=e=>{if(e.target!==map)return;const d=70/zoom;
  if(e.key==='+')changeZoom(1.8);else if(e.key==='-')changeZoom(1/1.8);
  else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();cx+=({'ArrowLeft':-d,'ArrowRight':d}[e.key]||0);cy+=({'ArrowUp':-d,'ArrowDown':d}[e.key]||0);frame();save();}};
map.ondblclick=e=>{if(!e.target.closest('.cluster,.pin'))changeZoom(2,coords(e));};
map.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();changeZoom(Math.exp(-e.deltaY*.01),coords(e));}},{passive:false});
map.onpointerdown=e=>{if(zoom===1||e.target.closest('.pin,.cluster,.site')||e.button!==0)return;drag={x:e.clientX,y:e.clientY,cx,cy};map.setPointerCapture(e.pointerId);};
map.onpointermove=e=>{if(drag){cx=drag.cx-(e.clientX-drag.x)*markerScale();cy=drag.cy-(e.clientY-drag.y)*markerScale();frame();}};
map.onlostpointercapture=()=>{if(drag){drag=null;save();}};
let dotLoad;
function screenDots(){
  if(!dotLoad)dotLoad=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='assets/screen-points.js';
    script.onload=()=>resolve(window.screenPoints);script.onerror=()=>{dotLoad=null;reject(new Error('screen points'));};
    document.head.append(script);
  });
  return dotLoad;
}
async function plate(id){
  const link=all('.plate').find(p=>p.dataset.plate===id)||$('.plate');
  currentPlate=link.dataset.plate;
  if(releaseField){releaseField();releaseField=null;}
  const overlay=$('#field-overlay');overlay.replaceChildren();
  $('#basemap').setAttribute('href',zoom>=3?'geo/detail.svg':link.getAttribute('href'));
  for(const p of all('.plate'))if(p===link)p.setAttribute('aria-current','true');else p.removeAttribute('aria-current');
  if(currentPlate==='screen'){
    // The static plate remains readable when opened over file: or offline.
    try{
      const data=await screenDots();if(currentPlate!=='screen'||releaseField)return;
      const points=data.map(([x,y,r])=>({x,y,r,make(){
        const el=svg('circle',{cx:x,cy:y,r,fill:'#555c57'});overlay.append(el);return el;
      }}));
      releaseField=attachField(overlay,points,6);
    }catch{}
  }
}
for(const p of all('.plate'))p.onclick=e=>{e.preventDefault();plate(p.dataset.plate);save();};
const initial=state.get('school');openSchool(articles.some(a=>a.id==='s-'+initial)?initial:picker.options[0].value,state.get('campus')||'');
function number(key,fallback){const val=state.get(key);return val!==null&&Number.isFinite(+val)?+val:fallback;}
zoom=number('z',1);cx=number('x',500);cy=number('y',360);plate(state.get('plate'));if(state.get('layer')==='venue')setLayer('venue',state.get('site'));frame();
new ResizeObserver(frame).observe(map);
