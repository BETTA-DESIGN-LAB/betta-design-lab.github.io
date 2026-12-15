import assert from 'node:assert/strict';
import {loadManifold,Scope,type Part} from '@bdl/geometry';
import {build as keychain} from '../apps/keychain/src/geometry.ts';
import {DEFAULTS as K} from '../apps/keychain/src/params.ts';
import {build as christmas} from '../apps/christmas/src/geometry.ts';
import {DEFAULTS as C} from '../apps/christmas/src/params.ts';
import {buildKeycap} from '../apps/keycap/src/geometry.ts';
import {DEFAULTS as F} from '../apps/keycap/src/params.ts';
import {build as city} from '../apps/city-map/src/geometry.ts';
import {FLORENCE} from '../apps/city-map/src/data.ts';
import {FORMS} from '../apps/city-map/src/forms.ts';
import type {SvgArtwork} from '../apps/coaster/src/svg.ts';
const M=await loadManifold();let count=0;
const rectangle:SvgArtwork={name:'Test',shapes:[[[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]]]};
const letter:SvgArtwork={name:'N',shapes:[[[[-.5,-.5],[-.3,-.5],[-.3,.1],[.3,-.5],[.5,-.5],[.5,.5],[.3,.5],[.3,-.1],[-.3,.5],[-.5,.5]]]]};
function verify(part:Part,point:readonly number[],hole:number){
 const s=new Scope();try{
  const mesh=new M.Mesh({numProp:3,vertProperties:part.mesh.positions,triVerts:part.mesh.indices});mesh.merge();const solid=s.t(new M.Manifold(mesh));
  assert.equal(solid.status(),'NoError',part.name);assert.equal(solid.decompose().map(a=>s.t(a)).length,1,part.name+' occhiello collegato');
  const section=s.t(solid.slice(Math.max(.1,point[2]-.5))),bore=s.t(s.t(M.CrossSection.circle(hole/2-.08,48)).translate([point[0],point[1]]));
  assert.ok(s.t(section.intersect(bore)).area()<1e-4,part.name+' foro aperto');const collar=s.t(s.t(M.CrossSection.circle(hole/2+1,48)).translate([point[0],point[1]]));assert.ok(s.t(section.intersect(collar)).area()>4,'Materiale attorno al foro');count++;
 }finally{s.free();}
}
for(const model of ['name','initial','svg','qr','jersey','music'] as const)for(let angle=-180;angle<180;angle+=30){
 const r=keychain(M,{...K,model,shape:model==='initial'||model==='svg'?'svg':'square',text:'Test',initial:'N',width:60,depth:50,ringAngle:angle},{main:rectangle,initial:letter,qrModules:21});
 assert.ok(r.ring,model);verify(r.parts.find(p=>p.id==='base')!,r.ring.center,K.hole);
}
for(const shape of ['bauble','tree','star','snowflake','heart','bell','gingerbread'] as const)for(const angle of [-180,-120,-60,0,60,120]){
 const r=christmas(M,{...C,text:'',shape,loopAngle:angle});assert.ok(r.ring);verify(r.parts.find(p=>p.id==='base')!,r.ring.center,C.hole);
}
for(const shape of ['square','round','hex','blocks','keys'] as const)for(const angle of [-180,-120,-60,0,60,120]){
 const r=buildKeycap(M,{...F,keychain:true,shape,loopAngle:angle});assert.ok(r.ring);verify(r.parts.find(p=>p.id==='base')!,r.ring.center,F.loopHole);
}
for(const [form]of FORMS.filter(([form])=>form!=='cube'))for(const angle of [-150,-30,90]){
 const r=city(M,FLORENCE,[],{size:90,base:3,relief:1,fallback:8,roads:false,water:false,green:false,form,keyring:true,keyringAngle:angle});assert.ok(r.eyelet&&r.tray);verify(r.tray,r.eyelet.center,4.8);
}
for(const angle of [-90,0,90,180]){
 const r=christmas(M,{...C,model:'tree3d',text:'',treeHeight:80,treeDiameter:50,loopAngle:angle});assert.ok(r.ring);
 const s=new Scope();try{const solids=r.parts.map(p=>{const mesh=new M.Mesh({numProp:3,vertProperties:p.mesh.positions,triVerts:p.mesh.indices});mesh.merge();const solid=s.t(new M.Manifold(mesh));assert.equal(solid.status(),'NoError');assert.equal(solid.decompose().map(a=>s.t(a)).length,1);return solid;});assert.ok(s.t(solids[0].intersect(solids[1])).volume()<.001,'Stella rimovibile senza collisioni con anello ruotato');}finally{s.free();}
}
console.log(`Occhielli condivisi: ${count} posizioni su portachiavi, Natale, clicker e mappe; alberelli con stelle senza collisioni.`);
