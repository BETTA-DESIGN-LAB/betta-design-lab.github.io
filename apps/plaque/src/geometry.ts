import {Scope,toMeshData,type Part,type CrossSection,type Manifold,type ManifoldToplevel,type Vec2} from '@bdl/geometry';
import type {SvgArtwork} from '../../coaster/src/svg.ts';
import {validateArtwork} from '../../stamp/src/validation.ts';
import {sanitize,type Params} from './params.ts';
export interface Design{text?:SvgArtwork;extra?:SvgArtwork;outline?:SvgArtwork;icon?:SvgArtwork;}
export interface Result{parts:Part[];face:Part[];assembled:Part[];warnings:string[];editable:Part[];}
export function build(M:ManifoldToplevel,input:Params,design:Design={}):Result{
 const p=sanitize(input),scope=new Scope(),t=<T extends {delete():void}>(v:T)=>scope.t(v),C=M.CrossSection,warnings:string[]=[];
 try{
 const circle=(r:number)=>t(C.circle(r,96)),rect=(w:number,h:number,r=0)=>r>.01?t(t(C.square([Math.max(.01,w-2*r),Math.max(.01,h-2*r)],true)).offset(r,'Round',2,48)):t(C.square([w,h],true));
 const fit=(a:SvgArtwork|undefined,w:number,h:number)=>{
  a=validateArtwork(a);if(!a)return;
  const raw=t(C.union(a.shapes.map(r=>t(C.ofPolygons(r,'EvenOdd')))));if(raw.isEmpty())return;
  const b=raw.bounds(),k=Math.min(w/(b.max[0]-b.min[0]),h/(b.max[1]-b.min[1]));
  return t(t(raw.translate([-(b.min[0]+b.max[0])/2,-(b.min[1]+b.max[1])/2])).scale(k));
 };
 let outline:CrossSection;
 if(p.shape==='svg'){const a=fit(design.outline,p.width,p.height);if(!a)throw Error('Carica un SVG per la sagoma.');outline=a;}
 else if(p.shape==='round')outline=t(circle(1).scale([p.width/2,p.height/2]));
 else if(p.shape==='rect')outline=rect(p.width,p.height,p.radius);
 else if(p.shape==='bone'){
  // Riferimento utente: fascia centrale rettilinea alta metà sagoma,
  // quattro lobi quasi circolari e piccoli incavi laterali raccordati.
  const curve=(a:Vec2,b:Vec2,c:Vec2,d:Vec2)=>Array.from({length:32},(_,i):Vec2=>{const u=i/32,v=1-u;return[v*v*v*a[0]+3*v*v*u*b[0]+3*v*u*u*c[0]+u*u*u*d[0],v*v*v*a[1]+3*v*v*u*b[1]+3*v*u*u*c[1]+u*u*u*d[1]];});
  const quarter=[...curve([0,.25],[.13,.25],[.26,.25],[.385,.25]),...curve([.385,.25],[.412,.25],[.425,.255],[.43,.282]),...curve([.43,.282],[.451,.411],[.57,.5],[.715,.5]),...curve([.715,.5],[.8724,.5],[1,.388],[1,.25]),...curve([1,.25],[1,.164],[.947,.083],[.88,.047]),...curve([.88,.047],[.86,.035],[.85,.018],[.85,0]),[.85,0] as Vec2];
  const right=[...quarter,...quarter.slice(0,-1).reverse().map(([x,y]):Vec2=>[x,-y])];
  const points=[...right,...right.slice(1,-1).reverse().map(([x,y]):Vec2=>[-x,y])];
  const raw=t(C.ofPolygons([points],'EvenOdd')),b=raw.bounds();
  outline=t(t(raw.translate([-(b.min[0]+b.max[0])/2,-(b.min[1]+b.max[1])/2])).scale([p.width/(b.max[0]-b.min[0]),p.height/(b.max[1]-b.min[1])]));
 }
 else if(p.shape==='door'){
  const headY=p.height/2-p.width/2,outer=t(C.union([t(rect(p.width,p.height-p.width/2,8).translate([0,-p.width/4])),t(circle(p.width/2).translate([0,headY]))]));
  const hole=t(circle(p.handleDiameter/2).translate([0,headY]));
  outline=t(outer.subtract(hole));
  if(p.handleOpening){const gap=Math.min(14,Math.max(9,p.handleDiameter*.24));outline=t(outline.subtract(t(rect(p.width/2+2,gap).translate([p.width/4,headY+p.handleDiameter*.22]))));}
 }
 else{
  let pts:Vec2[];
  if(p.shape==='heart')pts=Array.from({length:160},(_,i)=>{const a=2*Math.PI*i/160;return[16*Math.sin(a)**3,13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)]as Vec2;});
  else if(p.shape==='shield'){
   const curve=(a:Vec2,b:Vec2,c:Vec2,d:Vec2)=>Array.from({length:41},(_,i):Vec2=>{const u=i/40,v=1-u;return[v*v*v*a[0]+3*v*v*u*b[0]+3*v*u*u*c[0]+u*u*u*d[0],v*v*v*a[1]+3*v*v*u*b[1]+3*v*u*u*c[1]+u*u*u*d[1]];});
   pts=[[-.5,.5],[.5,.5],[.5,.08],...curve([.5,.08],[.5,-.2],[.32,-.36],[0,-.5]),...curve([0,-.5],[-.32,-.36],[-.5,-.2],[-.5,.08])];
  }
  else pts=[[-1,-1],[1,-1],[1,0],...Array.from({length:81},(_,i)=>[Math.cos(i*Math.PI/80),Math.sin(i*Math.PI/80)]as Vec2)];
  const raw=t(C.ofPolygons([pts],'EvenOdd')),b=raw.bounds();outline=t(t(raw.translate([-(b.max[0]+b.min[0])/2,-(b.max[1]+b.min[1])/2])).scale([p.width/(b.max[0]-b.min[0]),p.height/(b.max[1]-b.min[1])]));
 }
 if(outline.decompose().map(t).length!==1)throw Error('La sagoma SVG deve essere un pezzo collegato. Unisci le parti nel convertitore SVG.');
 const box=outline.bounds(),bottom=box.min[1],top=box.max[1],w=box.max[0]-box.min[0],h=top-bottom,desk=p.shape!=='door'&&(p.support==='desk'||p.support==='inclined');
 let safe=t(outline.offset(-2.2,'Round',2,48));
 if(p.shape==='door'){const headY=p.height/2-p.width/2,bodyTop=headY-p.handleDiameter/2-5,bodyBottom=-p.height/2+3;safe=t(safe.intersect(t(rect(p.width,bodyTop-bodyBottom).translate([0,(bodyTop+bodyBottom)/2]))));}if(safe.isEmpty())throw Error('Sagoma troppo sottile per testo e fissaggi.');
 let stand:Manifold|undefined;
 if(desk){
  const standWidth=Math.max(22,Math.min(w*.55,120)),neck=t(outline.intersect(rect(.1,h+20))),joinY=neck.isEmpty()?bottom:neck.bounds().min[1],tongueBottom=bottom-8,tongueTop=Math.max(bottom+4,joinY+4),tongue=t(rect(standWidth*.65,tongueTop-tongueBottom).translate([0,(tongueTop+tongueBottom)/2]));
  outline=t(outline.add(tongue));
  if(outline.decompose().map(t).length!==1)throw Error('La sagoma non raggiunge l’attacco centrale: scegli un fissaggio posteriore.');
  const depth=Math.max(30,Math.min(110,h*.6)),base=rect(standWidth+12,depth,5),tilt=p.support==='inclined'?15:0;
  let slot=t(t(rect(standWidth*.65+2*p.clearance,p.thickness+2*p.clearance).extrude(40)).translate([0,0,-20]));
  const a=(90-tilt)*Math.PI/180,origin=11-8*Math.sin(a)+p.thickness/2*Math.cos(a);
  slot=t(t(slot.rotate([-tilt,0,0])).translate([0,(10-origin)*Math.tan(tilt*Math.PI/180),10]));
  const aboveFloor=t(t(M.Manifold.cube([w+50,200,50],true)).translate([0,0,27]));
  stand=t(t(base.extrude(11)).subtract(t(slot.intersect(aboveFloor))));
 }
 const cuts:CrossSection[]=[];
 if(p.shape!=='door'&&(p.support==='wall'||p.support==='hang')){
  for(const sign of [-1,1]){
   const x=sign*w*p.holeSpread/200,strip=t(outline.intersect(t(rect(.1,h+50).translate([x,0]))));if(strip.isEmpty())throw Error('Sposta i fori verso il centro della sagoma.');
   const sy=strip.bounds(),r=p.holeDiameter/2;let y=sy.max[1]-1;
   if(p.support==='wall'){
    const target=Math.max(sy.min[1]+r+2,Math.min(sy.max[1]-r-2,sy.max[1]-8+p.holeY));
    const candidates=[target,...Array.from({length:41},(_,i)=>sy.min[1]+(sy.max[1]-sy.min[1])*i/40)].sort((a,b)=>Math.abs(a-target)-Math.abs(b-target));
    const valid=candidates.find(v=>t(t(t(circle(r+1.5).translate([x,v])).subtract(outline))).area()<.001);
    if(valid===undefined)throw Error('I fori non entrano nella sagoma: riduci la distanza o il diametro.');y=valid;
   }
   const hole=t(circle(r).translate([x,y]));
   if(p.support==='hang')outline=t(outline.add(t(circle(r+2.5).translate([x,y]))));
   else if(t(t(hole.offset(1.5)).subtract(outline)).area()>.001)throw Error('Il foro esce dalla sagoma: riduci la distanza o cambia posizione.');
   cuts.push(hole);
  }
 }
 const placed=(a:SvgArtwork|undefined,size:number,x:number,y:number,angle:number,maxH=size)=>{const raw=fit(a,size,maxH);return raw?t(t(raw.rotate(angle)).translate([x,y])):undefined;};
 const textCenter=p.shape==='door'?(safe.bounds().min[1]+safe.bounds().max[1])/2:0,textHeight=p.shape==='door'?safe.bounds().max[1]-safe.bounds().min[1]:h-5;
 let text=placed(design.text,(w-5)*p.textSize/100,p.x,p.y+textCenter,p.angle,textHeight*.8*p.textSize/100);
 if(text){
  const raw=text;let lo=0,hi=1;
  for(let i=0;i<16;i++){const k=(lo+hi)/2,scaled=t(t(t(raw.translate([-p.x,-(p.y+textCenter)])).scale(k)).translate([p.x,p.y+textCenter]));if(t(scaled.subtract(safe)).area()<.005)lo=k;else hi=k;}
  text=t(t(t(raw.translate([-p.x,-(p.y+textCenter)])).scale(Math.max(.001,lo))).translate([p.x,p.y+textCenter]));
  if(lo<.05){text=undefined;warnings.push('Sposta il testo verso l’interno della forma.');}
 }
 let extra=placed(design.extra,p.extraSize,p.extraX,p.extraY,p.extraAngle);if(extra&&p.extraThicken)extra=t(extra.offset(p.extraThicken/2,'Round',2,32));
 const decorations:{id:string;shape:CrossSection}[]=[];
 for(const [id,shape]of [['text',text],['extra',extra],['icon',placed(design.icon,p.iconSize,p.iconX,p.iconY,p.iconAngle)]]as const)if(shape){const clipped=t(shape.intersect(safe));if(t(shape.subtract(clipped)).area()>.01)warnings.push('SVG / icona tagliato al bordo: spostalo o ridimensionalo.');if(!clipped.isEmpty())decorations.push({id,shape:clipped});}
 if(p.frame){const a=t(safe.offset(.8)),b=t(a.offset(-p.frameWidth));decorations.push({id:'frame',shape:t(a.subtract(b))});}
 const through=cuts.length?t(C.union(cuts)):undefined;
 if(through)outline=t(outline.subtract(through));
 let plate=t(outline.extrude(p.thickness));
 if(p.shape!=='door'&&(p.support==='magnet'||p.support==='adhesive')){
  let count=0;
  for(const sign of [-1,1]){
   const pocket=p.support==='magnet'?circle(p.magnetDiameter/2+p.clearance):rect(Math.min(25,w*.22),Math.min(15,h*.3),2),d=p.support==='magnet'?p.magnetDepth:Math.min(.6,p.thickness-1);
   search:for(const x of [.23,.32,.12])for(const y of [0,-h*.15,h*.15,-h*.3,h*.3]){const candidate=t(pocket.translate([sign*w*x,y]));if(t(t(candidate.offset(1.5)).subtract(outline)).area()<.001){plate=t(plate.subtract(t(candidate.extrude(d))));count++;break search;}}
  }
  if(!count)throw Error('Le sedi posteriori non entrano nella sagoma: riduci il diametro o aumenta le misure.');
  warnings.push(count+' sedi posteriori · '+(p.support==='magnet'?'magneti da incollare dopo la stampa':'adesivo da applicare dopo la stampa')+'.');
 }
 const onFace:Part[]=[],loose:Part[]=[],editable:Part[]=[];
 const part=(id:string,name:string,color:string,m:Manifold):Part=>{if(m.isEmpty()||m.status()!=='NoError'||m.volume()<=0)throw Error('Geometria non valida: '+name);return{id,name,color,mesh:toMeshData(m)};};
 // Un solo inserto per le sovrapposizioni evita volumi concorrenti nello slicer.
 let used=t(outline.subtract(outline));
 for(const {id,shape}of decorations){
  let clipped=t(shape.subtract(used));used=t(used.add(shape));if(through)clipped=t(clipped.subtract(through));if(clipped.isEmpty())continue;
  const depth=p.mode==='engrave'?Math.min(p.relief,p.thickness-1):p.separate?p.seatDepth:p.mode==='inlay'?Math.min(p.relief,p.thickness-1):0;
  const clearance=p.separate&&p.mode!=='engrave'?p.clearance:0;
  if(depth>0){const cut=clearance?t(clipped.offset(clearance,'Round',2,32)):clipped;plate=t(plate.subtract(t(t(cut.extrude(depth+.02)).translate([0,0,p.thickness-depth]))));}
  if(p.mode==='engrave'){editable.push(part(id,'Anteprima incisione',p.artColor,t(t(clipped.extrude(.03)).translate([0,0,p.thickness-depth+.01]))));continue;}
  const height=(p.mode==='relief'?p.relief:0)+depth,detail=t(clipped.extrude(Math.max(.2,height-(p.separate?.1:0))));
  onFace.push(part(id,id==='text'?'Scritta':id==='extra'?'SVG / icona':'Cornice',p.artColor,t(detail.translate([0,0,p.thickness-depth+(p.separate?.1:0)]))));
  loose.push(part(id,id==='text'?'Scritta':id==='extra'?'SVG / icona':'Cornice',p.artColor,detail));
 }
 const body=part('body','Targhetta',p.color,plate),face=[body,...onFace];
 const parts=p.separate?[body,...loose]:face.slice();let assembled=face.slice();
 if(stand){
  const foot=part('stand','Piedistallo rimovibile',p.color,stand);parts.push(foot);
  const a=(p.support==='inclined'?75:90)*Math.PI/180,lowest=bottom-8;
  const origin=11-8*Math.sin(a)+p.thickness/2*Math.cos(a);
  assembled=face.map(item=>{const v=item.mesh.positions.slice();for(let i=0;i<v.length;i+=3){const y=v[i+1]-lowest,z=v[i+2]-p.thickness/2;v[i+1]=Math.cos(a)*y-Math.sin(a)*z;v[i+2]=Math.sin(a)*y+Math.cos(a)*z+origin;}return{...item,mesh:{...item.mesh,positions:v}};});
  assembled.push(foot);
 }
 if(desk||p.separate)warnings.push('Prima della serie, verifica l’incastro con una stampa di prova.');
 return{parts,face,assembled,warnings,editable:p.mode==='engrave'?[body,...editable]:face};
 }finally{scope.free();}
}
