import {extent,LAT_METRES,lonMetres,polygons,type Area,type Element} from './data.ts';
import type {Elevation} from './elevation.ts';

/** Local opening removes isolated surface returns around mapped buildings.
 * It is an estimate from neighbouring ground, not a surveyed bare-earth DTM.
 * A padded input keeps real regional gradients and the selection edges intact. */
export function urbanGround(input:Elevation,area:Area,buildings:Element[]):Elevation {
  const outlines=buildings.filter(e=>(e.tags?.building&&e.tags.building!=='no')||e.tags?.['building:part']).flatMap(e=>polygons(e).outer)
    .map(ring=>ring.map(p=>[(p.lon-area.lon)*lonMetres(area.lat),(p.lat-area.lat)*LAT_METRES] as [number,number]));
  if(!outlines.length)return input;
  const {steps:n,metres:raw}=input,side=n+1,[width,depth]=extent(area);
  const rx=Math.ceil(200/(width/n)),ry=Math.ceil(200/(depth/n));
  const offsets:[number,number][]=[];
  for(let y=-ry;y<=ry;y++)for(let x=-rx;x<=rx;x++)if(Math.hypot(x*width/n,y*depth/n)<=200)offsets.push([x,y]);
  const pass=(source:number[],minimum:boolean)=>source.map((_,i)=>{
    const x=i%side,y=Math.floor(i/side);let value=minimum?Infinity:-Infinity;
    for(const [dx,dy]of offsets){const xx=x+dx,yy=y+dy;if(xx<0||xx>n||yy<0||yy>n)continue;value=minimum?Math.min(value,source[yy*side+xx]):Math.max(value,source[yy*side+xx]);}return value;
  });
  const opened=pass(pass(raw,true),false);
  const boxes=outlines.map(ring=>({ring,minX:Math.min(...ring.map(p=>p[0]))-140,maxX:Math.max(...ring.map(p=>p[0]))+140,minY:Math.min(...ring.map(p=>p[1]))-140,maxY:Math.max(...ring.map(p=>p[1]))+140}));
  let removedMetres=0;
  const metres=raw.map((height,i)=>{
    if(height-opened[i]<=1)return height;
    const x=(i%side/n-.5)*width,y=(Math.floor(i/side)/n-.5)*depth;
    let distance=Infinity;
    for(const box of boxes){
      if(x<box.minX||x>box.maxX||y<box.minY||y>box.maxY)continue;
      let inside=false;
      for(let j=0,k=box.ring.length-1;j<box.ring.length;k=j++){
        const a=box.ring[k],b=box.ring[j],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));
        distance=Math.min(distance,Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy));
        if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
      }
      if(inside){distance=0;break;}
    }
    const u=Math.max(0,Math.min(1,(140-distance)/80)),blend=u*u*(3-2*u);
    const prominence=Math.min(1,(height-opened[i]-1)/2);
    const correction=(height-opened[i])*blend*prominence*prominence*(3-2*prominence);removedMetres=Math.max(removedMetres,correction);return height-correction;
  });
  return removedMetres>0?{...input,metres,urbanCorrection:removedMetres}:input;
}
