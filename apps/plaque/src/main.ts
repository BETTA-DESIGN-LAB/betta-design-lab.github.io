import '@bdl/ui-kit/style.css';
import {printerPlate,printerCenter,onPrinterChange} from '@bdl/brand';
import {bounds} from '@bdl/geometry';
import {createViewer} from '@bdl/viewer';
import {toSTL,to3MF,download,slug} from '@bdl/export';
import {zipSync,strToU8} from 'fflate';
import {appShell,section,slider,colorPicker,button,iconButton,panelFooter,readHashState,writeHashState,ICONS,el,segmented,toast,toggle} from '@bdl/ui-kit';
import {parseSvg,type SvgArtwork} from '../../coaster/src/svg.ts';
import {KEY_ICONS,keyIconSvg} from '../../keycap/src/icons.ts';
import {receiveSvg} from '../../shared/svg-transfer.ts';
import {validateArtwork} from '../../stamp/src/validation.ts';
import {stampLettering} from '../../stamp/src/lettering.ts';
import {DEFAULTS,sanitize,type Params} from './params.ts';
import {pack} from './packing.ts';
import {groundPart} from '../../coaster/src/parts.ts';
import type {Design,Result} from './geometry.ts';
const shell=appShell({title:'Targhe e targhette',intro:'Una forma, un messaggio, il supporto giusto. Per la scrivania, una porta o uno spazio tutto tuo.'});
let state=sanitize(readHashState(DEFAULTS)),extra:SvgArtwork|undefined,outline:SvgArtwork|undefined,icon:SvgArtwork|undefined,result:Result|undefined,view='face',revision=0,busy=false,timer:ReturnType<typeof setTimeout>,plate=0,selected:string|null=null,held:Reply|undefined,dragging=false,queued:Job|undefined;
type Job={id:number;params:Params;design:Design};type Reply={id:number;result?:Result;error?:string};
let cachedText='',cachedFont='',cachedArtwork:SvgArtwork|undefined,builtRevision=-1,lastFitKey='';
const controls=el('div'),actions:HTMLButtonElement[]=[],plateLabel=el('span'),worker=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'});
shell.panel.append(controls,panelFooter());
const viewer=createViewer(shell.stage,{smoothView:true,fitPadding:1.2,fitPlate:()=>view==='print',canMovePart:id=>view==='face'&&['text','extra','icon'].includes(id),onSelectPart:id=>{selected=id;},onDragState:v=>{dragging=v;if(!v&&held){const r=held;held=undefined;receive(r);}},onMovePart:(id,dx,dy)=>{
 if(view!=='face')return;const kx=id==='extra'?'extraX':id==='icon'?'iconX':'x',ky=id==='extra'?'extraY':id==='icon'?'iconY':'y';state=sanitize({...state,[kx]:state[kx]+dx,[ky]:state[ky]+dy});invalidate();rebuild();
}});
function invalidate(){revision++;clearTimeout(timer);actions.forEach(b=>b.disabled=true);}
function set<K extends keyof Params>(k:K,v:Params[K],repaint=false){state=sanitize({...state,[k]:v});invalidate();if(repaint)paint();timer=setTimeout(rebuild,180);}
function range(k:keyof Params,label:string,min:number,max:number,step=1,unit='mm'){return slider({label,min,max,step,value:state[k] as number,unit,onInput:v=>set(k,v)}).root;}
function choices<K extends 'shape'|'support'|'font'|'mode'>(key:K,label:string,options:readonly(readonly[string,string])[]){return el('label',{},label,el('select',{class:'bdl-text-input','aria-label':label,onChange:(e:Event)=>{const value=(e.target as HTMLSelectElement).value;if(key==='shape'){const presets:Record<string,[number,number]>={shield:[100,120],bone:[150,84.44],door:[80,200]};if(presets[value])state={...state,width:presets[value][0],height:presets[value][1]};}set(key,value as Params[K],true);}},...options.map(([value,name])=>el('option',{value,selected:state[key]===value},name))));}
async function load(file:File,target:'extra'|'outline'){if(file.size>500000)throw Error('SVG troppo grande: massimo 500 KB.');const a=validateArtwork(parseSvg(await file.text(),file.name));if(!a)throw Error('SVG vuoto.');if(target==='extra')extra=a;else{outline=a;state.shape='svg';}invalidate();paint();rebuild();}
function upload(target:'extra'|'outline',label:string){const input=el('input',{type:'file',accept:'.svg,image/svg+xml','aria-label':label,onChange:async()=>{try{const f=input.files?.[0];if(f)await load(f,target);}catch(e){toast(String(e));}finally{input.value='';}}});return el('label',{},label,input);}
function paint(){
 const scroll=shell.panel.scrollTop,open=new Set([...controls.querySelectorAll<HTMLDetailsElement>('details[open]')].map(d=>d.dataset.section));controls.replaceChildren();
 const text=el('textarea',{class:'bdl-text-input',rows:3,maxlength:200,'aria-label':'Testo della targhetta',placeholder:'Scrivi qui, anche su più righe…',onInput:()=>set('text',text.value)});text.value=state.text;
 controls.append(section('La tua forma',choices('shape','Forma',[['rect','Rettangolare'],['round','Cerchio'],['arch','Arco'],['heart','Cuore'],['shield','Scudo'],['bone','Osso'],['door','Da maniglia della porta'],['svg','Sagoma SVG']]),range('width',state.shape==='round'?'Diametro':'Larghezza',30,500),state.shape!=='round'?range('height','Altezza',25,500):null,state.shape==='rect'?range('radius','Angoli arrotondati',0,Math.min(40,state.width/2-.1,state.height/2-.1),.5):null,range('thickness','Spessore targhetta',2,12,.2),state.shape==='svg'?upload('outline','Carica SVG per la sagoma'):null,outline&&state.shape==='svg'?el('p',{class:'bdl-hint'},outline.name+' · I vuoti del disegno vengono conservati. La sagoma deve essere collegata.'):null));
 const content=section('Scrivi e personalizza',el('label',{},'Il tuo messaggio',text),choices('font','Carattere',[['sans','Moderno'],['serif','Classico'],['cursive','Corsivo']]),range('textSize','Dimensione testo',10,160,1,'%'),el('p',{class:'bdl-hint'},'Il testo si adatta alla forma, fino a cinque righe. Logo SVG e icona rimangono indipendenti. Trascina testo e simbolo nella vista Frontale.'),upload('extra','Aggiungi logo SVG'));
 const icons=el('div',{class:'bdl-key-icon-grid'});for(const item of KEY_ICONS)icons.append(button({label:item[1],icon:keyIconSvg(item[3]),onClick:()=>{if(!icon)state=sanitize({...state,iconX:0,iconY:state.height*.33,iconSize:Math.min(18,state.height*.2)});icon=parseSvg(keyIconSvg(item[3]).replaceAll('currentColor','#000'),item[1]);invalidate();paint();rebuild();}}));
 content.append(el('details',{'data-section':'icons'},el('summary',{},'Scegli un’icona'),icons));
 if(icon)content.append(el('p',{},icon.name),range('iconSize','Dimensione icona',3,300),button({label:'Rimuovi icona',onClick:()=>{icon=undefined;invalidate();paint();rebuild();}}));
 if(extra)content.append(el('p',{},extra.name),range('extraSize','Dimensione logo / icona',3,300),range('extraThicken','Ispessimento tratti SVG',0,2,.05),button({label:'Rimuovi logo / icona',onClick:()=>{extra=undefined;invalidate();paint();rebuild();}}));
 controls.append(content);
 if(state.shape!=='door')controls.append(section('Il supporto',choices('support','Come vuoi usarla?',[['none','Solo targhetta'],['desk','Da scrivania · verticale'],['inclined','Da scrivania · inclinata'],['wall','Da parete · fori'],['hang','Da appendere · occhielli'],['magnet','Sedi posteriori per magneti'],['adhesive','Sedi posteriori per adesivo']]),state.support==='desk'||state.support==='inclined'?el('p',{class:'bdl-hint'},'Piedistallo rimovibile adattato alla targhetta. Inserisci la linguetta nella sede; la prova fisica dell’incastro resta necessaria.'):null));
 if(state.shape==='door')controls.append(section('La maniglia',range('handleDiameter','Diametro apertura maniglia',25,Math.min(65,state.width-16)),toggle({label:'Apertura laterale per agganciarla',value:state.handleOpening,onChange:v=>set('handleOpening',v,true)}).root,el('p',{class:'bdl-hint'},'Il cartellino si appende direttamente alla maniglia. Il testo rimane nella parte inferiore; nessun piedistallo o fissaggio aggiuntivo. Misura la maniglia prima di stampare.')));
 const fix=section('Regola il fissaggio');
 if(state.support==='wall'||state.support==='hang')fix.append(range('holeDiameter','Diametro dei fori',2,8,.5),range('holeSpread','Distanza tra i fori',20,85,1,'%'),...(state.support==='wall'?[range('holeY','Fori · alto / basso',-state.height/2,state.height/2)]:[]));
 if(state.support==='magnet')fix.append(range('magnetDiameter','Diametro magnete',3,20,.5),range('magnetDepth','Profondità sede magnete',1,state.thickness-1,.2));
 if(['desk','inclined','magnet'].includes(state.support))fix.append(range('clearance','Gioco per lato',.1,.5,.05));
 if(state.shape!=='door'&&fix.children.length>1)controls.append(fix);
 controls.append(section('Come stampi il disegno',choices('mode','Tecnica',[['relief','A rilievo'],['inlay','Intarsio · a filo'],['engrave','Inciso']]),range('relief',state.mode==='relief'?'Altezza rilievo':'Profondità disegno',.4,3,.1),state.mode!=='engrave'?toggle({label:'Stampa scritte e logo separati',value:state.separate,onChange:v=>set('separate',v,true)}).root:null,state.separate&&state.mode!=='engrave'?range('seatDepth','Profondità sede di montaggio',.4,Math.min(1.2,state.thickness-1),.1):null,state.separate&&state.mode!=='engrave'?range('clearance','Gioco dell’inserto per lato',.1,.5,.05):null,state.separate&&state.mode!=='engrave'?el('p',{class:'bdl-hint'},'La targhetta mantiene una sede più larga dell’inserto e 0,1 mm di gioco sul fondo. Parti piccole da incollare; nessun perno aggiunto.'):null,toggle({label:'Cornice',value:state.frame,onChange:v=>set('frame',v,true)}).root,state.frame?range('frameWidth','Larghezza cornice',.8,4,.2):null));
 controls.append(el('details',{'data-section':'position'},el('summary',{},'Posizione e rotazione'),range('x','Testo · destra / sinistra',-250,250),range('y','Testo · alto / basso',-250,250),range('angle','Rotazione testo',-180,180,1,'°'),extra?range('extraX','Logo · destra / sinistra',-250,250):null,extra?range('extraY','Logo · alto / basso',-250,250):null,extra?range('extraAngle','Rotazione logo',-180,180,1,'°'):null,icon?range('iconX','Icona · destra / sinistra',-250,250):null,icon?range('iconY','Icona · alto / basso',-250,250):null,icon?range('iconAngle','Rotazione icona',-180,180,1,'°'):null),section('Colori',colorPicker({label:'Targhetta e supporto',value:state.color,onChange:v=>set('color',v)}).root,state.mode!=='engrave'?colorPicker({label:'Scritte e logo',value:state.artColor,onChange:v=>set('artColor',v)}).root:null));
 const restore=el('input',{type:'file',accept:'.json','aria-label':'Apri progetto targhetta',onChange:async()=>{try{const f=restore.files?.[0];if(!f)return;if(f.size>2000000)throw Error('Progetto troppo grande.');const d=JSON.parse(await f.text());if(d.tool!=='plaque'||d.version!==1)throw Error('Progetto non valido.');const nextExtra=validateArtwork(d.extra),nextOutline=validateArtwork(d.outline),nextIcon=validateArtwork(d.icon);state=sanitize(d.params);extra=nextExtra;outline=nextOutline;icon=nextIcon;invalidate();paint();rebuild();}catch(e){toast(String(e));}}});
 controls.append(section('Il tuo progetto',button({label:'Salva progetto con SVG',onClick:()=>download(strToU8(JSON.stringify(project())),filename()+'.json')}),el('label',{},'Apri progetto',restore),button({label:'Copia link',onClick:()=>{writeHashState(state,DEFAULTS);void navigator.clipboard.writeText(location.href).then(()=>toast('Link copiato'),()=>toast('Copia il link dalla barra degli indirizzi.'));}}),el('p',{class:'bdl-hint'},'Il link conserva testo e impostazioni. Per conservare gli SVG scarica il progetto.')));
 for(const d of controls.querySelectorAll<HTMLDetailsElement>('details'))d.open=open.has(d.dataset.section);shell.panel.scrollTop=scroll;
}
const views=segmented({label:'Vista',value:view,options:[{value:'face',label:'Frontale'},{value:'assembled',label:'Montata'},{value:'print',label:'Sul piatto'}],onChange:v=>{view=v;display(true);viewer.setView(v==='face'?'top':'iso');}});
shell.stageTools.append(iconButton({label:'Vista 3D',icon:ICONS.iso,onClick:()=>viewer.setView('iso')}),iconButton({label:'Vista dall’alto',icon:ICONS.top,onClick:()=>viewer.setView('top')}),views.root);
const plateTools=el('div',{class:'bdl-plate-controls'},button({label:'‹',title:'Piatto precedente',onClick:()=>{plate--;display(true);}}),plateLabel,button({label:'›',title:'Piatto successivo',onClick:()=>{plate++;display(true);}}));shell.stageTools.append(plateTools);
function project(){return{tool:'plaque',version:1,params:state,extra,outline,icon};}
const filename=()=>slug('targhetta-'+state.text.split('\n')[0]);
function packed(){return result?pack(result,state.separate,...printerPlate()):undefined;}
function display(refit=false){
 if(!result)return;const layout=packed()!;plate=Math.max(0,Math.min(plate,layout.plates.length-1));const shown=view==='face'?result.editable:view==='assembled'?result.assembled:layout.plates[plate]?.parts??[];
 viewer.setParts(shown,{refit});viewer.setPlateSize(...printerPlate());viewer.setMoveEnabled(view==='face');plateTools.hidden=view!=='print';plateLabel.textContent='Piatto '+(plate+1)+' / '+layout.plates.length;
 const b=bounds(result.face),notes=[...result.warnings,...layout.oversized.map(n=>n+': supera il piatto selezionato.')];
 shell.setStatus((b.max[0]-b.min[0]).toFixed(1)+' × '+(b.max[1]-b.min[1]).toFixed(1)+' × '+(b.max[2]-b.min[2]).toFixed(1)+' mm · '+notes.join(' · '),layout.oversized.length?'warn':'ok');actions.forEach(a=>a.disabled=busy||builtRevision!==revision||!!layout.oversized.length);
}
const guide='BETTA DESIGN LAB · TARGHE E TARGHETTE\n\nStampa la targhetta con il retro sul piatto, il piedistallo separato con il fondo piano in basso. Nella versione da scrivania inserisci la linguetta nel piedistallo, senza forzare. Prima della serie prova l’incastro: se necessario aumenta il gioco. Scritte e loghi separati hanno una sede sulla targhetta, con gioco laterale e sul fondo; incollali dopo aver verificato il montaggio. Sedi per magneti e adesivo sono sul retro. I magneti non sono inclusi. Controlla ponti e supporti nelle sedi posteriori nello slicer. Geometria verificata via software; montaggio fisico da collaudare.\n';
for(const options of [
 {label:'3MF a colori',variant:'primary' as const,onClick:()=>{const r=packed();if(r?.plates[plate]&&!r.oversized.length){const p=r.plates[plate];download(to3MF(p.parts,{objectGroups:p.objectGroups,printProfile:'mechanical',title:filename(),plateCenter:printerCenter()}),filename()+'-piatto-'+(plate+1)+'.3mf');}}},
 {label:'Kit completo ZIP',onClick:()=>{const r=packed();if(!r||!result||r.oversized.length)return;const files:Record<string,Uint8Array>={'progetto.json':strToU8(JSON.stringify(project())),'MONTAGGIO.txt':strToU8(guide)};if(state.separate){for(const p of result.parts)files[p.id+'.stl']=toSTL([p]);}else{files['targhetta.stl']=toSTL(result.face);const stand=result.parts.find(p=>p.id==='stand');if(stand)files['piedistallo.stl']=toSTL([stand]);}r.plates.forEach((p,i)=>files['piatto-'+(i+1)+'.3mf']=to3MF(p.parts,{objectGroups:p.objectGroups,printProfile:'mechanical',plateCenter:printerCenter()}));download(zipSync(files),filename()+'.zip');}},
 {label:'Solo targhetta STL',onClick:()=>{if(result)download(toSTL(result.face),filename()+'.stl');}},
 {label:'Pezzo selezionato STL',onClick:()=>{const p=result?.parts.find(p=>p.id===selected);if(p)download(toSTL([groundPart(p)]),p.id+'.stl');else toast('Seleziona un pezzo nell’anteprima.');}}
]){const a=button(options);a.disabled=true;actions.push(a);shell.exportBar.append(a);}
function send(job:Job){busy=true;worker.postMessage(job);}
function rebuild(){
 actions.forEach(a=>a.disabled=true);shell.setStatus('La tua targhetta prende forma…','busy');
 try{if(cachedText!==state.text||cachedFont!==state.font){cachedArtwork=stampLettering(state.text,state.font);cachedText=state.text;cachedFont=state.font;}const job={id:revision,params:state,design:{text:cachedArtwork,extra,outline,icon}};if(busy)queued=job;else send(job);}catch(e){result=undefined;actions.forEach(a=>a.disabled=true);shell.setStatus(String(e),'warn');}
}
function receive(reply:Reply){
 if(reply.id!==revision)return;if(dragging){held=reply;return;}
 if(reply.error||!reply.result){result=undefined;viewer.setParts([]);actions.forEach(a=>a.disabled=true);shell.setStatus(reply.error??'Modello non disponibile.','warn');return;}
 const first=!result;result=reply.result;builtRevision=reply.id;writeHashState(state,DEFAULTS);const fitKey=[state.shape,state.width,state.height,state.support].join('/');display(first||lastFitKey!==fitKey);lastFitKey=fitKey;if(first)viewer.setView('top');
}
worker.onmessage=e=>{busy=false;receive(e.data);if(queued){const job=queued;queued=undefined;if(job.id===revision)send(job);}};
worker.onerror=()=>{busy=false;queued=undefined;result=undefined;actions.forEach(a=>a.disabled=true);shell.setStatus('Ricarica la pagina per riavviare l’anteprima.','warn');};
onPrinterChange(()=>display(true));
try{await document.fonts.load('120px Pacifico');}catch{}
await receiveSvg(file=>load(file,'extra'));plateTools.hidden=true;paint();rebuild();
