import assert from 'node:assert/strict';
import {loadManifold,Scope,bounds} from '@bdl/geometry';
import {build} from '../apps/emboss/src/geometry.ts';
import {DEFAULTS,sanitize} from '../apps/emboss/src/params.ts';
import {to3MF} from '@bdl/export';
import {unzipSync} from 'fflate';
import type {SvgArtwork} from '../apps/coaster/src/svg.ts';
const M=await loadManifold();
const artwork:SvgArtwork={name:'Campione con foro',shapes:[[[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]],[[-.2,-.2],[-.2,.2],[.2,.2],[.2,-.2]]]]};
for(const shape of ['rect','round','oval'] as const)for(const paper of [.08,.15,.5])for(const width of [40,90,120])for(const relief of [.3,1,2]){
 const r=build(M,{...DEFAULTS,shape,width,paper,relief},{text:artwork,extra:artwork}),s=new Scope();
 const solid=(p:typeof r.parts[number])=>{const mesh=new M.Mesh({numProp:3,vertProperties:p.mesh.positions,triVerts:p.mesh.indices});mesh.merge();return s.t(new M.Manifold(mesh));};
 try{
  assert.equal(r.parts.length,4);
  for(const p of r.parts){const m=solid(p);assert.equal(m.status(),'NoError');assert.ok(m.volume()>0);assert.equal(m.decompose().map(m=>s.t(m)).length,1);assert.ok(Math.abs(bounds([p]).min[2])<.001);}
  const lower=solid(r.assembled[0]),upper=solid(r.assembled[1]),pin=solid(r.assembled[2]);
  assert.ok(s.t(pin.intersect(lower)).volume()<.001);assert.ok(s.t(pin.intersect(upper)).volume()<.001);
  assert.ok(s.t(lower.intersect(upper)).volume()<.001,'Matrici chiuse senza collisione '+shape+' '+paper+' '+width+' volume '+s.t(lower.intersect(upper)).volume());
  // The sample is a square ring. Probe through a filled stroke, away from the hinge.
  const x=Math.min((width-8)*.7*.8, (shape==='round'?width-8:DEFAULTS.height-8)*.7*.8)*.35;
  const tip=lower.rayCast([x,0,20],[x,0,0])[0].position[2];
  const floor=upper.rayCast([x,0,0],[x,0,20])[0].position[2];
  assert.ok(Math.abs(tip-DEFAULTS.base-relief)<.001);
  assert.ok(Math.abs(floor-tip-paper*.75)<.001,'La carta raggiunge il fondo dell’incavo');
  const clip=solid(r.assembled[3]);
  assert.ok(s.t(clip.intersect(pin)).volume()<.001);
  assert.ok(s.t(clip.intersect(lower)).volume()<.001);
  assert.ok(s.t(clip.intersect(upper)).volume()<.001);
  assert.ok(s.t(clip.intersect(s.t(pin.translate([-.85,0,0])))).volume()>.01,'Il fermo arresta lo sfilamento');
  const edge=(shape==='round'?width:DEFAULTS.height)/2,axisY=edge+8,axisZ=DEFAULTS.base+paper/2;
  for(const angle of [-5,-30,-90,-180]){
   const opened=s.t(s.t(s.t(upper.translate([0,-axisY,-axisZ])).rotate([angle,0,0])).translate([0,axisY,axisZ]));
   assert.ok(s.t(lower.intersect(opened)).volume()<.001,'Apertura cerniera senza collisione');
  }
  const zip=unzipSync(to3MF(r.parts,{objectGroups:r.parts.map(p=>({name:p.name,partIds:[p.id]}))}));
  const xml=new TextDecoder().decode(zip['3D/3dmodel.model']);
  assert.equal((xml.split('<build>')[1].match(/<item /g)||[]).length,4);
 }finally{s.free();}
}
assert.equal(sanitize({paper:NaN}).paper,DEFAULTS.paper);
assert.equal(sanitize({relief:100}).relief,2);
console.log('Timbri a secco: 81 coppie, solidi chiusi e appoggiati, gioco carta, apertura cerniera e 3MF indipendenti verificati.');
