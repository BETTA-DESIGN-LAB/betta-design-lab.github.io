import assert from 'node:assert/strict';
import {loadManifold,assemblyConnections} from '@bdl/geometry';
import {buildBox} from '../apps/box/src/geometry.ts';
import {DEFAULTS,sanitize} from '../apps/box/src/params.ts';
import type {Decoration} from '../apps/box/src/decoration.ts';
const M=await loadManifold();
const artwork={name:'Logo.svg',shapes:[[[[-.4,-.3],[.4,-.3],[.4,.3],[-.4,.3]] as [number,number][]]]};
for(const model of ['sliding','stackable','drawer'] as const)for(const face of ['front','left'] as const){
 const p=sanitize({...DEFAULTS,width:65,depth:50,height:35,ribbed:false,model,extTexture:'wood',extDepth:1,extRotation:25});
 const d:Decoration={id:1,face,mode:'inlay',size:15,u:0,v:0,depth:.5,angle:0,color:'#111111',artwork,split:false};
 const a=buildBox(M,p,[d]),b=buildBox(M,{...p,extTexture:'none'},[d]);
 assert.deepEqual(a.parts.find(p=>p.id.startsWith('art-'))?.mesh,b.parts.find(p=>p.id.startsWith('art-'))?.mesh,'Decorazione modificata dalla trama');
 const connected=assemblyConnections(M,a.parts,'auto');
 for(const part of connected.parts){const mesh=new M.Mesh({numProp:3,vertProperties:part.mesh.positions,triVerts:part.mesh.indices});mesh.merge();const s=new M.Manifold(mesh);assert.equal(s.status(),'NoError');assert.ok(s.volume()>0);s.delete();}
}
console.log('Scatole con texture: 6 modelli con SVG, intarsio invariato e sedi di montaggio verificati.');
