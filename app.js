/* Conecta con Energia - Registro de clases */
const S={alumnos:[],clases:[],cfg:{virtual:15,presencial:17.5,pasaje:5},view:'alumnos',sel:null,mes:'',rAl:'',rMes:''};
const COLORS=['#0F5A60','#6FB356','#2F8F86','#B06A12','#4A7DB5','#7A5AA8','#C25A5A','#3F8F5A','#A5872B','#5E6C8C'];
const MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const soles=n=>'S/ '+(Math.round(n*100)/100).toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2});
const solesC=n=>'S/ '+(Math.round(n*100)/100).toLocaleString('es-PE',{maximumFractionDigits:0});
const hrs=n=>(Math.round(n*100)/100)+' h';
const hhmm=n=>{const h=Math.floor(n),m=Math.round((n-h)*60);return h&&m?h+' h '+m+' min':h?h+' h':m+' min'};
const hoy=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const mesDe=f=>(f||'').slice(0,7);
const mesLabel=m=>{if(!m)return'Todos';const[y,mm]=m.split('-');return MESES[+mm-1][0].toUpperCase()+MESES[+mm-1].slice(1)+' '+y};
const fechaCorta=f=>{if(!f)return'';const[y,m,d]=f.split('-');return +d+' '+MESES[+m-1].slice(0,3)};
const fechaNum=f=>{if(!f)return'';const[y,m,d]=f.split('-');return d+'/'+m};
const color=id=>{const a=S.alumnos.findIndex(x=>x.id===id);return COLORS[(a<0?0:a)%COLORS.length]};
const iniciales=n=>n.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
function calcular(horas,modalidad,conPasaje){
  const h=Number(horas)||0;
  const tarifa=modalidad==='presencial'?Number(S.cfg.presencial):Number(S.cfg.virtual);
  const clase=h*tarifa;
  const pas=(modalidad==='presencial'&&conPasaje)?Number(S.cfg.pasaje):0;
  return{tarifa,clase,pasaje:pas,total:clase+pas};
}
const alumnoDe=id=>S.alumnos.find(a=>a.id===id);
const nombreDe=id=>{const a=alumnoDe(id);return a?a.nombre:'(sin alumno)'};
function clasesFiltradas(alumnoId,mes){
  return S.clases.filter(c=>(!alumnoId||c.alumnoId===alumnoId)&&(!mes||mesDe(c.fecha)===mes))
    .sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')||(b.creado||0)-(a.creado||0));
}
function totales(list){
  let horas=0,total=0,cobrado=0,hv=0,hp=0,pasajes=0;
  for(const c of list){const k=calcular(c.horas,c.modalidad,c.pasaje);
    horas+=Number(c.horas)||0;total+=k.total;pasajes+=k.pasaje;
    if(c.pagado)cobrado+=k.total;
    if(c.modalidad==='presencial')hp+=Number(c.horas)||0;else hv+=Number(c.horas)||0;}
  return{horas,total,cobrado,pend:total-cobrado,hv,hp,pasajes,n:list.length};
}
const mesesConDatos=()=>[...new Set(S.clases.map(c=>mesDe(c.fecha)).filter(Boolean))].sort().reverse();

let DB=null, LK='clases_particulares_v1';
function saveLocal(){try{localStorage.setItem(LK,JSON.stringify({alumnos:S.alumnos,clases:S.clases,cfg:S.cfg}))}catch(e){}}
function loadLocal(){try{const r=localStorage.getItem(LK);if(!r)return false;const d=JSON.parse(r);
  if(Array.isArray(d.alumnos))S.alumnos=d.alumnos; if(Array.isArray(d.clases))S.clases=d.clases;
  if(d.cfg)S.cfg=Object.assign({virtual:15,presencial:17.5,pasaje:5},d.cfg); return true}catch(e){return false}}
async function putAlumno(a){S.alumnos=S.alumnos.filter(x=>x.id!==a.id).concat([a]);saveLocal();render();
  if(DB){try{await DB.doc('alumnos/'+a.id).set(a)}catch(e){}}}
async function delAlumno(id){S.alumnos=S.alumnos.filter(x=>x.id!==id);
  const bajas=S.clases.filter(c=>c.alumnoId===id);S.clases=S.clases.filter(c=>c.alumnoId!==id);saveLocal();render();
  if(DB){try{await DB.doc('alumnos/'+id).delete();for(const c of bajas){await DB.doc('clases/'+c.id).delete()}}catch(e){}}}
async function putClase(c){S.clases=S.clases.filter(x=>x.id!==c.id).concat([c]);saveLocal();render();
  if(DB){try{await DB.doc('clases/'+c.id).set(c)}catch(e){}}}
async function delClase(id){S.clases=S.clases.filter(x=>x.id!==id);saveLocal();render();
  if(DB){try{await DB.doc('clases/'+id).delete()}catch(e){}}}
