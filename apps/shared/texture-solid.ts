import type {Scope,ManifoldToplevel,Manifold,CrossSection,Vec2} from '@bdl/geometry';
import {textureHeight,smooth,type TextureParams} from './exterior-texture.ts';
export type TextureFace='front'|'back'|'left'|'right';
/** Displace only original external wall vertices. Cavity, hardware and end bands
 * remain fixed. Refinement adds resolution but never changes those surfaces. */
export function textureSolid(_M:ManifoldToplevel,s:Scope,body:Manifold,outline:CrossSection,lo:number,hi:number,p:TextureParams,exclude:TextureFace[]=[]):Manifold{
 if(p.extTexture==='none'||hi-lo<3)return body;
 const rings=outline.toPolygons();
 const area=(r:Vec2[])=>r.reduce((n,a,i)=>{const b=r[(i+1)%r.length];return n+a[0]*b[1]-b[0]*a[1]},0)/2;
 const ring=rings.sort((a,b)=>Math.abs(area(b))-Math.abs(area(a)))[0];if(!ring?.length)return body;
 if(area(ring)<0)ring.reverse();
 let perimeter=0;
 const edges=ring.map((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),at=perimeter;perimeter+=l;return{a,dx,dy,l,at}}).filter(e=>e.l>1e-8);
 // Bound work for large Gridfinity layouts instead of exhausting browser memory.
 const step=Math.max(.5,Math.min(.9,p.extScale/10),Math.sqrt(body.surfaceArea()/160000));
 const refined=s.t(body.refineToLength(step)),angle=p.extRotation*Math.PI/180,fade=Math.min(3,(hi-lo)/3);
 return s.t(refined.warp(v=>{
  if(v[2]<=lo||v[2]>=hi)return;
  let best=Infinity,at=0,nx=0,ny=0;
  for(const e of edges){const t=Math.max(0,Math.min(1,((v[0]-e.a[0])*e.dx+(v[1]-e.a[1])*e.dy)/(e.l*e.l))),dx=v[0]-e.a[0]-e.dx*t,dy=v[1]-e.a[1]-e.dy*t,d=dx*dx+dy*dy;
   if(d<best-1e-10){best=d;at=e.at+t*e.l;nx=e.dy/e.l;ny=-e.dx/e.l;}
   else if(Math.abs(d-best)<1e-10){nx+=e.dy/e.l;ny-=e.dx/e.l;}
  }
  // Only vertices on the exact outer contour qualify; internal walls and seats don't.
  if(best>1e-8)return;
  const len=Math.hypot(nx,ny);if(len<1e-8)return;nx/=len;ny/=len;
  const face:TextureFace=Math.abs(nx)>Math.abs(ny)?nx>0?'right':'left':ny>0?'back':'front';
  if(exclude.includes(face))return;
  // Fade beside a protected face too, so no abrupt edge reaches its logo or slot.
  let mask=1;
  if(exclude.includes('front'))mask*=smooth((ny+.85)/.7);
  if(exclude.includes('back'))mask*=smooth((.85-ny)/.7);
  if(exclude.includes('left'))mask*=smooth((nx+.85)/.7);
  if(exclude.includes('right'))mask*=smooth((.85-nx)/.7);
  const z=v[2]-lo,u=at*Math.cos(angle)-z*Math.sin(angle),w=at*Math.sin(angle)+z*Math.cos(angle);
  const amount=p.extDepth*textureHeight(p.extTexture,u,w,perimeter,hi-lo,p.extScale)*smooth(z/fade)*smooth((hi-v[2])/fade)*mask;
  v[0]+=nx*amount;v[1]+=ny*amount;
 }));
}
