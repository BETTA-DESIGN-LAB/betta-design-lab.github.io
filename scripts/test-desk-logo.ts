import assert from 'node:assert/strict';
import {loadManifold,type Part,bounds} from '@bdl/geometry';
import {build} from '../apps/desk-organizer/src/geometry.ts';
import {DEFAULTS,sanitize} from '../apps/desk-organizer/src/params.ts';
import {validateLogos,type Logo} from '../apps/desk-organizer/src/logos.ts';
import {packOrganizer,objectGroups} from '../apps/desk-organizer/src/packing.ts';
import {to3MF} from '@bdl/export';import {unzipSync,strFromU8} from 'fflate';
const M=await loadManifold();
const polygon=(x:number,y:number,w:number,h:number):[number,number][]=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const artwork={name:'Logo con foro.svg',shapes:[[polygon(-.45,-.3,.5,.6),polygon(-.35,-.2,.3,.4)],[polygon(.2,-.3,.25,.6)]]};
const base:Logo={face:'front',mode:'relief',size:30,u:0,v:0,depth:.6,angle:0,color:'#111111',artwork};
const solid=(p:Part)=>{const mesh=new M.Mesh({numProp:3,vertProperties:p.mesh.positions,triVerts:p.mesh.indices});mesh.merge();return new M.Manifold(mesh);};
for(const style of ['onda','cannete'] as const)for(const shape of ['square','rounded'] as const)for(const face of ['front','back','left','right'] as const)for(const mode of ['relief','inlay','engrave'] as const){
 const p=sanitize({...DEFAULTS,style,base:false,moduleData:JSON.stringify([{id:'module-1',name:'Portapenne',shape,w:60,d:50,h:80,x:10,y:10}])});
 const r=build(M,p,{logos:{'module-1':{...base,face,mode}}});assert.equal(r.blocked,false);
 assert.equal(r.parts.length,mode==='engrave'?1:2);
 for(const part of r.parts){const m=solid(part);assert.equal(m.status(),'NoError');assert.ok(m.volume()>0);m.delete();}
 const packed=packOrganizer(r.parts,180,180,{});assert.equal(packed.warnings.length,0);assert.equal(packed.oversized.length,0);
 const body=packed.plates[0].find(p=>p.id==='module-1')!;assert.ok(Math.abs(bounds([body]).min[2])<1e-5);
 if(mode!=='engrave'){
  const logo=packed.plates[0].find(p=>p.id==='logo-module-1')!,a=solid(body),b=solid(logo),hit=a.intersect(b);assert.ok(hit.volume()<1e-4,'Colori senza volumi sovrapposti');hit.delete();a.delete();b.delete();
  const rawBody=r.parts[0],rawLogo=r.parts[1],distance=(a:Part,b:Part)=>Math.hypot(...[0,1,2].map(i=>a.mesh.positions[i]-b.mesh.positions[i]));
  assert.ok(Math.abs(distance(rawBody,rawLogo)-distance(body,logo))<.001,'Logo nella sede dopo la disposizione');
  assert.equal(objectGroups(packed.plates[0])[0].partIds.length,2);
 }
 const xml=strFromU8(unzipSync(to3MF(packed.plates[0],{objectGroups:objectGroups(packed.plates[0])}))['3D/3dmodel.model']);assert.ok(!xml.includes('NaN'));
}
assert.deepEqual(validateLogos(JSON.parse(JSON.stringify({'module-1':base})))['module-1'].artwork,artwork);
assert.throws(()=>validateLogos({'module-1':null}));
console.log('Desk SVG: 48 combinazioni, tre tecniche, quattro pareti, superfici curve/rigate, colori senza sovrapposizioni, logo solidale al modulo, progetto e 3MF verificati.');

for(const face of ['front','back','left','right'] as const)for(const mode of ['relief','inlay'] as const){const logos={'module-1':{...base,separate:true,face,mode}};const p=sanitize({...DEFAULTS,base:false,moduleData:JSON.stringify([{id:'module-1',name:'Portapenne',w:60,d:50,h:80,x:10,y:10}])});const r=build(M,p,{logos});const layout=packOrganizer(r.parts,180,180,{},logos);assert.equal(layout.warnings.length,0);assert.equal(layout.oversized.length,0);assert.equal(objectGroups(layout.plates[0],logos).length,2);for(const part of layout.plates.flat()){assert.ok(Math.abs(bounds([part]).min[2])<1e-5);const m=solid(part);assert.equal(m.status(),'NoError');assert.ok(m.volume()>0);m.delete();}assert.equal(validateLogos(JSON.parse(JSON.stringify(logos)))['module-1'].separate,true);}
console.log('Stampa separata: quattro pareti, rilievo/intarsio, sedi, appoggio sul piatto e oggetti indipendenti verificati.');

for(const mode of ['relief','inlay'] as const){const p=sanitize({...DEFAULTS,base:false,wall:2,moduleData:JSON.stringify([{id:'module-1',name:'Portapenne',w:75,d:75,h:100,x:10,y:10}])});const make=(clearance:number,separate=true)=>build(M,p,{logos:{'module-1':{...base,separate,mode,clearance,seatDepth:.6}}});const tight=make(0),loose=make(.2),a=solid(tight.parts[0]),b=solid(loose.parts[0]);assert.ok(a.volume()>b.volume()+1,'La sede cresce con il gioco');a.delete();b.delete();assert.deepEqual(tight.parts[1].mesh,loose.parts[1].mesh,'Il logo mantiene le dimensioni, si allarga solo la sede');for(const item of loose.samples['module-1']){const m=solid(item);assert.equal(m.status(),'NoError');assert.ok(m.volume()>0);m.delete();}const packed=packOrganizer(loose.samples['module-1'],180,180,{}, {'module-1':{...base,separate:true,mode}});assert.equal(packed.warnings.length,0);assert.equal(packed.oversized.length,0);assert.deepEqual(make(0,false).parts,make(.4,false).parts,'Nessun gioco nella stampa insieme');}
console.log('Tolleranze: sede maggiorata, logo invariato, campione valido e stampa insieme invariata.');
