import type {Params} from './params.ts';
export function profileFactor(p:Params,t:number):number{
 switch(p.shape){
  case 'bulb':return .74+.26*Math.sin(Math.PI*t);
  case 'waist':return 1-.25*Math.sin(Math.PI*t);
  case 'drop':return .34+.66*Math.sin(Math.PI*(.12+.88*t))**.8;
  case 'dome':return .28+.72*Math.sqrt(Math.max(0,1-t*t));
  case 'capsule':return .78+.22*Math.sin(Math.PI*t)**.55;
  case 'bell':return .52+.48*(1-t)**.7;
  case 'mushroom':return .35+.65*Math.sqrt(Math.max(0,1-(.15+.85*t)**2));
  case 'taper':return 1-.5*t;
  case 'tiered':return (.66+.28*(.5+.5*Math.cos(6*Math.PI*t)))*(1-.12*t);
  case 'organic':return .78+.15*Math.sin(2*Math.PI*t)+.07*Math.sin(5*Math.PI*t);
  default:return 1;
 }
}
export function radiusAt(p:Params,z:number):number{
 const t=Math.max(0,Math.min(1,(z-10)/(p.height-10)));
 return 37.2+(p.diameter/2*profileFactor(p,t)-37.2)*Math.min(1,Math.max(0,(z-10)/18));
}
export function zone(p:Params,z:number):number{
 const at=(z-10)/(p.height-10)*100,fade=p.patternFade;
 if(at<p.patternStart||at>p.patternEnd)return 0;
 const smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
 return Math.min(1,Math.max(0,(z-10)/12))*(fade?Math.min(smooth((at-p.patternStart)/fade),smooth((p.patternEnd-at)/fade)):1);
}
export function reliefAt(p:Params,angle:number,z:number):number{
 const f=zone(p,z);if(!f)return 0;
 const n=p.waves,t=(z-10)/(p.height-10),a=n*angle;
 switch(p.texture){
  case 'wave':return p.amplitude*Math.sin(a)*f;
  case 'spiral':return p.amplitude*Math.sin(n*(angle-z/p.height*p.twist*Math.PI/180))*f;
  case 'ribs':return p.amplitude*((1+Math.cos(a))/2)**6*f;
  case 'weave':{const phase=2*Math.PI*p.textureRows*t;return p.amplitude*Math.max(((1+Math.cos(a+phase))/2)**8,((1+Math.cos(a-phase))/2)**8)*f;}
  default:return 0;
 }
}
export function isPerforated(p:Params){return p.texture==='slots'||p.texture==='diamonds';}
