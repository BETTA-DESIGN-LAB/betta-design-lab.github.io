import type {CrossSection,Scope} from '@bdl/geometry';
export interface EyeletInfo {center:[number,number,number];origin:[number,number];plane?:'xy'|'xz';offset?:number;angleOffset?:number}
/** Use the actual contour, including concave shapes, rather than a bounding box corner. */
export function eyeletPosition(s:Scope,outline:CrossSection,angle:number,hole:number,wall:number,internal=false){
 const bounds=outline.bounds(),origin:[number,number]=[(bounds.min[0]+bounds.max[0])/2,(bounds.min[1]+bounds.max[1])/2];
 const a=(Number.isFinite(angle)?angle:90)*Math.PI/180,dir:[number,number]=[Math.cos(a),Math.sin(a)];
 const field=internal?s.t(outline.offset(-(hole/2+wall),'Round',2,48)):outline;
 if(field.isEmpty())return undefined;
 let distance=-Infinity;
 for(const polygon of field.toPolygons())for(let i=0;i<polygon.length;i++){
  const v=polygon[i],w=polygon[(i+1)%polygon.length],sx=w[0]-v[0],sy=w[1]-v[1],qx=v[0]-origin[0],qy=v[1]-origin[1],cross=dir[0]*sy-dir[1]*sx;
  if(Math.abs(cross)<1e-9)continue;
  const t=(qx*sy-qy*sx)/cross,u=(qx*dir[1]-qy*dir[0])/cross;
  if(t>=0&&u>=-1e-8&&u<=1+1e-8)distance=Math.max(distance,t);
 }
 if(!Number.isFinite(distance))return undefined;
 if(!internal)distance+=hole/2;
 return {center:[origin[0]+dir[0]*distance,origin[1]+dir[1]*distance] as [number,number],origin};
}
export const eyeletAngle=(point:readonly number[],origin:readonly number[],offset=0)=>((Math.atan2(point[1]-origin[1],point[0]-origin[0])*180/Math.PI+offset+180)%360+360)%360-180;
