import {el,section,slider} from '@bdl/ui-kit';
import {TEXTURES,type TextureParams} from './exterior-texture.ts';
export function textureControls(get:()=>TextureParams,set:(patch:Partial<TextureParams>)=>void){
 const select=el('select',{class:'bdl-select','aria-label':'Texture esterna',onChange:()=>set({extTexture:select.value as TextureParams['extTexture']})},...Object.entries(TEXTURES).map(([v,n])=>el('option',{value:v},n)));
 const depth=slider({label:'Rilievo della texture',value:get().extDepth,min:.2,max:2,step:.05,unit:'mm',editable:true,onInput:v=>set({extDepth:v})});
 const scale=slider({label:'Dimensione della trama',value:get().extScale,min:3,max:16,step:.5,unit:'mm',editable:true,onInput:v=>set({extScale:v})});
 const rotation=slider({label:'Rotazione della trama',value:get().extRotation,min:-180,max:180,step:5,unit:'°',editable:true,onInput:v=>set({extRotation:v})});
 const fields=el('div',{},depth.root,scale.root,rotation.root);
 const root=section('Texture esterna',el('label',{},'Finitura',select),fields,el('p',{class:'bdl-hint'},'Solo pareti esterne. Interno, appoggi, bordi e incastri rimangono lisci. Le pareti con loghi restano protette. Il rilievo aumenta l’ingombro esterno.'));
 const sync=()=>{const p=get();select.value=p.extTexture;fields.hidden=p.extTexture==='none';depth.set(p.extDepth);scale.set(p.extScale);rotation.set(p.extRotation)};sync();return{root,sync};
}
