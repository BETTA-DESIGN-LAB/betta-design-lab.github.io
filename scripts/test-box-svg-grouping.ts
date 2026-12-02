import assert from 'node:assert/strict';
import {loadManifold, assemblyConnections, type Part} from '@bdl/geometry';
import {toSTL} from '@bdl/export';
import {buildBox} from '../apps/box/src/geometry.ts';
import {DEFAULTS} from '../apps/box/src/params.ts';
import {validateDecorations, type Decoration} from '../apps/box/src/decoration.ts';
import {printable} from '../apps/box/src/parts.ts';
import {assembledPlates} from '../apps/box/src/assembled.ts';
const M=await loadManifold();
const rect=(x:number,y:number,w:number,h:number):[number,number][]=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const art={name:'Tre dettagli con foro.svg',shapes:[[rect(-.45,-.3,.25,.6),rect(-.4,-.2,.15,.4)],[rect(-.05,-.3,.2,.6)],[rect(.3,-.3,.15,.6)]]};
const first:Decoration={id:1,face:'lid',mode:'relief',split:false,size:30,u:0,v:0,angle:0,depth:.8,color:'#ff4b16',artwork:art};
const second:Decoration={...first,id:2,face:'front',split:true};
const solid=(p:Part)=>{const mesh=new M.Mesh({numProp:3,vertProperties:p.mesh.positions,triVerts:p.mesh.indices});mesh.merge();return new M.Manifold(mesh);};
const volume=(parts:Part[])=>parts.reduce((sum,p)=>{const m=solid(p);assert.equal(m.status(),'NoError');const v=m.volume();assert.ok(v>0);m.delete();return sum+v;},0);
for(const mode of ['relief','inlay','engrave'] as const){
 const a=buildBox(M,{...DEFAULTS,ribbed:false},[{...first,mode},second]).parts;
 const b=buildBox(M,{...DEFAULTS,ribbed:false},[{...first,mode,split:true},second]).parts;
 const pick=(parts:Part[],id:string)=>parts.filter(p=>p.id.startsWith(id));
 assert.equal(pick(a,'art-lid-1-').length,mode==='engrave'?0:1);
 assert.equal(pick(b,'art-lid-1-').length,mode==='engrave'?0:3);
 assert.deepEqual(pick(a,'art-front-2-'),pick(b,'art-front-2-'),'La scelta non modifica il secondo SVG');
 assert.ok(Math.abs(volume(a)-volume(b))<.001,'Raggruppamento senza aggiungere materiale');
 if(mode==='engrave')continue;
 const grouped=pick(a,'art-lid-1-')[0],m=solid(grouped),chunks=m.decompose();
 assert.equal(chunks.length,3,'Le isole e il foro restano intatti');chunks.forEach(c=>c.delete());m.delete();
 assert.ok(toSTL([printable(grouped)]).length>84);
 for(const connection of ['auto','seat','pins'] as const){
  const assembled=assemblyConnections(M,a,connection).parts;
  volume(assembled);assert.equal(pick(assembled,'art-lid-1-').length,1);
 }
}
const restored=validateDecorations(JSON.parse(JSON.stringify([first,second])));
assert.equal(restored[0].split,false);assert.equal(restored[1].split,true);
assert.equal(validateDecorations([{...first,split:undefined}])[0].split,true,'I progetti precedenti mantengono la suddivisione');
console.log('Scatole: scelta intero/scomposto indipendente, fori, volume, connessioni ed export STL verificati.');
for(const model of ['sliding','stackable','drawer'] as const){
 const p={...DEFAULTS,model,stackLid:true,ribbed:false};
 const source=buildBox(M,p,[{...first,mode:'inlay'},second],undefined,0).parts;
 const packed=assembledPlates(source,model,256,256);
 assert.deepEqual(packed.oversized,[]);
 assert.equal(packed.plates.flatMap(p=>p.parts).length,source.length);
 for(const plate of packed.plates)for(const group of plate.objectGroups){
  const support=plate.parts.find(p=>p.id===group.partIds.find(id=>!id.startsWith('art-')))!;
  assert.ok(support,'Ogni decorazione resta con il supporto');
  for(const id of group.partIds){
   const before=source.find(p=>p.id===id)!,after=plate.parts.find(p=>p.id===id)!;
   const originalSupport=source.find(p=>p.id===support.id)!;
   const distance=(a:Part,b:Part)=>Math.hypot(...[0,1,2].map(i=>a.mesh.positions[i]-b.mesh.positions[i]));
   assert.ok(Math.abs(distance(before,originalSupport)-distance(after,support))<.001,'Trasformazione comune: SVG nella sede anche dopo rotazione e disposizione');
  }
 }
 const spaced=buildBox(M,p,[{...first,mode:'inlay'},second]).parts;
 assert.ok(volume(source)>volume(spaced),'Il 3MF a colori non ha il gioco previsto per incollare gli inserti');
}
console.log('Scatole: 3MF assemblato a colori, intarsio senza fessure, coperchio indipendente e disposizione su tre modelli verificati.');
