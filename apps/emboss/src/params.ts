import {DEFAULTS as STAMP,sanitize as stampSanitize,type Params as StampParams} from '../../stamp/src/params.ts';
export interface Params extends StampParams {paper:number;fit:number;hingeGap:number;}
export const DEFAULTS:Params={...STAMP,text:'Betta',width:65,height:40,base:5,relief:.6,paper:.15,fit:.2,hingeGap:.3};
export function sanitize(input:Partial<Params>):Params{
 const p={...stampSanitize({...DEFAULTS,...input})} as Params;
 for(const [key,min,max]of [['paper',.08,.5],['fit',.1,.5],['hingeGap',.2,.6],['base',4,8],['relief',.3,2],['width',40,120],['height',30,100]] as const)p[key]=Number.isFinite(input[key])?Math.max(min,Math.min(max,input[key] as number)):DEFAULTS[key];
 // A regular outline provides a straight, rigid edge for the hinge.
 if(p.shape==='contour')p.shape='rect';
 return p;
}