async function putCfg(){saveLocal();render();if(DB){try{await DB.doc('config/tarifas').set(S.cfg)}catch(e){}}}
async function initDB(){
  let d=null;try{d=await window.claude?.use?.('db')}catch(e){d=null}
  if(!d){render();return}
  DB=d;
  try{
    const cs=await DB.doc('config/tarifas').get();
    if(cs&&cs.exists){const v=cs.data();S.cfg=Object.assign({},S.cfg,{virtual:Number(v.virtual)||S.cfg.virtual,presencial:Number(v.presencial)||S.cfg.presencial,pasaje:v.pasaje==null?S.cfg.pasaje:Number(v.pasaje)})}
    const al=await DB.collection('alumnos').get(), cl=await DB.collection('clases').get();
    const fresca=!al.metadata?.fromCache;
    const dbAl=al.docs.map(s=>s.data()), dbCl=cl.docs.map(s=>s.data());
    if(fresca&&dbAl.length===0&&dbCl.length===0&&(S.alumnos.length||S.clases.length)){
      for(const a of S.alumnos){await DB.doc('alumnos/'+a.id).set(a)}
      for(const c of S.clases){await DB.doc('clases/'+c.id).set(c)}
      await DB.doc('config/tarifas').set(S.cfg);
    }else{
      const mA=new Map(S.alumnos.map(a=>[a.id,a]));dbAl.forEach(a=>mA.set(a.id,a));S.alumnos=[...mA.values()];
      const mC=new Map(S.clases.map(c=>[c.id,c]));dbCl.forEach(c=>mC.set(c.id,c));S.clases=[...mC.values()];
      saveLocal();
    }
    DB.collection('alumnos').onSnapshot(s=>{S.alumnos=s.docs.map(x=>x.data());saveLocal();render()});
    DB.collection('clases').onSnapshot(s=>{S.clases=s.docs.map(x=>x.data());saveLocal();render()});
  }catch(e){}
  render();
}
let DL=null;
(async()=>{try{DL=await window.claude?.use?.('downloads')}catch(e){DL=null}})();
function toast(msg){const h=document.getElementById('toastHost');
  h.innerHTML='<div class="toast"></div>';h.firstChild.textContent=msg;
  clearTimeout(toast._t);toast._t=setTimeout(()=>{h.innerHTML=''},2200);}

