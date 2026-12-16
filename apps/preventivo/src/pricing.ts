export const TYPES={keychain:'Portachiavi',box:'Scatola',vase:'Vaso',lamp:'Lampada',coaster:'Sottobicchiere',desk:'Desk organizer',custom:'Progetto personale'} as const;
export type Kind=keyof typeof TYPES;
export interface Rates{plaKg:number;machineHour:number;setup:number;minimum:number;packaging:number;markup:number;shipping:number;ledKit:number;colorExtra:number;gramsHour:number;}
/** Valori dimostrativi, non un listino commerciale approvato. */
export const DRAFT_RATES:Rates={plaKg:25,machineHour:1.5,setup:3,minimum:8,packaging:1,markup:30,shipping:6.9,ledKit:13,colorExtra:.8,gramsHour:12};
export interface Job{kind:Kind;width:number;depth:number;height:number;quantity:number;colors:number;shipping:boolean;kit:boolean;manual:boolean;grams:number;hours:number;}
export const DEFAULT_JOB:Job={kind:'keychain',width:60,depth:25,height:4,quantity:1,colors:1,shipping:false,kit:false,manual:false,grams:50,hours:4};
const finite=(v:unknown,fallback:number,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
export function sanitizeRates(raw:Partial<Rates>):Rates{const out={...DRAFT_RATES};for(const key of Object.keys(out) as (keyof Rates)[])out[key]=finite(raw[key],out[key],key==='gramsHour'?1:0,key==='markup'?300:1000);return out;}
export function sanitizeJob(raw:Partial<Job>):Job{return {kind:raw.kind&&Object.hasOwn(TYPES,raw.kind)?raw.kind:'keychain',width:finite(raw.width,60,5,500),depth:finite(raw.depth,25,5,500),height:finite(raw.height,4,1,500),quantity:Math.round(finite(raw.quantity,1,1,1000)),colors:Math.round(finite(raw.colors,1,1,8)),shipping:raw.shipping===true,kit:raw.kit===true,manual:raw.manual===true,grams:finite(raw.grams,50,.1,10000),hours:finite(raw.hours,4,.05,1000)};}
export function estimate(input:Job,list:Rates){
 const j=sanitizeJob(input),r=sanitizeRates(list),{width:w,depth:d,height:h}=j;
 const shell=(wall:number,floor:number)=>Math.max(1,w*d*h-Math.max(0,w-2*wall)*Math.max(0,d-2*wall)*Math.max(0,h-floor));
 let volume=w*d*h;
 if(j.kind==='box'||j.kind==='desk')volume=shell(2.4,2)+(j.kind==='box'?w*d*1.8:0);
 if(j.kind==='vase'||j.kind==='lamp')volume=Math.PI/4*Math.max(1,w*d*h-Math.max(0,w-2.4)*Math.max(0,d-2.4)*Math.max(0,h-2))+(j.kind==='lamp'?20000:0);
 if(j.kind==='coaster')volume*=Math.PI/4;
 if(j.kind==='custom')volume*=.18;
 const grams=j.manual?j.grams:volume/1000*1.24,hours=j.manual?j.hours:grams/r.gramsHour;
 const material=grams/1000*r.plaKg,machine=hours*r.machineHour,color=(j.colors-1)*r.colorExtra,hardware=j.kind==='lamp'&&j.kit?r.ledKit:0;
 const production=((material+machine+color)*j.quantity+r.setup)*(1+r.markup/100);
 const printed=Math.max(r.minimum,production),items=printed+hardware*j.quantity;
 const packaging=r.packaging,shipping=j.shipping?r.shipping:0;
 const round=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
 return {grams,hours,material,machine,color,hardware,printing:round(printed),items:round(items),packaging:round(packaging),shipping:round(shipping),total:round(items+packaging+shipping),unit:round(items/j.quantity),minimumApplied:production<r.minimum};
}
export function fromConfiguration(value:string):Partial<Job>{
 const url=new URL(value);if(!['http:','https:'].includes(url.protocol))throw new Error('Inserisci un link http o https.');
 const id=url.pathname.split('/').filter(Boolean).at(-1),map:Record<string,Kind>={keychain:'keychain',box:'box',vase:'vase',lamp:'lamp',coaster:'coaster','desk-organizer':'desk'};
 if(!id||!map[id])throw new Error('Per questo generatore usa Progetto personale e indica le misure.');
 const h=new URLSearchParams(url.hash.slice(1)),n=(keys:string[])=>{for(const k of keys){const v=h.get(k);if(v!==null&&Number.isFinite(Number(v))&&Number(v)>0)return Number(v);}return undefined;};
 const result:Partial<Job>={kind:map[id]};
 const width=n(['width','diameter','topDiameter','size']),depth=n(['depth','diameter','bottomDiameter','size']),height=n(['height','thickness','baseHeight']);
 if(width!==undefined)result.width=width;if(depth!==undefined)result.depth=depth;if(height!==undefined)result.height=height;
 return result;
}
