export type ExteriorTexture="none"|"weave"|"stone"|"waves"|"bubble"|"knit"|"wood";
export interface TextureParams {extTexture:ExteriorTexture;extDepth:number;extScale:number;extRotation:number;}
export const TEXTURES:Record<ExteriorTexture,string>={none:"Nessuna",weave:"Tessuto",stone:"Pietra",waves:"Onde",bubble:"Bubble",knit:"Maglia",wood:"Legno"};
export const TEXTURE_DEFAULTS:TextureParams={extTexture:"none",extDepth:.6,extScale:7,extRotation:0};
const clamp=(v:unknown,f:number,a:number,b:number)=>typeof v==="number"&&Number.isFinite(v)?Math.max(a,Math.min(b,v)):f;
export function sanitizeTexture(p:Partial<TextureParams>):TextureParams{return{extTexture:Object.hasOwn(TEXTURES,p.extTexture??"")?p.extTexture!:"none",extDepth:clamp(p.extDepth,.6,.2,2),extScale:clamp(p.extScale,7,3,16),extRotation:clamp(p.extRotation,0,-180,180)}}
export const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
export function textureHeight(kind:ExteriorTexture,s:number,z:number,perimeter:number,H:number,pitch:number):number{
 const repeats=Math.max(2,Math.round(perimeter/(pitch*2))*2),u=s/perimeter*repeats,q=u*2*Math.PI,v=z/pitch*2*Math.PI;let h=0;
 const noise=(x:number,y:number,n:number)=>{const a=Math.floor(x),b=Math.floor(y),f=smooth(x-a),g=smooth(y-b),hash=(i:number,j:number)=>{const v=Math.sin(((i%n+n)%n)*127.1+j*311.7)*43758.5453;return v-Math.floor(v)},lo=hash(a,b)*(1-f)+hash(a+1,b)*f,hi=hash(a,b+1)*(1-f)+hash(a+1,b+1)*f;return lo*(1-g)+hi*g};
  if(kind==='weave'){const parity=Math.cos(q*.5)*Math.cos(v*.5),x=Math.abs(Math.sin(q/2)),y=Math.abs(Math.sin(v/2));h=parity>=0?Math.exp(-12*(x-.5)**2)*(.72+.28*Math.cos(v)):Math.exp(-12*(y-.5)**2)*(.72+.28*Math.cos(q));}
  if(kind==='stone')h=.58*noise(u*2,z/pitch*2,repeats*2)+.28*noise(u*4,z/pitch*4,repeats*4)+.14*noise(u*8,z/pitch*8,repeats*8);
  if(kind==='waves')h=(.5+.5*Math.cos(q+1.15*Math.sin(v*.22)))**3;
  if(kind==='wood'){
   const count=Math.max(4,Math.round(perimeter/(pitch*1.6))),w=s/perimeter*count,y=z/pitch;
   let grain=w+.32*(noise(w,y*.17,count)-.5)+.09*(noise(w*3,y*.45,count*3)-.5);
   // Stagger knots over the full perimeter and height, independently of grain size.
   for(const [fraction,height,size] of [[.06,.22,.85],[.13,.70,1.05],[.24,.43,1.1],[.32,.82,.8],[.40,.19,.95],[.48,.61,1.05],[.59,.36,.85],[.67,.77,1.15],[.76,.18,.8],[.83,.55,1],[.94,.83,.85],[.95,.36,.75]]){
    let dx=w-count*fraction;dx-=Math.round(dx/count)*count;const dy=(z-H*height)/pitch*.42;
    grain+=.94*size*Math.tanh(dx/(.24*size))*Math.exp(-dx*dx/(1.6*size*size)-dy*dy/(size*size));
   }
   const latewood=(.5+.5*Math.cos(grain*Math.PI*4))**12;
   const fibres=(.5+.5*Math.cos(grain*Math.PI*18+.4*noise(w*5,y,count*5)))**14;
   h=.78-.43*latewood-.14*fibres+.05*(noise(w*7,y*.65,count*7)-.5);
  }
  if(kind==='bubble'){
   const yy=z/pitch/.8660254,row=Math.floor(yy),x=((u+(row%2)*.5)%1+1)%1-.5,y=(yy-row-.5)*.8660254;
   h=Math.max(0,1-(x*x+y*y)/(.43*.43))**1.25;
  }
  if(kind==='knit'){
   const x=((u%1)+1)%1-.5,yy=z/pitch*1.18,y=yy-Math.floor(yy)-.5;
   // Each stitch has two full, tapered yarn limbs. Neighbouring rows overlap
   // at their tips, while a shallow return loop remains underneath.
   for(const row of [-1,0,1])for(const side of [-1,1]){
    let px=x-side*.215;px-=Math.round(px);const py=y-row;
    const along=px*side*.35+py*.93675,across=px*.93675-py*side*.35;
    const ellipse=(along/.575)**2+(across/.205)**2;
    if(ellipse<1){const round=Math.sqrt(1-ellipse),twist=1-.018*(.5+.5*Math.cos(along*58+across*25));h=Math.max(h,round*twist);}
   }
  }
 return Math.max(0,Math.min(1,h));
}
