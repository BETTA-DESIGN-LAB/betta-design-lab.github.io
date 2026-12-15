import {eyeletPosition,type EyeletInfo} from '../../shared/eyelet.ts';
import {thickenSvg} from '../../shared/svg-thickness.ts';
import { artworkSection } from '../../shared/artwork-geometry.ts';
import { Scope, outline, toMeshData, type Part, type ManifoldToplevel, type CrossSection, type Manifold } from '@bdl/geometry';
import type { SvgArtwork } from '../../coaster/src/svg.ts';
import { sanitize, readKeyLabels, type Params } from './params.ts';
import { keyLabelName } from './icons.ts';
import { readBlocks, blockOutline } from './blocks.ts';

/** Montaggio MX standard: piano di appoggio 10.3 mm, piastra 1.5 mm.
 * Il fondo lascia spazio al corpo inferiore e ai pin, senza PCB o cablaggio. */
export function buildKeycap(M: ManifoldToplevel, input: Params, artwork?: SvgArtwork, keyArtwork: readonly (SvgArtwork | undefined)[] = []): { parts: Part[]; warnings: string[];ring?:EyeletInfo } {
  const p = sanitize(input), s = new Scope();
  if(p.shape==='stl')throw new Error('Carica uno STL per creare il clicker.');
  if (p.shape === 'keys') return buildTextKeys(M, p, keyArtwork);
  const parts: Part[] = [], warnings: string[] = [];let ringInfo:EyeletInfo|undefined;
  const plateZ = p.compact ? 9.3 : 10.3, capZ = plateZ + 7;
  const floor = p.compact ? 1 : 1.8;
  const positions = Array.from({ length: p.switches }, (_, i) => (i - (p.switches - 1) / 2) * p.spacing + p.switchX);
  try {
    const { CrossSection: C } = M;
    const solid = (cs: CrossSection, h: number, z = 0) => s.t(s.t(cs.extrude(h)).translate([0, 0, z]));
    const square = (x: number, y: number) => s.t(C.square([x, y], true));
    const addPart = (id: string, name: string, color: string, m: Manifold) => {
      if (m.isEmpty()) return;
      if (m.status() !== 'NoError') throw new Error('Geometria non valida: modifica la sagoma.');
      parts.push({ id, name, color, mesh: toMeshData(m) });
    };
    let drawing: CrossSection | undefined;
    if (artwork) {
      drawing = artworkSection(M, s, artwork);
    }
    let capOutline: CrossSection;
    let artworkSize = p.size;
    if (p.shape === 'blocks') capOutline = blockOutline(M, s, readBlocks(p.blockData));
    else if (p.shape === 'artwork') {
      if (!artwork || !drawing) throw new Error('Carica un disegno prima di usare la sagoma personalizzata.');
      const silhouette = artworkSection(M, s, artwork, true);
      const footprints = s.t(C.union(positions.map(x => s.t(square(18.4, 18.4).translate([x, p.switchY])))));
      let size = p.size;
      capOutline = s.t(silhouette.scale(size));
      while (s.t(footprints.subtract(capOutline)).area() > 0.01 && size < 300) {
        size *= 1.12;
        capOutline = s.t(silhouette.scale(size));
      }
      artworkSize = size;
      if (size > p.size) warnings.push(`Sagoma ingrandita a ${size.toFixed(1)} mm per ospitare lo switch senza alterare il contorno.`);
    } else capOutline = outline(M, s, p.shape, p.size, 3);
    if (p.shape === 'blocks' || p.shape === 'artwork' || p.switchX !== 0 || p.switchY !== 0) {
      for (const x of positions) {
        const footprint = s.t(square(18.4, 18.4).translate([x, p.switchY]));
        if (s.t(footprint.subtract(capOutline)).area() > 0.01) throw new Error('Uno switch è troppo vicino al bordo. Spostalo oppure ingrandisci il blocco che lo ospita.');
      }
    }
    const outside = s.t(capOutline.offset(2 + p.gap, 'Round', 2, 64));
    if (p.product === 'clicker') {
      let base = solid(outside, plateZ + 1.5 + p.rim);
      // Il pulsante si muove entro il bordo: la cavità superiore resta libera.
      base = s.t(base.subtract(solid(s.t(capOutline.offset(p.gap, 'Round', 2, 64)), 12, plateZ + 1.5)));
      if (p.compact) {
        // La gonna del pulsante scende nella base. Restano i ponti di montaggio
        // attorno alle aperture MX, separati dalla gonna da 0.3 mm per lato.
        const mounts = s.t(C.union(positions.map((x) => s.t(square(17.2, 17.2).translate([x, p.switchY])))));
        const skirtSpace = s.t(s.t(capOutline.offset(p.gap, 'Round', 2, 64)).subtract(mounts));
        base = s.t(base.subtract(solid(skirtSpace, 15, plateZ - 0.3)));
      }
      for (const x of positions) {
        const lower = s.t(square(16 + p.socketFit, 16 + p.socketFit).translate([x, p.switchY]));
        const throat = s.t(square(14 + p.socketFit, 14 + p.socketFit).translate([x, p.switchY]));
        base = s.t(base.subtract(solid(lower, plateZ - floor, floor)));
        base = s.t(base.subtract(solid(throat, 15, plateZ)));
      }
      if (p.keychain) {
        const placement=eyeletPosition(s,outside,p.loopAngle,p.loopHole,2);if(!placement)throw new Error('Posizione occhiello non disponibile.');
        const at=placement.center,radius=p.loopHole/2+2;ringInfo={center:[...at,3],origin:placement.origin};
        const loop = s.t(s.t(C.circle(radius, 48)).translate(at));
        const hole = s.t(s.t(C.circle(p.loopHole / 2, 48)).translate(at));
        base = s.t(base.add(solid(loop, 3)));
        base = s.t(base.subtract(solid(hole, 4)));
      }
      addPart('base', 'Base', p.baseColor, base);
    }
    let cap = solid(capOutline, p.topThickness, capZ);
    if (p.compact) {
      const interior = s.t(capOutline.offset(-1.2, 'Round', 2, 64));
      const switchSpace = s.t(C.union(positions.map((x) => s.t(square(17.8, 17.8).translate([x, p.switchY])))));
      const cavity = s.t(interior.add(switchSpace));
      const skirt = s.t(capOutline.subtract(cavity));
      // Scavo aperto sul fondo, con bordo di 1.2 mm dove c'è spazio.
      // Il supporto dello stelo viene aggiunto dopo e rimane pieno.
      cap = s.t(cap.add(solid(skirt, 3, capZ - 2.7)));
    }
    for (const x of positions) {
      const collar = s.t(s.t(C.circle(2.8, 48)).translate([x, p.switchY]));
      cap = s.t(cap.add(solid(collar, 4.2, capZ - 4)));
      const cross = s.t(square(4.1 + p.stemFit, 1.17 + p.stemFit).add(square(1.17 + p.stemFit, 4.1 + p.stemFit)));
      const at = s.t(cross.translate([x, p.switchY]));
      cap = s.t(cap.subtract(solid(at, 3.7, capZ - 4)));
    }
    if (drawing) {
      const design = thickenSvg(s,s.t(drawing.scale(artworkSize * p.designScale / 100)),p.svgThicken);
      const field = p.shape === 'artwork' ? capOutline : s.t(capOutline.offset(-0.3, 'Round', 2, 48));
      const clipped = s.t(design.intersect(field));
      if (clipped.isEmpty()) warnings.push('Il disegno non interseca il pulsante.');
      else {
        const z = p.mode === 'relief' ? capZ + p.topThickness : capZ + p.topThickness - p.decorationDepth;
        const ink = solid(clipped, p.decorationDepth, z);
        if (p.mode !== 'relief') cap = s.t(cap.subtract(ink));
        if (p.mode !== 'engrave') {
          const pieces = ink.decompose(); pieces.forEach((m) => s.t(m));
          pieces.sort((a, b) => a.boundingBox().min[0] - b.boundingBox().min[0]);
          pieces.forEach((m, i) => addPart(`art-${i + 1}`, `Disegno ${i + 1}`, p.artColor, m));
        }
      }
    }
    addPart('cap', 'Pulsante / keycap', p.capColor, cap);
    // Un keycap singolo resta alla sua altezza d'assemblaggio; le viste/export
    // separati lo appoggiano sul piano senza modificare il modello originale.
    return { parts, warnings,ring:ringInfo };
  } finally { s.free(); }
}