function render(){
  renderTop();
  const vs={alumnos:'viewAlumnos',clases:'viewClases',reporte:'viewReporte',ajustes:'viewAjustes'};
  for(const k in vs)document.getElementById(vs[k]).classList.toggle('hide',S.view!==k);
  [...document.querySelectorAll('.nav button')].forEach(b=>b.classList.toggle('on',b.dataset.v===S.view));
  document.getElementById('fabNew').classList.toggle('hide',S.view==='ajustes'||S.view==='reporte');
  if(S.view==='alumnos')renderAlumnos();
  if(S.view==='clases')renderClases();
  if(S.view==='reporte')renderReporte();
  if(S.view==='ajustes')renderAjustes();
}
function renderTop(){
  const m=mesDe(hoy()), t=totales(clasesFiltradas(null,m));
  document.getElementById('kHoras').textContent=(Math.round(t.horas*100)/100);
  document.getElementById('kTotal').textContent=solesC(t.total);
  document.getElementById('kPend').textContent=solesC(t.pend);
  const n=S.alumnos.length;
  document.getElementById('topSub').textContent=mesLabel(m)+' · '+n+(n===1?' alumno':' alumnos')+' · '+t.n+(t.n===1?' clase':' clases');
}
function filtroMeses(act,attr){
  const ms=mesesConDatos();if(!ms.length)return'';
  let h='<div class="row"><button class="chip'+(act===''?' on':'')+'" data-act="'+attr+'" data-m="">Todos</button>';
  for(const m of ms)h+='<button class="chip'+(act===m?' on':'')+'" data-act="'+attr+'" data-m="'+esc(m)+'">'+esc(mesLabel(m))+'</button>';
  return h+'</div>';
}
function renderAlumnos(){
  const cont=document.getElementById('viewAlumnos');
  if(S.sel)return renderDetalle(cont);
  let h='<div class="sec"><div class="secHead"><h2>Alumnos</h2><button class="chip" data-act="nuevoAlumno">+ Alumno</button></div>';
  h+=filtroMeses(S.mes,'mes');
  h+='<div class="card an" style="margin-top:10px">';
  if(!S.alumnos.length){
    h+='<div class="empty">Aún no hay alumnos.<br>Agrega el primero con <b>+ Alumno</b> o al registrar una clase.</div>';
  }else{
    for(const a of [...S.alumnos].sort((x,y)=>x.nombre.localeCompare(y.nombre,'es'))){
      const t=totales(clasesFiltradas(a.id,S.mes));
      h+='<button class="item" data-act="verAlumno" data-id="'+esc(a.id)+'">'
       +'<span class="av" style="background:'+color(a.id)+'">'+esc(iniciales(a.nombre))+'</span>'
       +'<span style="min-width:0"><span class="nm">'+esc(a.nombre)+'</span>'
       +'<span class="dt">'+t.n+(t.n===1?' clase':' clases')+' · '+esc(hrs(t.horas))
       +(t.pend>0?' · <span class="badge b-pend">debe '+esc(solesC(t.pend))+'</span>':'')+'</span></span>'
       +'<span class="amt"><b>'+esc(soles(t.total))+'</b><span>'+(t.pend>0?'cobrado '+esc(solesC(t.cobrado)):'al día')+'</span></span></button>';
    }
  }
  h+='</div></div>';
  if(S.alumnos.length){
    const t=totales(clasesFiltradas(null,S.mes));
    h+='<div class="sumGrid an"><div class="card sumCard"><b style="color:var(--ac)">'+esc(soles(t.total))+'</b><span>Total '+esc(mesLabel(S.mes).toLowerCase())+'</span></div>'
     +'<div class="card sumCard"><b style="color:'+(t.pend>0?'var(--bad)':'var(--ok)')+'">'+esc(soles(t.pend))+'</b><span>Pendiente de cobro</span></div></div>';
  }
  cont.innerHTML=h;
}
function renderDetalle(cont){
  const a=alumnoDe(S.sel);if(!a){S.sel=null;return renderAlumnos()}
  const list=clasesFiltradas(a.id,S.mes), t=totales(list);
  let h='<div class="secHead"><button class="chip" data-act="volver">‹ Alumnos</button>'
   +'<span style="display:flex;gap:7px"><button class="chip" data-act="repDe" data-id="'+esc(a.id)+'">Ver reporte</button>'
   +'<button class="chip" data-act="editarAlumno">Editar</button></span></div>';
  h+='<div class="card an" style="padding:15px;margin-bottom:12px;display:flex;align-items:center;gap:13px">'
   +'<span class="av" style="width:48px;height:48px;font-size:16px;background:'+color(a.id)+'">'+esc(iniciales(a.nombre))+'</span>'
   +'<span><span style="font-weight:700;font-size:16.5px;display:block">'+esc(a.nombre)+'</span>'
   +'<span class="mut" style="font-size:12.5px">'+(a.nota?esc(a.nota):t.n+(t.n===1?' clase registrada':' clases registradas'))+'</span></span></div>';
  h+=filtroMeses(S.mes,'mes');
  h+='<div class="sumGrid an" style="margin-top:10px">'
   +'<div class="card sumCard"><b>'+esc(hhmm(t.horas))+'</b><span>'+esc([t.hv?'virtual '+hrs(t.hv):'',t.hp?'presencial '+hrs(t.hp):''].filter(Boolean).join(' · '))+'</span></div>'
   +'<div class="card sumCard"><b style="color:var(--ac)">'+esc(soles(t.total))+'</b><span>'+(t.pend>0?'falta cobrar '+esc(soles(t.pend)):'todo cobrado')+'</span></div></div>';
  if(t.pend>0)h+='<button class="btn btn-p" style="width:100%;margin-bottom:12px" data-act="cobrarTodo">Marcar todo como cobrado ('+esc(soles(t.pend))+')</button>';
  h+='<div class="sec"><div class="secHead"><h2>Clases</h2><button class="chip" data-act="nuevaClase" data-id="'+esc(a.id)+'">+ Clase</button></div>';
  h+='<div class="card">'+(list.length?list.map(c=>filaClase(c)).join(''):'<div class="empty">Sin clases en este periodo.</div>')+'</div></div>';
  cont.innerHTML=h;
}
function filaClase(c,conNombre){
  const k=calcular(c.horas,c.modalidad,c.pasaje);
  const mod=c.modalidad==='presencial'?'<span class="badge b-pre">Presencial</span>':'<span class="badge b-vir">Virtual</span>';
  const linea=[c.curso,c.tema].filter(Boolean).map(esc).join(' · ');
  return '<button class="item" data-act="editarClase" data-id="'+esc(c.id)+'">'
   +'<span style="min-width:0"><span class="nm">'+(conNombre?esc(nombreDe(c.alumnoId))+' — ':'')+(linea||'<span class="mut">sin curso</span>')+'</span>'
   +'<span class="dt">'+esc(fechaCorta(c.fecha))+' · '+esc(hhmm(c.horas))+' · '+mod+(k.pasaje?' <span class="mut">+pasaje</span>':'')+'</span></span>'
   +'<span class="amt"><b>'+esc(soles(k.total))+'</b><span>'+(c.pagado?'<span class="badge b-ok">cobrado</span>':'<span class="badge b-pend">por cobrar</span>')+'</span></span></button>';
}
function renderClases(){
  const cont=document.getElementById('viewClases');
  const list=clasesFiltradas(null,S.mes), t=totales(list);
  let h='<div class="sec"><div class="secHead"><h2>Todas las clases</h2><span class="mut" style="font-size:12.5px">'+t.n+' · '+esc(hrs(t.horas))+'</span></div>';
  h+=filtroMeses(S.mes,'mes');
  h+='<div class="card an" style="margin-top:10px">'+(list.length?list.map(c=>filaClase(c,true)).join(''):'<div class="empty">Nada registrado todavía.<br>Toca <b>+ Nueva clase</b> para empezar.</div>')+'</div></div>';
  if(list.length){
    h+='<div class="sumGrid an"><div class="card sumCard"><b style="color:var(--ok)">'+esc(soles(t.cobrado))+'</b><span>Ya cobrado</span></div>'
     +'<div class="card sumCard"><b style="color:var(--bad)">'+esc(soles(t.pend))+'</b><span>Pendiente</span></div></div>';
    if(t.horas>0){const pv=t.hv/t.horas*100;
      h+='<div class="card an" style="padding:14px"><div style="font-size:13.5px;font-weight:650">Reparto de horas</div>'
       +'<div class="bar"><i style="width:'+pv.toFixed(1)+'%;background:var(--b1)"></i><i style="width:'+(100-pv).toFixed(1)+'%;background:var(--b3)"></i></div>'
       +'<div class="lgd"><span><i style="background:var(--b1)"></i>Virtual '+esc(hrs(t.hv))+'</span>'
       +'<span><i style="background:var(--b3)"></i>Presencial '+esc(hrs(t.hp))+'</span>'
       +(t.pasajes?'<span><i style="background:var(--mut)"></i>Pasajes '+esc(soles(t.pasajes))+'</span>':'')+'</div></div>';
    }
  }
  cont.innerHTML=h;
}
function renderAjustes(){
  const cont=document.getElementById('viewAjustes'), c=S.cfg;
  cont.innerHTML='<div class="sec an"><div class="secHead"><h2>Tarifas</h2></div><div class="card" style="padding:15px">'
   +'<div class="f"><label>Hora virtual (S/)</label><input type="number" step="0.5" min="0" id="cfgV" value="'+esc(c.virtual)+'" inputmode="decimal"></div>'
   +'<div class="f"><label>Hora presencial (S/)</label><input type="number" step="0.5" min="0" id="cfgP" value="'+esc(c.presencial)+'" inputmode="decimal"></div>'
   +'<div class="f"><label>Pasajes por clase presencial (S/)</label><input type="number" step="0.5" min="0" id="cfgT" value="'+esc(c.pasaje)+'" inputmode="decimal"></div>'
   +'<button class="btn btn-p" style="width:100%;margin-top:4px" data-act="guardarCfg">Guardar tarifas</button></div>'
   +'<div class="card note" style="margin-top:12px">Las fracciones de hora salen por regla de tres: '
   +esc(soles(c.virtual/2))+' media hora virtual, '+esc(soles(c.virtual*1.5))+' hora y media virtual, '
   +esc(soles(c.presencial*2+ +c.pasaje))+' dos horas presenciales con pasaje. Los pasajes se suman una vez por clase presencial y puedes desmarcarlos cuando no correspondan.</div>'
   +'<div class="secHead" style="margin-top:18px"><h2>Datos</h2></div>'
   +'<div class="card" style="padding:15px"><button class="btn btn-s" style="width:100%;margin-bottom:9px" data-act="exportar">Copiar registro para Excel</button>'
   +'<button class="btn btn-s" style="width:100%;margin-bottom:9px" data-act="expJson">Descargar respaldo (.json)</button>'
   +'<button class="btn btn-s" style="width:100%;margin-bottom:10px" data-act="impJson">Restaurar respaldo</button>'
   +'<input type="file" id="impFile" accept="application/json,.json" class="hide">'
   +'<div class="mut" style="font-size:12.5px;text-align:center">'+S.alumnos.length+' alumnos · '+S.clases.length+' clases guardadas</div></div>'
   +'<div style="text-align:center;padding:26px 0 8px;opacity:.85"><img src="img/logo.png" alt="Conecta con Energía" style="width:150px;max-width:55%"></div></div>';
}
async function descargar(nombre,blob){
  if(DL){try{await DL.save({filename:nombre,data:blob});toast('Guardado');return}catch(e){}}
  try{const u=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=u;a.download=nombre;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(u),3000);toast('Descargado');
  }catch(e){toast('No se pudo descargar')}
}
function expJson(){
  const d={app:'conecta-clases',v:1,fecha:new Date().toISOString(),alumnos:S.alumnos,clases:S.clases,cfg:S.cfg};
  descargar('respaldo-clases-'+hoy()+'.json',new Blob([JSON.stringify(d,null,1)],{type:'application/json'}));
}
function impJson(file){
  const r=new FileReader();
  r.onload=()=>{
    try{
      const d=JSON.parse(r.result);
      if(!Array.isArray(d.alumnos)||!Array.isArray(d.clases))throw 0;
      const mA=new Map(S.alumnos.map(a=>[a.id,a]));d.alumnos.forEach(a=>a&&a.id&&mA.set(a.id,a));
      const mC=new Map(S.clases.map(c=>[c.id,c]));d.clases.forEach(c=>c&&c.id&&mC.set(c.id,c));
      S.alumnos=[...mA.values()];S.clases=[...mC.values()];
      if(d.cfg)S.cfg=Object.assign({},S.cfg,d.cfg);
      saveLocal();
      if(DB){S.alumnos.forEach(a=>DB.doc('alumnos/'+a.id).set(a));S.clases.forEach(c=>DB.doc('clases/'+c.id).set(c));DB.doc('config/tarifas').set(S.cfg)}
      render();toast('Respaldo restaurado · '+S.clases.length+' clases');
    }catch(e){toast('Ese archivo no es un respaldo válido')}
  };
  r.readAsText(file);
}
function exportar(){
  const rows=[['Fecha','Alumno','Curso','Tema','Horas','Modalidad','Tarifa/h','Pasaje','Total','Estado']];
  for(const c of clasesFiltradas(null,S.mes)){const k=calcular(c.horas,c.modalidad,c.pasaje);
    rows.push([c.fecha,nombreDe(c.alumnoId),c.curso||'',c.tema||'',c.horas,c.modalidad,k.tarifa,k.pasaje,Math.round(k.total*100)/100,c.pagado?'Cobrado':'Por cobrar']);}
  navigator.clipboard.writeText(rows.map(r=>r.join('\t')).join('\n')).then(()=>toast('Registro copiado · pégalo en Excel')).catch(()=>toast('No se pudo copiar'));
}

