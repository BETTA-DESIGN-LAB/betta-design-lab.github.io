export interface Params {
 [key:string]:string|number|boolean;
 text:string;font:'sans'|'serif'|'cursive';shape:'rect'|'round'|'arch'|'heart'|'shield'|'bone'|'door'|'svg';
 width:number;height:number;radius:number;thickness:number;mode:'relief'|'inlay'|'engrave';relief:number;
 textSize:number;x:number;y:number;angle:number;extraSize:number;extraX:number;extraY:number;extraAngle:number;extraThicken:number;iconSize:number;iconX:number;iconY:number;iconAngle:number;
 support:'none'|'desk'|'inclined'|'wall'|'hang'|'magnet'|'adhesive';clearance:number;seatDepth:number;separate:boolean;
 handleDiameter:number;handleOpening:boolean;holeDiameter:number;holeSpread:number;holeY:number;magnetDiameter:number;magnetDepth:number;frame:boolean;frameWidth:number;color:string;artColor:string;
}
export const DEFAULTS:Params={text:'Betta Design Lab\nIl tuo spazio, la tua firma',font:'sans',shape:'rect',width:150,height:65,radius:8,thickness:4,mode:'relief',relief:.8,textSize:85,x:0,y:0,angle:0,extraSize:20,extraX:0,extraY:16,extraAngle:0,extraThicken:0,iconSize:18,iconX:-45,iconY:0,iconAngle:0,support:'desk',clearance:.2,seatDepth:.6,separate:false,handleDiameter:42,handleOpening:true,holeDiameter:4,holeSpread:70,holeY:0,magnetDiameter:6,magnetDepth:2,frame:false,frameWidth:1.2,color:'#eee8d9',artColor:'#111111'};
export function sanitize(input:Partial<Params>):Params{
 const p={...DEFAULTS,...input} as Params;
 if(String(input.shape)==='oval')p.shape='rect';
 if(String(input.shape)==='hex')p.shape='bone';
 for(const [k,min,max]of [['width',30,500],['height',25,500],['radius',0,40],['thickness',2,12],['relief',.4,3],['textSize',10,160],['x',-250,250],['y',-250,250],['angle',-180,180],['extraSize',3,300],['extraX',-250,250],['extraY',-250,250],['extraAngle',-180,180],['extraThicken',0,2],['iconSize',3,300],['iconX',-250,250],['iconY',-250,250],['iconAngle',-180,180],['clearance',.1,.5],['seatDepth',.4,1.2],['handleDiameter',25,65],['holeDiameter',2,8],['holeSpread',20,85],['holeY',-200,200],['magnetDiameter',3,20],['magnetDepth',1,5],['frameWidth',.8,4]]as const)p[k]=typeof input[k]==='number'&&Number.isFinite(input[k])?Math.max(min,Math.min(max,input[k] as number)):DEFAULTS[k];
 p.text=typeof p.text==='string'?p.text.slice(0,200):DEFAULTS.text;
 for(const [key,allowed]of [['shape',['rect','round','arch','heart','shield','bone','door','svg']],['font',['sans','serif','cursive']],['support',['none','desk','inclined','wall','hang','magnet','adhesive']],['mode',['relief','inlay','engrave']]]as const)if(!(allowed as readonly string[]).includes(p[key]))Object.assign(p,{[key]:DEFAULTS[key]});
 p.radius=Math.min(p.radius,Math.min(p.width,p.height)/2-.1);p.seatDepth=Math.min(p.seatDepth,p.thickness-1);p.magnetDepth=Math.min(p.magnetDepth,p.thickness-1);
 for(const k of ['separate','frame','handleOpening']as const)p[k]=typeof p[k]==='boolean'?p[k]:DEFAULTS[k];
 for(const k of ['color','artColor']as const)if(!/^#[0-9a-f]{6}$/i.test(p[k]))p[k]=DEFAULTS[k];
 if(p.shape==='round')p.height=p.width;
 if(p.shape==='door'){p.width=Math.max(60,p.width);p.height=Math.max(p.height,p.width*1.8);p.height=Math.min(500,p.height);p.handleDiameter=Math.min(p.handleDiameter,p.width-16);}
 const front=p.mode==='engrave'?p.relief:p.separate?p.seatDepth:p.mode==='inlay'?p.relief:0;
 const rear=p.support==='magnet'?p.magnetDepth:p.support==='adhesive'?.6:0;
 if(rear)p.thickness=Math.max(p.thickness,front+rear+1);
 return p;
}
