import { printerPlate, choiceVolume, getPrinterChoice, onPrinterChange } from '@bdl/brand';
import {iconButton,ICONS} from '@bdl/ui-kit';
// Anteprima 3D condivisa da tutti i generatori: three.js, asse Z verso l'alto (come
// negli slicer), piatto di stampa con griglia, luci morbide, colori per pezzo.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Part } from '@bdl/geometry';

export interface ViewerOptions {
  /** Lato del piatto in mm (default 256, Bambu X1/P1/A1). */
  plateSize?: number;
  fitPlate?: () => boolean;
  /** Movimento morbido tra viste, attivato soltanto dal generatore che lo richiede. */
  smoothView?: boolean;
  fitPadding?: number;
  onProject?: (project:(point:readonly [number,number,number])=>{x:number;y:number;visible:boolean})=>void;
  dragGroup?: (id:string) => string;
  onDragState?: (active:boolean) => void;
  /** Punti di presa su dettagli solidali al corpo, senza separare la mesh stampabile. */
  dragHandles?: () => {id:string;label?:string;plane?:'xy'|'xz';position:readonly [number,number,number];radius:number}[];
  onMoveHandle?: (id:string,point:readonly [number,number,number],finished:boolean) => void;
  canMovePart?: (id: string) => boolean;
  /** Fronte XZ per decorazioni su oggetti verticali; il piatto resta XY. */
  movePlane?: () => 'xy' | 'xz';
  onMovePart?: (id: string, dx: number, dy: number) => void;
  onSelectPart?: (id: string | null) => void;
}

export interface Viewer {
  setParts(parts: readonly Part[], opts?: { refit?: boolean }): void;
  setMoveEnabled(enabled: boolean): void;
  setPlateSize(width: number, depth: number): void;
  selectPart(id: string | null): void;
  fit(): void;
  setView(view: 'iso' | 'top' | 'front'): void;
  /** PNG dell'anteprima corrente (per miniature / condivisione). */
  snapshot(): string;
  dispose(): void;
}

