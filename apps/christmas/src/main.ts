import {eyeletAngle,type EyeletInfo} from '../../shared/eyelet.ts';
import { printerPlate, printerCenter, onPrinterChange } from '@bdl/brand';
import {receiveSvg} from '../../shared/svg-transfer.ts';
import '@bdl/ui-kit/style.css';
import {bounds,type Part} from '@bdl/geometry';
import {createViewer} from '@bdl/viewer';
import {toSTL,to3MF,download,slug} from '@bdl/export';
import {zipSync} from 'fflate';
import {appShell,section,slider,colorPicker,button,iconButton,panelFooter,readHashState,writeHashState,ICONS,el,segmented,toast,toggle} from '@bdl/ui-kit';
import {parseSvg,type SvgArtwork} from '../../coaster/src/svg.ts';
import {christmasLettering} from './lettering.ts';
import {KEY_ICONS,keyIconSvg} from '../../keycap/src/icons.ts';
import {arrange,currentPlacement,type Placements} from '../../box/src/placement.ts';
import type {Design} from './geometry.ts';
import {DEFAULTS,sanitize,type Params} from './params.ts';
import {capabilities,positionDraft,changeModel,type PositionDraft} from './interaction.ts';
import {readSymbols,symbolForPart,type SymbolSettings} from './decorations.ts';
const shell=appShell({title:'Natale',intro:'Piccole decorazioni, grandi ricordi. Crea palline e ornamenti da regalare.'});
let state=sanitize(readHashState(DEFAULTS)),extra:SvgArtwork|undefined,parts:Part[]=[],mounted:Part[]=[],shown:Part[]=[],view='assembled',plate=0,plateSize=256,selected:string|null=null,pinned:Placements={},lastValid={...state};
const drafts:Partial<Record<Params['model'],PositionDraft>>={},layouts:Partial<Record<Params['model'],Placements>>={};
let ringInfo:EyeletInfo|undefined,ringDraft:readonly [number,number,number]|undefined;
let connectionWarnings:string[]=[];
let revision=0,busy=false,dragging=false,held:WorkerReply|undefined,queued:BuildRequest|undefined;
type BuildRequest={id:number;state:Params;design:Design};
type WorkerReply={ring?:EyeletInfo;id:number;ok:boolean;parts:Part[];mounted:Part[];warnings:string[];connectionWarnings?:string[];adjustments?:{x?:number;y?:number};error?:string};
const worker=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'});
const symbolAssets=new Map<string,SvgArtwork>(),iconCache=new Map<string,SvgArtwork>();let openedSymbol='';
function artworkFor(item:SymbolSettings){
 if(!item.icon)return symbolAssets.get(item.id);
 const icon=KEY_ICONS.find(i=>i[0]===item.icon);if(!icon)return undefined;
 const filled=item.filled&&/[zZ]/.test(icon[3]),key=item.icon+':'+filled;
 let artwork=iconCache.get(key);
 if(!artwork){const svg=keyIconSvg(icon[3],filled);artwork=parseSvg(svg.replaceAll('currentColor','#000'),icon[1]);iconCache.set(key,artwork);}
 return artwork;
}
function updateSymbol(id:string,patch:Partial<SymbolSettings>){set('symbols',JSON.stringify(readSymbols(state.symbols).map(item=>item.id===id?{...item,...patch}:item)));}
function addSymbol(artwork:SvgArtwork,icon=''){
 const items=readSymbols(state.symbols);if(items.length>=20){toast('Puoi inserire fino a 20 icone o SVG.');return;}
 const id='icon-'+crypto.randomUUID().slice(0,16);symbolAssets.set(id,artwork);openedSymbol=id;
 const size=Math.min(15,state.size*.18),step=size+2;
 const candidates=Array.from({length:25},(_,i)=>({x:(i%5-2)*step,y:(2-Math.floor(i/5))*step})).sort((a,b)=>Math.hypot(a.x,a.y+state.size*.23)-Math.hypot(b.x,b.y+state.size*.23));
 const at=candidates.find(at=>Math.abs(at.x)+size/2<state.size*.38&&Math.abs(at.y)+size/2<state.size*.35&&items.every(item=>Math.hypot(at.x-item.x,at.y-item.y)>(size+item.size)/2+1))??{x:0,y:-state.size*.23};
 items.push({id,icon,filled:!!icon&&/[zZ]/.test(KEY_ICONS.find(i=>i[0]===icon)?.[3]??''),name:artwork.name||'Simbolo',...at,size,angle:0,thicken:0,color:state.extraColor});
 set('symbols',JSON.stringify(items));paint();
}
function duplicateSymbol(id:string){
 const item=readSymbols(state.symbols).find(x=>x.id===id);if(!item)return;
 const art=artworkFor(item);if(!art)return;
 const before=new Set(readSymbols(state.symbols).map(x=>x.id));addSymbol(art,item.icon);
 const added=readSymbols(state.symbols).find(x=>!before.has(x.id));
 if(added){updateSymbol(added.id,{...item,id:added.id,x:Math.min(80,item.x+5),y:Math.min(80,item.y+5)});paint();}
}
const viewer=createViewer(shell.stage,{smoothView:true,dragHandles:()=>view==='assembled'&&state.loop&&ringInfo?[{id:'ring',label:state.model==='sphere'?'Ruota occhiello':'Sposta occhiello',position:ringDraft??ringInfo.center,radius:state.hole/2+3}]:[],onMoveHandle:(_id,point,finished)=>{ringDraft=point;if(finished&&ringInfo){const angle=eyeletAngle(point,ringInfo.origin,ringInfo.angleOffset??0);ringDraft=undefined;set('loopAngle',angle);clearTimeout(timer);rebuild();paint();}},dragGroup:id=>view==='assembled'?(id.startsWith('text-')?'text-':symbolForPart(state.symbols,id)?.id??(id.startsWith('symbol-')?'symbol-':id)):id,onDragState:active=>{dragging=active;if(!active&&held){const reply=held;held=undefined;receive(reply);}},fitPlate:()=>view!=='assembled',movePlane:()=>view==='assembled'&&state.model!=='flat'?'xz':'xy',canMovePart:id=>view!=='assembled'||id.startsWith('text-')||id.startsWith('symbol-'),onSelectPart:id=>{selected=id;refreshActions();},onMovePart:(id,dx,dy)=>{if(view==='assembled'){
 const item=symbolForPart(state.symbols,id);
 if(item){updateSymbol(item.id,{x:item.x+dx,y:item.y+dy});openedSymbol=item.id;clearTimeout(timer);rebuild();paint();return;}
 const symbol=id.startsWith('symbol-');state=sanitize({...state,[symbol?'extraX':'x']:state[symbol?'extraX':'x']+dx,[symbol?'extraY':'y']:state[symbol?'extraY':'y']+dy});revision++;clearTimeout(timer);rebuild();paint();
 }else{const source=mounted.find(p=>p.id===id),placed=shown.find(p=>p.id===id);if(source&&placed){const at=currentPlacement(placed,source,plate);pinned[id]={...at,x:at.x+dx,y:at.y+dy};display();}}}});
