import {loadManifold} from '@bdl/geometry';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import {build,type Design} from './geometry.ts';
import type {Params} from './params.ts';
const ready=loadManifold(wasmUrl);
self.onmessage=async(e:MessageEvent<{id:number;params:Params;design:Design}>)=>{const job=e.data;try{self.postMessage({id:job.id,result:build(await ready,job.params,job.design)});}catch(error){self.postMessage({id:job.id,error:error instanceof Error?error.message:String(error)});}};
