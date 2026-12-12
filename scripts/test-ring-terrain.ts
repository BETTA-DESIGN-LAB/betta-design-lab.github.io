import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadManifold,Scope} from '@bdl/geometry';
import {to3MF,toSTL} from '@bdl/export';
import {build} from '../apps/keychain/src/geometry.ts';
import {DEFAULTS,sanitize} from '../apps/keychain/src/params.ts';
import {urbanGround} from '../apps/city-map/src/urban-ground.ts';
import {LAT_METRES,lonMetres,type Area,type Element} from '../apps/city-map/src/data.ts';
import type {Elevation} from '../apps/city-map/src/elevation.ts';
const M=await loadManifold();let cases=0;
for(const shape of ['square','pill','oval','round','hex','heart'] as const)for(const ringType of ['external','internal'] as const)for(let ringAngle=-180;ringAngle<180;ringAngle+=15){
  const p=sanitize({...DEFAULTS,model:'music',width:85,depth:25,shape,ringType,ringAngle});
  const r=build(M,p),s=new Scope();
  try{
    assert.ok('ring' in r&&r.ring);
    const ring=r.ring!;
    assert.ok(Math.abs(Math.atan2(ring.center[1]-ring.origin[1],ring.center[0]-ring.origin[0])*180/Math.PI-ringAngle)<.001||ringAngle===-180);
    const part=r.parts[0],mesh=new M.Mesh({numProp:3,vertProperties:part.mesh.positions,triVerts:part.mesh.indices});mesh.merge();const solid=s.t(new M.Manifold(mesh));
    assert.equal(solid.status(),'NoError');assert.equal(solid.decompose().map(a=>s.t(a)).length,1,`${shape} ${ringType} ${ringAngle}: anello solidale`);
    const section=s.t(solid.slice(p.thickness/2)),bore=s.t(s.t(M.CrossSection.circle(p.hole/2-.05,64)).translate([ring.center[0],ring.center[1]]));
    assert.ok(s.t(section.intersect(bore)).area()<1e-4,'Foro passante');
    const collar=s.t(s.t(M.CrossSection.circle(p.hole/2+p.ringWall-.15,64)).translate([ring.center[0],ring.center[1]]));
    assert.ok(s.t(s.t(collar.subtract(s.t(s.t(M.CrossSection.circle(p.hole/2+.05,64)).translate([ring.center[0],ring.center[1]])))).subtract(section)).area()<.15,`${shape}: parete continua attorno al foro`);
    assert.equal(r.parts.length,1,'Nessuna geometria di presa negli export');
    if(ringAngle===0){assert.ok(toSTL(r.parts).length>84);assert.ok(to3MF(r.parts,{printProfile:false}).length>100);}
    cases++;
  }finally{s.free();}
}
assert.ok(!('ring' in build(M,{...DEFAULTS,model:'music',loop:false}))||!build(M,{...DEFAULTS,model:'music',loop:false}).ring);
console.log(`Musica: ${cases} posizioni e forme, anelli interni/esterni, pareti, fori ed export verificati.`);
const fixture=JSON.parse(readFileSync(new URL('./milan-terrain-fixture.json',import.meta.url),'utf8')) as Elevation&{area:Area;buildings:Element[]};
const original=JSON.stringify(fixture),filtered=urbanGround(fixture,fixture.area,fixture.buildings),centre=16*33+16;
assert.ok(fixture.metres[centre]-filtered.metres[centre]>12,'Rimosso il falso rilievo del Duomo nei dati reali');
assert.ok(filtered.metres[centre]<134,'La cattedrale non diventa una collina');
assert.equal(JSON.stringify(fixture),original,'Dati originali immutati');
assert.equal(urbanGround(fixture,fixture.area,[]),fixture,'Nessun filtro dove mancano edifici');
const area:Area={lat:45,lon:9,span:1200,aspect:'square'},at=(x:number,y:number)=>({lat:area.lat+y/LAT_METRES,lon:area.lon+x/lonMetres(area.lat)});
const building:Element={type:'way',id:1,tags:{building:'yes'},geometry:[at(-50,-50),at(50,-50),at(50,50),at(-50,50),at(-50,-50)]};
const grid=(height:(x:number,y:number)=>number):Elevation=>({steps:32,metres:Array.from({length:1089},(_,i)=>height((i%33/32-.5)*1200,(Math.floor(i/33)/32-.5)*1200))});
const plane=grid((x,y)=>120+.02*x+.01*y),cleanPlane=urbanGround(plane,area,[building]);
assert.ok(Math.abs(cleanPlane.metres[centre]-plane.metres[centre])<1e-6,'Pendenza naturale conservata');
const bump=grid((x,y)=>120+.002*x+25*Math.exp(-(x*x+y*y)/(65*65))),cleanBump=urbanGround(bump,area,[building]);
assert.ok(cleanBump.metres[centre]<122,'Picco urbano isolato eliminato');
const hills=grid((x,y)=>120+80*Math.exp(-(x*x+y*y)/(600*600))),cleanHills=urbanGround(hills,area,[building]);
assert.ok(cleanHills.metres[centre]>190,'Collina ampia conservata');
assert.equal(urbanGround(bump,area,[]),bump,'Rilievi rurali invariati');
console.log('Terreno: falso rilievo del Duomo di Milano rimosso; pendenze, colline ampie, aree senza edifici e originali preservati.');
