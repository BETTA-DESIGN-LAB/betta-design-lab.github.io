import {loadManifold,assemblyConnections} from '@bdl/geometry';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import {buildBox} from './geometry.ts';
import type {Params} from './params.ts';
import type {Decoration} from './decoration.ts';
import type {SvgArtwork} from '../../coaster/src/svg.ts';
const ready=loadManifold(wasmUrl);
self.onmessage=async(e:MessageEvent<{id:number;params:Params;decorations:Decoration[];label?:SvgArtwork}>)=>{
 const {id,params,decorations,label}=e.data;
 try{const M=await ready,result=buildBox(M,params,decorations,label),connected=assemblyConnections(M,result.parts.filter(p=>!p.id.startsWith('art-front-label-')),params.connection);
  self.postMessage({id,parts:result.parts,mountParts:result.parts.map(p=>connected.parts.find(q=>q.id===p.id)??p),warnings:[...result.warnings,...connected.warnings]});
 }catch(error){self.postMessage({id,error:error instanceof Error?error.message:String(error)});}
};
