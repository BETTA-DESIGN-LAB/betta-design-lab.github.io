import type {EyeletInfo} from '../../shared/eyelet.ts';
import {Scope,toMeshData,type ManifoldToplevel,type Manifold,type CrossSection,type Part,type Vec2} from '@bdl/geometry';
import {thickenSvg} from '../../shared/svg-thickness.ts';
import {artworkSection} from '../../shared/artwork-geometry.ts';
import type {SvgArtwork} from '../../coaster/src/svg.ts';
import type {Design} from './geometry.ts';
import type {Params} from './params.ts';
import {readSymbols} from './decorations.ts';

const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
/** Profilo radiale originale: quattro lavorazioni su un corpo chiuso a tutto tondo. */
export function treeRadius(p:Params,z:number,angle:number){
 const t=Math.max(0,Math.min(1,z/p.treeHeight)),R=p.treeDiameter/2;
 const cone=2.4+(R-2.4)*(1-t)**.96;
 if(p.treeStyle==='waves'){
  // Parete lunga e rientro breve: falde sovrapposte, non una sinusoide a bulbi.
  // La quota del bordo varia attorno all'asse, formando cinque onde morbide.
  const q=p.treeTiers*t+.13*Math.cos(5*angle)*Math.sin(Math.PI*t),f=q-Math.floor(q);
  const u=Math.max(0,Math.min(1,(f-.68)/.16));
  const rounded=(2*u**3-3*u*u+1)*(.68/.82)+(u**3-2*u*u+u)*(.16/.82)+(-2*u**3+3*u*u);
  const rise=(f<.68?f/.82:rounded)*smooth(0,.08,f);
  const ramp=f<.84?rise:1-smooth(.84,1,f);
  return cone-Math.min(R*.3,R*.12+p.treeDepth*1.1)*ramp*(1-t);
 }
 const twist=p.treeStyle==='ribs'?0:p.treeTwist*Math.PI/180;
 const grooves=(.5-.5*Math.cos(p.treeRibs*(angle-twist*t)))**.8;
 const fade=p.treeStyle==='mixed'?1-smooth(p.treePatternEnd/100-.18,p.treePatternEnd/100+.08,t):1;
 return cone-Math.min(p.treeDepth,R*.24)*grooves*(1-t)*fade;
}

