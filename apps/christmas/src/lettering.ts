import {lettering} from '../../keychain/src/artwork.ts';
import {traceLetterContours} from '../../keychain/src/letter-contours.ts';
import type {SvgArtwork} from '../../coaster/src/svg.ts';

/** Centra le righe con lo stesso corpo, conservando discendenti e righe vuote. */
export function christmasLettering(text:string,font:string):SvgArtwork{
 if(!text.includes('\n'))return lettering(text,font);
 const lines=text.replace(/\r/g,'').split('\n'),canvas=document.createElement('canvas');
 const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
 const family=font==='cursive'?'Pacifico, cursive':font==='serif'?'Georgia, serif':'sans-serif';
 const setFont=(size:number)=>{ctx.font=`${font==='cursive'?'':'bold '}${size}px ${family}`;ctx.textBaseline='alphabetic';};
 setFont(1024);
 const metrics=lines.map(line=>ctx.measureText(line)),ascent=Math.max(1,...metrics.map(m=>m.actualBoundingBoxAscent)),descent=Math.max(0,...metrics.map(m=>m.actualBoundingBoxDescent));
 const widths=metrics.map(m=>m.actualBoundingBoxLeft+m.actualBoundingBoxRight),advance=Math.max(1024*1.25,ascent+descent+1024*.15);
 const w=Math.max(1,...widths),h=ascent+descent+(lines.length-1)*advance,k=Math.min(1,4048/w,4048/h);
 canvas.width=Math.ceil(w*k+32);canvas.height=Math.ceil(h*k+32);setFont(1024*k);
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';
 lines.forEach((line,i)=>{const m=ctx.measureText(line);ctx.fillText(line,(canvas.width-(m.actualBoundingBoxLeft+m.actualBoundingBoxRight))/2+m.actualBoundingBoxLeft,16+(ascent+i*advance)*k);});
 return traceLetterContours(ctx.getImageData(0,0,canvas.width,canvas.height),text);
}
