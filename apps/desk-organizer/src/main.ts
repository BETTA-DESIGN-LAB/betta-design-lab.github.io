import '@bdl/ui-kit/style.css';
import {printerPlate,printerCenter,onPrinterChange} from '@bdl/brand';
import {type Part} from '@bdl/geometry';
import {createViewer} from '@bdl/viewer';
import {toSTL,to3MF,download,slug} from '@bdl/export';
import {zipSync,strToU8} from 'fflate';
import {appShell,section,slider,segmented,toggle,colorPicker,button,iconButton,el,panelFooter,readHashState,writeHashState,toast,ICONS} from '@bdl/ui-kit';
import {currentPlacement,type Placements} from '../../box/src/placement.ts';
import {DEFAULTS,sanitize,compartments,fitOrganizer,addCompartment,trayAroundContents,type Params,type Compartment} from './params.ts';
import {parseSvg} from '../../coaster/src/svg.ts';
import {validateLogos,logoParent,moduleParts,type Logos,type Logo} from './logos.ts';
import {packOrganizer,objectGroups} from './packing.ts';
import type {Result} from './geometry.ts';
const shell=appShell({title:'Desk organizer',intro:'Onda e Canneté. Componi la scrivania con scomparti liberi, arrotondati o squadrati.'});
function normalize(p:Params,previous?:Params):Params{return fitOrganizer(p,printerPlate(),previous);}
let state=normalize(sanitize(readHashState(DEFAULTS))),result:Result|undefined,view='assembled',selected=compartments(state.moduleData)[0].id,plate=0,pinned:Placements={},shown:Part[]=[],revision=0,busy=false,queued:Request|undefined,timer:ReturnType<typeof setTimeout>,dragging=false,held:Reply|undefined;
let logos:Logos={};
type Request={id:number;params:Params;options:{plate:[number,number];logos:Logos}};
type Reply={id:number;result?:Result;sample?:Part[];error?:string};
const worker=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'}),controls=el('div'),actions:HTMLButtonElement[]=[],plateText=el('span');
shell.panel.append(controls,panelFooter());
const viewer=createViewer(shell.stage,{smoothView:true,fitPlate:()=>view==='print',dragGroup:id=>view==='print'&&logos[logoParent(id)]?.separate?id:logoParent(id),canMovePart:id=>view==='print'||logoParent(id).startsWith('module-'),onSelectPart:id=>{id=id?logoParent(id):id;if(id?.startsWith('module-')&&id!==selected){selected=id;paint();}},onDragState:active=>{dragging=active;if(!active&&held){const reply=held;held=undefined;receive(reply);}},onMovePart:(id,dx,dy)=>{
 if(view==='assembled')id=logoParent(id);
 if(view==='assembled'){
  const a=compartments(state.moduleData),m=a.find(m=>m.id===id);if(!m)return;m.x+=dx;m.y-=dy;m.x=Math.max(10,m.x);m.y=Math.max(10,m.y);state=normalize({...state,moduleData:JSON.stringify(a)},state);selected=id;pinned={};invalidate();paint();rebuild();
 }else{const source=result?.parts.find(p=>p.id===id),placed=shown.find(p=>p.id===id);if(!source||!placed)return;const at=currentPlacement(placed,source,plate);pinned[id]={...at,x:at.x+dx,y:at.y+dy};display();}
}});
function invalidate(){revision++;clearTimeout(timer);actions.forEach(b=>b.disabled=true);}
function set<K extends keyof Params>(key:K,value:Params[K],repaint=false){state=key==='autoTray'&&value?trayAroundContents({...state,autoTray:true},printerPlate()):normalize({...state,[key]:value,...(key==='width'||key==='depth'?{autoTray:false}:{})},state);pinned={};invalidate();if(repaint||['fitToPlate','autoTray','style'].includes(String(key)))paint();timer=setTimeout(rebuild,160);}
function setModule(key:keyof Compartment,value:string|number){const a=compartments(state.moduleData),m=a.find(m=>m.id===selected);if(!m)return;Object.assign(m,{[key]:value});set('moduleData',JSON.stringify(a));}
function range(key:keyof Params,label:string,min:number,max:number,step=1){const row=slider({label,min,max,step,value:state[key] as number,unit:'mm',onInput:v=>set(key,v)}).root;row.addEventListener('change',paint);return row;}
function changeLogo(patch:Partial<Logo>,repaint=false){const logo=logos[selected];if(!logo)return;logos={...logos,[selected]:{...logo,...patch}};pinned={};invalidate();if(repaint)paint();timer=setTimeout(rebuild,160);}
function logoControls(){
 const logo=logos[selected],moduleId=selected;
 const upload=el('input',{type:'file',accept:'.svg,image/svg+xml','aria-label':'Carica SVG sullo scomparto',onChange:async()=>{
  try{const file=upload.files?.[0];if(!file)return;if(file.size>500_000)throw new Error('SVG troppo grande: massimo 500 KB.');const artwork=parseSvg(await file.text(),file.name);logos=validateLogos({...logos,[moduleId]:{...(logos[moduleId]??{face:'front',mode:'relief',split:false,size:30,u:0,v:0,angle:0,depth:.6,color:'#111111'}),artwork}});pinned={};invalidate();paint();rebuild();}catch(e){toast(String(e));}finally{upload.value='';}
 }});
 const root=section('Logo sullo scomparto selezionato',upload,el('p',{class:'bdl-hint'},'Seleziona il portapenne qui sopra, poi carica il logo SVG. Ogni scomparto conserva il proprio disegno.'));
 if(!logo)return root;
 const rangeLogo=(key:'size'|'u'|'v'|'depth'|'thicken',label:string,min:number,max:number,step=1)=>slider({label,min,max,step,value:logo[key]??0,unit:'mm',onInput:v=>changeLogo({[key]:v})}).root;
 root.append(el('p',{},logo.artwork.name),segmented({label:'Tecnica del logo',value:logo.mode,options:[{value:'relief',label:'Rilievo'},{value:'inlay',label:'Intarsio'},{value:'engrave',label:'Incisione'}],onChange:v=>changeLogo({mode:v},true)}).root,
 segmented({label:'Parete del logo',value:logo.face,options:[{value:'front',label:'Davanti'},{value:'back',label:'Dietro'},{value:'left',label:'Sinistra'},{value:'right',label:'Destra'}],onChange:v=>changeLogo({face:v})}).root,
 rangeLogo('size','Dimensione logo',3,150),rangeLogo('u','Logo · destra / sinistra',-100,100),rangeLogo('v','Logo · alto / basso',-100,100),rangeLogo('depth',logo.mode==='relief'?'Altezza del rilievo':'Profondità del logo',.2,1,.1),rangeLogo('thicken','Ispessimento tratti SVG',0,2,.05));
 if(logo.mode!=='engrave')root.append(toggle({label:'Stampa logo separato',value:logo.separate??false,onChange:v=>changeLogo({separate:v},true)}).root,colorPicker({label:'Colore logo',value:logo.color,onChange:v=>changeLogo({color:v})}).root);
 root.append(el('p',{class:'bdl-hint'},'Attiva Stampa logo separato per disporre il logo sul piatto e montarlo dopo; rimane una sede sulla parete. Disattivalo per mantenere il logo sul portapenne nel 3MF a colori. Sulle pareti curve controlla i supporti nello slicer.'),button({label:'Rimuovi logo da questo scomparto',onClick:()=>{delete logos[selected];invalidate();paint();rebuild();}}));return root;
}
function paint(){
 const scroll=shell.panel.scrollTop,open=new Set([...controls.querySelectorAll<HTMLDetailsElement>('details[open]')].map(d=>d.dataset.section));controls.replaceChildren();
 const a=compartments(state.moduleData);if(!a.some(m=>m.id===selected))selected=a[0].id;const m=a.find(m=>m.id===selected)!;
 controls.append(section('La tua composizione',segmented({label:'Stile',value:state.style,options:[{value:'onda',label:'Onda · liscio'},{value:'cannete',label:'Canneté · rigato'}],onChange:v=>set('style',v)}).root,state.base?toggle({label:'Base intera sul mio piatto',value:state.fitToPlate,onChange:v=>set('fitToPlate',v,true)}).root:null,toggle({label:'Includi il vassoio base',value:state.base,onChange:v=>set('base',v,true)}).root));
 if(state.base)controls.append(toggle({label:'Vassoio automatico sui contenitori',value:state.autoTray,onChange:v=>set('autoTray',v,true)}).root,el('details',{'data-section':'base'},el('summary',{},'Misure del vassoio base'),range('width','Larghezza',140,state.fitToPlate?Math.max(140,Math.min(500,printerPlate()[0]-14)):500,1),range('depth','Lunghezza',100,state.fitToPlate?Math.max(100,Math.min(350,printerPlate()[1]-14)):350,1),range('thickness','Spessore fondo',4,12,.5),range('rim','Altezza bordo',0,30),el('p',{class:'bdl-hint'},'Il vassoio automatico segue i contenitori con 10 mm di margine. Modificando larghezza o lunghezza passi alle misure manuali, senza cambiare gli scomparti. Se supera il piatto, la base viene suddivisa in sezioni.')));
 const select=el('select',{class:'bdl-text-input','aria-label':'Scomparto selezionato',onChange:()=>{selected=select.value;viewer.selectPart(selected);paint();}},...a.map(m=>el('option',{value:m.id,selected:m.id===selected},m.name)));
 const name=el('input',{class:'bdl-text-input',type:'text',maxlength:48,'aria-label':'Nome dello scomparto',value:m.name,onChange:()=>{setModule('name',name.value);paint();}});name.value=m.name;
 const moduleRange=(key:'w'|'d'|'h'|'x'|'y',label:string,min:number,max:number,step=1)=>{const row=slider({label,min,max,step,value:m[key],unit:'mm',onInput:v=>setModule(key,v)}).root;row.addEventListener('change',paint);return row;};
 controls.append(section('I tuoi scomparti',select,segmented({label:'Forma dello scomparto',value:m.shape??'rounded',options:[{value:'rounded',label:'Arrotondato'},{value:'square',label:'Squadrato'}],onChange:v=>{setModule('shape',v);paint();}}).root,el('label',{},'Nome',name),moduleRange('w','Larghezza scomparto',30,260),moduleRange('d','Lunghezza scomparto',30,220),moduleRange('h','Altezza scomparto',12,160),el('div',{class:'bdl-desk-actions'},button({label:'Aggiungi scomparto',onClick:()=>{const next=addCompartment(state,printerPlate());if(!next){toast('Non c’è spazio per un altro scomparto nelle dimensioni massime del vassoio, oppure hai già 8 scomparti.');return;}selected=next.at(-1)!.id;state={...state,autoTray:true};set('moduleData',JSON.stringify(next),true);}}),a.length>1?button({label:'Rimuovi selezionato',onClick:()=>set('moduleData',JSON.stringify(a.filter(m=>m.id!==selected)),true)}):null)));
 controls.append(el('details',{'data-section':'positions'},el('summary',{},'Posizione dello scomparto'),moduleRange('x','Distanza dal lato sinistro',0,Math.max(0,state.width-m.w)),moduleRange('y','Distanza dal lato posteriore',0,Math.max(0,state.depth-m.d),.5),el('p',{class:'bdl-hint'},'Trascina liberamente gli scomparti nell’anteprima. Tutti hanno il fondo piatto e si usano anche senza base.')));

 controls.append(logoControls());
 const details=el('details',{'data-section':'fit'},el('summary',{},'Spessori e montaggio'),range('wall','Spessore pareti',1.6,4,.2),range('floor','Spessore fondo scomparti',3.2,6,.2));
 controls.append(details);if(state.base)controls.append(section('La tua base',el('p',{class:'bdl-hint'},'Appoggia gli scomparti sul vassoio e componili liberamente. Nessun binario o aggancio obbligatorio. Le eventuali sezioni della base si uniscono con chiavi nascoste sul fondo.')));controls.append(section('Colori',colorPicker({label:'Scomparto selezionato',value:m.color??state.color,onChange:v=>setModule('color',v)}).root,state.base?colorPicker({label:'Base',value:state.baseColor,onChange:v=>set('baseColor',v)}).root:null));
 const restore=el('input',{type:'file',accept:'.json','aria-label':'Apri progetto organizer',onChange:async()=>{try{const f=restore.files?.[0];if(!f)return;if(f.size>10_000_000)throw Error('Progetto troppo grande.');const d=JSON.parse(await f.text());if(d.version!==1||d.tool!=='desk-organizer'||!d.params)throw Error('Progetto non valido.');const nextLogos=validateLogos(d.logos);state=normalize(sanitize(d.params));logos=nextLogos;selected=compartments(state.moduleData)[0].id;pinned={};invalidate();paint();rebuild();}catch(e){toast(String(e));}}});
 controls.append(section('Il progetto',button({label:'Salva progetto',onClick:()=>download(strToU8(JSON.stringify({version:1,tool:'desk-organizer',params:state,logos})),filename()+'.json')}),el('label',{},'Apri progetto',restore),button({label:'Copia link',onClick:()=>{writeHashState(state,DEFAULTS);void navigator.clipboard.writeText(location.href).then(()=>toast('Link copiato'),()=>toast('Copia il link dalla barra degli indirizzi.'));}}),el('p',{class:'bdl-hint'},'Il link conserva misure, moduli e colori. Per conservare gli SVG scarica il progetto completo. La stampante resta una preferenza di questo browser.')));
 for(const d of controls.querySelectorAll<HTMLDetailsElement>('details'))d.open=open.has(d.dataset.section);shell.panel.scrollTop=scroll;
}
const viewSwitch=segmented({label:'Vista',value:view,options:[{value:'assembled',label:'Composto'},{value:'print',label:'Pezzi sul piatto'}],onChange:v=>{view=v;display(true);}});
shell.stageTools.append(iconButton({label:'Vista 3D',icon:ICONS.iso,onClick:()=>viewer.setView('iso')}),iconButton({label:'Vista dall’alto',icon:ICONS.top,onClick:()=>viewer.setView('top')}),iconButton({label:'Vista frontale',icon:ICONS.front,onClick:()=>viewer.setView('front')}),viewSwitch.root);
const plateTools=el('div',{class:'bdl-plate-controls'},button({label:'‹',title:'Piatto precedente',onClick:()=>{plate=Math.max(0,plate-1);display(true);}}),plateText,button({label:'›',title:'Piatto successivo',onClick:()=>{plate++;display(true);}}),button({label:'Disponi automaticamente',onClick:()=>{pinned={};display();}}));shell.stageTools.append(plateTools);
const filename=()=>slug('desk-organizer-'+state.style);
function packed(){return result?packOrganizer(result.parts,...printerPlate(),pinned,logos):undefined;}
function display(refit=false){
 if(!result)return;const layout=packed()!;plate=Math.max(0,Math.min(plate,layout.plates.length-1));shown=view==='assembled'?result.assembled:layout.plates[plate]??[];
 viewer.setParts(shown,{refit});viewer.setPlateSize(...printerPlate());viewer.setMoveEnabled(true);viewer.selectPart(selected);plateTools.hidden=view!=='print';plateText.textContent=`Piatto ${plate+1} / ${layout.plates.length}`;
 const notes=[...result.warnings.filter(w=>!w.startsWith('Base divisa')&&!w.startsWith('Guide scorrevoli')),...layout.warnings,...layout.oversized.map(n=>n+': supera il piatto scelto.')];shell.setStatus(notes.join(' · ')||`${compartments(state.moduleData).length} scomparti · ${layout.plates.length} ${layout.plates.length===1?'piatto':'piatti'}${state.base?(result.tiles===1?' · base intera':' · base in '+result.tiles+' sezioni'):''}`,result.blocked||layout.warnings.length||layout.oversized.length?'warn':'ok');
 const disabled=result.blocked||!!(layout.warnings.length||layout.oversized.length);actions.forEach(b=>b.disabled=disabled||busy);if(actions[2])actions[2].disabled=!result.parts.some(p=>p.id===selected)||busy;if(actions[3])actions[3].disabled=!result.parts.some(p=>p.id===selected)||busy;
}
function guide(){return 'BETTA DESIGN LAB · DESK ORGANIZER\n\nStampa ogni pezzo con il fondo sul piatto. Gli scomparti hanno il fondo piano: appoggiali liberamente sulla base oppure usali da soli. Nessun incastro tra scomparti e vassoio. Se la base è divisa, capovolgi le sezioni e inserisci le chiavi a farfalla nelle sedi inferiori prima di appoggiarla. Controlla il file nello slicer prima della stampa. Geometria verificata via software; prova fisica non ancora eseguita.\n';}
function exportKit(){const r=packed();if(!r||!result||result.blocked||r.warnings.length||r.oversized.length)return;const files:Record<string,Uint8Array>={'LEGGIMI-montaggio.txt':strToU8(guide()),'progetto.json':strToU8(JSON.stringify({version:1,tool:'desk-organizer',params:state,logos}))};for(const p of result.parts.filter(p=>!p.id.startsWith('logo-'))){const items=moduleParts(result.parts,p.id);if(logos[p.id]?.separate&&logos[p.id]?.mode!=='engrave'){for(const item of items)files[slug(item.name)+'-'+item.id+'.stl']=toSTL([item]);}else files[slug(p.name)+'-'+p.id+'.stl']=toSTL(items);}r.plates.forEach((p,i)=>files['piatto-'+(i+1)+'.3mf']=to3MF(p,{objectGroups:objectGroups(p,logos),title:'Desk organizer · piatto '+(i+1),printProfile:'mechanical',plateCenter:printerCenter()}));download(zipSync(files),filename()+'.zip');}
for(const o of [{label:'Scarica kit completo',variant:'primary' as const,onClick:exportKit},{label:'3MF del piatto',onClick:()=>{const r=packed();if(r)download(to3MF(r.plates[plate]??[],{objectGroups:objectGroups(r.plates[plate]??[],logos),title:filename(),printProfile:'mechanical',plateCenter:printerCenter()}),filename()+'-piatto-'+(plate+1)+'.3mf');}},{label:'Solo scomparto STL',onClick:()=>{const p=result?.parts.find(p=>p.id===selected);if(p){const one=packOrganizer(moduleParts(result!.parts,p.id),...printerPlate(),{},logos);if(one.oversized.length){toast('Questo scomparto supera il piatto scelto: riduci le misure.');return;}const items=moduleParts(result!.parts,p.id);if(logos[p.id]?.separate&&logos[p.id]?.mode!=='engrave'){const files:Record<string,Uint8Array>={};for(const item of items)files[slug(item.name)+'.stl']=toSTL([item]);download(zipSync(files),slug(p.name)+'-separati.zip');}else download(toSTL(items),slug(p.name)+'.stl');}}}]){const b=button(o);b.disabled=true;actions.push(b);shell.exportBar.append(b);}
const module3mf=button({label:'Solo scomparto 3MF',onClick:()=>{
 if(!result)return;const layout=packOrganizer(moduleParts(result.parts,selected),...printerPlate(),{},logos);
 if(layout.oversized.length){toast('Questo scomparto supera il piatto.');return;}
 if(layout.plates.length>1){const files:Record<string,Uint8Array>={};layout.plates.forEach((items,i)=>files['piatto-'+(i+1)+'.3mf']=to3MF(items,{objectGroups:objectGroups(items,logos),printProfile:'mechanical',plateCenter:printerCenter()}));download(zipSync(files),'scomparto-con-logo.zip');return;}const items=layout.plates[0]??[];if(items.length)download(to3MF(items,{objectGroups:objectGroups(items,logos),title:'Portapenne con logo',printProfile:'mechanical',plateCenter:printerCenter()}),'scomparto-con-logo.3mf');
}});module3mf.disabled=true;actions.push(module3mf);shell.exportBar.append(module3mf);
function send(r:Request){busy=true;worker.postMessage(r);}
function rebuild(){const r={id:revision,params:state,options:{plate:printerPlate(),logos}};shell.setStatus('Le tue forme prendono vita…','busy');if(busy)queued=r;else send(r);}
function receive(reply:Reply){
 if(reply.id!==revision)return;if(dragging){held=reply;return;}
 if(reply.error||!reply.result){result=undefined;viewer.setParts([]);actions.forEach(b=>b.disabled=true);shell.setStatus(reply.error??'Geometria non disponibile.','warn');return;}
 const first=!result;result=reply.result;writeHashState(state,DEFAULTS);display(first);
}
worker.onmessage=e=>{const reply=e.data as Reply;if(reply.sample||reply.id===-1){if(reply.error)toast(reply.error);else receive(reply);return;}busy=false;receive(reply);if(queued){const next=queued;queued=undefined;if(next.id===revision)send(next);}};
worker.onerror=()=>{busy=false;queued=undefined;actions.forEach(b=>b.disabled=true);shell.setStatus('Ricarica per riavviare il motore 3D.','warn');};
onPrinterChange(()=>{state=normalize(state,state);pinned={};invalidate();paint();rebuild();});
plateTools.hidden=true;paint();rebuild();