/* ---------------- Reporte para enviar ---------------- */
function repDatos(){
  const al=S.rAl||'', mes=S.rMes||'';
  const list=clasesFiltradas(al,mes).slice().sort((a,b)=>(a.fecha||'').localeCompare(b.fecha||''));
  return{al,mes,list,t:totales(list),titulo:al?nombreDe(al):'Todos los alumnos',periodo:mes?mesLabel(mes):'Todo el registro'};
}
function renderReporte(){
  const cont=document.getElementById('viewReporte');
  const d=repDatos();
  let h='<div class="secHead"><h2>Reporte para enviar</h2></div>';
  h+='<div class="row" style="margin-bottom:8px"><button class="chip'+(S.rAl===''?' on':'')+'" data-act="rAl" data-id="">Todos</button>'
   +[...S.alumnos].sort((x,y)=>x.nombre.localeCompare(y.nombre,'es')).map(a=>'<button class="chip'+(S.rAl===a.id?' on':'')+'" data-act="rAl" data-id="'+esc(a.id)+'">'+esc(a.nombre.split(' ')[0])+'</button>').join('')+'</div>';
  h+=filtroMeses(S.rMes,'rMes');
  if(!d.list.length){
    cont.innerHTML=h+'<div class="card an" style="margin-top:12px"><div class="empty">No hay clases en esta selección.</div></div>';return;
  }
  h+='<div style="margin-top:12px" class="an">'+repHTML(d)+'</div>';
  h+='<div class="btns" style="margin-bottom:14px"><button class="btn btn-p" data-act="genImg">Generar imagen</button>'
   +'<button class="btn btn-s" data-act="exportar">Copiar a Excel</button></div>';
  h+='<div class="card note">Toma captura de la tarjeta de arriba, o usa <b>Generar imagen</b> para obtener el reporte completo en una sola foto lista para enviar por WhatsApp.</div>';
  cont.innerHTML=h;
}
function repHTML(d){
  const rows=d.list.map(c=>{
    const k=calcular(c.horas,c.modalidad,c.pasaje);
    const mb=c.modalidad==='presencial'?'<span class="mb mb-p">Presencial</span>':'<span class="mb mb-v">Virtual</span>';
    return '<tr><td class="n" style="color:#60757B">'+esc(fechaNum(c.fecha))+'</td>'
     +'<td><span class="cur">'+esc(c.curso||'Clase')+(d.al?'':' · '+esc(nombreDe(c.alumnoId)))+'</span>'
     +(c.tema?'<span class="tem">'+esc(c.tema)+'</span>':'')+'</td>'
     +'<td class="n">'+esc(hhmm(c.horas))+'</td><td class="mo">'+mb+'</td>'
     +'<td class="n" style="font-weight:650">'+esc(soles(k.total))+'</td></tr>';
  }).join('');
  return '<div class="repWrap" id="repCard">'
   +'<div class="repTop"><img src="img/iso.png" alt=""><div><div class="t1">CONECTA CON ENERGÍA</div><div class="t2">Reporte de clases dictadas</div></div></div>'
   +'<div class="repMeta"><div><div class="al">'+esc(d.titulo)+'</div><div class="pe">'+esc(d.periodo)+'</div></div>'
   +'<div class="nc">'+d.t.n+(d.t.n===1?' clase':' clases')+'<br>'+esc(hhmm(d.t.horas))+' en total</div></div>'
   +'<table class="repT"><thead><tr><th>Fecha</th><th>Curso / Tema</th><th class="n">Tiempo</th><th class="mo">Modalidad</th><th class="n">Monto</th></tr></thead><tbody>'+rows+'</tbody></table>'
   +'<div class="repFoot"><span class="lb">Total a pagar</span><span class="vl">'+esc(soles(d.t.total))+'</span></div>'
   +(d.t.cobrado>0?'<div class="repNote">Cobrado '+esc(soles(d.t.cobrado))+' · Pendiente '+esc(soles(d.t.pend))+'</div>':'')
   +'</div>';
}

