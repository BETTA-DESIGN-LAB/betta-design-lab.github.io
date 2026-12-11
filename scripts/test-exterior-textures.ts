import assert from 'node:assert/strict';
import {loadManifold,bounds,type Part} from '@bdl/geometry';
import {toSTL,to3MF} from '@bdl/export';
import {unzipSync} from 'fflate';
import {buildBox} from '../apps/box/src/geometry.ts';
import {DEFAULTS as BOX,sanitize as boxParams} from '../apps/box/src/params.ts';
import {build} from '../apps/desk-organizer/src/geometry.ts';
import {DEFAULTS as DESK,sanitize as deskParams} from '../apps/desk-organizer/src/params.ts';
import {buildVase} from '../apps/vase/src/geometry.ts';
import {DEFAULTS as VASE,sanitize as vaseParams} from '../apps/vase/src/params.ts';
import {TEXTURES,sanitizeTexture,textureHeight,type ExteriorTexture} from '../apps/shared/exterior-texture.ts';
const M=await loadManifold();
const solid=(p:Part)=>{const mesh=new M.Mesh({numProp:3,vertProperties:p.mesh.positions,triVerts:p.mesh.indices});mesh.merge();return new M.Manifold(mesh)};
let cases=0;
const moduleData=JSON.stringify([{id:'module-1',name:'Portapenne',w:60,d:50,h:45,x:10,y:10}]);
for(const extTexture of Object.keys(TEXTURES).filter(k=>k!=='none') as ExteriorTexture[]){
 const ext={extTexture,extDepth:extTexture==='knit'?1.2:.6,extScale:7,extRotation:0};
 for(const model of ['sliding','stackable','drawer'] as const){
  const p=boxParams({...BOX,width:65,depth:50,height:35,model,ribbed:false,stackLid:true,...ext}),plain=buildBox(M,{...p,extTexture:'none'}),result=buildBox(M,p);
  for(const part of result.parts){const a=solid(part),original=plain.parts.find(q=>q.id===part.id)!;const b=solid(original),removed=b.subtract(a);
   assert.equal(a.status(),'NoError',model+' '+extTexture);assert.ok(a.volume()>0);assert.ok(removed.volume()<.02,'La texture ha rimosso materiale funzionale '+removed.volume());
   assert.ok(Math.abs(bounds([part]).min[2]-bounds([original]).min[2])<1e-4);assert.ok(Math.abs(bounds([part]).max[2]-bounds([original]).max[2])<1e-4);
   if(model==='drawer'&&part.id==='body')assert.ok(Math.abs(a.volume()-b.volume())<.01,'Il cassetto mobile deve restare liscio');
   removed.delete();b.delete();a.delete();
  }cases++;
 }
 const d=build(M,deskParams({...DESK,base:false,style:'onda',moduleData,...ext}));
 assert.equal(d.blocked,false);const ds=solid(d.parts[0]);assert.equal(ds.status(),'NoError');
 const cavity=M.Manifold.cube([35,25,20],true).translate([0,0,20]),empty=ds.intersect(cavity);assert.ok(empty.volume()<.001,'Interno organizer alterato');empty.delete();cavity.delete();ds.delete();cases++;
 const v=buildVase(M,vaseParams({...VASE,height:60,topDiameter:40,bottomDiameter:40,silhouette:'straight',finish:'none',...ext})),vs=solid(v.parts[0]);assert.equal(vs.status(),'NoError');
 const probe=M.Manifold.cylinder(30,8,-1,24).translate([0,0,10]),hit=vs.intersect(probe);assert.ok(hit.volume()<.001,'Interno vaso alterato');hit.delete();probe.delete();vs.delete();
 assert.ok(toSTL(v.parts).length>84);assert.ok(unzipSync(to3MF(d.parts))['3D/3dmodel.model']);cases++;
 // The seam closes periodically for the default vertical grain direction.
 for(const z of [8,17,28])assert.ok(Math.abs(textureHeight(extTexture,0,z,220,60,7)-textureHeight(extTexture,220,z,220,60,7))<1e-8,extTexture+' cucitura');
}
assert.deepEqual(sanitizeTexture({extTexture:'bad' as ExteriorTexture,extDepth:NaN,extScale:Infinity,extRotation:NaN}),{extTexture:'none',extDepth:.6,extScale:7,extRotation:0});
assert.equal(deskParams({...DESK,extTexture:'wood'}).extTexture,'wood');assert.equal(boxParams({...BOX,extDepth:99}).extDepth,2);assert.equal(vaseParams({...VASE,extScale:-1}).extScale,3);
const artwork={name:'Logo prova.svg',shapes:[[[[-.4,-.3],[.4,-.3],[.4,.3],[-.4,.3]] as [number,number][]]]};
for(const face of ['front','back','left','right'] as const){
 const logo={face,mode:'inlay' as const,size:20,u:0,v:0,depth:.6,angle:0,color:'#111111',artwork,separate:true,clearance:.2};
 const p=deskParams({...DESK,base:false,style:'onda',moduleData,extTexture:'knit',extDepth:1.2,extRotation:35});
 const a=build(M,p,{logos:{'module-1':logo}}),b=build(M,{...p,extTexture:'none'},{logos:{'module-1':logo}});
 assert.deepEqual(a.parts[1].mesh,b.parts[1].mesh,'Logo separato modificato dalla texture');
 const body=solid(a.assembled[0]),ink=solid(a.assembled.find(p=>p.id.startsWith('logo-'))!),collision=body.intersect(ink);
 assert.equal(body.status(),'NoError');assert.ok(collision.volume()<.001,'La trama interferisce con il logo');
 collision.delete();ink.delete();body.delete();cases++;
}
console.log('Texture esterne: '+cases+' modelli, interni protetti, STL/3MF e parametri verificati.');
