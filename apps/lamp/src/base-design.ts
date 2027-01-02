import type {ManifoldToplevel,Scope} from '@bdl/geometry';
import type {Params} from './params.ts';
/** Solo involucro esterno: quota LED, cavo, ventilazione e baionetta sono applicati dopo. */
export const baseLift=(p:Params)=>p.baseStyle==='classic'?0:p.baseHeight;
export function baseExterior(M:ManifoldToplevel,s:Scope,p:Params){
 const style=p.baseStyle,lift=baseLift(p),R=p.baseWidth/2;
 const smooth=(x:number)=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u);};
 if(lift){
  const radius=(u:number)=>{
   switch(style){
    case 'pebble':return 38+(R-38)*Math.sin(Math.PI*(.2+.8*u));
    case 'stepped':return 30+(.65*R-30)*u+(R-30)*Math.sin(2*Math.PI*u)**2;
    case 'totem':return 27+(R-27)*Math.sin(Math.PI*(.16+2.7*u))**2;
    case 'pedestal':return u<.66?R-(R-22)*smooth(u/.66):22+16*smooth((u-.66)/.34);
    case 'fluted':return R-(R-36)*smooth(u);
    default:return R-(R-24)*Math.sin(Math.PI*u)**1.15;
   }
  };
  const points:[number,number][]=[[0,0]];
  for(let i=0;i<=120;i++){const u=i/120,blend=smooth((u-.82)/.18);points.push([radius(u)*(1-blend)+38*blend,lift*u]);}
  points.push([38,lift+11.4],[0,lift+11.4]);
  let body=s.t(s.t(M.CrossSection.ofPolygons([points])).revolve(192));
  if(style==='pebble')body=s.t(body.warp(v=>{v[0]*=1+.16*(1-smooth(v[2]/lift));}));
  if(style==='fluted')body=s.t(body.warp(v=>{const r=Math.hypot(v[0],v[1]);if(r<1)return;const f=Math.sin(Math.PI*Math.min(1,v[2]/lift))**.45,d=1.6*(.5+.5*Math.cos(32*Math.atan2(v[1],v[0])))*f;v[0]*=(r+d)/r;v[1]*=(r+d)/r;}));
  // Finestre curve raccordate: il corpo resta un unico pezzo stampabile.
  if(style==='tripod')for(const a of [30,150,270]){
   const opening=Math.min(14,R*.22);
   const arch=s.t(s.t(s.t(M.Manifold.cylinder(R*2+20,opening,opening,96)).rotate([90,0,a])).scale([1,1,lift*.6/opening]));
   body=s.t(body.subtract(arch));
  }
  return body;
 }
 return s.t(M.Manifold.cylinder(11.4,38,38,192));
}
