import {validateDecorations,type Decoration} from '../../box/src/decoration.ts';
import type {Part} from '@bdl/geometry';
export type Logo=Omit<Decoration,'id'>&{separate?:boolean};
export type Logos=Record<string,Logo>;
export function validateLogos(raw:unknown):Logos{
 if(raw===undefined)return {};
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length>8)throw new Error('Loghi non validi.');
 const result:Logos={};
 for(const [id,value] of Object.entries(raw)){if(!/^module-[1-9]\d{0,2}$/.test(id)||!value||typeof value!=='object')throw new Error('Scomparto del logo non valido.');const [logo]=validateDecorations([{...value,id:1}]);if(logo.face==='lid')throw new Error('Scegli una parete per il logo.');result[id]={...logo,separate:(value as Logo).separate===true};}
 return result;
}
export const logoParent=(id:string)=>/^logo-(module-\d+)$/.exec(id)?.[1]??id;
export function moduleParts(parts:readonly Part[],id:string){return parts.filter(p=>logoParent(p.id)===id);}
