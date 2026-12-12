import { printerPlate, printerCenter, onPrinterChange } from '@bdl/brand';
import {receiveSvg} from '../../shared/svg-transfer.ts';
import '@bdl/ui-kit/style.css';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { loadManifold,bounds,assemblyConnections,hasConnectionArtwork,type Part } from '@bdl/geometry';
import { createViewer } from '@bdl/viewer';
import { toSTL,to3MF,download,slug } from '@bdl/export';
import { zipSync } from 'fflate';
import { connectionPicker,appShell,section,slider,colorPicker,button,iconButton,panelFooter,readHashState,writeHashState,ICONS,el,segmented,toast,toggle } from '@bdl/ui-kit';
import { parseSvg,type SvgArtwork } from '../../coaster/src/svg.ts';
import { importArtwork } from '../../keycap/src/artwork.ts';
import { importMusicArtwork } from './music.ts';
import { KEY_ICONS,keyIconSvg } from '../../keycap/src/icons.ts';
import { packPlates } from '../../box/src/parts.ts';
import { arrange,currentPlacement,type Placements } from '../../box/src/placement.ts';
import { build,type Design } from './geometry.ts';
import { DEFAULTS,MAX_LETTER_SIZE,sanitize,type Params } from './params.ts';
import { lettering,qrArtwork } from './artwork.ts';
const shell=appShell({title:'Portachiavi',intro:'Un nome, un simbolo o un messaggio da portare sempre con te.'});
let state=sanitize(readHashState(DEFAULTS)),uploaded:SvgArtwork|undefined,uploadedCover:SvgArtwork|undefined,extraArtwork:SvgArtwork|undefined,mountParts:Part[]=[],parts:Part[]=[],view='assembled',plate=0,selected:string|null=null;
let printSource:Part[]=[];
let ringInfo:{center:[number,number,number];origin:[number,number]}|undefined,ringTimer:ReturnType<typeof setTimeout>|undefined;
let connectionWarnings:string[]=[],mountDirty=true;
function prepareMount(){if(!mountDirty)return;const result=assemblyConnections(M,printSource,state.connection);mountParts=result.parts;connectionWarnings=result.warnings;mountDirty=false;}
const connections=connectionPicker({value:()=>state.connection,active:()=>view==='separate',available:()=>hasConnectionArtwork(parts),onChange:v=>set('connection',v)});
let plateSize=256,pinned:Placements={},shown:Part[]=[];
const viewer=createViewer(shell.stage,{fitPlate:()=>state.model!=="music"||view==="separate",dragHandles:()=>view==="assembled"&&state.model==="music"&&state.loop&&ringInfo?[{id:"ring",label:"Sposta occhiello",position:ringInfo.center,radius:state.hole/2+state.ringWall+1}]:[],onMoveHandle:(_id,point,finished)=>{if(!ringInfo)return;state=sanitize({...state,ringAngle:Math.atan2(point[1]-ringInfo.origin[1],point[0]-ringInfo.origin[0])*180/Math.PI});clearTimeout(timer);if(finished){clearTimeout(ringTimer);ringTimer=undefined;rebuild();paintControls();}else if(!ringTimer)ringTimer=setTimeout(()=>{ringTimer=undefined;rebuild();},60);},onSelectPart:id=>{selected=id;},canMovePart:id=>view!=='assembled'||id.startsWith('Simbolo-')||(id.startsWith('Decorazione-')&&['name','initial','svg'].includes(state.model)),onMovePart:(id,dx,dy)=>{if(view==='assembled'){const extra=id.startsWith('Simbolo-');state=sanitize({...state,[extra?'extraX':'x']:state[extra?'extraX':'x']+dx,[extra?'extraY':'y']:state[extra?'extraY':'y']+dy});clearTimeout(timer);rebuild();paintControls();return;}const source=mountParts.find(p=>p.id===id),placed=shown.find(p=>p.id===id);if(!source||!placed)return;const at=currentPlacement(placed,source,plate);pinned[id]={...at,x:at.x+dx,y:at.y+dy};display();}});
const controls=el('div');shell.panel.append(controls,panelFooter());
const exports:HTMLButtonElement[]=[];
const M=await loadManifold(wasmUrl);
try{await document.fonts.load('120px Pacifico');}catch{/* font di sistema */}
let timer:ReturnType<typeof setTimeout>;
function set<K extends keyof Params>(key:K,value:Params[K]){state=sanitize({...state,[key]:value});if(String(key).endsWith('Color')&&parts.length){const recolor=(part:Part):Part=>({...part,color:part.id==='letter-backing'||part.id==='letter-stand'?state.backingColor:part.id==='base'?state.baseColor:part.id.startsWith('Simbolo-')?state.extraColor:part.id.startsWith('Iniziale-')?state.initialColor:part.id.includes('-contorno')?state.outlineColor:part.id.startsWith('Divisa-')?state.patternColor:part.id.startsWith('Colletto-')?state.collarColor:part.id.startsWith('Bordo-')?state.edgeColor:state.artColor});parts=parts.map(recolor);printSource=printSource.map(recolor);mountParts=mountParts.map(recolor);display();writeHashState({...state,qrSecret:''},DEFAULTS);return;}clearTimeout(timer);exports.forEach(b=>b.disabled=true);timer=setTimeout(rebuild,200);}
function field(label:string,key:'text'|'initial'|'number'|'team'|'qrText'|'qrSecret') {const input=el('input',{class:'bdl-text-input',type:key==='qrSecret'?'password':'text',value:state[key],maxlength:key==='qrText'?300:key==='initial'?1:24,'aria-label':label,onInput:()=>set(key,input.value)});return el('div',{class:'bdl-row'},el('label',{},label,input));}
function paintControls(){controls.replaceChildren();
 const svgBody=state.model==='svg'&&state.shape==='svg';
 controls.append(section('Il tuo modello',segmented({label:'Modello',value:state.model,options:[{value:'name',label:'Nome'},{value:'initial',label:'Iniziale'},{value:'svg',label:'SVG'},{value:'qr',label:'QR'},{value:'jersey',label:'Maglia'},{value:'music',label:'Musica'}],onChange:v=>{const presets={name:[70,38],initial:[50,50],svg:[55,45],qr:[45,45],jersey:[45,60],music:[85,25]};const dims=presets[v];state.width=dims[0];state.depth=dims[1];state.x=0;state.y=0;state.angle=0;if(v==='jersey')state.font='sans';if(v==='initial'||v==='svg')state.shape='svg';pinned={};set('model',v);if(v==='qr'){state.baseColor='#ffffff';state.artColor='#111111';state.shape='square';}paintControls();}}).root));
 const content=section('Personalizza');
 if(state.model==='qr')content.append(field('Testo o link del QR','qrText'),el('p',{class:'bdl-hint'},'Generato qui nel browser. Stampa la base chiara e il codice scuro.'));
 else if(state.model==='svg'||state.model==='music'){
 const input=el('input',{type:'file',accept:state.model==='music'?'.svg,.png,.jpg,.jpeg,.webp':'.svg,image/svg+xml','aria-label':'Carica SVG o codice musicale',onChange:async()=>{try{const f=input.files?.[0];if(!f)return;if(f.size>10_000_000)throw new Error('SVG troppo grande: massimo 10 MB.');uploaded=state.model==='music'?await importMusicArtwork(f):parseSvg(await f.text(),f.name);paintControls();rebuild();}catch(e){parts=[];printSource=[];mountParts=[];viewer.setParts([]);exports.forEach(b=>b.disabled=true);shell.setStatus(String(e),'warn');}}});
 content.append(input,el('p',{class:'bdl-hint'},state.model==='music'?'Carica un codice Spotify già creato, in SVG o immagine. Il link Spotify da solo non genera il codice musicale.':'Su una base normale l’SVG è una decorazione. In modalità Dal disegno diventa il corpo, conservando pieni, vuoti ed elementi separati.'));
 if(state.model==='music'){const cover=el('input',{type:'file',accept:'.svg,.png,.jpg,.jpeg,.webp','aria-label':'Copertina in un colore',onChange:async()=>{try{const f=cover.files?.[0];if(f){uploadedCover=await importArtwork(f,180);paintControls();rebuild();}}catch(e){toast(String(e));}}});content.append(el('p',{class:'bdl-hint'},'Copertina facoltativa, convertita in un colore.'),cover,button({label:'Rimuovi copertina',onClick:()=>{uploadedCover=undefined;paintControls();rebuild();}}));}
 }else{content.append(field('Nome','text'));if(state.model==='initial')content.append(field('Lettera','initial'),el('p',{class:'bdl-hint'},'Lascia vuoto il nome per stampare solo la lettera, oppure lascia vuota la lettera per stampare solo il nome. Compila entrambi per combinarli.'));if(state.model==='jersey')content.append(field('Numero','number'),field('Squadra','team'));
 content.append(segmented({label:'Carattere',value:state.font,options:[{value:'cursive',label:'Corsivo'},{value:'sans',label:'Moderno'},{value:'serif',label:'Classico'}],onChange:v=>set('font',v)}).root);
 }
 {
 const extraInput=el('input',{type:'file',accept:'.svg,image/svg+xml','aria-label':'SVG aggiuntivo',onChange:async()=>{try{const f=extraInput.files?.[0];if(f){if(f.size>10_000_000)throw new Error('SVG troppo grande');extraArtwork=parseSvg(await f.text(),f.name);if(state.model!=='name'){state.extraX=state.width*(state.model==='qr'?.4:.35);state.extraY=0;state.extraSize=Math.min(12,state.width*(state.model==='qr'?.12:.2));}paintControls();rebuild();}}catch(e){toast(String(e));}}});content.append(el('p',{class:'bdl-hint'},'Aggiungi un SVG o un’icona. Trascina il simbolo nella vista Compatto, preferibilmente dall’alto, oppure usa i controlli di posizione.'),extraInput);
 const icons=el('div',{class:'bdl-key-icon-grid'});for(const icon of KEY_ICONS)icons.append(button({label:icon[1],icon:keyIconSvg(icon[3]),onClick:()=>{const artwork=parseSvg(keyIconSvg(icon[3]).replace('currentColor','#000'),icon[1]);extraArtwork=artwork;if(state.model!=='name'){state.extraX=state.width*(state.model==='qr'?.4:.35);state.extraY=0;state.extraSize=Math.min(12,state.width*(state.model==='qr'?.12:.2));}paintControls();rebuild();}}));content.append(el('details',{},el('summary',{},'Scegli un’icona'),icons));
 }
 if(extraArtwork||uploaded||uploadedCover)content.append(slider({label:'Ispessimento tratti SVG / icona',min:0,max:2,step:.05,value:state.svgThicken,unit:'mm',onInput:v=>set('svgThicken',v)}).root);controls.append(content);
 if(extraArtwork){const extraControls=section('Posizione del simbolo',el('p',{},extraArtwork.name??'Simbolo'),button({label:'Rimuovi simbolo',onClick:()=>{extraArtwork=undefined;paintControls();rebuild();}}));for(const [key,label,min,max]of [['extraX','Posizione orizzontale',-180,180],['extraY','Posizione verticale',-120,120],['extraSize','Dimensione simbolo',3,80],['extraAngle','Rotazione simbolo',-180,180]] as const)extraControls.append(slider({label,min,max,value:state[key],unit:key==='extraAngle'?'°':'mm',onInput:v=>set(key,v)}).root);extraControls.append(colorPicker({label:'Colore simbolo',value:state.extraColor,onChange:v=>set('extraColor',v)}).root);controls.append(extraControls);}
 if(state.model==='qr'){const qrControls=section('QR personalizzato',segmented({label:'Contenuto',value:state.qrType,options:[{value:'url',label:'Link'},{value:'text',label:'Testo'},{value:'phone',label:'Telefono'},{value:'email',label:'Email'},{value:'wifi',label:'Wi-Fi'}],onChange:v=>{set('qrType',v);paintControls();}}).root);if(state.qrType==='wifi')qrControls.append(field('Password Wi-Fi','qrSecret'));for(const [key,label,min,max]of [['qrSize','Dimensione QR',20,90],['qrX','Posizione QR orizzontale',-80,80],['qrY','Posizione QR verticale',-80,80],['qrAngle','Rotazione QR',-180,180]] as const)qrControls.append(slider({label,min,max,value:state[key],unit:key==='qrSize'?'%':key==='qrAngle'?'°':'mm',onInput:v=>set(key,v)}).root);qrControls.append(el('p',{class:'bdl-hint'},'Il margine libero del QR deve rimanere dentro la base. Posiziona SVG e icone fuori dal codice. La password Wi-Fi non viene salvata nel link.'));controls.append(qrControls);}

 const measures=section('Forma e misure');
 if(state.model==='music')measures.append(segmented({label:'Forma della base',value:state.shape,options:[{value:'square',label:'Rettangolo'},{value:'pill',label:'Pillola'},{value:'oval',label:'Ovale'},{value:'round',label:'Tonda'},{value:'hex',label:'Esagono'},{value:'heart',label:'Cuore'}],onChange:v=>{set('shape',v as Params['shape']);paintControls();}}).root);
 if(['initial','svg','qr'].includes(state.model))measures.append(segmented({label:'Sagoma',value:state.shape,options:[{value:'square',label:'Targhetta'},{value:'round',label:'Tonda'},...(state.model==='qr'?[{value:'oval',label:'Ovale'},{value:'hex',label:'Esagono'},{value:'heart',label:'Cuore'}]:[{value:'svg',label:state.model==='initial'?'Lettera':'Dal disegno'}])],onChange:v=>{if(state.model==='qr'){state.qrSize=v==='heart'?35:60;state.qrY=v==='heart'?-state.depth*.06:0;state.qrX=0;state.qrAngle=0;}set('shape',v as Params['shape']);paintControls();}}).root);
 measures.append(toggle({label:'Foro portachiavi',value:state.loop,onChange:v=>{set('loop',v);paintControls();}}).root);if(state.loop)measures.append(segmented({label:'Posizione anello',value:state.ringType,options:[{value:'external',label:'Esterno alla base'},{value:'internal',label:'Dentro la base'}],onChange:v=>{set('ringType',v);paintControls();}}).root);
 if(state.model==="music"&&state.loop)measures.append(el("p",{class:"bdl-hint"},"Trascina direttamente l’occhiello nell’anteprima per spostarlo lungo tutto il bordo. Usa la vista dall’alto per maggiore precisione."));
 if(state.loop&&(state.ringType==='external'||state.model==='music'))measures.append(slider({label:'Anello lungo il bordo',editable:true,min:-180,max:180,step:1,value:state.ringAngle,unit:'°',onInput:v=>set('ringAngle',v)}).root);
 for(const [key,label,min,max,step]of [['width','Larghezza',25,MAX_LETTER_SIZE,1],['depth','Altezza',25,MAX_LETTER_SIZE,1],['thickness','Spessore base',2,8,.2],['hole','Foro anello',2,8,.2],['border','Bordo del nome',1,8,.2]] as const)if((key!=='border'||state.model==='name')&&(key!=='hole'||state.loop))measures.append(slider({label:state.model==='initial'&&state.shape==='svg'?(key==='width'?'Larghezza lettera':key==='depth'?'Altezza lettera':label):label,min,max,step,editable:true,value:state[key],unit:'mm',onInput:v=>set(key,v)}).root);
 if(state.model==='jersey'){
 const details=section('Disegno della divisa',segmented({label:'Motivo',value:state.jerseyPattern,options:[{value:'solid',label:'Tinta unita'},{value:'vertical',label:'Strisce verticali'},{value:'horizontal',label:'Strisce orizzontali'},{value:'half',label:'Metà e metà'},{value:'diagonal',label:'Diagonali'},{value:'broad',label:'Fascia centrale'},{value:'sides',label:'Strisce laterali'}],onChange:v=>set('jerseyPattern',v)}).root);
 for(const [key,label]of [['collar','Colletto'],['shirtBorder','Bordo della maglia'],['textOutline','Contorno delle scritte'],['sleevesPattern','Motivo sulle maniche'],['loop','Anello portachiavi']] as const)details.append(toggle({label,value:state[key],onChange:v=>set(key,v)}).root);
 for(const [key,label,min,max,step]of [['stripeWidth','Larghezza strisce',1,25,.5],['stripeGap','Spazio fra le strisce',1,25,.5],['stripeOffset','Sposta le strisce',-40,40,.5],['edgeWidth','Spessore bordo',.4,3,.2],['collarWidth','Spessore colletto',.5,5,.5],['outlineWidth','Spessore contorno scritte',.2,2,.1],['ringWall','Parete dell’anello',1,5,.5]] as const)details.append(slider({label,min,max,step,value:state[key],unit:'mm',onInput:v=>set(key,v)}).root);
 controls.append(details);
 const positions=section('Dimensioni e posizione delle scritte');
 for(const [key,label,min,max]of [['nameSize','Altezza nome',2,20],['numberSize','Altezza numero',5,45],['teamSize','Altezza squadra',2,20],['nameY','Posizione nome',-45,45],['numberY','Posizione numero',-45,45],['teamY','Posizione squadra',-45,45]] as const)positions.append(slider({label,min,max,value:state[key],unit:key.endsWith('Y')?'%':'mm',onInput:v=>set(key,v)}).root);
 controls.append(positions,section('Colori della divisa',...([['patternColor','Motivo'],['collarColor','Colletto'],['edgeColor','Bordo'],['outlineColor','Contorno scritte']] as const).map(([key,label])=>colorPicker({label,value:state[key],onChange:v=>set(key,v)}).root)));
 }
 controls.append(measures,section('Piatto di stampa',segmented({value:String(plateSize),options:[{value:'180',label:'180 mm'},{value:'220',label:'220 mm'},{value:'256',label:'256 mm'}],onChange:v=>{plateSize=Number(v);pinned={};display();}}).root,el('p',{class:'bdl-hint'},'I rilievi separati ricevono una sede di montaggio di 0,25 mm. Nella vista Pezzi sul piatto puoi trascinare gli oggetti. I pezzi che non entrano passano al piatto successivo.')));

 if(state.model==='initial'&&state.shape==='svg'&&state.initial.trim()){
  measures.append(el('p',{class:'bdl-hint'},'Le misure sono quelle della sola lettera. Nome, anello e basi possono aumentare l’ingombro completo.'));
  const support=section('Basi per la lettera',
   toggle({label:'Sagoma di fondo',value:state.letterBacking,onChange:v=>{set('letterBacking',v);paintControls();}}).root,
   toggle({label:'Piedistallo per tenerla in piedi',value:state.letterStand,onChange:v=>{set('letterStand',v);paintControls();}}).root);
  if(state.letterBacking)for(const [key,label,min,max,step]of [['backingMargin','Margine della sagoma',0,8,.5],['backingThickness','Spessore sagoma di fondo',1,6,.2]] as const)support.append(slider({label,min,max,step,editable:true,value:state[key],unit:'mm',onInput:v=>set(key,v)}).root);
  if(state.letterStand){
   for(const [key,label,min,max]of [['standWidth','Larghezza piedistallo',20,240],['standDepth','Profondità piedistallo',18,100],['standHeight','Altezza piedistallo',6,14]] as const)support.append(slider({label,min,max,editable:true,value:key==='standWidth'?(state.standWidth||state.width+12+(state.letterBacking?2*state.backingMargin:0)):state[key],unit:'mm',onInput:v=>set(key,v)}).root);
   support.append(el('p',{class:'bdl-hint'},'Le misure modificano solo il piedistallo, senza scalare lettera o scritta. La sede mantiene il gioco per l’incastro e segue lo spessore della lettera. Un piedistallo troppo piccolo può ridurre la stabilità.'));
  }
  if(state.letterBacking||state.letterStand)support.append(colorPicker({label:'Colore delle basi',value:state.backingColor,onChange:v=>set('backingColor',v)}).root);
  controls.append(support);
 }
 if(state.model!=='qr'&&!svgBody)controls.append(section('Decorazione',segmented({label:'Tecnica',value:state.mode,options:[{value:'relief',label:'Rilievo'},{value:'inlay',label:'Intarsio'},{value:'engrave',label:'Incisione'}],onChange:v=>set('mode',v)}).root,
 slider({label:'Gioco per intarsi separati',min:0,max:.4,step:.05,value:state.clearance,unit:'mm',hint:'0 per stampa multicolore; aumenta leggermente per inserire i pezzi dopo la stampa.',onInput:v=>set('clearance',v)}).root,
 slider({label:'Spessore decorazione',min:.4,max:2,step:.2,value:state.relief,unit:'mm',onInput:v=>set('relief',v)}).root,
 ...(['name','initial','svg','music'].includes(state.model)?[
 slider({label:'Dimensione disegno',min:10,max:state.model==='music'?200:100,value:state.scale,unit:'%',onInput:v=>set('scale',v)}).root,
 slider({label:'Sposta a destra / sinistra',min:-90,max:90,value:state.x,unit:'mm',onInput:v=>set('x',v)}).root,
 slider({label:'Sposta in alto / basso',min:-60,max:60,value:state.y,unit:'mm',onInput:v=>set('y',v)}).root,
 slider({label:'Rotazione',min:-180,max:180,value:state.angle,unit:'°',onInput:v=>set('angle',v)}).root]:[])));
 if(svgBody){
 const treatment=el('select',{class:'bdl-text-input','aria-label':'Dettagli SVG',onChange:()=>{set('svgTreatment',treatment.value as Params['svgTreatment']);paintControls();}},...([['original','SVG originale'],['through','Dettagli passanti'],['engrave','Dettagli incisi'],['inlay','Dettagli a pari'],['relief','Dettagli in rilievo']] as const).map(([value,label])=>el('option',{value,selected:state.svgTreatment===value},label)));
 const height=slider({label:state.svgTreatment==='original'?'Spessore SVG superiore':'Profondità / altezza dettagli',min:.4,max:2,step:.2,value:state.relief,unit:'mm',onInput:v=>set('relief',v)}).root;
 height.dataset.svgOffsetOnly='';height.hidden=state.svgTreatment==='through'||(state.svgTreatment==='original'&&state.svgOffset===0);
 controls.append(section('Sagoma SVG',
 el('label',{},'Dettagli SVG',treatment),
 el('p',{class:'bdl-hint'},state.svgTreatment==='original'?'Conserva tutti i tratti e i vuoti del file.':'Il contorno esterno forma il corpo; i contorni interni diventano i dettagli. Controlla l’anteprima: alcuni file possono avere contorni ambigui.'),
 slider({label:'Offset della base',min:0,max:8,step:.2,value:state.svgOffset,unit:'mm',hint:state.svgTreatment==='original'?'0: solo l’SVG originale. Aumenta per aggiungere una base sotto, con un secondo colore.':'Allarga il corpo lungo il contorno esterno, senza duplicare il disegno.',onInput:v=>{set('svgOffset',v);if(state.svgTreatment==='original')for(const node of controls.querySelectorAll<HTMLElement>('[data-svg-offset-only]'))node.hidden=state.svgOffset===0;}}).root,
 height,
 state.svgTreatment==='inlay'?slider({label:'Gioco per intarsi separati',min:0,max:.4,step:.05,value:state.clearance,unit:'mm',onInput:v=>set('clearance',v)}).root:null,
 slider({label:'Scala SVG',min:10,max:100,value:state.scale,unit:'%',onInput:v=>set('scale',v)}).root,
 slider({label:'Sposta a destra / sinistra',min:-90,max:90,value:state.x,unit:'mm',onInput:v=>set('x',v)}).root,
 slider({label:'Sposta in alto / basso',min:-60,max:60,value:state.y,unit:'mm',onInput:v=>set('y',v)}).root,
 slider({label:'Rotazione',min:-180,max:180,value:state.angle,unit:'°',onInput:v=>set('angle',v)}).root));
 }
 controls.append(connections.root);connections.refresh();
 const artColor=colorPicker({label:svgBody?(state.svgTreatment==='original'?'SVG superiore':'Dettagli SVG'):'Decorazione',value:state.artColor,onChange:v=>set('artColor',v)}).root;
 if(svgBody){artColor.dataset.svgOffsetOnly='';artColor.hidden=['through','engrave'].includes(state.svgTreatment)||(state.svgTreatment==='original'&&state.svgOffset===0);}
 controls.append(section('Colori',state.model==='initial'&&state.shape!=='svg'&&state.initial.trim()?colorPicker({label:'Iniziale',value:state.initialColor,onChange:v=>set('initialColor',v)}).root:null,colorPicker({label:svgBody?'Base / SVG':'Base',value:state.baseColor,onChange:v=>set('baseColor',v)}).root,artColor));
}
const plateLabel=el('span');const plateTools=el('div',{class:'bdl-plate-controls'});
function display(refit=false){if(view==='separate')prepareMount();connections.refresh();if(view==='separate'&&connectionWarnings.length)shell.setStatus(connectionWarnings.join(' '),'warn');const packed=view==='separate'?arrange(mountParts,...printerPlate(plateSize,plateSize),pinned):{plates:[],oversized:[],warnings:[]};if(view==='separate')plate=Math.min(plate,Math.max(0,packed.plates.length-1));shown=view==='assembled'?parts:packed.plates[plate]??[];viewer.setMoveEnabled(true);viewer.setParts(shown,{refit});viewer.setPlateSize(plateSize,plateSize);plateTools.hidden=view==='assembled';plateLabel.textContent=view==='assembled'?'':`Piatto ${plate+1} / ${packed.plates.length}`;if(packed.oversized.length||packed.warnings.length)shell.setStatus(packed.warnings.join(' ')||'Alcuni pezzi superano il piatto.','warn');}
shell.stageTools.append(iconButton({label:'Vista 3D',icon:ICONS.iso,onClick:()=>viewer.setView('iso')}),iconButton({label:'Vista dall’alto',icon:ICONS.top,onClick:()=>viewer.setView('top')}),segmented({value:view,options:[{value:'assembled',label:'Compatto'},{value:'separate',label:'Pezzi sul piatto'}],onChange:v=>{view=v;display(true);}}).root,plateTools);
plateTools.append(button({label:'‹',title:'Piatto precedente',onClick:()=>{plate=Math.max(0,plate-1);display(true);}}),plateLabel,button({label:'›',title:'Piatto successivo',onClick:()=>{plate++;display(true);}}),button({label:'Disponi automaticamente',onClick:()=>{pinned={};display();}}));
function flatAssemblyExport(){
 if(!state.letterStand||state.model!=='initial'||state.shape!=='svg')return parts;
 const stand=printSource.find(p=>p.id==='letter-stand');if(!stand)return parts;
 const letter=printSource.filter(p=>p.id!=='letter-stand'),lb=bounds(letter),sb=bounds([stand]),dy=lb.min[1]-6-sb.max[1],positions=stand.mesh.positions.slice();
 for(let i=1;i<positions.length;i+=3)positions[i]+=dy;
 return [...letter,{...stand,mesh:{...stand.mesh,positions}}];
}
function printableGroups(items:readonly Part[],separate=false){
 if(separate)return items.map(p=>({name:p.name,partIds:[p.id]}));
 if(!items.some(p=>p.id==='letter-stand'))return undefined;
 return [{name:'Lettera con scritta',partIds:items.filter(p=>p.id!=='letter-stand').map(p=>p.id)},{name:'Piedistallo con sede',partIds:['letter-stand']}];
}
const file=()=>slug('portachiavi-'+state.model+'-'+state.text);
function exportPacked(){prepareMount();const packed=arrange(mountParts,...printerPlate(plateSize,plateSize),pinned);if(packed.oversized.length||packed.warnings.length){toast(packed.warnings[0]||'Riduci le misure: un pezzo supera il piatto.');return;}download(zipSync(Object.fromEntries(packed.plates.map((p,i)=>[`piatto-${i+1}.3mf`,to3MF(p,{title:file(),plateCenter:printerCenter(plateSize,plateSize),objectGroups:printableGroups(p,true)})]))),file()+'-piatti.zip');}
for(const o of [{label:'STL',onClick:()=>download(toSTL(view==='separate'?mountParts:flatAssemblyExport()),file()+'.stl')},{label:'3MF a colori',onClick:()=>download(to3MF(view==='separate'?mountParts:flatAssemblyExport(),{title:file(),objectGroups:printableGroups(view==='separate'?mountParts:flatAssemblyExport(),view==='separate')}),file()+'.3mf')},{label:'Pezzi separati',onClick:exportPacked},{label:'Pezzo selezionato',onClick:()=>{prepareMount();const p=mountParts.find(p=>p.id===selected);if(!p){toast('Clicca prima un pezzo nell’anteprima.');return;}download(toSTL(packPlates([p],256,256).plates.flat()),slug(p.name)+'.stl');}}]){const b=button(o);b.disabled=true;exports.push(b);shell.exportBar.append(b);}
function qrPayload(){const escape=(v:string)=>v.replace(/[\\;,:"]/g,c=>'\\'+c);if(state.qrType==='phone')return 'tel:'+state.qrText;if(state.qrType==='email')return 'mailto:'+state.qrText;if(state.qrType==='wifi')return `WIFI:T:WPA;S:${escape(state.qrText)};P:${escape(state.qrSecret)};;`;return state.qrText;}
function rebuild(){try{
 const d:Design={extra:extraArtwork};if(state.model==='qr'){const q=qrArtwork(qrPayload());d.main=q.artwork;d.qrModules=q.modules;}else if(state.model==='svg'||state.model==='music'){d.main=uploaded;d.cover=uploadedCover;}else{d.main=state.text.trim()?lettering(state.text,state.font):undefined;if(state.model==='initial')d.initial=state.initial.trim()?lettering(state.initial,'serif'):undefined;if(state.model==='jersey'){d.main=state.text.trim()?lettering(state.text,state.font):undefined;d.team=state.team.trim()?lettering(state.team,'sans'):undefined;d.number=state.number.trim()?lettering(state.number,'sans'):undefined;}}
 if(state.model==='svg'&&!d.main&&!d.extra)throw new Error('Carica un file oppure aggiungi un’icona.');
 const result=build(M,state,d);ringInfo="ring" in result?result.ring:undefined;parts=result.parts;printSource=result.printParts;mountParts=printSource;mountDirty=true;connectionWarnings=[];display();exports.forEach(b=>b.disabled=false);writeHashState({...state,qrSecret:''},DEFAULTS);const b=bounds(parts);const placementWarnings=view==='separate'?arrange(mountParts,...printerPlate(plateSize,plateSize),pinned).warnings:[];const warnings=[...(state.model==='music'&&!d.main?['Carica il codice musicale per personalizzare la base.']:[]),...result.warnings,...(view==='separate'?connectionWarnings:[]),...placementWarnings];const size=`${state.letterStand&&state.model==='initial'&&state.shape==='svg'?'Ingombro montato':'Ingombro completo'}: ${(b.max[0]-b.min[0]).toFixed(1)} × ${(b.max[1]-b.min[1]).toFixed(1)} × ${(b.max[2]-b.min[2]).toFixed(1)} mm · ${parts.length} pezzi`;shell.setStatus([size,...warnings].join(' · '),warnings.length?'warn':'ok');
 }catch(e){parts=[];printSource=[];mountParts=[];selected=null;connectionWarnings=[];display();exports.forEach(b=>b.disabled=true);writeHashState({...state,qrSecret:''},DEFAULTS);shell.setStatus(e instanceof Error?e.message:String(e),'warn');}}
await receiveSvg(async file=>{uploaded=parseSvg(await file.text(),file.name);state=sanitize({...state,model:'svg',shape:'square'});});
paintControls();rebuild();

onPrinterChange(()=>{display(true);});
