import assert from 'node:assert/strict';
import {loadManifold,Scope,bounds,type Part} from '@bdl/geometry';
import {build} from '../apps/plaque/src/geometry.ts';
import {DEFAULTS,sanitize} from '../apps/plaque/src/params.ts';
import {pack} from '../apps/plaque/src/packing.ts';
import {to3MF} from '@bdl/export';
import {unzipSync,strFromU8} from 'fflate';
import type {SvgArtwork} from '../apps/coaster/src/svg.ts';
const M=await loadManifold();
const artwork:SvgArtwork={name:'Lettera con foro',shapes:[[[[-.5,-.4],[.5,-.4],[.5,.4],[-.5,.4]],[[-.15,-.15],[-.15,.15],[.15,.15],[.15,-.15]]]]};
const solid=(s:Scope,p:Part)=>{const mesh=new M.Mesh({numProp:3,vertProperties:p.mesh.positions,triVerts:p.mesh.indices});mesh.merge();return s.t(new M.Manifold(mesh));};
let count=0;
for(const shape of ['rect','round','arch','heart','shield','bone','door','svg']as const)
for(const support of ['none','desk','inclined','wall','hang','magnet','adhesive']as const){
 const r=(()=>{try{return build(M,{...DEFAULTS,shape,support,...(shape==='door'?{width:80,height:200}:{})},{text:artwork,outline:artwork});}catch(e){throw Error(shape+' '+support+': '+String(e));}})(),s=new Scope();
 try{
  for(const p of r.parts){const m=solid(s,p);assert.equal(m.status(),'NoError',shape+' '+support+' '+p.id);assert.ok(m.volume()>0);if(p.id==='body'||p.id==='stand')assert.equal(m.decompose().map(x=>s.t(x)).length,1);if(p.id==='body'||p.id==='stand')assert.ok(Math.abs(bounds([p]).min[2])<.001);}
  if(shape!=='door'&&(support==='desk'||support==='inclined')){const body=solid(s,r.assembled.find(p=>p.id==='body')!),stand=solid(s,r.assembled.find(p=>p.id==='stand')!);assert.ok(s.t(body.intersect(stand)).volume()<.02,shape+' '+support+' piedistallo interferenza');}
  const packed=pack(r,false,256,256);assert.equal(packed.oversized.length,0);for(const plate of packed.plates){const body=plate.parts.find(p=>p.id==='body'),text=plate.parts.find(p=>p.id==='text');if(body&&text){assert.ok(bounds([text]).min[2]>=DEFAULTS.thickness-.001);const zip=unzipSync(to3MF(plate.parts,{objectGroups:plate.objectGroups}));assert.match(strFromU8(zip['3D/3dmodel.model']),/colorgroup/);}}
 }finally{s.free();}count++;
}
for(const mode of ['relief','inlay','engrave']as const)for(const separate of [false,true]){
 const p=sanitize({...DEFAULTS,mode,separate,support:'none',frame:true}),r=build(M,p,{text:artwork}),s=new Scope();
 try{for(const item of r.parts){const m=solid(s,item);assert.equal(m.status(),'NoError');assert.ok(m.volume()>0);}if(separate)for(const item of r.parts)assert.ok(Math.abs(bounds([item]).min[2])<.001);const body=solid(s,r.face[0]);for(const item of r.face.slice(1))assert.ok(s.t(body.intersect(solid(s,item))).volume()<.01);}
 finally{s.free();}
}
assert.equal(sanitize({...DEFAULTS,width:NaN}).width,DEFAULTS.width);
assert.equal(sanitize({...DEFAULTS,shape:'nope' as never}).shape,'rect');
assert.equal(sanitize({...DEFAULTS,shape:'oval' as never}).shape,'rect');
assert.equal(sanitize({...DEFAULTS,shape:'hex' as never}).shape,'bone');
for(const handleOpening of [false,true])for(const handleDiameter of [25,42,65]){
 const params=sanitize({...DEFAULTS,shape:'door',width:80,height:200,handleOpening,handleDiameter}),r=build(M,params),s=new Scope();
 try{
  assert.ok(!r.parts.some(p=>p.id==='stand'),'Nessun supporto aggiuntivo sul cartellino');
  const section=s.t(solid(s,r.face[0]).slice(1)),C=M.CrossSection;
  const center=s.t(C.circle(params.handleDiameter/2-.1,64).translate([0,60]));
  assert.ok(s.t(section.intersect(center)).area()<.001,'Apertura maniglia passante e della misura scelta');
  const side=s.t(C.square([8,3],true).translate([36,60+handleDiameter*.22]));
  assert.equal(s.t(section.intersect(side)).area()<.001,handleOpening,'Varco laterale facoltativo');
 }finally{s.free();}
}
assert.throws(()=>build(M,{...DEFAULTS,shape:'svg'}),/Carica/);
const big=build(M,{...DEFAULTS,width:500,support:'none'});assert.ok(pack(big,false,180,180).oversized.length);
{
 const p=sanitize({...DEFAULTS,support:'magnet',mode:'engrave',magnetDepth:3,relief:3,thickness:4});
 assert.ok(p.thickness>=p.magnetDepth+p.relief+1,'Parete residua tra incisione e magneti');
 const r=build(M,{...DEFAULTS,support:'none',extraX:-40,iconX:40},{text:artwork,extra:artwork,icon:artwork});
 assert.ok(r.face.some(p=>p.id==='text'));assert.ok(r.face.some(p=>p.id==='extra'));assert.ok(r.face.some(p=>p.id==='icon'));
 const engraved=build(M,{...DEFAULTS,support:'none',mode:'engrave'},{text:artwork});
 assert.ok(engraved.editable.some(p=>p.id==='text'),'Incisione selezionabile senza aggiungere un inserto stampabile');
 assert.ok(!engraved.parts.some(p=>p.id==='text'));
}
console.log('Targhe: '+count+' combinazioni forma/supporto, montaggio, solidi, tecniche, piatti, export e limiti verificati.');
