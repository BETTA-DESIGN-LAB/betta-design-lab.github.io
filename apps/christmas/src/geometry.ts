import {eyeletPosition,type EyeletInfo} from '../../shared/eyelet.ts';
import {buildTree} from './tree.ts';
import {thickenSvg} from '../../shared/svg-thickness.ts';
import {Scope,toMeshData,type ManifoldToplevel,type CrossSection,type Manifold,type Part,type Vec2} from '@bdl/geometry';
import type {SvgArtwork} from '../../coaster/src/svg.ts';
import {sanitize,type Params} from './params.ts';
import {readSymbols} from './decorations.ts';
import {organicPattern} from './pattern.ts';
export interface Design{text?:SvgArtwork;extra?:SvgArtwork;symbols?:{id:string;artwork:SvgArtwork}[]}
/** Geometrie originali: ornamenti piatti e guscio ondulato in due metà. */
export function build(M:ManifoldToplevel,input:Params,design:Design={},seated=false):{parts:Part[];warnings:string[];adjustments:{x?:number;y?:number};ring?:EyeletInfo}{
 if(input.model==='tree3d')return buildTree(M,sanitize(input),design,seated);
 const p=sanitize(input),s=new Scope(),parts:Part[]=[],warnings:string[]=[],adjustments:{x?:number;y?:number}={};let ringInfo:EyeletInfo|undefined;
 try{
 const C=M.CrossSection,G=M.Manifold,R=p.size/2;
 const circle=(r:number,x=0,y=0)=>s.t(s.t(C.circle(r,64)).translate([x,y]));
 const polygon=(v:Vec2[])=>s.t(C.ofPolygons([v],'EvenOdd'));
 const rect=(w:number,h:number,x=0,y=0)=>s.t(s.t(C.square([w,h],true)).translate([x,y]));
 const union=(a:CrossSection[])=>s.t(C.union(a));
 const segment=(a:Vec2,b:Vec2,w:number)=>s.t(C.hull([circle(w/2,...a),circle(w/2,...b)]));
 const star=(r:number,n=5,inner=.46)=>polygon(Array.from({length:n*2},(_,i)=>{const a=Math.PI/2+i*Math.PI/n,k=i%2?r*inner:r;return [Math.cos(a)*k,Math.sin(a)*k] as Vec2;}));
 const flake=(r:number,w:number)=>{const arms:CrossSection[]=[];for(let i=0;i<6;i++){const a=i*Math.PI/3;const rot=(x:number,y:number):Vec2=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];arms.push(segment([0,0],rot(r,0),w));for(const at of [.48,.73])for(const sign of [-1,1])arms.push(segment(rot(r*at,0),rot(r*(at+.16),sign*r*.19),w));}return union(arms);};
 const fit=(a:SvgArtwork,w:number,h:number)=>{if(!a.shapes.length)throw new Error('SVG senza forme utilizzabili.');const c=union(a.shapes.map(v=>s.t(C.ofPolygons(v,'EvenOdd')))),b=c.bounds();const k=Math.min(w/(b.max[0]-b.min[0]),h/(b.max[1]-b.min[1]));return s.t(s.t(c.translate([-(b.max[0]+b.min[0])/2,-(b.max[1]+b.min[1])/2])).scale([k,k]));};
 const drawings:{shape:CrossSection;id:string;color:string;name?:string}[]=[];
 if(p.text.trim()&&design.text){
 let text=s.t(fit(design.text,p.size*.8*p.scale/100,p.size*Math.min(.7,.25*Math.max(1,p.text.split('\n').length))*p.scale/100).rotate(p.angle));
 // Sulla sfera il nome deve rimanere sulla superficie anteriore anche ingrandendolo.
 if(p.model==='sphere'){
 const b=text.bounds(),maxX=Math.max(Math.abs(b.min[0]),Math.abs(b.max[0])),maxY=Math.max(Math.abs(b.min[1]),Math.abs(b.max[1]));
 const k=Math.min(1,(R*.8-Math.abs(p.x))/maxX,(R*.75-Math.abs(p.y))/maxY);
 if(k>0&&k<1){text=s.t(text.scale([k*.999,k*.999]));warnings.push('La scritta ha raggiunto la dimensione massima disponibile sul fronte della pallina.');}
 }
 drawings.push({shape:s.t(text.translate([p.x,p.y])),id:'text',color:p.artColor});
 }
 if(design.extra)drawings.push({shape:s.t(s.t(thickenSvg(s,fit(design.extra,p.extraSize,p.extraSize),p.svgThicken).rotate(p.extraAngle)).translate([p.extraX,p.extraY])),id:'symbol',color:p.extraColor});
 for(const [index,item] of readSymbols(p.symbols).entries()){
  const artwork=design.symbols?.find(d=>d.id===item.id)?.artwork;if(!artwork)continue;
  drawings.push({shape:s.t(s.t(thickenSvg(s,fit(artwork,item.size,item.size),item.thicken).rotate(item.angle)).translate([item.x,item.y])),id:'symbol-'+item.id,color:item.color,name:'Icona '+(index+1)+' · '+item.name});
 }
 const append=(solid:Manifold,id:string,name:string,color:string)=>{for(const [i,component]of solid.decompose().map(a=>s.t(a)).entries())if(component.volume()>1e-5)parts.push({id:`${id}-${i}`,name:`${name}${i?' '+(i+1):''}`,color,mesh:toMeshData(component)});};
 if(p.model==='flat'){
 let outline:CrossSection;
 switch(p.shape){
 case 'tree':outline=polygon([[-R*.16,-R],[R*.16,-R],[R*.16,-R*.8],[R*.8,-R*.8],[R*.46,-R*.25],[R*.64,-R*.25],[R*.3,R*.3],[R*.46,R*.3],[0,R],[-R*.46,R*.3],[-R*.3,R*.3],[-R*.64,-R*.25],[-R*.46,-R*.25],[-R*.8,-R*.8],[-R*.16,-R*.8]]);break;
 case 'star':outline=star(R);break;
 case 'snowflake':outline=flake(R,Math.max(2.4,p.size*.045));break;
 case 'heart':outline=polygon(Array.from({length:120},(_,i)=>{const t=i*Math.PI/60;return [R*Math.sin(t)**3,R*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/16] as Vec2;}));break;
 case 'bell':outline=union([polygon([[-R*.8,-R*.65],[R*.8,-R*.65],[R*.5,-R*.3],[R*.4,R*.55],[0,R*.75],[-R*.4,R*.55],[-R*.5,-R*.3]]),circle(R*.16,0,-R*.72)]);break;
 case 'gingerbread':{
 // Profilo continuo, senza spigoli fra collo, spalle e gambe.
 const points:Vec2[]=[[0,R]];let from:Vec2=[0,1];
 const curve=(c1:Vec2,c2:Vec2,to:Vec2)=>{for(let i=1;i<=20;i++){const t=i/20,u=1-t;points.push([R*(u*u*u*from[0]+3*u*u*t*c1[0]+3*u*t*t*c2[0]+t*t*t*to[0]),R*(u*u*u*from[1]+3*u*u*t*c1[1]+3*u*t*t*c2[1]+t*t*t*to[1])]);}from=to;};
 // Testa circolare, mani corte all'altezza delle spalle e piedi pieni.
 // Disegna una metà e specchiala per mantenere le proporzioni simmetriche.
 curve([.243,1],[.44,.803],[.44,.56]);
 curve([.44,.427],[.381,.306],[.285,.225]);
 curve([.325,.215],[.382,.258],[.455,.325]);
 curve([.528,.392],[.60,.455],[.685,.425]);
 curve([.818,.378],[.846,.211],[.745,.12]);
 curve([.665,.048],[.545,-.035],[.465,-.12]);
 curve([.401,-.188],[.405,-.28],[.435,-.385]);
 curve([.464,-.486],[.527,-.571],[.585,-.66]);
 curve([.691,-.823],[.637,-.968],[.493,-.99]);
 curve([.354,-1.012],[.247,-.935],[.19,-.833]);
 curve([.139,-.742],[.065,-.61],[0,-.61]);
 points.push(...points.slice(0,-1).reverse().map(([x,y])=>[-x,y] as Vec2));
 outline=polygon(points);break;
 }
 default:outline=union([circle(R),rect(R*.38,R*.22,0,R*.98)]);
 }
 // Adatta il nome intero, senza ritagliare i tratti delle lettere.
 if(p.containText){const text=drawings.find(d=>d.id==='text');if(text){
 const envelope=p.shape==='snowflake'?s.t(C.hull([outline])):outline;
 const safe=s.t(envelope.offset(-1.4,'Round',2,32));
 const relative=s.t(text.shape.translate([-p.x,-p.y]));let x=p.x,y=p.y;
 const candidate=(k:number)=>s.t(s.t(relative.scale([k,k])).translate([x,y]));
 const fits=(c:CrossSection)=>s.t(c.subtract(safe)).area()<1e-7;
 if(!fits(text.shape)){if(!fits(candidate(.2))){x=0;y=0;if(!fits(candidate(.02)))throw new Error('La sagoma è troppo piccola per questa scritta.');let low=0,high=1;for(let i=0;i<18;i++){const mid=(low+high)/2;x=p.x*mid;y=p.y*mid;if(fits(candidate(.2)))low=mid;else high=mid;}x=p.x*low*.97;y=p.y*low*.97;adjustments.x=x;adjustments.y=y;}
 let lo=.02,hi=1;for(let i=0;i<18;i++){const mid=(lo+hi)/2;if(fits(candidate(mid)))lo=mid;else hi=mid;}text.shape=candidate(lo*.995);
 }
 }}
 let base=outline;
 if(p.style==='outline'&&p.shape!=='snowflake')base=s.t(outline.subtract(s.t(outline.offset(-Math.max(2.5,p.size*.045),'Round',2,32))));
 if(p.style==='snow'&&p.shape!=='snowflake'){
 const cuts:CrossSection[]=[],safe=s.t(outline.offset(-3,'Round',2,32)),r=p.patternSize/2;
 // Sample the real silhouette so narrow arms, branches and curved edges
 // participate too. Rotate each motif independently; never align in rows.
 for(const {point,angle,scale} of organicPattern(safe.toPolygons(),p.patternCount,p.patternSeed)){
  const motif=p.pattern==='dots'?circle(r):p.pattern==='star'?star(r):flake(r,Math.max(.7,p.patternSize*.09));
  cuts.push(s.t(s.t(s.t(motif.scale([scale,scale])).rotate(angle)).translate(point)));
 }
 base=s.t(base.subtract(s.t(union(cuts).intersect(safe))));
 }
 // Appoggi e collegamenti automatici per scritte/icone, anche sui modelli traforati.
 for(const d of drawings){const backing=s.t(d.shape.offset(1.4,'Round',2,32));base=s.t(base.add(backing));}
 let islands=base.decompose().map(a=>s.t(a));if(islands.length>1){let joined=islands[0];for(const island of islands.slice(1)){let a:Vec2=[0,0],b:Vec2=[0,0],distance=Infinity;for(const x of joined.toPolygons().flat())for(const y of island.toPolygons().flat()){const v=Math.hypot(x[0]-y[0],x[1]-y[1]);if(v<distance){distance=v;a=x;b=y;}}joined=s.t(s.t(joined.add(island)).add(segment(a,b,2.4)));}base=joined;}
 if(p.loop){const placement=eyeletPosition(s,base,p.loopAngle,p.hole,2);if(!placement)throw new Error('La sagoma non offre una posizione per l’anello.');const center=placement.center;ringInfo={center:[...center,p.thickness],origin:placement.origin};base=s.t(base.add(circle(p.hole/2+2,...center)));base=s.t(base.subtract(circle(p.hole/2,...center)));}
 let body=s.t(base.extrude(p.thickness));const solids:{solid:Manifold;id:string;color:string;name?:string}[]=[];
 for(const d of drawings){const z=p.mode==='relief'?p.thickness-(seated?.25:0):p.thickness-p.relief;const h=p.mode==='relief'?p.relief+(seated?.25:0):p.relief;const solid=s.t(s.t(d.shape.extrude(h)).translate([0,0,z]));if(p.mode!=='relief'||seated)body=s.t(body.subtract(solid));for(const old of solids)old.solid=s.t(old.solid.subtract(solid));if(p.mode!=='engrave')solids.push({...d,solid});}
 // Perni integrati sotto ciascun componente, solo dove resta materiale sufficiente.
 if(seated&&p.connection==='pins'){
  let small=false;
  for(const d of solids){const connected:Manifold[]=[];
   for(const component of d.solid.decompose().map(a=>s.t(a))){
    const z=p.mode==='relief'?p.thickness-.25:p.thickness-p.relief;
    const footprint=s.t(component.slice(z+.05)),safe=s.t(footprint.offset(-.75,'Round',2,24)),b=footprint.bounds();let anchor:Vec2|undefined;
    // Preferisce il centro e poi cerca automaticamente un punto interno al tratto.
    for(const [u,v]of [[.5,.5],...Array.from({length:49},(_,i)=>[(i%7+.5)/7,(Math.floor(i/7)+.5)/7])]){const point:Vec2=[b.min[0]+(b.max[0]-b.min[0])*u,b.min[1]+(b.max[1]-b.min[1])*v];if(s.t(circle(.05,...point).subtract(safe)).area()<1e-8){anchor=point;break;}}
    if(anchor){const depth=Math.min(.9,z-.7),pin=s.t(s.t(G.cylinder(depth+.12,.45,.55,24)).translate([anchor[0],anchor[1],z-depth]));const socket=s.t(s.t(G.cylinder(depth+.18,.55+p.clearance,.55+p.clearance,24)).translate([anchor[0],anchor[1],z-depth-.06]));body=s.t(body.subtract(socket));connected.push(s.t(component.add(pin)));}else{small=true;connected.push(component);}
   }
   d.solid=s.t(G.union(connected));
  }
  if(small)warnings.push('I dettagli troppo sottili usano una sede sagomata: non c’è spazio per un perno robusto.');
 }
 parts.push({id:'base',name:'Ornamento',color:p.baseColor,mesh:toMeshData(body)});for(const d of solids)append(d.solid,d.id,d.name??(d.id==='text'?'Nome':'Simbolo'),d.color);
 }else{
 const amp=p.profile==='smooth'?0:Math.min(p.size*.02,p.wall*.8),twist=(p.profile==='spiral'?240:p.twist)*Math.PI/180;
 const wave=(radius:number)=>s.t(s.t(G.sphere(radius,Math.max(96,Math.min(128,p.ribs*6)))).warp(v=>{const z=v[2],t=Math.acos(Math.max(-1,Math.min(1,z/radius))),phi=Math.atan2(v[1],v[0]);const distance=Math.hypot(v[0],v[1]);if(distance>1e-6){const k=(distance+amp*Math.sin(t)*Math.cos(p.ribs*phi+twist*Math.cos(t)))/distance;v[0]*=k;v[1]*=k;}v[2]+=R-1;}));
 // Materializza la deformazione prima delle booleane: elimina le relazioni
 // planari della sfera originaria e usa la stessa precisione dei file esportati.
 const warped=toMeshData(wave(R)),resetMesh=new M.Mesh({numProp:3,vertProperties:warped.positions,triVerts:warped.indices});resetMesh.merge();const outer=s.t(new G(resetMesh)),inner=s.t(s.t(s.t(outer.translate([0,0,-(R-1)])).scale(1-p.wall/R)).translate([0,0,R-1]));
 const slab=s.t(s.t(G.cube([p.size*3,p.size*3,p.size-2],true)).translate([0,0,R-1]));let body=s.t(s.t(outer.subtract(inner)).intersect(slab));
 const seam=R-1;const lowerClip=s.t(s.t(G.cube([p.size*4,p.size*4,p.size*2],true)).translate([0,0,seam-p.size]));const upperClip=s.t(s.t(G.cube([p.size*4,p.size*4,p.size*2],true)).translate([0,0,seam+p.size]));
 const eq=body.slice(seam);s.t(eq);const edge=s.t(eq.offset(-p.wall*.28,'Round',2,64));const lip=s.t(s.t(edge.extrude(2.2)).translate([0,0,seam-.2]));const male=lip;
 const female=s.t(s.t(s.t(edge.offset(p.clearance,'Round',2,64)).extrude(2.25)).translate([0,0,seam]));
 let lower=s.t(s.t(body.intersect(lowerClip)).add(male)),upper=s.t(s.t(body.intersect(upperClip)).subtract(female));
 if(p.loop){const loop=s.t(s.t(s.t(s.t(circle(p.hole/2+2).subtract(circle(p.hole/2))).extrude(4)).rotate([90,0,0])).translate([0,2,p.size-2+p.hole/2]));const turned=s.t(loop.rotate([0,0,p.loopAngle-90]));upper=s.t(upper.add(turned));const a=(p.loopAngle-90)*Math.PI/180;ringInfo={center:[(p.hole/2+2)*Math.cos(a),(p.hole/2+2)*Math.sin(a),p.size-2+p.hole/2],origin:[0,0],angleOffset:90};}
 const additions:{solid:Manifold;id:string;color:string;name?:string}[]=[];
 const centered=(solid:Manifold,factor:number)=>s.t(s.t(s.t(solid.translate([0,0,-(R-1)])).scale(factor)).translate([0,0,R-1]));
 const outside=centered(outer,1+p.relief/R),inside=centered(outer,1-(p.mode==='relief'?seated?.25:0:p.relief)/R);
 const surface0=s.t((p.mode==='relief'?outside:outer).subtract(inside));
 const guard=centered(outer,1-Math.min(.25,p.wall*.2)/R);
 let surface=s.t(s.t((p.mode==='inlay'?s.t(surface0.intersect(centered(outer,1-.02/R))):surface0).subtract(guard)).subtract(s.t(male.add(female))));
 if(p.mode==='relief'&&!seated)surface=s.t(surface.subtract(s.t(lower.add(upper))));
 for(const d of drawings){const b=d.shape.bounds();if(Math.max(Math.abs(b.min[0]),Math.abs(b.max[0]))>R*.8||Math.max(Math.abs(b.min[1]),Math.abs(b.max[1]))>R*.75)throw new Error('Sulla pallina la decorazione deve restare nel fronte: riduci la misura o avvicinala al centro.');const prism=s.t(s.t(s.t(d.shape.extrude(p.size*2)).rotate([90,0,0])).translate([0,0,R-1]));const solid=s.t(prism.intersect(surface));if(solid.isEmpty())throw new Error('Decorazione fuori dalla pallina.');if(p.mode!=='relief'||seated){const cutShape=s.t(d.shape.offset(.04,'Round',2,32)),cutPrism=s.t(s.t(s.t(cutShape.extrude(p.size*2)).rotate([90,0,0])).translate([0,0,R-1]));const cutLayer=s.t(s.t(surface0.subtract(centered(outer,1-.32/R))).subtract(s.t(male.add(female))));const cut=s.t(cutPrism.intersect(cutLayer));lower=s.t(lower.subtract(cut));upper=s.t(upper.subtract(cut));}for(const old of additions)old.solid=s.t(old.solid.subtract(solid));if(p.mode!=='engrave')additions.push({...d,solid});}
 const clean=(m:Manifold)=>{const chunks=m.decompose().map(a=>s.t(a)).sort((a,b)=>b.volume()-a.volume());if(chunks.slice(1).some(c=>c.volume()>.01))throw new Error('Decorazione troppo vicina al bordo dell’incastro: spostala verso il centro.');return chunks[0];};lower=clean(lower);upper=clean(upper);
 parts.push({id:'lower',name:'Semisfera inferiore',color:p.baseColor,mesh:toMeshData(lower)},{id:'upper',name:'Semisfera superiore',color:p.baseColor,mesh:toMeshData(upper)});
 for(const d of additions){append(s.t(s.t(d.solid.intersect(lowerClip)).subtract(lower)),d.id+'-lower',d.name?d.name+' inferiore':d.id==='text'?'Nome inferiore':'Simbolo inferiore',d.color);append(s.t(s.t(d.solid.intersect(upperClip)).subtract(upper)),d.id+'-upper',d.name?d.name+' superiore':d.id==='text'?'Nome superiore':'Simbolo superiore',d.color);}
 warnings.push('Pallina cava in due metà con incastro. Controlla i supporti nello slicer; prova l’incastro prima della stampa finale.');
 }
 return {parts,warnings,adjustments,ring:ringInfo};
 }finally{s.free();}
}
/** Le semisfere si stampano con il bordo di unione sul piatto. */
export function printParts(parts:readonly Part[]):Part[]{const tree=parts.some(p=>p.id==='tree-0');return parts.map(part=>{
 if(tree){
  const positions=new Float32Array(part.mesh.positions);let min=Infinity;
  for(let i=0;i<positions.length;i+=3){if(part.id!=='tree-0'){const y=positions[i+1];const star=part.id.startsWith('tree-star-');positions[i+1]=star?positions[i+2]:-positions[i+2];positions[i+2]=star?-y:y;}min=Math.min(min,positions[i+2]);}
  for(let i=2;i<positions.length;i+=3)positions[i]-=min;
  return {...part,mesh:{positions,indices:part.mesh.indices}};
 }
 if(part.id!=='lower')return part;const positions=new Float32Array(part.mesh.positions);for(let i=0;i<positions.length;i+=3){positions[i+1]=-positions[i+1];positions[i+2]=-positions[i+2];}return {...part,mesh:{positions,indices:part.mesh.indices}};
});}
