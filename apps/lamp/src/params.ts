import {FILAMENTS} from '@bdl/brand';
export type Shape='cylinder'|'bulb'|'waist'|'drop'|'dome'|'taper'|'tiered'|'faceted'|'organic'|'capsule'|'bell'|'mushroom';
export type Texture='smooth'|'wave'|'spiral'|'ribs'|'weave'|'slots'|'diamonds';
export type BaseStyle='classic'|'pebble'|'stepped'|'fluted'|'tripod'|'totem'|'pedestal';
export const SHAPES:Record<Shape,string>={cylinder:'Cilindrica',bulb:'Bombata',waist:'Clessidra',drop:'Goccia',dome:'Cupola',taper:'Conica',tiered:'Pagoda morbida',faceted:'Sfaccettata',organic:'Organica',capsule:'Capsula arrotondata',bell:'Campana',mushroom:'Fungo'};
export const TEXTURES:Record<Texture,string>={smooth:'Liscia',wave:'Onde morbide',spiral:'Spirale',ribs:'Costole',weave:'Intreccio a rilievo',slots:'Trafori ovali',diamonds:'Trafori a rombo'};
export const BASES:Record<BaseStyle,string>={classic:'Essenziale',pebble:'Ciottolo ovale',stepped:'Doppio volume',fluted:'Cannettata',tripod:'Tre archi',totem:'Totem morbido',pedestal:'Calice'};
export interface Params{[key:string]:string|number|boolean;source:'parametric'|'stl';shape:Shape;texture:Texture;baseStyle:BaseStyle;baseHeight:number;baseWidth:number;height:number;diameter:number;wall:number;amplitude:number;waves:number;twist:number;patternStart:number;patternEnd:number;patternFade:number;textureRows:number;holeSize:number;sides:number;cut:number;orientation:'z'|'x'|'y'|'flip';holeX:number;holeY:number;shadeColor:string;baseColor:string;plateSize:number;}
export const DEFAULTS:Params={source:'parametric',shape:'bell',texture:'ribs',baseStyle:'pedestal',baseHeight:65,baseWidth:105,height:125,diameter:165,wall:.8,amplitude:2,waves:32,twist:90,patternStart:0,patternEnd:100,patternFade:5,textureRows:6,holeSize:8,sides:8,cut:20,orientation:'z',holeX:0,holeY:0,shadeColor:'#f2f0eb',baseColor:'#25355e',plateSize:256};
export function sanitize(input:Partial<Params>):Params{
 const p={...DEFAULTS};for(const [k,a,b] of [['baseHeight',25,120],['baseWidth',90,150],['height',50,240],['diameter',80,200],['wall',.6,2],['amplitude',0,6],['waves',6,40],['twist',-180,180],['patternStart',0,90],['patternEnd',10,100],['patternFade',0,20],['textureRows',2,14],['holeSize',3,16],['sides',5,12],['cut',1,75],['holeX',-100,100],['holeY',-100,100],['plateSize',100,350]] as const){const v=input[k];p[k]=typeof v==='number'&&Number.isFinite(v)?Math.max(a,Math.min(b,v)):DEFAULTS[k];}
 for(const k of ['waves','textureRows','sides']as const)p[k]=Math.round(p[k]);
 p.patternEnd=Math.max(p.patternStart+5,p.patternEnd);
 for(const [k,values] of [['source',['parametric','stl']],['shape',Object.keys(SHAPES)],['texture',Object.keys(TEXTURES)],['baseStyle',Object.keys(BASES)],['orientation',['z','x','y','flip']]] as const)if((values as readonly string[]).includes(String(input[k])))(p as Record<string,string|number|boolean>)[k]=input[k]!;
 for(const k of ['shadeColor','baseColor'] as const)if(FILAMENTS.some(f=>f.hex===input[k]))p[k]=input[k]!;
 return p;
}
export interface Preset{name:string;hint:string;params:Partial<Params>;}
export const PRESETS:Preset[]=[
 {name:'Calice',hint:'Campana ampia e piede scolpito',params:{shape:'bell',texture:'ribs',height:125,diameter:165,waves:32,amplitude:2,patternStart:0,patternEnd:100,baseStyle:'pedestal',baseHeight:65,baseWidth:105}},
 {name:'Totem',hint:'Volumi morbidi, diffusore a capsula',params:{shape:'capsule',texture:'ribs',height:130,diameter:150,waves:32,amplitude:1.5,baseStyle:'totem',baseHeight:100,baseWidth:105}},
 {name:'Fungo',hint:'Cupola larga su base a clessidra',params:{shape:'mushroom',texture:'smooth',height:110,diameter:185,baseStyle:'stepped',baseHeight:85,baseWidth:105}},
 {name:'Lanterna',hint:'Capsula cannettata su ciottolo morbido',params:{shape:'capsule',texture:'ribs',height:155,diameter:110,waves:32,amplitude:2.5,baseStyle:'pebble',baseHeight:35,baseWidth:105}},
 {name:'Onda',hint:'Goccia avvolgente, piede ovale',params:{shape:'drop',texture:'spiral',height:190,diameter:130,waves:28,amplitude:4,twist:110,patternStart:10,patternEnd:94,baseStyle:'pebble',baseHeight:40,baseWidth:110}},
 {name:'Colonna',hint:'Costole nella metà alta, base cannettata',params:{shape:'cylinder',texture:'ribs',height:185,diameter:100,waves:32,amplitude:4,patternStart:45,patternEnd:94,baseStyle:'fluted',baseHeight:80,baseWidth:100}},
 {name:'Intreccio',hint:'Cupola con nervature incrociate',params:{shape:'dome',texture:'weave',height:150,diameter:150,waves:18,amplitude:3,textureRows:5,patternStart:12,patternEnd:92,baseStyle:'totem',baseHeight:90,baseWidth:105}},
 {name:'Pagoda',hint:'Volumi sovrapposti e finitura liscia',params:{shape:'tiered',texture:'smooth',height:195,diameter:150,baseStyle:'pedestal',baseHeight:70,baseWidth:120}},
 {name:'Luce a rombi',hint:'Aperture reali, bordi pieni',params:{shape:'faceted',sides:8,texture:'diamonds',height:170,diameter:125,waves:18,textureRows:7,holeSize:10,patternStart:15,patternEnd:90,baseStyle:'totem',baseHeight:90,baseWidth:105}},
 {name:'Organica',hint:'Profilo sinuoso con aperture ovali',params:{shape:'organic',texture:'slots',height:185,diameter:130,waves:18,textureRows:5,holeSize:8,patternStart:20,patternEnd:85,baseStyle:'pebble',baseHeight:40,baseWidth:110}}
];