/** Cinque socket isolati: l'ordine va dal più stretto al più largo. */
export function buildFitTest(M: ManifoldToplevel, fit: number, color: string): Part[] {
  const s = new Scope();
  try {
    return [-0.1, 0, 0.1, 0.2, 0.3].map((delta, i) => {
      const value = Math.max(-0.1, Math.min(0.35, fit + delta));
      const a = s.t(M.CrossSection.square([4.1 + value, 1.17 + value], true));
      const b = s.t(M.CrossSection.square([1.17 + value, 4.1 + value], true));
      const cross = s.t(a.add(b));
      const block = s.t(s.t(M.CrossSection.square([8, 8], true)).extrude(5));
      const hole = s.t(cross.extrude(3.7));
      const tile = s.t(s.t(block.subtract(hole)).translate([i * 12, 0, 0]));
      return { id: `fit-${i}`, name: `Gioco ${value.toFixed(2)} mm`, color, mesh: toMeshData(tile) };
    });
  } finally { s.free(); }
}

/** Un pulsante indipendente per ogni etichetta, su una base continua. */
function buildTextKeys(M: ManifoldToplevel, p: Params, artwork: readonly (SvgArtwork | undefined)[]) {
  const labels = readKeyLabels(p.keyLabels), s = new Scope();
  const parts: Part[] = [], bases: Manifold[] = [];let ringInfo:EyeletInfo|undefined;
  try {
    labels.forEach((label, i) => {
      const offset = (i - (labels.length - 1) / 2) * (p.size + 3);
      const x = p.keyLayout === 'horizontal' ? offset : 0;
      const y = p.keyLayout === 'vertical' ? -offset : 0;
      const single = buildKeycap(M, { ...p, shape: 'square', switches: 1, switchX: 0, switchY: 0, keychain: false }, artwork[i]);
      if(single.ring)ringInfo={center:[single.ring.center[0]+x,single.ring.center[1]+y,single.ring.center[2]],origin:[single.ring.origin[0]+x,single.ring.origin[1]+y]};
      for (const part of single.parts) {
        const positions = new Float32Array(part.mesh.positions);
        for (let n = 0; n < positions.length; n += 3) { positions[n] += x; positions[n + 1] += y; }
        if (part.id === 'base') {
          const mesh = new M.Mesh({ numProp: 3, vertProperties: positions, triVerts: part.mesh.indices }); mesh.merge();
          bases.push(s.t(new M.Manifold(mesh)));
        } else parts.push({ ...part, id: `${part.id}-${i + 1}`, name: `${part.id === 'cap' ? 'Tasto' : 'Testo'} ${i + 1} · ${keyLabelName(label) || 'vuoto'}${part.id === 'cap' ? '' : ' · ' + part.name}`, mesh: { positions, indices: part.mesh.indices } });
      }
    });
    let base = s.t(M.Manifold.union(bases));
    if(p.keychain){const field=s.t(base.slice(.5)),placement=eyeletPosition(s,field,p.loopAngle,p.loopHole,2);if(!placement)throw new Error('Posizione occhiello non disponibile.');const at=placement.center,loop=s.t(s.t(M.CrossSection.circle(p.loopHole/2+2,48)).translate(at)),hole=s.t(s.t(M.CrossSection.circle(p.loopHole/2,48)).translate(at));base=s.t(s.t(base.add(s.t(loop.extrude(3)))).subtract(s.t(hole.extrude(4))));ringInfo={center:[...at,3],origin:placement.origin};}
    if (base.status() !== 'NoError') throw new Error('Base dei tasti non valida.');
    const components = base.decompose(); components.forEach((m) => s.t(m));
    if (components.length !== 1) throw new Error('La base dei tasti deve essere continua.');
    parts.unshift({ id: 'base', name: 'Base comune', color: p.baseColor, mesh: toMeshData(base) });
    return { parts, warnings: [] as string[],ring:ringInfo };
  } finally { s.free(); }
}
