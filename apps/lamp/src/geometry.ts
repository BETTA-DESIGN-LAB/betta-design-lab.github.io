import {Scope,toMeshData,type ManifoldToplevel,type Manifold,type MeshData,type Part} from '@bdl/geometry';
import {attachment,ATTACH} from "./attachment.ts";
import {sanitize,type Params} from './params.ts';
import {radiusAt,reliefAt,isPerforated} from './design.ts';
import {baseExterior,baseLift} from './base-design.ts';
/** LED Kit-001: nominal Ø59 × 8 mm; adhesive mounting, no screw holes assumed. */
export const LED={diameter:59,height:8,seatDiameter:60.4,seatHeight:8.4,neckRadius:35,fit:.2,cableSlotWidth:8,floor:3,baseHeight:17.4};
export function build(M:ManifoldToplevel,input:Params,mesh?:MeshData):{parts:Part[],warnings:string[]}{
 const p=sanitize(input),s=new Scope(),lift=baseLift(p);try{
 const cyl=(h:number,r:number,z=0)=>s.t(s.t(M.Manifold.cylinder(h,r,r,96)).translate([0,0,z]));
 const cube=(x:number,y:number,z:number,at:[number,number,number])=>s.t(s.t(M.Manifold.cube([x,y,z],true)).translate(at));
 let base=s.t(baseExterior(M,s,p).subtract(cyl(8.6,LED.seatDiameter/2,lift+3)));
 const attach=attachment(M,s);
 // Sovrapposizione interna di 0,1 mm: evita contatti solo complanari dopo
 // la traslazione della base alta senza toccare le superfici di accoppiamento.
 base=s.t(base.add(s.t(attach.ring(.2,32.3,30.2).translate([0,0,lift+ATTACH.shoulder-.1]))));
 base=s.t(base.add(s.t(attach.male().translate([0,0,lift+ATTACH.shoulder]))));
 base=attach.cable(base,lift+LED.floor,lift+ATTACH.shoulder+7);
 // Anche sulle basi più larghe il canale arriva al bordo, senza far passare la USB.
 base=s.t(base.subtract(cube(8,140,ATTACH.shoulder+7-LED.floor,[0,-70,lift+(LED.floor+ATTACH.shoulder+7)/2])));
 for(const x of [-25,25])base=s.t(base.subtract(cube(5,10,4,[x,0,lift+1.5])));
 if(lift)for(const sign of [-1,1])base=s.t(base.subtract(cube(80,8,2,[sign*60,0,lift+2.5])));
 let shade:Manifold,warnings=['LED Bambu Lab Kit-001 · prova l’incastro con il campione prima della lampada completa.'];
 if(p.baseStyle==='tripod')warnings.push('Base ad archi: controlla i supporti sotto le volte nello slicer.');
 if(p.source==='parametric'){
  const profile:[number,number][]=[[37.2,0],[37.2,10]];const inside:[number,number][]=[[35.2,0],[35.2,10]];
  for(let i=1;i<=80;i++){
    const z=10+(p.height-10)*i/80,r=radiusAt(p,z);
    profile.push([r,z]);inside.push([r-p.wall,z]);
  }
  const polygon=[...profile,...inside.reverse()];
  if(p.height<p.diameter*.7)warnings.push('Questa forma larga e bassa può richiedere supporti: controlla lo slicer o aumenta l’altezza.');
  shade=s.t(s.t(M.CrossSection.ofPolygons([polygon])).revolve(Math.max(192,p.waves*12)));
  if(p.texture!=='smooth'||p.shape==='faceted')shade=s.t(shade.warp(v=>{
   const r=Math.hypot(v[0],v[1]);if(r<.001)return;const angle=Math.atan2(v[1],v[0]),z=v[2];
   let target=r;
   if(p.shape==='faceted'){const half=Math.PI/p.sides,local=((angle+half)%(2*half)+2*half)%(2*half)-half,factor=Math.cos(half)/Math.cos(local),fade=Math.max(0,Math.min(1,(z-10)/18));target*=1+(factor-1)*fade;}
   const outer=p.texture==='ribs'||p.texture==='weave'?Math.max(0,Math.min(1,(r-radiusAt(p,z)+p.wall)/p.wall)):1;
   target+=reliefAt(p,angle,z)*Math.min(1,r/30)*outer;v[0]*=target/r;v[1]*=target/r;
  }));
  if(isPerforated(p)){
   const start=Math.max(26,10+(p.height-10)*p.patternStart/100),end=Math.min(p.height-6,10+(p.height-10)*p.patternEnd/100),span=end-start;
   const rows=Math.min(p.textureRows,Math.floor(span/8)),cuts:Manifold[]=[];
   if(rows<1)warnings.push('Zona troppo corta per i trafori: amplia la fascia lavorata.');
   for(let j=0;j<rows;j++){
    const z=start+span*(j+.5)/rows,r=radiusAt(p,z)*(p.shape==='faceted'?Math.cos(Math.PI/p.sides):1),count=Math.max(6,Math.min(p.waves,Math.floor(2*Math.PI*r/(p.holeSize+3))));
    const width=Math.min(p.holeSize,2*Math.PI*r/count*.6),height=Math.min(span/rows*.65,width*(p.texture==='slots'?2.4:1.6));
    let hole;
    if(p.texture==='diamonds')hole=s.t(M.CrossSection.ofPolygons([[[0,height/2],[-width/2,0],[0,-height/2],[width/2,0]]]));
    else{const radius=Math.min(width,height)/2;hole=s.t(s.t(M.CrossSection.square([Math.max(.01,width-2*radius),Math.max(.01,height-2*radius)],true)).offset(radius,'Round',2,32));}
    const tool=s.t(hole.extrude(p.diameter+20));
    for(let i=0;i<count;i++){const angle=(i+(j%2)*.5)*360/count;cuts.push(s.t(s.t(tool.rotate([90,0,angle+90])).translate([0,0,z])));}
   }
   if(cuts.length)shade=s.t(shade.subtract(s.t(M.Manifold.union(cuts))));
   warnings.push('Trafori passanti: controlla ponti e supporti nello slicer. Non usare la modalità vaso.');
  }
  if(['dome','drop','tiered'].includes(p.shape))warnings.push('Profilo con variazioni di pendenza: verifica gli sbalzi nello slicer.');
  // Il bordo è lo stesso solido del campione, indipendente dalla risoluzione
  // angolare della lavorazione. La piccola sovrapposizione salda il diffusore.
  shade=s.t(s.t(shade.trimByPlane([0,0,1],9.8)).add(attach.shadeNeck()));
 }else{
  if(!mesh)throw Error('Carica un file STL per creare la lampada.');
  if(mesh.indices.length/3>6000)throw Error('STL troppo dettagliato per lo svuotamento: riducilo a 6.000 triangoli o meno prima di caricarlo.');
  const raw=new M.Mesh({numProp:3,vertProperties:mesh.positions,triVerts:mesh.indices});raw.merge();let solid=s.t(new M.Manifold(raw));
  if(solid.status()!=='NoError'||solid.isEmpty()||solid.volume()<=0)throw Error('Serve uno STL chiuso con normali corrette. Ripara il modello prima di importarlo.');
  const rotations={z:[0,0,0],x:[0,-90,0],y:[90,0,0],flip:[180,0,0]} as const;solid=s.t(solid.rotate(rotations[p.orientation]));const b=solid.boundingBox(),h=b.max[2]-b.min[2];if(h<.001)throw Error('Lo STL non ha un’altezza valida.');
  solid=s.t(s.t(solid.translate([-(b.min[0]+b.max[0])/2,-(b.min[1]+b.max[1])/2,-b.min[2]])).scale(p.height/h));solid=s.t(solid.translate([-p.holeX,-p.holeY,0]));
  const box=solid.boundingBox();if(box.max[0]-box.min[0]>350||box.max[1]-box.min[1]>350)throw Error('STL troppo largo: riduci l’altezza o cambia orientamento.');
  const cut=p.height*p.cut/100;
  // Morphological erosion makes a true internal shell, preserving the external STL.
  const inner=s.t(solid.minkowskiDifference(s.t(M.Manifold.sphere(p.wall,12))));
  if(inner.isEmpty()||inner.status()!=='NoError')throw Error('Non riesco a svuotare questo STL: riduci lo spessore o semplifica il modello.');
  const aperture=s.t(M.CrossSection.circle(35.3,96));const innerSlice=s.t(inner.slice(cut));
  if(s.t(aperture.subtract(innerSlice)).area()>.05)throw Error('Spazio insufficiente per il LED: cambia il piano di apertura, sposta l’attacco o aumenta l’altezza. Serve una zona interna libera di Ø70,6 mm.');
  shade=s.t(s.t(s.t(solid.subtract(inner)).trimByPlane([0,0,1],cut)).translate([0,0,-cut]));
  const footprint=s.t(s.t(solid.slice(cut)).subtract(s.t(M.CrossSection.circle(35.2,96))));
  shade=s.t(shade.add(s.t(footprint.extrude(2))));
  const collar=s.t(cyl(10,37.2).subtract(cyl(10.2,35.2,-.1)));shade=s.t(shade.add(collar));
  shade=s.t(shade.subtract(cyl(8.4,35.2,-.1)));
  warnings.push('STL svuotato; i dettagli sottili possono restare pieni. Controlla pareti e supporti nell’anteprima dello slicer.');
 }
 // Female tracks are integrated into every new shade, including imported STL.
 shade=s.t(shade.add(attach.female()));
 const one=(m:Manifold,label:string)=>{const pieces=m.decompose();pieces.forEach(x=>s.t(x));if(m.status()!=='NoError'||m.volume()<=0||pieces.length!==1)throw Error(label+': la geometria genera parti scollegate. Cambia forma, taglio o posizione.');};one(base,'Base');one(shade,'Paralume');
 // Display locked position. LED lens remains clear of the bayonet.
 const mounted=s.t(s.t(shade.rotate([0,0,ATTACH.rotation])).translate([0,0,lift+ATTACH.shoulder]));if(s.t(base.intersect(mounted)).volume()>.05)throw Error('Il modello invade la base: sposta il taglio o l’attacco.');
 return{parts:[{id:'base',name:'Base LED · Kit-001',color:p.baseColor,mesh:toMeshData(base)},{id:'shade',name:'Paralume',color:p.shadeColor,mesh:toMeshData(mounted)}],warnings};
 }finally{s.free();}
}
export {fitSamples} from "./attachment.ts";
