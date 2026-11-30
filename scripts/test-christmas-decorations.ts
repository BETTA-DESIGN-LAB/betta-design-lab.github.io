import assert from 'node:assert/strict';
import {loadManifold,type Part} from '@bdl/geometry';
import {build} from '../apps/christmas/src/geometry.ts';
import {DEFAULTS,sanitize} from '../apps/christmas/src/params.ts';
import {readSymbols,symbolForPart,type SymbolSettings} from '../apps/christmas/src/decorations.ts';
import {changeModel,positionDraft} from '../apps/christmas/src/interaction.ts';
import {organicPattern} from '../apps/christmas/src/pattern.ts';
import type {SvgArtwork} from '../apps/coaster/src/svg.ts';
import {to3MF,toSTL} from '@bdl/export';
import {unzipSync,strFromU8} from 'fflate';
const M=await loadManifold();
const phrase='Buon Natale\r\ncon affetto\rgy';
assert.equal(sanitize({...DEFAULTS,text:phrase}).text,'Buon Natale\ncon affetto\ngy');
assert.equal(sanitize({...DEFAULTS,text:'Una frase più lunga di trentadue caratteri\nsu due righe'}).text.split('\n').length,2);
const rectangle:[number,number][][]=[[[0,0],[100,0],[100,80],[0,80]]];
const scattered=organicPattern(rectangle,30,1);
assert.equal(scattered.length,30);
assert.deepEqual(scattered,organicPattern(rectangle,30,1),'Editing colors must not shuffle the pattern');
assert.deepEqual(scattered.slice(0,6),organicPattern(rectangle,6,1),'Density changes keep existing motif positions');
assert.notDeepEqual(scattered,organicPattern(rectangle,30,2),'Redistribute must change the composition');
assert(new Set(scattered.map(p=>p.point[1])).size>25,'Pattern must not form horizontal rows');
assert(new Set(scattered.map(p=>p.angle)).size>25,'Motifs must have varied rotation');
assert(Math.max(...scattered.map(p=>p.point[0]))-Math.min(...scattered.map(p=>p.point[0]))>85);
assert(Math.max(...scattered.map(p=>p.point[1]))-Math.min(...scattered.map(p=>p.point[1]))>65);
const concave:[number,number][][]=[[[0,0],[100,0],[100,20],[20,20],[20,100],[0,100]]];
for(const p of organicPattern(concave,30,7))assert(p.point[0]<=20||p.point[1]<=20,'Sample must stay inside the actual outline');
const holed=[...rectangle,[[30,30],[70,30],[70,60],[30,60]] as [number,number][]];
for(const p of organicPattern(holed,30,7))assert(!(p.point[0]>30&&p.point[0]<70&&p.point[1]>30&&p.point[1]<60),'Do not place motifs inside existing holes');
const square:SvgArtwork={name:'Quadrato',shapes:[[[[-1,-1],[1,-1],[1,1],[-1,1]]]]};
const item=(id:string,x:number,color:string):SymbolSettings=>({id,icon:'star',name:'Stella',x,y:0,size:8,angle:0,thicken:0,color,filled:false});
const items=[item('icon-one',-12,'#ff0000'),item('icon-two',12,'#0000ff')];
const design={symbols:items.map(i=>({id:i.id,artwork:square}))};
function solid(part:Part){const mesh=new M.Mesh({numProp:3,vertProperties:part.mesh.positions,triVerts:part.mesh.indices});mesh.merge();return new M.Manifold(mesh);}
function check(parts:Part[]){assert(parts.length>0);for(const part of parts){const m=solid(part);assert.equal(m.status(),'NoError');assert(m.volume()>0);m.delete();}}
assert.equal(DEFAULTS.style,'solid');
assert.deepEqual(readSymbols('broken'),[]);
assert.equal(readSymbols(JSON.stringify([items[0],items[0]])).length,1);
assert.equal(readSymbols(JSON.stringify([{...items[0],size:Infinity,x:1000}]))[0].x,80);
const encoded=JSON.stringify(items);
assert.equal(symbolForPart(encoded,'symbol-icon-one-0')?.id,'icon-one');
assert.equal(symbolForPart(encoded,'symbol-icon-two-upper-0')?.id,'icon-two');
assert.deepEqual(readSymbols(sanitize({...DEFAULTS,symbols:encoded}).symbols),items);
assert.equal(readSymbols(JSON.stringify([{...items[0],filled:true}]))[0].filled,true,'Full icon style must survive a shared link');
const legacy={...items[0]} as Partial<SymbolSettings>;delete legacy.filled;
assert.equal(readSymbols(JSON.stringify([legacy]))[0].filled,false,'Existing links must keep their outline');
const first=build(M,{...DEFAULTS,text:'',loop:false,symbols:encoded},design);
assert(first.parts.some(p=>p.name==='Icona 1 · Stella'));
assert(first.parts.some(p=>p.name==='Icona 2 · Stella'));
const moved=build(M,{...DEFAULTS,text:'',loop:false,symbols:JSON.stringify([items[0],{...items[1],x:20,size:12}])},design);
assert.deepEqual(first.parts.find(p=>p.id==='symbol-icon-one-0')?.mesh,moved.parts.find(p=>p.id==='symbol-icon-one-0')?.mesh);
for(const model of ['flat','sphere'] as const)for(const mode of ['relief','inlay','engrave'] as const)for(const seated of [false,true]){
 const result=build(M,{...DEFAULTS,model,profile:'smooth',text:'',mode,symbols:encoded},design);
 check(result.parts);check(build(M,{...DEFAULTS,model,profile:'smooth',text:'',mode,symbols:encoded},design,seated).parts);
 if(mode!=='engrave'){assert(result.parts.some(p=>p.id.startsWith('symbol-icon-one-')));assert(result.parts.some(p=>p.id.startsWith('symbol-icon-two-')));}
}
for(const shape of ['bauble','tree','star','heart','bell','gingerbread'] as const)for(const pattern of ['snowflake','star','dots'] as const){
 check(build(M,{...DEFAULTS,shape,text:'',size:35,style:'snow',pattern,patternSize:35,patternCount:30}).parts);
}
const volume=(size:number)=>{const m=solid(build(M,{...DEFAULTS,text:'',loop:false,style:'snow',pattern:'dots',patternSize:size,patternCount:1}).parts[0]);const v=m.volume();m.delete();return v;};
assert(volume(15)<volume(5),'Dimensione trama deve modificare i fori reali');
const source={...DEFAULTS,symbols:JSON.stringify([{...items[0],x:70,size:90},items[1]])};
const sphere=changeModel(source,'sphere');assert(readSymbols(sphere.symbols)[0].x<70);
assert.equal(changeModel(sphere,'flat',positionDraft(source)).symbols,source.symbols);
const exported=unzipSync(to3MF(first.parts,{title:'Natale'}));
assert(strFromU8(exported['3D/3dmodel.model']).includes('Icona 1'));
assert(toSTL(first.parts).length>84);
console.log('Natale: trama regolabile, icone indipendenti, trascinamento, link, cambio modello ed export verificati.');
