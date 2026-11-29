import {Scope,toMeshData,bounds,type Part,type ManifoldToplevel,type CrossSection,type Manifold} from '@bdl/geometry';
import type {SvgArtwork} from '../../coaster/src/svg.ts';
import {validateArtwork} from '../../stamp/src/validation.ts';
import {sanitize,type Params} from './params.ts';
export interface Design{text?:SvgArtwork;extra?:SvgArtwork;}
export interface Result{parts:Part[];imprint:Part[];assembled:Part[];opened:Part[];warnings:string[];}
export function build(M:ManifoldToplevel,input:Params,design:Design={}):Result{
 const p=sanitize(input),s=new Scope(),t=<T extends {delete():void}>(v:T)=>s.t(v),C=M.CrossSection;
 try{
 const warnings=['Prototipo: collauda la coppia su carta prima dell’uso definitivo.'];
 const rect=(w:number,h:number,r:number)=>t(t(C.square([w-2*r,h-2*r],true)).offset(r,'Round',2,48));
 const outline=p.shape==='round'?t(C.circle(p.width/2,96)):p.shape==='oval'?t(t(C.circle(1,96)).scale([p.width/2,p.height/2])):rect(p.width,p.height,Math.min(p.radius,Math.min(p.width,p.height)/2-1));
 const safe=t(outline.offset(-3,'Round',2,40));
 const artwork=(value:SvgArtwork|undefined,size:number,x:number,y:number,angle:number,maxHeight?:number)=>{
  const a=validateArtwork(value);if(!a)return;
  const raw=t(C.union(a.shapes.map(r=>t(C.ofPolygons(r,'EvenOdd'))))),b=raw.bounds(),w=b.max[0]-b.min[0],h=b.max[1]-b.min[1];
  if(raw.isEmpty()||w<=0||h<=0)return;
  const k=maxHeight===undefined?size/Math.max(w,h):Math.min(size/w,maxHeight/h);
  return t(t(t(t(raw.translate([-(b.max[0]+b.min[0])/2,-(b.max[1]+b.min[1])/2])).scale(k)).rotate(angle)).translate([x,y]));
 };
 const fit=p.shape==='rect'?1:.7;
 const text=artwork(design.text,(p.width-8)*fit*p.textSize/100,p.x,p.y,p.angle,((p.shape==='round'?p.width:p.height)-8)*fit*p.textSize/100);
 let extra=artwork(design.extra,p.extraSize,p.extraX,p.extraY,p.extraAngle);
 if(extra&&p.extraThicken)extra=t(extra.offset(p.extraThicken/2,'Round',2,32));
 const features:CrossSection[]=[],imprint:Part[]=[{id:'paper',name:'Carta · anteprima impronta',color:'#ffffff',mesh:toMeshData(t(outline.extrude(.5)))}];
 for(const [id,raw]of [['text',text],['extra',extra]] as const){
  if(!raw)continue;const clipped=t(raw.intersect(safe));
  if(t(raw.subtract(clipped)).area()>.01)warnings.push('Disegno fuori dalla matrice: spostalo o ridimensionalo.');
  if(clipped.isEmpty())continue;features.push(clipped);
  imprint.push({id,name:id==='text'?'Testo':'SVG / icona',color:'#111111',mesh:toMeshData(t(t(clipped.extrude(.3)).translate([0,0,.5])))});
 }
 if(p.frame){
  const frame=t(t(outline.offset(-2,'Round',2,32)).subtract(t(outline.offset(-2-p.frameWidth,'Round',2,32))));
  features.push(frame);imprint.push({id:'frame',name:'Cornice',color:'#111111',mesh:toMeshData(t(t(frame.extrude(.3)).translate([0,0,.5])))});
 }
 if(!features.length)warnings.push('Aggiungi testo, SVG o icona per creare l’impronta.');
 const detail=t(C.union(features)),ob=outline.bounds(),w=ob.max[0]-ob.min[0],edge=ob.max[1],axisY=edge+8,axisZ=p.base+p.paper/2;
 const box=(sx:number,sy:number,sz:number,x:number,y:number,z:number)=>t(t(M.Manifold.cube([sx,sy,sz],true)).translate([x,y,z]));
 const cylinderX=(length:number,r:number,x:number,y:number,z:number)=>t(t(t(M.Manifold.cylinder(length,r,r,64)).rotate([0,90,0])).translate([x,y,z]));
 let lower=t(outline.extrude(p.base)),upper=t(t(outline.extrude(p.base)).translate([0,0,p.base+p.paper]));
 if(!detail.isEmpty()){
  lower=t(lower.add(t(t(detail.extrude(p.relief+.02)).translate([0,0,p.base-.02]))));

 }
 const span=w*.7,ear=8,r=4,shaft=2,bridgeStart=edge-(ob.max[1]-ob.min[1])*.3,bridgeDepth=axisY-bridgeStart+1,bridgeY=(bridgeStart+axisY+1)/2;
 for(const x of [-span/2,span/2-ear]){
  const bridge=box(ear,bridgeDepth,p.base,x+ear/2,bridgeY,p.base/2);
  const barrel=cylinderX(ear,r,x,axisY,axisZ),hole=cylinderX(ear+2,shaft+p.hingeGap,x-1,axisY,axisZ);
  lower=t(t(t(lower.add(bridge)).add(barrel)).subtract(hole));
 }
 const start=-span/2+ear+p.hingeGap,length=span-2*ear-2*p.hingeGap;
 const bridge=box(length,bridgeDepth,p.base,0,bridgeY,p.base*1.5+p.paper);
 const barrel=cylinderX(length,r,start,axisY,axisZ),hole=cylinderX(length+2,shaft+p.hingeGap,start-1,axisY,axisZ);
 upper=t(t(t(upper.add(bridge)).add(barrel)).subtract(hole));
 if(!detail.isEmpty()){
  const cavity=t(detail.offset(p.fit,'Round',2,40));
  // Leave room for compressed paper between the raised face and the cavity floor.
  const cavityDepth=p.relief-p.paper*.25;
  upper=t(upper.subtract(t(t(cavity.extrude(cavityDepth+.02)).translate([0,0,p.base+p.paper-.02]))));
 }
 const pinRadius=shaft+p.hingeGap-.15,grooveRadius=1.5,grooveStart=span+1.85,grooveDepth=1.9;
 const pin=t(M.Manifold.union([
  t(M.Manifold.cylinder(1.5,3.5,3.5,64)),
  t(M.Manifold.cylinder(grooveStart,pinRadius,pinRadius,64)),
  t(t(M.Manifold.cylinder(grooveDepth+.04,grooveRadius,grooveRadius,64)).translate([0,0,grooveStart-.02])),
  t(t(M.Manifold.cylinder(1.2,pinRadius,pinRadius-.35,64)).translate([0,0,grooveStart+grooveDepth-.02])),
 ]));
 const clipOutline=t(t(C.circle(4,48)).subtract(t(C.union([
  t(C.circle(1.6,48)),t(t(C.square([2.8,5],true)).translate([0,-2.5])),
 ]))));
 const clip=t(clipOutline.extrude(1.6));
 const put=(id:string,name:string,m:Manifold,color=p.color):Part=>{
  if(m.status()!=='NoError'||m.isEmpty()||m.volume()<=0||m.decompose().map(t).length!==1)throw new Error('Geometria non valida: '+name);
  return {id,name,color,mesh:toMeshData(m)};
 };
 const bottom=put('male','Matrice inferiore · rilievo',lower),top=put('female','Matrice superiore · incavo',upper,'#333333');
 const flat=(part:Part,flip=false):Part=>{
  const positions=part.mesh.positions.slice();
  if(flip)for(let i=1;i<positions.length;i+=3){positions[i]=-positions[i];positions[i+1]=-positions[i+1];}
  const b=bounds([{...part,mesh:{...part.mesh,positions}}]);
  for(let i=2;i<positions.length;i+=3)positions[i]-=b.min[2];
  return {...part,mesh:{...part.mesh,positions}};
 };
 const pinPart=put('pin','Perno cerniera · inserire senza forzare',pin);
 const clipPart=put('clip','Fermo del perno',clip);
 const openedUpper=t(t(t(upper.translate([0,-axisY,-axisZ])).rotate([-115,0,0])).translate([0,axisY,axisZ]));
 const mountedPin=t(t(pin.rotate([0,90,0])).translate([-span/2-1.6,axisY,axisZ]));
 const hingePin=put('pin','Perno montato',mountedPin,'#111111');
 const mountedClip=t(t(clip.rotate([0,90,0])).translate([span/2+.4,axisY,axisZ]));
 const retainer=put('clip','Fermo montato',mountedClip,'#111111');
 return {parts:[flat(bottom),flat(top,true),pinPart,clipPart],imprint,assembled:[bottom,top,hingePin,retainer],
  opened:[bottom,put('female','Matrice superiore aperta',openedUpper,'#333333'),hingePin,retainer],warnings};
 }finally{s.free();}
}
