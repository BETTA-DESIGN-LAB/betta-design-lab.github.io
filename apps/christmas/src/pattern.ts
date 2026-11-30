import type {Vec2} from '@bdl/geometry';
export interface PatternPlacement{point:Vec2;angle:number;scale:number}
/** Deterministic best-candidate sampling inside the actual outline, without rows.
 * Stable when editing text or colors; the seed changes only on request. */
export function organicPattern(rings:Vec2[][],count:number,seed=1):PatternPlacement[]{
 const vertices=rings.flat();if(!vertices.length)return [];
 const minX=Math.min(...vertices.map(p=>p[0])),maxX=Math.max(...vertices.map(p=>p[0]));
 const minY=Math.min(...vertices.map(p=>p[1])),maxY=Math.max(...vertices.map(p=>p[1]));
 if(maxX<=minX||maxY<=minY)return [];
 let state=(seed|0)^0x6d2b79f5;
 const random=()=>{state=(Math.imul(state,1664525)+1013904223)|0;return (state>>>0)/4294967296;};
 const inside=([x,y]:Vec2)=>{
  let contained=false;
  for(const ring of rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const a=ring[i],b=ring[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])contained=!contained;
  }
  return contained;
 };
 const candidates:PatternPlacement[]=[];
 for(let i=0;i<5000&&candidates.length<900;i++){
  const point:Vec2=[minX+random()*(maxX-minX),minY+random()*(maxY-minY)];
  const angle=random()*360,scale=.88+random()*.12;
  if(inside(point))candidates.push({point,angle,scale});
 }
 const chosen:PatternPlacement[]=[],target:Vec2=[minX+(maxX-minX)*.53,minY+(maxY-minY)*.48];
 const distances=new Float64Array(candidates.length).fill(Infinity);
 for(let n=0;n<Math.min(30,Math.max(1,Math.round(count)),candidates.length);n++){
  let best=-1,score=-Infinity;
  for(let i=0;i<candidates.length;i++){
   const p=candidates[i].point;
   if(n){const last=chosen[n-1].point;distances[i]=Math.min(distances[i],(p[0]-last[0])**2+(p[1]-last[1])**2);}
   const value=n?distances[i]:-((p[0]-target[0])**2+(p[1]-target[1])**2);
   if(value>score){score=value;best=i;}
  }
  if(best<0||n&&score<1e-8)break;
  chosen.push(candidates[best]);
 }
 return chosen;
}