export function createViewer(host: HTMLElement, opts: ViewerOptions = {}): Viewer {
  THREE.Object3D.DEFAULT_UP.set(0, 0, 1);
  const plate = opts.plateSize ?? 256;

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  renderer.domElement.classList.add('bdl-canvas');

  const printerWarning=document.createElement('div');
  printerWarning.className='bdl-printer-warning';printerWarning.setAttribute('role','status');host.append(printerWarning);
  let checkedParts:readonly Part[]=[];
  const checkPrinter=()=>{
    const v=choiceVolume(getPrinterChoice());let oversized=false;
    if(v)for(const p of checkedParts){const a=p.mesh.positions;let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
      for(let i=0;i<a.length;i+=3){minX=Math.min(minX,a[i]);maxX=Math.max(maxX,a[i]);minY=Math.min(minY,a[i+1]);maxY=Math.max(maxY,a[i+1]);minZ=Math.min(minZ,a[i+2]);maxZ=Math.max(maxZ,a[i+2]);}
      if(maxX-minX>v[0]||maxY-minY>v[1]||maxZ-minZ>v[2])oversized=true;
    }
    printerWarning.textContent=oversized?'Un pezzo supera il volume della stampante scelta. Riduci le misure prima di stampare.':'';
    printerWarning.hidden=!oversized;
  };
  const stopPrinterCheck=onPrinterChange(checkPrinter);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;

  const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 5000);
  camera.up.set(0, 0, 1);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;

  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(120, -160, 260);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera as THREE.OrthographicCamera;
  sc.left = sc.bottom = -150; sc.right = sc.top = 150; sc.near = 1; sc.far = 800;
  key.shadow.bias = -0.0005;
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.5));

  // Piatto: superficie + griglia 10 mm, colori presi dai token CSS del tema.
  const plateGroup = new THREE.Group();
  const plateMat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(plate, plate), plateMat);
  plateMesh.receiveShadow = true;
  plateMesh.position.z = -0.05;
  const grid = new THREE.GridHelper(plate, plate / 10);
  grid.rotation.x = Math.PI / 2;
  plateGroup.add(plateMesh, grid);
  scene.add(plateGroup);

  let fallbackPlate:[number,number]=[plate,plate];
  const applyPrinterPlate=()=>{
    const [w,d]=printerPlate(...fallbackPlate);
    plateGroup.scale.set(w/plate,d/plate,1);
  };
  const stopPrinter=onPrinterChange(applyPrinterPlate);
  applyPrinterPlate();
  const applyTheme = () => {
    const css = getComputedStyle(host);
    const read = (name: string, fb: string) => css.getPropertyValue(name).trim() || fb;
    plateMat.color.set(read('--bdl-plate', '#d9dadb'));
    const gm = grid.material as THREE.LineBasicMaterial;
    gm.color.set(read('--bdl-grid', '#b8babd'));
    gm.transparent = true;
    gm.opacity = 0.6;
  };
  applyTheme();
  const themeObs = new MutationObserver(applyTheme);
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', applyTheme);

  const model = new THREE.Group();
  scene.add(model);
  let first = true;

  let selected: string | null = null;
  const highlight = () => {
    for (const child of model.children) {
      const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
      mesh.material.emissive.set(mesh.name === selected ? '#ffffff' : '#000000');
      mesh.material.emissiveIntensity = mesh.name === selected ? 0.25 : 0;
    }
  };
  let pointerStart: [number, number] | null = null;
  let moveEnabled=false;
  let dragging: {mesh:THREE.Object3D; start:THREE.Vector3; origin:THREE.Vector3; pointer:number;members:{mesh:THREE.Object3D;origin:THREE.Vector3}[]} | null=null;
  let handleDrag:{id:string;pointer:number;start:THREE.Vector3;origin:THREE.Vector3;point:THREE.Vector3;plane:THREE.Plane}|null=null;
  const handleButtons=new Map<string,HTMLButtonElement>();
  const startHandle=(event:PointerEvent,handle:{id:string;plane?:'xy'|'xz';position:readonly [number,number,number]})=>{
    const origin=new THREE.Vector3(...handle.position),plane=handle.plane==='xz'?new THREE.Plane(new THREE.Vector3(0,1,0),-origin.y):new THREE.Plane(new THREE.Vector3(0,0,1),-origin.z),start=rayAt(event).ray.intersectPlane(plane,new THREE.Vector3());
    if(!start)return;
    transition=null;pointerStart=null;handleDrag={id:handle.id,pointer:event.pointerId,start,origin,point:origin.clone(),plane};event.stopImmediatePropagation();event.preventDefault();controls.enabled=false;renderer.domElement.setPointerCapture(event.pointerId);opts.onDragState?.(true);
  };
  let transition:{from:THREE.Vector3;to:THREE.Vector3;targetFrom:THREE.Vector3;targetTo:THREE.Vector3;start:number}|null=null;
  const rayAt = (event:PointerEvent) => {
    const rect=renderer.domElement.getBoundingClientRect(), ray=new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height),camera);
    return ray;
  };
  const floorPoint = (event:PointerEvent) => rayAt(event).ray.intersectPlane(new THREE.Plane(opts.movePlane?.()==='xz'?new THREE.Vector3(0,1,0):new THREE.Vector3(0,0,1),0),new THREE.Vector3());
  const onDown = (event:PointerEvent) => {
    if(event.button!==0)return;
    transition=null;pointerStart=[event.clientX,event.clientY];
    if(moveEnabled&&opts.onMoveHandle){
      const ray=rayAt(event).ray;
      const hits=(opts.dragHandles?.()??[]).map(handle=>({handle,hit:ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(...handle.position),handle.radius),new THREE.Vector3())})).filter(item=>item.hit).sort((a,b)=>a.hit!.distanceToSquared(ray.origin)-b.hit!.distanceToSquared(ray.origin));
      const handle=hits[0]?.handle;
      if(handle){
        startHandle(event,handle);return;
      }
    }
    if(!moveEnabled || !opts.onMovePart)return;
    const hit=rayAt(event).intersectObjects(model.children,false)[0], start=floorPoint(event);
    if(!hit || !start || opts.canMovePart?.(hit.object.name)===false)return;
    event.stopImmediatePropagation();event.preventDefault();controls.enabled=false;
    const group=opts.dragGroup?.(hit.object.name),members=model.children.filter(child=>group?opts.dragGroup?.(child.name)===group:child===hit.object).map(mesh=>({mesh,origin:mesh.position.clone()}));
    dragging={mesh:hit.object,start,origin:hit.object.position.clone(),pointer:event.pointerId,members};opts.onDragState?.(true);
    renderer.domElement.setPointerCapture(event.pointerId);
    selected=hit.object.name;highlight();opts.onSelectPart?.(selected);
  };
  const onMove = (event:PointerEvent) => {
    if(handleDrag&&handleDrag.pointer===event.pointerId){
      event.stopImmediatePropagation();
      const at=rayAt(event).ray.intersectPlane(handleDrag.plane,new THREE.Vector3());
      if(at){handleDrag.point.copy(at).sub(handleDrag.start).add(handleDrag.origin);opts.onMoveHandle?.(handleDrag.id,handleDrag.point.toArray() as [number,number,number],false);}return;
    }
    if(!dragging || dragging.pointer!==event.pointerId)return;
    const at=floorPoint(event);if(!at)return;
    event.stopImmediatePropagation();
    const delta=at.sub(dragging.start);for(const member of dragging.members)member.mesh.position.copy(member.origin).add(delta);
  };
  const onUp = (event:PointerEvent) => {
    const start=pointerStart;pointerStart=null;
    if(handleDrag&&handleDrag.pointer===event.pointerId){const d=handleDrag;handleDrag=null;event.stopImmediatePropagation();controls.enabled=true;if(renderer.domElement.hasPointerCapture(event.pointerId))renderer.domElement.releasePointerCapture(event.pointerId);opts.onMoveHandle?.(d.id,d.point.toArray() as [number,number,number],true);opts.onDragState?.(false);return;}
    if(dragging){
      event.stopImmediatePropagation();const d=dragging;dragging=null;controls.enabled=true;
      if(renderer.domElement.hasPointerCapture(event.pointerId))renderer.domElement.releasePointerCapture(event.pointerId);
      const dx=d.mesh.position.x-d.origin.x,dy=opts.movePlane?.()==='xz'?d.mesh.position.z-d.origin.z:d.mesh.position.y-d.origin.y;
      if(Math.hypot(dx,dy)>0.01)opts.onMovePart?.(d.mesh.name,dx,dy);opts.onDragState?.(false);
      return;
    }
    if(!opts.onSelectPart || !start || Math.hypot(event.clientX-start[0],event.clientY-start[1])>5)return;
    const hit=rayAt(event).intersectObjects(model.children,false)[0];selected=hit?hit.object.name:null;highlight();opts.onSelectPart(selected);
  };
  const onCancel = () => {if(handleDrag){const d=handleDrag;handleDrag=null;opts.onMoveHandle?.(d.id,d.origin.toArray() as [number,number,number],true);}if(dragging)for(const member of dragging.members)member.mesh.position.copy(member.origin);dragging=null;pointerStart=null;controls.enabled=true;opts.onDragState?.(false);};
  renderer.domElement.addEventListener('pointerdown',onDown,true);
  renderer.domElement.addEventListener('pointermove',onMove,true);
  renderer.domElement.addEventListener('pointerup',onUp,true);
  renderer.domElement.addEventListener('pointercancel',onCancel,true);

  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  const projected=new THREE.Vector3();
  const project=(point:readonly [number,number,number])=>{
    projected.set(...point).project(camera);
    return {x:(projected.x+1)*host.clientWidth/2,y:(1-projected.y)*host.clientHeight/2,visible:Math.abs(projected.z)<=1};
  };
  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if(transition){const progress=Math.min(1,(performance.now()-transition.start)/260),ease=1-(1-progress)**3;camera.position.lerpVectors(transition.from,transition.to,ease);controls.target.lerpVectors(transition.targetFrom,transition.targetTo,ease);if(progress===1)transition=null;}
    controls.update();
    renderer.render(scene, camera);
    opts.onProject?.(project);
    const handles=moveEnabled?(opts.dragHandles?.()??[]):[];
    for(const [id,button]of handleButtons)if(!handles.some(h=>h.id===id)){button.remove();handleButtons.delete(id);}
    for(const handle of handles){
      let button=handleButtons.get(handle.id);
      if(!button){
        button=iconButton({label:handle.label??'Sposta dettaglio',icon:ICONS.link,onClick:()=>{}});
        Object.assign(button.style,{position:'absolute',zIndex:'1',transform:'translate(-50%, -50%)',touchAction:'none',cursor:'grab'});
        if(handle.id==='ring'||handle.id==='eyelet'){
          button.replaceChildren();
          Object.assign(button.style,{width:'28px',height:'28px',minWidth:'28px',minHeight:'28px',padding:'0',borderRadius:'50%',background:'transparent',border:'1.5px dashed #ff4b16',boxShadow:'none',opacity:'.75'});
          button.addEventListener('pointerenter',()=>{button!.style.opacity='1';});
          button.addEventListener('pointerleave',()=>{button!.style.opacity='.75';});
        }
        button.addEventListener('pointerdown',event=>{const current=opts.dragHandles?.().find(h=>h.id===handle.id);if(event.button===0&&current)startHandle(event,current);});
        button.addEventListener('keydown',event=>{const delta:{[key:string]:[number,number]}={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]},d=delta[event.key],current=opts.dragHandles?.().find(h=>h.id===handle.id);if(d&&current){event.preventDefault();opts.onMoveHandle?.(current.id,[current.position[0]+d[0],current.position[1]+(current.plane==='xz'?0:d[1]),current.position[2]+(current.plane==='xz'?d[1]:0)],true);}});
        host.append(button);handleButtons.set(handle.id,button);
      }
      const p=project(handle.position);button.hidden=!p.visible;button.style.left=p.x+'px';button.style.top=p.y+'px';
    }
  };
  loop();

  const box = () => {
    const b = new THREE.Box3().setFromObject(model);
    if (moveEnabled && opts.fitPlate?.()!==false) b.union(new THREE.Box3().setFromObject(plateGroup));
    if (b.isEmpty()) b.set(new THREE.Vector3(-40, -40, 0), new THREE.Vector3(40, 40, 10));
    return b;
  };

  const place = (dir: THREE.Vector3) => {
    const b = box();
    const c = b.getCenter(new THREE.Vector3());
    const r = b.getBoundingSphere(new THREE.Sphere()).radius;
    // Usa il lato più stretto del canvas, così il modello entra anche su schermi verticali.
    const vHalf = THREE.MathUtils.degToRad(camera.fov / 2);
    const hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
    const dist = (r / Math.sin(Math.min(vHalf, hHalf))) * (opts.fitPadding??1);
    const destination=c.clone().addScaledVector(dir.normalize(),dist);
    if(opts.smoothView&&!first&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)transition={from:camera.position.clone(),to:destination,targetFrom:controls.target.clone(),targetTo:c,start:performance.now()};
    else{transition=null;controls.target.copy(c);camera.position.copy(destination);}
    camera.near = dist / 100;
    camera.far = dist * 20;
    camera.updateProjectionMatrix();
    controls.update();
  };

  const views = {
    iso: new THREE.Vector3(0.55, -1, 0.85),
    top: new THREE.Vector3(0, -0.0001, 1),
    front: new THREE.Vector3(0, -1, 0.12),
  };

  return {
    setParts(parts, o = {}) {
      checkedParts=parts;checkPrinter();
      for (const child of [...model.children]) {
        const m = child as THREE.Mesh;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
        model.remove(m);
      }
      for (const p of parts) {
        if (!p.mesh.indices.length) continue;
        const src = new THREE.BufferGeometry();
        src.setAttribute('position', new THREE.BufferAttribute(p.mesh.positions, 3));
        src.setIndex(new THREE.BufferAttribute(p.mesh.indices, 1));
        // Le mesh di manifold condividono i vertici anche sugli spigoli vivi: le normali
        // "creased" tengono netti gli spigoli (> 30°) e lisce le superfici curve.
        const g = toCreasedNormals(src, Math.PI / 6);
        src.dispose();
        const mat = new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.55, metalness: 0.02 });
        const mesh = new THREE.Mesh(g, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = p.id;
        model.add(mesh);
      }
      highlight();
      if (first || o.refit) { place(views.iso.clone()); first = false; }
    },
    setMoveEnabled(enabled) { moveEnabled=enabled; renderer.domElement.style.cursor=enabled?'grab':''; },
    setPlateSize(width, depth) {
      if (!Number.isFinite(width) || !Number.isFinite(depth) || width <= 0 || depth <= 0) return;
      fallbackPlate=[width,depth]; applyPrinterPlate();
    },
    selectPart(id) { selected = id; highlight(); },
    fit() { place(camera.position.clone().sub(controls.target)); },
    setView(v) { place(views[v].clone()); },
    snapshot() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); },
    dispose() {
      stopPrinter();stopPrinterCheck();printerWarning.remove();
      for(const button of handleButtons.values())button.remove();
      cancelAnimationFrame(raf);
      ro.disconnect();
      themeObs.disconnect();
      mq.removeEventListener('change', applyTheme);
      renderer.domElement.removeEventListener('pointerdown', onDown,true);
      renderer.domElement.removeEventListener('pointerup', onUp,true);
      renderer.domElement.removeEventListener('pointermove',onMove,true);
      renderer.domElement.removeEventListener('pointercancel',onCancel,true);
      controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