export function buildTree(M:ManifoldToplevel,p:Params,design:Design,seated=false){
 const s=new Scope(),G=M.Manifold,C=M.CrossSection,parts:Part[]=[],warnings:string[]=[];
 const adjustments:{x?:number;y?:number}={};let ringInfo:EyeletInfo|undefined;
 const H=p.treeHeight,R=p.treeDiameter/2,center=H*.43;
 try{
 const ringCount=p.treeStyle==='waves'?p.treeTiers*40:Math.max(96,p.treeTiers*24),segments=p.treeStyle==='waves'?192:Math.max(144,p.treeRibs*12);
 const surface=(delta:number)=>{
  const positions:number[]=[],triangles:number[]=[];
  for(let j=0;j<=ringCount;j++)for(let i=0;i<segments;i++){
   const z=H*j/ringCount,a=2*Math.PI*i/segments,r=Math.max(.5,treeRadius(p,z,a)+delta);
   positions.push(r*Math.cos(a),r*Math.sin(a),z);
  }
  const bottom=positions.length/3;positions.push(0,0,0);const top=positions.length/3;positions.push(0,0,H);
  for(let j=0;j<ringCount;j++)for(let i=0;i<segments;i++){
   const a=j*segments+i,b=j*segments+(i+1)%segments,c=b+segments,d=a+segments;
   triangles.push(a,b,c,a,c,d);
  }
  for(let i=0;i<segments;i++){const n=(i+1)%segments;triangles.push(bottom,n,i,top,ringCount*segments+i,ringCount*segments+n);}
  const mesh=new M.Mesh({numProp:3,vertProperties:new Float32Array(positions),triVerts:new Uint32Array(triangles)});mesh.merge();
  return s.t(new G(mesh));
 };
 const outer=surface(0);let body=outer;
 const cylinder=(r:number,h:number,z:number)=>s.t(s.t(G.cylinder(h,r,r,48)).translate([0,0,z]));
 const add=(solid:Manifold,id:string,name:string,color:string)=>{
  for(const [i,chunk]of solid.decompose().map(a=>s.t(a)).entries())if(chunk.volume()>1e-5)parts.push({id:id+'-'+i,name:name+(i?' '+(i+1):''),color,mesh:toMeshData(chunk)});
 };
 // Limite frontale conservativo: evita le coste laterali e la punta stretta.
 const left:Vec2[]=[],right:Vec2[]=[];
 for(let i=0;i<=64;i++){
  const z=3+(H*.85-3)*i/64;
  let r=Infinity;for(let j=0;j<48;j++)r=Math.min(r,treeRadius(p,z,j*Math.PI/24));
  const w=Math.max(.5,(r-1)*.8);left.push([-w,z-center]);right.push([w,z-center]);
 }
 const safe=s.t(C.ofPolygons([[...right,...left.reverse()]],'EvenOdd'));
 const fit=(art:SvgArtwork,w:number,h:number)=>{
  if(!art.shapes.length)throw new Error('SVG senza forme utilizzabili.');
  const shape=artworkSection(M,s,art),b=shape.bounds();
  const k=Math.min(w/Math.max(.001,b.max[0]-b.min[0]),h/Math.max(.001,b.max[1]-b.min[1]));
  return s.t(s.t(shape.translate([-(b.min[0]+b.max[0])/2,-(b.min[1]+b.max[1])/2])).scale([k,k]));
 };
 const drawings:{shape:CrossSection;id:string;name:string;color:string}[]=[];
 const place=(shape:CrossSection,x:number,y:number,text=false)=>{
  const fits=(k:number,dx:number,dy:number)=>s.t(s.t(s.t(shape.scale([k,k])).translate([dx,dy])).subtract(safe)).area()<1e-7;
  let dx=x,dy=y,k=1;
  if(!fits(.1,dx,dy)){
   let lo=0,hi=1;for(let i=0;i<16;i++){const t=(lo+hi)/2;if(fits(.1,x*t,y*t))lo=t;else hi=t;}dx=x*lo*.98;dy=y*lo*.98;
  }
  if(!fits(1,dx,dy)){let lo=.001,hi=1;for(let i=0;i<18;i++){const t=(lo+hi)/2;if(fits(t,dx,dy))lo=t;else hi=t;}k=lo*.995;}
  if(text&&(dx!==x||dy!==y)){adjustments.x=dx;adjustments.y=dy;}
  if(k<.99||dx!==x||dy!==y)warnings.push('Decorazione adattata al fronte dell’alberello per mantenerla intera sulla superficie.');
  return s.t(s.t(shape.scale([k,k])).translate([dx,dy]));
 };
 if(p.text.trim()&&design.text){
  const shape=s.t(fit(design.text,p.treeDiameter*.72*p.scale/100,H*Math.min(.5,.18*Math.max(1,p.text.split('\n').length))*p.scale/100).rotate(p.angle));
  drawings.push({shape:place(shape,p.x,p.y,true),id:'text',name:'Scritta',color:p.artColor});
 }
 if(design.extra)drawings.push({shape:place(s.t(thickenSvg(s,fit(design.extra,p.extraSize,p.extraSize),p.svgThicken).rotate(p.extraAngle)),p.extraX,p.extraY),id:'symbol',name:'Simbolo',color:p.extraColor});
 for(const [i,item]of readSymbols(p.symbols).entries()){
  const art=design.symbols?.find(d=>d.id===item.id)?.artwork;if(!art)continue;
  drawings.push({shape:place(s.t(thickenSvg(s,fit(art,item.size,item.size),item.thicken).rotate(item.angle)),item.x,item.y),id:'symbol-'+item.id,name:'Icona '+(i+1)+' · '+item.name,color:item.color});
 }
 if(drawings.length){
  const depth=p.mode==='relief'?(seated?.25:0):p.relief;
  const inside=depth?surface(-depth):outer,outside=p.mode==='relief'?surface(p.relief):outer;
  const layer=s.t(outside.subtract(inside)),additions:{solid:Manifold;id:string;name:string;color:string}[]=[];
  for(const d of drawings){
   const prism=s.t(s.t(s.t(d.shape.extrude(R*3)).rotate([90,0,0])).translate([0,0,center]));
   const solid=s.t(prism.intersect(layer));if(solid.isEmpty())throw new Error('Decorazione fuori dall’alberello.');
   if(p.mode!=='relief'||seated){const widened=s.t(s.t(s.t(s.t(d.shape.offset(.04,'Round',2,24)).extrude(R*3)).rotate([90,0,0])).translate([0,0,center]));body=s.t(body.subtract(s.t(widened.intersect(layer))));}
   for(const old of additions)old.solid=s.t(old.solid.subtract(solid));
   if(p.mode!=='engrave')additions.push({...d,solid});
  }
  // Perni per i dettagli sufficientemente larghi; gli altri conservano la sede.
  if(seated&&p.connection==='pins')for(const d of additions){
   const components:Manifold[]=[];
   for(const chunk of d.solid.decompose().map(a=>s.t(a))){
    const b=chunk.boundingBox(),x=(b.min[0]+b.max[0])/2,z=(b.min[2]+b.max[2])/2;
    const probe=s.t(s.t(s.t(G.cylinder(.15,.9,.9,24)).rotate([90,0,0])).translate([x,b.min[1]+.08,z]));
    if(s.t(probe.intersect(chunk)).volume()>.36){
     const pin=s.t(s.t(s.t(G.cylinder(1.2,.5,.5,24)).rotate([90,0,0])).translate([x,b.min[1]+1,z]));
     const socket=s.t(s.t(s.t(G.cylinder(1.45,.5+p.clearance,.5+p.clearance,24)).rotate([90,0,0])).translate([x,b.min[1]+1.15,z]));
     body=s.t(body.subtract(socket));components.push(s.t(chunk.add(pin)));
    }else components.push(chunk);
   }
   d.solid=s.t(G.union(components));
  }
  for(const d of additions)add(d.solid,d.id,d.name,d.color);
 }
 let topper:Manifold|undefined;
 if(p.treeStar){
  const radius=p.starSize/2,points:Vec2[]=Array.from({length:10},(_,i)=>{const a=Math.PI/2+i*Math.PI/5,r=i%2?radius*.46:radius;return [r*Math.cos(a),r*Math.sin(a)];});
  const star=s.t(s.t(s.t(s.t(C.ofPolygons([points])).extrude(3.2)).rotate([90,0,0])).translate([0,1.2,H+radius*.65]));
  const peg=cylinder(1.2,4+radius*.4,H-4);topper=s.t(star.add(peg));body=s.t(body.subtract(cylinder(1.2+p.clearance,4.2,H-4.1)));
 }
 if(p.loop){
  // Il peso grava sul corpo, non sulla stella rimovibile. Anello sul retro,
  // perpendicolare alla stella, senza alterare la vista frontale.
  const y=2.9+p.hole/2,z=H-4,a=p.loopAngle*Math.PI/180;ringInfo={center:[y*Math.cos(a),y*Math.sin(a),z],origin:[0,0]};
  const ring=s.t(s.t(s.t(s.t(C.circle(p.hole/2+1.6,64)).extrude(3.2)).rotate([90,0,90])).translate([-1.6,y,z]));
  const hole=s.t(s.t(s.t(G.cylinder(8,p.hole/2,p.hole/2,48)).rotate([0,90,0])).translate([-4,y,z]));
  body=s.t(s.t(body.add(s.t(ring.rotate([0,0,p.loopAngle-90])))).subtract(s.t(hole.rotate([0,0,p.loopAngle-90]))));
 }
 add(body,'tree','Alberello · '+({spiral:'Spirale',waves:'Onde morbide',ribs:'Coste verticali',mixed:'Liscio + spirale'}[p.treeStyle]),p.baseColor);
 if(topper){if(p.loop)topper=s.t(topper.rotate([0,0,p.loopAngle-90]));add(topper,'tree-star','Stella con innesto',p.starColor);}
 if(seated&&drawings.length&&p.mode!=='engrave')warnings.push('Le decorazioni separate hanno una piccola sede sul corpo. Controlla l’orientamento e i supporti nello slicer.');
 return {parts,warnings:[...new Set(warnings)],adjustments,ring:ringInfo};
 }finally{s.free();}
}