/* --- imagen del reporte dibujada en canvas --- */
let ISO=null;
function cargarIso(){return new Promise(res=>{if(ISO)return res(ISO);
  const src=document.querySelector('.brand img')?.src||'';if(!src)return res(null);
  const i=new Image();i.onload=()=>{ISO=i;res(i)};i.onerror=()=>res(null);i.src=src;});}
function wrap(ctx,text,max){
  const words=String(text).split(/\s+/),lines=[];let cur='';
  for(const w of words){const t=cur?cur+' '+w:w;
    if(ctx.measureText(t).width>max&&cur){lines.push(cur);cur=w}else cur=t}
  if(cur)lines.push(cur);return lines;
}
async function generarImagen(){
  const d=repDatos();if(!d.list.length){toast('No hay clases que reportar');return}
  const iso=await cargarIso();
  const W=880,P=26,SC=2;
  const F=(w,s)=>w+' '+s+'px ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
  const m=document.createElement('canvas').getContext('2d');
  const colF=P+6,colC=P+86,colT=W-330,colM=W-232,colA=W-P;
  const anchoC=colT-colC-26;
  const filas=d.list.map(c=>{
    m.font=F(600,16);const l1=wrap(m,(c.curso||'Clase')+(d.al?'':' · '+nombreDe(c.alumnoId)),anchoC);
    m.font=F(400,14);const l2=c.tema?wrap(m,c.tema,anchoC):[];
    return{c,l1,l2,h:Math.max(44,16+l1.length*20+l2.length*18)};
  });
  const hTop=116,hMeta=74,hHead=34,hFoot=78,hNote=d.t.cobrado>0?34:0;
  const H=hTop+hMeta+hHead+filas.reduce((s,f)=>s+f.h,0)+hFoot+hNote+30;
  const cv=document.createElement('canvas');cv.width=W*SC;cv.height=H*SC;
  const x=cv.getContext('2d');x.scale(SC,SC);x.textBaseline='middle';
  x.fillStyle='#fff';x.fillRect(0,0,W,H);
  /* cabecera */
  let g=x.createLinearGradient(0,0,W,hTop);g.addColorStop(0,'#0F5A60');g.addColorStop(.55,'#2F8F86');g.addColorStop(1,'#6FB356');
  x.fillStyle=g;x.beginPath();x.roundRect(0,0,W,hTop+20,[22,22,0,0]);x.fill();
  x.save();x.globalAlpha=.08;x.fillStyle='#fff';x.beginPath();x.arc(W-40,-30,130,0,7);x.fill();x.restore();
  x.fillStyle='#fff';x.beginPath();x.roundRect(P,30,58,58,15);x.fill();
  if(iso)x.drawImage(iso,P+4,34,50,50);
  x.fillStyle='#fff';x.font=F(800,19);x.fillText('CONECTA CON ENERGÍA',P+74,50);
  x.font=F(500,13);x.globalAlpha=.9;x.fillText('REPORTE DE CLASES DICTADAS',P+74,72);x.globalAlpha=1;
  /* meta */
  let y=hTop;
  x.fillStyle='#F7FAF8';x.fillRect(0,y,W,hMeta);
  x.fillStyle='#E6EDEA';x.fillRect(0,y+hMeta-1,W,1);
  x.fillStyle='#102A30';x.font=F(700,21);x.fillText(d.titulo,P,y+30);
  x.fillStyle='#5F7279';x.font=F(400,14);x.fillText(d.periodo,P,y+53);
  x.textAlign='right';x.font=F(600,14);x.fillStyle='#3F5A60';
  x.fillText(d.t.n+(d.t.n===1?' clase':' clases'),W-P,y+30);
  x.fillStyle='#5F7279';x.font=F(400,13);x.fillText(hhmm(d.t.horas)+' en total',W-P,y+52);
  x.textAlign='left';y+=hMeta;
  /* encabezado tabla */
  x.fillStyle='#EEF4F1';x.fillRect(0,y,W,hHead);
  x.fillStyle='#3F5A60';x.font=F(800,11);
  x.fillText('FECHA',colF,y+hHead/2);x.fillText('CURSO / TEMA',colC,y+hHead/2);
  x.textAlign='right';x.fillText('TIEMPO',colT+70,y+hHead/2);x.fillText('MONTO',colA,y+hHead/2);
  x.textAlign='center';x.fillText('MODALIDAD',colM+48,y+hHead/2);x.textAlign='left';
  y+=hHead;
  /* filas */
  for(let i=0;i<filas.length;i++){
    const f=filas[i],c=f.c,k=calcular(c.horas,c.modalidad,c.pasaje);
    if(i%2)
      {x.fillStyle='#FAFCFB';x.fillRect(0,y,W,f.h)}
    x.fillStyle='#EDF2F0';x.fillRect(0,y+f.h-1,W,1);
    const cy=y+f.h/2;
    x.fillStyle='#60757B';x.font=F(500,14);x.textAlign='left';x.fillText(fechaNum(c.fecha),colF,cy);
    let ty=y+16+10-(f.l2.length?0:0);
    x.fillStyle='#102A30';x.font=F(600,16);
    f.l1.forEach((l,j)=>x.fillText(l,colC,y+(f.h-(f.l1.length*20+f.l2.length*18))/2+10+j*20));
    x.fillStyle='#60757B';x.font=F(400,14);
    f.l2.forEach((l,j)=>x.fillText(l,colC,y+(f.h-(f.l1.length*20+f.l2.length*18))/2+10+f.l1.length*20+j*18));
    x.textAlign='right';x.fillStyle='#102A30';x.font=F(500,15);x.fillText(hhmm(c.horas),colT+70,cy);
    const pres=c.modalidad==='presencial';
    const txt=pres?'PRESENCIAL':'VIRTUAL';
    x.font=F(800,11);const bw=x.measureText(txt).width+18;
    x.fillStyle=pres?'#E7F2D9':'#DCEFEC';x.beginPath();x.roundRect(colM+48-bw/2,cy-11,bw,22,7);x.fill();
    x.fillStyle=pres?'#4C7A26':'#0F5A60';x.textAlign='center';x.fillText(txt,colM+48,cy+1);
    x.textAlign='right';x.fillStyle='#102A30';x.font=F(700,16);x.fillText(soles(k.total),colA,cy);
    x.textAlign='left';
    y+=f.h;
  }
  /* total */
  g=x.createLinearGradient(0,y,W,y+hFoot);g.addColorStop(0,'#0F5A60');g.addColorStop(1,'#6FB356');
  x.fillStyle=g;x.fillRect(0,y,W,hFoot);
  x.fillStyle='#fff';x.font=F(700,14);x.fillText('TOTAL A PAGAR',P,y+hFoot/2);
  x.textAlign='right';x.font=F(800,34);x.fillText(soles(d.t.total),W-P,y+hFoot/2+1);
  x.textAlign='left';y+=hFoot;
  if(hNote){x.fillStyle='#fff';x.fillRect(0,y,W,hNote);x.fillStyle='#7A8C90';x.font=F(400,13);x.textAlign='center';
    x.fillText('Cobrado '+soles(d.t.cobrado)+'  ·  Pendiente '+soles(d.t.pend),W/2,y+hNote/2);x.textAlign='left';y+=hNote}
  x.fillStyle='#9AAAAE';x.font=F(400,12);x.textAlign='center';
  x.fillText('Generado el '+new Date().toLocaleDateString('es-PE',{day:'numeric',month:'long',year:'numeric'}),W/2,y+16);
  mostrarImagen(cv,d);
}
function mostrarImagen(cv,d){
  const url=cv.toDataURL('image/png');
  const nombre='Clases '+(d.al?nombreDe(d.al).replace(/[^\w\sáéíóúñÁÉÍÓÚÑ-]/g,''):'todos')+' '+(d.mes||'completo')+'.png';
  abrir('<h3>Reporte listo</h3><img id="repImg" alt="Reporte de clases">'
   +'<div class="note" style="padding:0 2px 12px;text-align:center">Mantén presionada la imagen para guardarla o compartirla, o descárgala abajo.</div>'
   +'<div class="btns"><button class="btn btn-p" data-act="bajarImg">Descargar PNG</button>'
   +'<button class="btn btn-s" data-act="cerrar">Cerrar</button></div>');
  document.getElementById('repImg').src=url;
  mostrarImagen._u=url;mostrarImagen._n=nombre;
}
async function bajarImg(){
  try{const b=await (await fetch(mostrarImagen._u)).blob();await descargar(mostrarImagen._n,b)}
  catch(e){toast('No se pudo descargar · toma captura')}
}

