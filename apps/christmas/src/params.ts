import {readSymbols} from './decorations.ts';
export interface Params {
 loopAngle:number;symbols:string;pattern:'snowflake'|'star'|'dots';patternSize:number;patternCount:number;patternSeed:number;
 svgThicken:number;
 treeStyle:'spiral'|'waves'|'ribs'|'mixed';treeHeight:number;treeDiameter:number;treeDepth:number;treeRibs:number;treeTwist:number;treeTiers:number;treePatternEnd:number;treeStar:boolean;starSize:number;starColor:string;
 [key:string]:string|number|boolean;
 model:'flat'|'sphere'|'tree3d';shape:'bauble'|'tree'|'star'|'snowflake'|'heart'|'bell'|'gingerbread';
 style:'solid'|'outline'|'snow';profile:'smooth'|'wave'|'spiral';size:number;thickness:number;wall:number;ribs:number;twist:number;
 text:string;containText:boolean;font:string;mode:'relief'|'inlay'|'engrave';relief:number;scale:number;x:number;y:number;angle:number;
 extraX:number;extraY:number;extraSize:number;extraAngle:number;loop:boolean;hole:number;clearance:number;
 connection:'auto'|'seat'|'pins'|'rim';baseColor:string;artColor:string;extraColor:string;
}
export const DEFAULTS:Params={loopAngle:90,treeStyle:'spiral',treeHeight:150,treeDiameter:80,treeDepth:4,treeRibs:12,treeTwist:110,treeTiers:5,treePatternEnd:60,treeStar:true,starSize:24,starColor:'#d6a53a',symbols:'[]',patternSeed:1,pattern:'snowflake',patternSize:10,patternCount:6,svgThicken:0,connection:'auto',model:'flat',shape:'bauble',style:'solid',profile:'wave',size:75,thickness:2.4,wall:1.8,ribs:14,twist:180,text:'Natale',containText:true,font:'cursive',mode:'relief',relief:.8,scale:80,x:0,y:0,angle:0,extraX:0,extraY:-18,extraSize:15,extraAngle:0,loop:true,hole:4,clearance:.15,baseColor:'#ff4b16',artColor:'#ffffff',extraColor:'#ffffff'};
export function sanitize(input:Params):Params{
 const p={...DEFAULTS,...input};
 p.symbols=JSON.stringify(readSymbols(p.symbols));
 p.pattern=['snowflake','star','dots'].includes(p.pattern)?p.pattern:'snowflake';
 p.patternSize=Number.isFinite(p.patternSize)?Math.max(3,Math.min(35,p.patternSize)):10;
 p.patternCount=Number.isFinite(p.patternCount)?Math.round(Math.max(1,Math.min(30,p.patternCount))):6;
 p.patternSeed=Number.isFinite(p.patternSeed)?Math.round(Math.max(1,Math.min(1000000,p.patternSeed))):1;
 for(const [k,min,max]of [['loopAngle',-180,180],['treeHeight',60,280],['treeDiameter',35,160],['treeDepth',.5,8],['treeRibs',6,32],['treeTwist',0,300],['treeTiers',3,8],['treePatternEnd',20,90],['starSize',12,40],['svgThicken',0,2],['size',35,160],['thickness',2,6],['wall',1.2,3],['ribs',6,24],['twist',0,300],['relief',.4,1.6],['scale',20,200],['x',-80,80],['y',-80,80],['angle',-180,180],['extraX',-80,80],['extraY',-80,80],['extraSize',5,60],['extraAngle',-180,180],['hole',2,7],['clearance',.05,.3]] as const)p[k]=Number.isFinite(input[k])?Math.min(max,Math.max(min,input[k])):DEFAULTS[k];
 p.ribs=Math.round(p.ribs/2)*2;
 p.model=['sphere','tree3d'].includes(p.model)?p.model:'flat';
 p.treeStyle=['spiral','waves','ribs','mixed'].includes(p.treeStyle)?p.treeStyle:'spiral';p.treeRibs=Math.round(p.treeRibs/2)*2;p.treeTiers=Math.round(p.treeTiers);p.treeStar=typeof p.treeStar==='boolean'?p.treeStar:true;p.shape=['bauble','tree','star','snowflake','heart','bell','gingerbread'].includes(p.shape)?p.shape:'bauble';
 p.style=['solid','outline','snow'].includes(p.style)?p.style:'solid';p.profile=['smooth','wave','spiral'].includes(p.profile)?p.profile:'wave';p.mode=['relief','inlay','engrave'].includes(p.mode)?p.mode:'relief';p.font=['cursive','sans','serif'].includes(p.font)?p.font:'cursive';
 p.connection=['auto','seat','pins','rim'].includes(p.connection)?p.connection:'auto';
 p.text=String(p.text??'').replace(/\r\n?/g,'\n').slice(0,160);p.containText=typeof p.containText==='boolean'?p.containText:true;p.loop=typeof p.loop==='boolean'?p.loop:true;
 p.relief=Math.min(p.relief,p.model==='tree3d'?1.6:p.model==='sphere'?p.wall*.6:p.thickness-.8);
 for(const k of ['baseColor','artColor','extraColor','starColor'] as const)if(!/^#[0-9a-f]{6}$/i.test(p[k]))p[k]=DEFAULTS[k];
 return p;
}