const controls=el('div',{class:'bdl-christmas-controls'});shell.panel.append(controls,panelFooter());const exports:HTMLButtonElement[]=[];try{await document.fonts.load('120px Pacifico');}catch{/* carattere di sistema */}let timer:ReturnType<typeof setTimeout>;
function set<K extends keyof Params>(k:K,v:Params[K]){state=sanitize({...state,[k]:v});revision++;exports.forEach(b=>b.disabled=true);clearTimeout(timer);timer=setTimeout(rebuild,state.model==='sphere'?140:80);}
function range(key:keyof Params,label:string,min:number,max:number,step=1,unit='mm'){return slider({label,min,max,step,value:state[key] as number,unit,onInput:v=>set(key,v)}).root;}
function paint(){const open=new Set([...controls.querySelectorAll<HTMLDetailsElement>('details[open]')].map(d=>d.dataset.section));const scroll=shell.panel.scrollTop,active=document.activeElement as HTMLInputElement|null,label=active?.getAttribute('aria-label'),caret=active?.selectionStart;const c=capabilities(state,!!extra||readSymbols(state.symbols).length>0);controls.replaceChildren();controls.append(section('Il tuo ornamento',segmented({label:'Modello',value:state.model,options:[{value:'flat',label:'Ornamento piatto'},{value:'sphere',label:'Pallina sferica'},{value:'tree3d',label:'Alberello 3D'}],onChange:v=>{drafts[state.model]=positionDraft(state);layouts[state.model]=pinned;state=changeModel(state,v as Params['model'],drafts[v as Params['model']]);pinned=layouts[state.model]??{};selected=null;revision++;clearTimeout(timer);rebuild();paint();}}).root));
 if(state.model==='flat'){const shapes=section('Forma',segmented({label:'Sagoma',value:state.shape,options:[{value:'bauble',label:'Pallina'},{value:'tree',label:'Alberello'},{value:'star',label:'Stella'},{value:'snowflake',label:'Fiocco di neve'},{value:'heart',label:'Cuore'},{value:'bell',label:'Campanella'},{value:'gingerbread',label:'Omino'}],onChange:v=>{set('shape',v);paint();}}).root,state.shape==='snowflake'?null:segmented({label:'Stile',value:state.style,options:[{value:'solid',label:'Pieno'},{value:'outline',label:'Cornice'},{value:'snow',label:'Traforato'}],onChange:v=>{set('style',v);paint();}}).root);shapes.querySelector('[aria-label="Sagoma"]')?.parentElement?.classList.add('bdl-seg-wrap');controls.append(shapes);}
 else if(state.model==='sphere')controls.append(section('La tua pallina',segmented({label:'Superficie',value:state.profile,options:[{value:'smooth',label:'Liscia'},{value:'wave',label:'A onda'},{value:'spiral',label:'Spirale'}],onChange:v=>{set('profile',v);paint();}}).root,...(state.profile==='smooth'?[]:[range('ribs','Numero di coste',6,24,2,''),...(state.profile==='wave'?[range('twist','Torsione',0,300,10,'°')]:[])]),el('p',{class:'bdl-hint'},'Guscio cavo in due metà con incastro, senza viti. Il numero di coste resta automaticamente pari.')));
 if(state.model==='tree3d')controls.append(section('Il tuo alberello',segmented({label:'Design alberello',value:state.treeStyle,options:[{value:'spiral',label:'Spirale'},{value:'waves',label:'Onde morbide'},{value:'ribs',label:'Coste verticali'},{value:'mixed',label:'Liscio + spirale'}],onChange:v=>{set('treeStyle',v);paint();}}).root,range('treeDepth','Profondità lavorazione',.5,8,.25),state.treeStyle==='waves'?range('treeTiers','Numero di onde',3,8,1,''):range('treeRibs','Numero di coste',6,32,2,''),state.treeStyle==='spiral'||state.treeStyle==='mixed'?range('treeTwist','Torsione',0,300,5,'°'):null,state.treeStyle==='mixed'?range('treePatternEnd','Lavorazione fino a',20,90,1,'%'):null,toggle({label:'Stella in cima',value:state.treeStar,onChange:v=>{set('treeStar',v);paint();}}).root,state.treeStar?range('starSize','Dimensione stella',12,40):null,state.treeStar?colorPicker({label:'Stella',value:state.starColor,onChange:v=>set('starColor',v)}).root:null,el('p',{class:'bdl-hint'},'Corpo a tutto tondo con fondo piatto. La stella si stampa separata e si inserisce nella punta. L’anello opzionale è integrato sul retro del corpo. Le decorazioni seguono la superficie frontale.')));
 if(state.model==='flat'&&state.shape!=='snowflake'&&state.style==='snow')controls.append(section('Trama del traforo',
  segmented({label:'Motivo del traforo',value:state.pattern,options:[{value:'snowflake',label:'Fiocchi'},{value:'star',label:'Stelle'},{value:'dots',label:'Pois'}],onChange:v=>set('pattern',v)}).root,
  range('patternSize','Dimensione dei motivi',3,35,.5),range('patternCount','Quantità dei motivi',1,30,1,''),
  button({label:'Cambia disposizione',onClick:()=>set('patternSeed',state.patternSeed%1000000+1)}),
  el('p',{class:'bdl-hint'},'Distribuzione naturale su tutta la sagoma, senza file regolari. Cambia disposizione per provare un’altra composizione. Il bordo, la scritta e le icone mantengono il proprio appoggio.')));
 const name=el('textarea',{class:'bdl-text-input',rows:3,maxlength:160,'aria-label':'Nome o augurio',placeholder:'Buon Natale\ncon affetto',onInput:()=>{const before=!!state.text.trim();set('text',name.value);if(before!==!!state.text.trim())paint();}});
 name.value=state.text;
 const personal=section('Personalizza',el('div',{class:'bdl-row'},el('label',{},'Nome o augurio',name)),el('p',{class:'bdl-hint'},'Premi Invio per andare a capo. Lascia vuoto per un ornamento senza scritte. Testo, SVG e icone possono stare insieme.'),c.text?segmented({label:'Carattere',value:state.font,options:[{value:'cursive',label:'Corsivo'},{value:'sans',label:'Moderno'},{value:'serif',label:'Classico'}],onChange:v=>set('font',v)}).root:null);
 if(c.text)personal.append(range('scale','Dimensione scritta',20,200,1,'%'));
 if(state.model==='flat'&&c.text)personal.append(toggle({label:'Scritta dentro la sagoma',value:state.containText,onChange:v=>set('containText',v)}).root,el('p',{class:'bdl-hint'},'Attivo: adatta tutta la scritta al bordo. Disattivo: puoi farla uscire dalla sagoma.'));
 const file=el('input',{type:'file',accept:'.svg,image/svg+xml','aria-label':'Aggiungi SVG',onChange:async()=>{try{const f=file.files?.[0];if(!f)return;if(f.size>10_000_000)throw new Error('SVG troppo grande: massimo 10 MB.');addSymbol(parseSvg(await f.text(),f.name));}catch(e){toast(String(e));}finally{file.value='';}}});personal.append(file);
 const icons=el('div',{class:'bdl-key-icon-grid'});for(const icon of KEY_ICONS)icons.append(button({label:icon[1],icon:keyIconSvg(icon[3]),onClick:()=>addSymbol(parseSvg(keyIconSvg(icon[3]).replaceAll('currentColor','#000'),icon[1]),icon[0])}));personal.append(el('details',{'data-section':'icons'},el('summary',{},'Aggiungi un’icona'),icons));
 readSymbols(state.symbols).forEach((item,index)=>{
  const label='Icona '+(index+1),row=el('details',{'data-section':item.id},el('summary',{},label+' · '+item.name));
  const libraryIcon=KEY_ICONS.find(i=>i[0]===item.icon);
  if(libraryIcon&&/[zZ]/.test(libraryIcon[3]))row.append(segmented({label:label+': stile',value:item.filled?'solid':'outline',options:[{value:'solid',label:'Piena'},{value:'outline',label:'Contorno'}],onChange:v=>{updateSymbol(item.id,{filled:v==='solid'});paint();}}).root);
  const control=(key:'size'|'x'|'y'|'angle'|'thicken',title:string,min:number,max:number,step=1,unit='mm')=>slider({label:label+': '+title,min,max,step,value:item[key],unit,onInput:v=>updateSymbol(item.id,{[key]:v})}).root;
  row.append(control('size','dimensione',3,100,.5),control('x','destra / sinistra',-80,80,.5),control('y','alto / basso',-80,80,.5),control('angle','rotazione',-180,180,1,'°'),control('thicken','ispessimento tratti',0,2,.05));
  if(c.colors)row.append(colorPicker({label:label+': colore',value:item.color,onChange:v=>updateSymbol(item.id,{color:v})}).root);
  row.append(button({label:'Duplica '+label,onClick:()=>duplicateSymbol(item.id)}),button({label:'Rimuovi '+label,onClick:()=>{symbolAssets.delete(item.id);set('symbols',JSON.stringify(readSymbols(state.symbols).filter(x=>x.id!==item.id)));paint();}}));
  if(!artworkFor(item))row.append(el('p',{class:'bdl-hint'},'Ricarica questo SVG: il link conserva le sue impostazioni, ma il file rimane nella sessione.'));
  personal.append(row);
 });
 if(extra)personal.append(el('p',{},extra.name??'Simbolo'),button({label:'Rimuovi simbolo',onClick:()=>{extra=undefined;revision++;paint();rebuild();}}));personal.append(el('p',{class:'bdl-hint'},state.model==='flat'?'Trascina scritte e simboli nella vista dall’alto.':'Trascina scritte e simboli nella vista frontale. Le scritte seguono la superficie del modello.'));controls.append(personal);
 const dimensions=section('Dimensioni',...(state.model==='tree3d'?[range('treeHeight','Altezza corpo',60,280),range('treeDiameter','Diametro alla base',35,160)]:[range('size','Dimensione',35,160),state.model==='flat'?range('thickness','Spessore',2,6,.2):range('wall','Parete',1.2,3,.2)]),toggle({label:'Anello per appendere',value:state.loop,onChange:v=>{set('loop',v);paint();}}).root,state.loop?range('hole','Foro del filo',2,7,.5):null,state.loop?range('loopAngle',state.model==='flat'?'Anello lungo il bordo':state.model==='tree3d'&&state.treeStar?'Orientamento stella e anello':'Orientamento dell’anello',-180,180,1,'°'):null);controls.append(dimensions);
 const details=el('details',{'data-section':'advanced'},el('summary',{},'Personalizzazione avanzata'));
 if(c.decoration)details.append(section('Finitura',segmented({label:'Tecnica',value:state.mode,options:[{value:'relief',label:'Rilievo'},{value:'inlay',label:'Intarsio'},{value:'engrave',label:'Incisione'}],onChange:v=>{set('mode',v);paint();}}).root,c.depth?range('relief',state.mode==='engrave'?'Profondità incisione':state.mode==='inlay'?'Profondità intarsio':'Altezza rilievo',.4,state.model==='tree3d'?1.6:state.model==='flat'?Math.min(1.6,state.thickness-.8):Math.min(1.6,state.wall*.6),.1):null));
 if(c.text)details.append(section('Scritta',range('x','Destra / sinistra',-80,80),range('y','Alto / basso',-80,80),range('angle','Rotazione scritta',-180,180,1,'°')));
 if(extra)details.append(section('Simbolo',range('svgThicken','Ispessimento tratti SVG / icona',0,2,.05),range('extraX','Simbolo: destra / sinistra',-80,80),range('extraY','Simbolo: alto / basso',-80,80),range('extraSize','Dimensione simbolo',5,60),range('extraAngle','Rotazione simbolo',-180,180,1,'°')));
 if(state.model==='sphere'||state.model==='tree3d'&&state.treeStar)details.append(range('clearance','Gioco dell’incastro',.05,.3,.05));if(c.decoration||state.model==='sphere'||state.model==='tree3d'&&state.treeStar)controls.append(details);
 if(view==='separate'&&(state.model==='sphere'||c.decoration&&state.mode!=='engrave'))controls.append(section('Collegamento',segmented({label:'Collegamento',value:state.model==='sphere'?(state.connection==='rim'?'rim':'auto'):(state.connection==='rim'?'auto':state.connection),options:state.model==='sphere'?[{value:'auto',label:'Automatico'},{value:'rim',label:'Incastro continuo'}]:[{value:'auto',label:'Automatico'},{value:'seat',label:'Sedi sagomate'},{value:'pins',label:'Perni'}],onChange:v=>{set('connection',v);paint();}}).root,el('p',{class:'bdl-hint'},state.model==='sphere'?'Le due metà ricevono un incastro continuo lungo il bordo. I piccoli dettagli usano sedi sagomate.':'Sedi e perni sono integrati nei pezzi, nella posizione del testo o del simbolo. I dettagli sottili ricevono una sede sagomata.'),state.connection==='pins'&&state.model!=='sphere'?range('clearance','Gioco dei perni',.05,.3,.05):null));
 controls.append(section('Colori',colorPicker({label:'Ornamento',value:state.baseColor,onChange:v=>set('baseColor',v)}).root,c.text&&c.colors?colorPicker({label:'Scritta',value:state.artColor,onChange:v=>set('artColor',v)}).root:null,extra&&c.colors?colorPicker({label:'Simbolo',value:state.extraColor,onChange:v=>set('extraColor',v)}).root:null),section('Piatto di stampa',segmented({value:String(plateSize),options:[{value:'180',label:'180 mm'},{value:'220',label:'220 mm'},{value:'256',label:'256 mm'}],onChange:v=>{plateSize=Number(v);pinned={};display();}}).root,el('p',{class:'bdl-hint'},'Pezzi separabili con sedi di montaggio. Trascinali sul piatto; quando non entrano, vengono aggiunti altri piatti. Testo, simboli e impostazioni restano memorizzati quando cambi modello. Gli SVG restano in questa sessione.')));
 for(const d of controls.querySelectorAll<HTMLDetailsElement>('details'))d.open=open.has(d.dataset.section)||d.dataset.section===openedSymbol;
 openedSymbol='';
 if(label&&(active?.tagName==='INPUT'||active?.tagName==='TEXTAREA')){const replacement=[...controls.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>('input,textarea')].find(i=>i.getAttribute('aria-label')===label);replacement?.focus({preventScroll:true});if((replacement?.type==='text'||replacement?.tagName==='TEXTAREA')&&caret!==null&&caret!==undefined)replacement.setSelectionRange(caret,caret);}
 shell.panel.scrollTop=scroll;

}
const viewControl=segmented({value:view,options:[{value:'assembled',label:'Compatto'},{value:'separate',label:'Pezzi sul piatto'}],onChange:v=>{view=v;display(true);paint();viewer.setView(v==='separate'?'top':state.model==='sphere'?'front':'iso');}});
const viewSwitch=viewControl.root;
const plateTools=el('div',{class:'bdl-plate-controls'}),plateLabel=el('span');
function display(refit=false){if(mounted.length<2)view='assembled';viewControl.set(view);viewSwitch.hidden=mounted.length<2;const packed=arrange(mounted,...printerPlate(plateSize,plateSize),pinned);plate=Math.min(plate,Math.max(0,packed.plates.length-1));shown=view==='assembled'?parts:packed.plates[plate]??[];viewer.setMoveEnabled(true);viewer.setParts(shown,{refit});viewer.setPlateSize(plateSize,plateSize);plateTools.hidden=view==='assembled';refreshActions();plateLabel.textContent=`Piatto ${plate+1} / ${packed.plates.length}`;if(view==='separate'&&connectionWarnings.length)shell.setStatus(connectionWarnings.join(' '),'warn');if(packed.warnings.length||packed.oversized.length)shell.setStatus(packed.warnings.join(' ')||'Un pezzo supera il piatto: riduci la dimensione.','warn');}
shell.stageTools.append(iconButton({label:'Vista 3D',icon:ICONS.iso,onClick:()=>viewer.setView('iso')}),iconButton({label:'Vista di personalizzazione',icon:ICONS.top,onClick:()=>viewer.setView(state.model!=='flat'?'front':'top')}),viewSwitch,plateTools);
plateTools.append(button({label:'‹',title:'Piatto precedente',onClick:()=>{plate=Math.max(0,plate-1);display(true);}}),plateLabel,button({label:'›',title:'Piatto successivo',onClick:()=>{plate++;display(true);}}),button({label:'Disponi automaticamente',onClick:()=>{pinned={};display();}}));
const filename=()=>slug('natale-'+(state.model==='tree3d'?'albero-'+state.treeStyle:state.model==='sphere'?state.profile:state.shape)+'-'+state.text);
function packedExport(){const packed=arrange(mounted,...printerPlate(plateSize,plateSize),pinned);if(packed.warnings.length||packed.oversized.length){toast(packed.warnings[0]||'Un pezzo supera il piatto.');return;}download(zipSync(Object.fromEntries(packed.plates.map((p,i)=>[`piatto-${i+1}.3mf`,to3MF(p,{title:filename(),plateCenter:printerCenter(plateSize,plateSize)})]))),filename()+'-piatti.zip');}
for(const o of [{label:'STL',onClick:()=>download(toSTL(view==='separate'?mounted:parts),filename()+'.stl')},{label:'3MF a colori',onClick:()=>download(to3MF(view==='separate'?mounted:parts,{title:filename()}),filename()+'.3mf')},{label:'Pezzi separati',onClick:packedExport},{label:'Pezzo selezionato',onClick:()=>{const p=mounted.find(p=>p.id===selected);if(!p){toast('Seleziona prima un pezzo.');return;}const packed=arrange([p],...printerPlate(plateSize,plateSize),{});if(packed.oversized.length){toast('Il pezzo supera il piatto.');return;}download(toSTL(packed.plates.flat()),slug(p.name)+'.stl');}}]){const b=button(o);b.disabled=true;exports.push(b);shell.exportBar.append(b);}
function refreshActions(){if(exports[2])exports[2].hidden=mounted.length<2;if(exports[3])exports[3].hidden=!selected||!mounted.some(p=>p.id===selected);}
let cachedText='',cachedFont='',cachedArtwork:SvgArtwork|undefined;
function send(request:BuildRequest){busy=true;worker.postMessage(request);}
function rebuild(){
 exports.forEach(b=>b.disabled=true);shell.stage.setAttribute('aria-busy','true');shell.setStatus('La tua creazione prende forma…','busy');
 try{if(state.text.trim()&&(cachedText!==state.text||cachedFont!==state.font)){cachedArtwork=christmasLettering(state.text,state.font);cachedText=state.text;cachedFont=state.font;}
 const symbols=readSymbols(state.symbols).flatMap(item=>{const artwork=artworkFor(item);return artwork?[{id:item.id,artwork}]:[];});
 const request={id:revision,state:{...state},design:{text:state.text.trim()?cachedArtwork:undefined,extra,symbols}};
 if(busy)queued=request;else send(request);
 }catch(e){shell.stage.setAttribute('aria-busy','false');shell.setStatus(e instanceof Error?e.message:String(e),'warn');}
}
function receive(reply:WorkerReply){
 if(reply.id!==revision)return;
 if(dragging){held=reply;return;}
 shell.stage.setAttribute('aria-busy','false');
 if(!reply.ok){shell.setStatus(reply.error??'Modifica la posizione della decorazione.','warn');return;}
 const changed=state.model!==lastValid.model,resizeTree=state.model==='tree3d'&&['treeHeight','treeDiameter','treeStar','starSize'].some(k=>state[k]!==lastValid[k]);if(reply.adjustments){state=sanitize({...state,...reply.adjustments});if(Object.keys(reply.adjustments).length)paint();}ringInfo=reply.ring;parts=reply.parts;mounted=reply.mounted;connectionWarnings=reply.connectionWarnings??[];lastValid={...state};if(!mounted.some(p=>p.id===selected))selected=null;
 writeHashState(state,DEFAULTS);exports.forEach(b=>b.disabled=false);display(changed||resizeTree);if(changed)viewer.setView(state.model!=='flat'?'front':'top');
 const packed=arrange(mounted,...printerPlate(plateSize,plateSize),pinned),b=bounds(parts),messages=[...reply.warnings,...(view==='separate'?connectionWarnings:[]),...packed.warnings,...(packed.oversized.length?['Un pezzo supera il piatto: scegli un piatto più grande o riduci la misura.']:[])];
 shell.setStatus(messages.join(' ')||`${(b.max[0]-b.min[0]).toFixed(1)} × ${(b.max[1]-b.min[1]).toFixed(1)}${state.model==='tree3d'?' × '+(b.max[2]-b.min[2]).toFixed(1):''} mm · ${parts.length} ${parts.length===1?'pezzo':'pezzi'}`,messages.length?'warn':'ok');
}
worker.onmessage=(event:MessageEvent<WorkerReply>)=>{busy=false;receive(event.data);if(queued){const latest=queued;queued=undefined;if(latest.id===revision)send(latest);}};
worker.onerror=()=>{busy=false;queued=undefined;exports.forEach(b=>b.disabled=true);shell.stage.setAttribute('aria-busy','false');shell.setStatus('Anteprima non disponibile. Ricarica la pagina: il link conserva l’ultima configurazione valida.','warn');};
await receiveSvg(async file=>{addSymbol(parseSvg(await file.text(),file.name));});
plateTools.hidden=true;viewSwitch.hidden=true;refreshActions();paint();rebuild();

onPrinterChange(()=>{display(true);});