/* ---------------- formularios ---------------- */
const MH=()=>document.getElementById('modalHost');
function cerrar(){MH().innerHTML=''}
function abrir(html){
  MH().innerHTML='<div class="ovl" data-ovl><div class="sheet">'+html+'</div></div>';
  MH().querySelector('[data-ovl]').addEventListener('click',e=>{if(e.target.hasAttribute('data-ovl'))cerrar()});
}
function formAlumno(id){
  const a=id?alumnoDe(id):null;
  abrir('<h3>'+(a?'Editar alumno':'Nuevo alumno')+'</h3>'
   +'<div class="f"><label>Nombre del alumno</label><input id="faNom" value="'+esc(a?a.nombre:'')+'" placeholder="Ej. María Fernanda Ríos" autocomplete="off"></div>'
   +'<div class="f"><label>Nota (opcional)</label><input id="faNota" value="'+esc(a&&a.nota?a.nota:'')+'" placeholder="Colegio, grado, apoderado, teléfono…" autocomplete="off"></div>'
   +'<div class="btns">'+(a?'<button class="btn btn-d" data-act="borrarAlumno" data-id="'+esc(a.id)+'">Eliminar</button>':'')
   +'<button class="btn btn-s" data-act="cerrar">Cancelar</button><button class="btn btn-p" data-act="guardarAlumno" data-id="'+esc(a?a.id:'')+'">Guardar</button></div>');
  setTimeout(()=>document.getElementById('faNom')?.focus(),60);
}
let F={};
function formClase(claseId,alumnoPre){
  const c=claseId?S.clases.find(x=>x.id===claseId):null;
  F=c?{...c}:{id:uid(),alumnoId:alumnoPre||S.sel||(S.alumnos[0]?S.alumnos[0].id:''),fecha:hoy(),curso:'',tema:'',horas:1,modalidad:'virtual',pasaje:true,pagado:false,creado:Date.now()};
  if(!c&&!F.alumnoId){cerrar();toast('Primero agrega un alumno');return formAlumno()}
  const cursos=[...new Set(S.clases.map(x=>x.curso).filter(Boolean))];
  abrir('<h3>'+(c?'Editar clase':'Nueva clase')+'</h3>'
   +'<div class="f"><label>Alumno</label><select id="fcAl">'+S.alumnos.map(a=>'<option value="'+esc(a.id)+'"'+(a.id===F.alumnoId?' selected':'')+'>'+esc(a.nombre)+'</option>').join('')+'</select></div>'
   +'<div class="f2"><div class="f"><label>Fecha</label><input type="date" id="fcFecha" value="'+esc(F.fecha)+'"></div>'
   +'<div class="f"><label>Horas dictadas</label><input type="number" step="0.25" min="0" id="fcHoras" value="'+esc(F.horas)+'" inputmode="decimal"></div></div>'
   +'<div class="quick" style="margin:-6px 0 12px">'+[0.5,1,1.5,2,2.5,3].map(x=>'<button data-act="qh" data-h="'+x+'">'+x+' h</button>').join('')+'</div>'
   +'<div class="f"><label>Curso</label><input id="fcCurso" list="dlCursos" value="'+esc(F.curso)+'" placeholder="Ej. Matemática, Física" autocomplete="off">'
   +'<datalist id="dlCursos">'+cursos.map(x=>'<option value="'+esc(x)+'">').join('')+'</datalist></div>'
   +'<div class="f"><label>Tema tratado</label><input id="fcTema" value="'+esc(F.tema)+'" placeholder="Ej. Ecuaciones de segundo grado" autocomplete="off"></div>'
   +'<div class="f"><label>Modalidad</label><div class="seg" id="fcMod">'
   +'<button data-act="mod" data-m="virtual"'+(F.modalidad==='virtual'?' class="on"':'')+'>Virtual</button>'
   +'<button data-act="mod" data-m="presencial"'+(F.modalidad==='presencial'?' class="on"':'')+'>Presencial</button></div></div>'
   +'<div class="chk'+(F.modalidad==='presencial'?'':' hide')+'" id="fcPasWrap"><input type="checkbox" id="fcPas"'+(F.pasaje?' checked':'')+'><div>Sumar pasajes ('+esc(soles(S.cfg.pasaje))+')</div></div>'
   +'<div class="chk"><input type="checkbox" id="fcPag"'+(F.pagado?' checked':'')+'><div>Ya me pagó esta clase</div></div>'
   +'<div class="calcBox"><div class="t"><span style="font-size:13px;font-weight:650;color:var(--mut)">Total a cobrar</span><b id="fcTotal">—</b></div><div class="d" id="fcDet"></div></div>'
   +'<div class="btns">'+(c?'<button class="btn btn-d" data-act="borrarClase" data-id="'+esc(c.id)+'">Eliminar</button>':'')
   +'<button class="btn btn-s" data-act="cerrar">Cancelar</button><button class="btn btn-p" data-act="guardarClase">Guardar</button></div>');
  ['fcAl','fcFecha','fcHoras','fcCurso','fcTema','fcPas','fcPag'].forEach(id=>{
    const el=document.getElementById(id);if(el)el.addEventListener('input',leerForm)});
  leerForm();
}
function leerForm(){
  const g=id=>document.getElementById(id);
  if(!g('fcHoras'))return;
  F.alumnoId=g('fcAl').value;F.fecha=g('fcFecha').value;F.horas=parseFloat(g('fcHoras').value)||0;
  F.curso=g('fcCurso').value.trim();F.tema=g('fcTema').value.trim();
  F.pasaje=g('fcPas').checked;F.pagado=g('fcPag').checked;
  g('fcPasWrap').classList.toggle('hide',F.modalidad!=='presencial');
  const k=calcular(F.horas,F.modalidad,F.pasaje);
  g('fcTotal').textContent=soles(k.total);
  const p=[hhmm(F.horas)+' × '+soles(k.tarifa)+'/h = '+soles(k.clase)];
  if(k.pasaje)p.push('pasajes '+soles(k.pasaje));
  g('fcDet').textContent=p.join('  +  ');
}
function guardarClase(){
  leerForm();
  if(!F.alumnoId){toast('Elige un alumno');return}
  if(!(F.horas>0)){toast('Indica las horas dictadas');return}
  if(!F.fecha){toast('Indica la fecha');return}
  const k=calcular(F.horas,F.modalidad,F.pasaje);
  putClase({...F,tarifaHora:k.tarifa,pasajeMonto:k.pasaje,total:Math.round(k.total*100)/100,actualizado:Date.now()});
  cerrar();toast('Clase registrada · '+soles(k.total));
}

/* ---------------- eventos ---------------- */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act],[data-v]');if(!b)return;
  const v=b.dataset.v;
  if(v){S.view=v;if(v!=='alumnos')S.sel=null;render();window.scrollTo({top:0,behavior:'smooth'});return}
  const a=b.dataset.act,id=b.dataset.id;
  switch(a){
    case 'mes':S.mes=b.dataset.m;render();break;
    case 'rMes':S.rMes=b.dataset.m;render();break;
    case 'rAl':S.rAl=id;render();break;
    case 'repDe':S.rAl=id;S.rMes=S.mes;S.view='reporte';S.sel=null;render();window.scrollTo(0,0);break;
    case 'verAlumno':S.sel=id;render();window.scrollTo(0,0);break;
    case 'volver':S.sel=null;render();break;
    case 'nuevoAlumno':formAlumno();break;
    case 'editarAlumno':formAlumno(S.sel);break;
    case 'guardarAlumno':{
      const nom=document.getElementById('faNom').value.trim();
      if(!nom){toast('Escribe el nombre');return}
      const nota=document.getElementById('faNota').value.trim(),prev=id?alumnoDe(id):null;
      putAlumno({id:id||uid(),nombre:nom,nota,creado:prev?prev.creado:Date.now()});
      cerrar();toast(prev?'Alumno actualizado':'Alumno agregado: '+nom);break;
    }
    case 'borrarAlumno':{
      const al=alumnoDe(id),n=S.clases.filter(c=>c.alumnoId===id).length;
      abrir('<h3>¿Eliminar a '+esc(al?al.nombre:'')+'?</h3><div class="note" style="padding:0 0 14px">Se borrarán también sus '+n+(n===1?' clase registrada':' clases registradas')+'. No se puede deshacer.</div>'
       +'<div class="btns"><button class="btn btn-s" data-act="cerrar">Cancelar</button><button class="btn btn-p" style="background:var(--bad)" data-act="borrarAlumnoOk" data-id="'+esc(id)+'">Sí, eliminar</button></div>');break;
    }
    case 'borrarAlumnoOk':delAlumno(id);S.sel=null;cerrar();toast('Alumno eliminado');break;
    case 'nuevaClase':formClase(null,id);break;
    case 'editarClase':formClase(id);break;
    case 'guardarClase':guardarClase();break;
    case 'borrarClase':delClase(id);cerrar();toast('Clase eliminada');break;
    case 'mod':F.modalidad=b.dataset.m;[...document.querySelectorAll('#fcMod button')].forEach(x=>x.classList.toggle('on',x.dataset.m===F.modalidad));leerForm();break;
    case 'qh':document.getElementById('fcHoras').value=b.dataset.h;leerForm();break;
    case 'cobrarTodo':{
      const pend=clasesFiltradas(S.sel,S.mes).filter(c=>!c.pagado);
      pend.forEach(c=>putClase({...c,pagado:true,actualizado:Date.now()}));
      toast(pend.length+(pend.length===1?' clase cobrada':' clases marcadas como cobradas'));break;
    }
    case 'guardarCfg':{
      const n=i=>parseFloat(document.getElementById(i).value);
      const v=n('cfgV'),p=n('cfgP'),t=n('cfgT');
      if(!(v>=0&&p>=0&&t>=0)){toast('Revisa los montos');return}
      S.cfg={virtual:v,presencial:p,pasaje:t};putCfg();toast('Tarifas guardadas');break;
    }
    case 'genImg':generarImagen();break;
    case 'bajarImg':bajarImg();break;
    case 'exportar':exportar();break;
    case 'expJson':expJson();break;
    case 'impJson':document.getElementById('impFile').click();break;
    case 'cerrar':cerrar();break;
  }
});
document.getElementById('fabNew').addEventListener('click',()=>formClase(null,S.sel));
document.addEventListener('keydown',e=>{if(e.key==='Escape')cerrar()});
document.addEventListener('change',e=>{
  if(e.target.id==='impFile'&&e.target.files[0]){impJson(e.target.files[0]);e.target.value=''}
});
loadLocal();render();initDB();
