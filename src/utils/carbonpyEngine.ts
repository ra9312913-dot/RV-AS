import type { Atom3D, Bond3D, Molecule3DDef } from './organicChemData';

export type BuilderElement = 'C' | 'H' | 'O' | 'N' | 'Cl' | 'Br' | 'F' | 'I';

export interface GraphAtom {
  id: string;
  el: BuilderElement;
  x: number;
  y: number;
}

export interface GraphBond {
  id: string;
  a: string;
  b: string;
  order: 1 | 2 | 3;
}

export interface ChemGraph {
  atoms: GraphAtom[];
  bonds: GraphBond[];
}

export const ELEMENT_VALENCE: Record<BuilderElement, number> = {
  C: 4,
  N: 3,
  O: 2,
  H: 1,
  F: 1,
  Cl: 1,
  Br: 1,
  I: 1,
};

export const ELEMENT_MASS: Record<BuilderElement, number> = {
  C: 12.011,
  H: 1.008,
  O: 15.999,
  N: 14.007,
  F: 18.998,
  Cl: 35.45,
  Br: 79.904,
  I: 126.904,
};

// Prefixes & multipliers directly aligned with harshil21/carbonpy (1..20 carbons)
export const CARBONPY_PREFIXES: Record<number, string> = {
  1: 'meth',
  2: 'eth',
  3: 'prop',
  4: 'but',
  5: 'pent',
  6: 'hex',
  7: 'hept',
  8: 'oct',
  9: 'non',
  10: 'dec',
  11: 'undec',
  12: 'dodec',
  13: 'tridec',
  14: 'tetradec',
  15: 'pentadec',
  16: 'hexadec',
  17: 'heptadec',
  18: 'octadec',
  19: 'nonadec',
  20: 'icos',
};

export const CARBONPY_MULT: Record<number, string> = {
  2: 'di',
  3: 'tri',
  4: 'tetra',
  5: 'penta',
  6: 'hexa',
  7: 'hepta',
  8: 'octa',
  9: 'nona',
};

const SUBSCRIPT_DIGITS = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
export function toSubscript(n: number | string): string {
  return String(n)
    .split('')
    .map((ch) => (ch >= '0' && ch <= '9' ? SUBSCRIPT_DIGITS[Number(ch)] : ch))
    .join('');
}

export interface AtomAnalysis {
  id: string;
  el: BuilderElement;
  explicitBondSum: number;
  explicitH: number;
  implicitH: number;
  totalValency: number;
  valencyError: string | null;
  hybridization: 'sp³' | 'sp²' | 'sp' | '—';
  geometryLabel: string;
  bondAngle: string;
  isChiral: boolean;
}

export interface CompoundAnalysis {
  valid: boolean;
  disconnected: boolean;
  valencyErrors: Array<{ atomId: string; message: string }>;
  iupacName: string;
  altNames: string[];
  molecularFormula: string;
  carbonpySyntax: string;
  carbonpyUnicode: string;
  molarMass: number;
  carbons: number;
  hydrogens: number;
  dbe: number; // Degree of unsaturation / IHD
  functionalClasses: string[];
  hybridSummary: string;
  chiralAtomIds: string[];
  cisTransCapable: boolean;
  needs3D: boolean;
  reason3D: string;
  tags3D: string[];
  chainNumbering: Record<string, number>; // atomId -> locant 1..N
  atomDetails: Record<string, AtomAnalysis>;
}

let _uidSeq = 1;
export function nextGraphId(prefix = 'n'): string {
  _uidSeq += 1;
  return `${prefix}${_uidSeq}_${Math.random().toString(36).slice(2, 5)}`;
}

export function getAtomBonds(graph: ChemGraph, atomId: string): GraphBond[] {
  return graph.bonds.filter((b) => b.a === atomId || b.b === atomId);
}

export function getBondNeighbor(bond: GraphBond, atomId: string): string {
  return bond.a === atomId ? bond.b : bond.a;
}

export function getExplicitBondSum(graph: ChemGraph, atomId: string): number {
  return graph.bonds.reduce((sum, b) => (b.a === atomId || b.b === atomId ? sum + b.order : sum), 0);
}

// =========================================================================
// 2D AUTO-LAYOUT (Organic Zig-Zag + Polygon Rings + Smart Branches)
// =========================================================================
export function autoLayoutGraph2D(graph: ChemGraph, width = 560, height = 300): ChemGraph {
  if (graph.atoms.length === 0) return graph;

  const heavyAtoms = graph.atoms.filter((a) => a.el !== 'H');
  const targetAtoms = heavyAtoms.length > 0 ? heavyAtoms : graph.atoms;
  const bondLen = targetAtoms.length > 10 ? 52 : 66;

  const placed = new Map<string, { x: number; y: number }>();
  const visited = new Set<string>();

  // Detect simple cycle (e.g. 3..7 membered ring) so rings lay out as crisp regular polygons
  const ringCycle = findPrimaryRing(graph);
  if (ringCycle && ringCycle.length >= 3 && ringCycle.length <= 8) {
    const r = (bondLen / (2 * Math.sin(Math.PI / ringCycle.length))) * 1.05;
    ringCycle.forEach((id, i) => {
      const th = -Math.PI / 2 + (i * 2 * Math.PI) / ringCycle.length;
      placed.set(id, { x: Math.cos(th) * r, y: Math.sin(th) * r });
      visited.add(id);
    });
  }

  // BFS placement for remaining heavy atoms
  const atomMap = new Map(graph.atoms.map((a) => [a.id, a]));
  const startAtom =
    ringCycle?.[0]
      ? atomMap.get(ringCycle[0])
      : heavyAtoms.find((a) => getAtomBonds(graph, a.id).filter((b) => atomMap.get(getBondNeighbor(b, a.id))?.el !== 'H').length <= 1) ||
        targetAtoms[0];

  if (startAtom && !placed.has(startAtom.id)) {
    placed.set(startAtom.id, { x: 0, y: 0 });
    visited.add(startAtom.id);
  }

  const queue: Array<{ id: string; inAngle: number; stepIdx: number }> = [];
  if (ringCycle) {
    ringCycle.forEach((id) => {
      const p = placed.get(id)!;
      queue.push({ id, inAngle: Math.atan2(p.y, p.x), stepIdx: 0 });
    });
  } else if (startAtom) {
    queue.push({ id: startAtom.id, inAngle: 0, stepIdx: 0 });
  }

  // Also ensure any disconnected components get placed cleanly
  const placeRemainingFrom = (rootId: string, offsetX: number) => {
    if (!placed.has(rootId)) {
      placed.set(rootId, { x: offsetX, y: 0 });
      visited.add(rootId);
      queue.push({ id: rootId, inAngle: 0, stepIdx: 0 });
    }
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const curPos = placed.get(cur.id)!;
      const curAtom = atomMap.get(cur.id);
      const curBonds = getAtomBonds(graph, cur.id);
      const unplacedNeighbors = curBonds
        .map((b) => ({ bond: b, nid: getBondNeighbor(b, cur.id) }))
        .filter((x) => !visited.has(x.nid) && atomMap.get(x.nid)?.el !== 'H');

      // Put C atoms first along backbone, substituents branching out
      unplacedNeighbors.sort((x, y) => {
        const ex = atomMap.get(x.nid)?.el === 'C' ? 0 : 1;
        const ey = atomMap.get(y.nid)?.el === 'C' ? 0 : 1;
        return ex - ey;
      });

      unplacedNeighbors.forEach((item, idx) => {
        visited.add(item.nid);
        let ang: number;
        const hasTriple =
          item.bond.order === 3 ||
          curBonds.some((b) => b.order === 3);

        if (ringCycle && ringCycle.includes(cur.id)) {
          // Point radially outward from ring center
          ang = Math.atan2(curPos.y, curPos.x) + (idx === 0 ? 0 : idx % 2 === 1 ? 0.55 : -0.55);
        } else if (cur.id === startAtom?.id && idx === 0 && curBonds.length <= 2) {
          ang = hasTriple ? 0 : -Math.PI / 6;
        } else if (idx === 0) {
          if (hasTriple) {
            ang = cur.inAngle;
          } else {
            // Classic 30 deg organic zig-zag
            const zig = cur.stepIdx % 2 === 0 ? Math.PI / 6 : -Math.PI / 6;
            ang = Math.abs(cur.inAngle) < 0.01 ? zig : cur.stepIdx % 2 === 0 ? Math.PI / 6 : -Math.PI / 6;
          }
        } else {
          // Branch perpendicular / tetrahedral-like 2D fan
          const sign = idx % 2 === 1 ? 1 : -1;
          ang = cur.inAngle + sign * (Math.PI / 2);
          // Avoid overlapping existing placed neighbors
          const candidate = { x: curPos.x + Math.cos(ang) * bondLen, y: curPos.y + Math.sin(ang) * bondLen };
          for (const [, p] of placed) {
            if (Math.hypot(p.x - candidate.x, p.y - candidate.y) < bondLen * 0.55) {
              ang = cur.inAngle - sign * (Math.PI / 2);
              break;
            }
          }
        }

        // Adjust if this is linear sp around cur
        if (curAtom?.el === 'C' && curBonds.some((b) => b.order === 3) && idx === 0 && placed.size > 1) {
          // Continue straight along incoming vector
          const prevNb = curBonds
            .map((b) => getBondNeighbor(b, cur.id))
            .find((nid) => placed.has(nid) && nid !== item.nid);
          if (prevNb) {
            const pp = placed.get(prevNb)!;
            ang = Math.atan2(curPos.y - pp.y, curPos.x - pp.x);
          }
        }

        const nx = curPos.x + Math.cos(ang) * bondLen;
        const ny = curPos.y + Math.sin(ang) * bondLen;
        placed.set(item.nid, { x: nx, y: ny });
        queue.push({ id: item.nid, inAngle: ang, stepIdx: cur.stepIdx + 1 });
      });
    }
  };

  if (startAtom) placeRemainingFrom(startAtom.id, 0);
  for (const a of targetAtoms) {
    if (!visited.has(a.id)) {
      const maxX = Math.max(0, ...Array.from(placed.values()).map((p) => p.x));
      placeRemainingFrom(a.id, maxX + bondLen * 1.6);
    }
  }

  // Place explicit Hydrogens around their host atom away from heavy neighbors
  for (const h of graph.atoms) {
    if (h.el !== 'H') continue;
    const hBonds = getAtomBonds(graph, h.id);
    const parentId = hBonds[0] ? getBondNeighbor(hBonds[0], h.id) : null;
    if (!parentId || !placed.has(parentId)) {
      if (!placed.has(h.id)) placed.set(h.id, { x: 0, y: 0 });
      continue;
    }
    const pp = placed.get(parentId)!;
    const siblingHs = getAtomBonds(graph, parentId)
      .map((b) => getBondNeighbor(b, parentId))
      .filter((nid) => atomMap.get(nid)?.el === 'H');
    const hIdx = siblingHs.indexOf(h.id);
    const occupiedAngles = getAtomBonds(graph, parentId)
      .map((b) => getBondNeighbor(b, parentId))
      .filter((nid) => placed.has(nid) && atomMap.get(nid)?.el !== 'H')
      .map((nid) => {
        const np = placed.get(nid)!;
        return Math.atan2(np.y - pp.y, np.x - pp.x);
      });

    let baseAng = 0;
    if (occupiedAngles.length === 1) {
      baseAng = occupiedAngles[0] + Math.PI;
    } else if (occupiedAngles.length >= 2) {
      // Bisector pointing away from average of neighbors
      const sx = occupiedAngles.reduce((s, a) => s + Math.cos(a), 0);
      const sy = occupiedAngles.reduce((s, a) => s + Math.sin(a), 0);
      baseAng = Math.atan2(-sy, -sx);
    }
    const spread = siblingHs.length === 1 ? 0 : (hIdx - (siblingHs.length - 1) / 2) * 0.82;
    const ang = baseAng + spread;
    placed.set(h.id, {
      x: pp.x + Math.cos(ang) * (bondLen * 0.68),
      y: pp.y + Math.sin(ang) * (bondLen * 0.68),
    });
  }

  // Center bounding box inside canvas width x height
  const coords = Array.from(placed.values());
  const minX = Math.min(...coords.map((c) => c.x));
  const maxX = Math.max(...coords.map((c) => c.x));
  const minY = Math.min(...coords.map((c) => c.y));
  const maxY = Math.max(...coords.map((c) => c.y));
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const scale = Math.min(1, (width - 130) / spanX, (height - 100) / spanY);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  return {
    atoms: graph.atoms.map((a) => {
      const p = placed.get(a.id) || { x: a.x, y: a.y };
      return {
        ...a,
        x: Math.round(width / 2 + (p.x - cx) * scale),
        y: Math.round(height / 2 + (p.y - cy) * scale),
      };
    }),
    bonds: graph.bonds,
  };
}

function findPrimaryRing(graph: ChemGraph): string[] | null {
  const heavy = graph.atoms.filter((a) => a.el !== 'H');
  if (heavy.length < 3) return null;
  const adj = new Map<string, string[]>();
  for (const a of heavy) adj.set(a.id, []);
  for (const b of graph.bonds) {
    if (adj.has(b.a) && adj.has(b.b)) {
      adj.get(b.a)!.push(b.b);
      adj.get(b.b)!.push(b.a);
    }
  }

  // Prefer 6-membered or smallest cycle
  let bestCycle: string[] | null = null;
  const startIds = heavy.map((a) => a.id);
  for (const start of startIds) {
    const stack: Array<{ id: string; path: string[] }> = [{ id: start, path: [start] }];
    while (stack.length > 0) {
      const { id, path } = stack.pop()!;
      if (path.length > 7) continue;
      for (const nb of adj.get(id) || []) {
        if (nb === start && path.length >= 3) {
          if (!bestCycle || (path.length === 6 && bestCycle.length !== 6) || path.length < bestCycle.length) {
            bestCycle = [...path];
          }
        } else if (!path.includes(nb) && nb > start) {
          stack.push({ id: nb, path: [...path, nb] });
        }
      }
    }
  }
  return bestCycle;
}

// =========================================================================
// CARBONPY CONDENSED STRING PARSER (Supports -, =, ~, branches (...), & groups)
// =========================================================================
export function parseCarbonPyString(rawInput: string): { graph: ChemGraph | null; error?: string } {
  const input = rawInput.trim().replace(/≡/g, '~').replace(/—/g, '-').replace(/\s+/g, '');
  if (!input) return { graph: null, error: 'Enter a carbonpy bond string like CH3-CH=CH2 or CH~CH.' };

  // Special common ring shortcuts
  const lower = input.toLowerCase();
  if (lower === 'benzene' || lower === 'c6h6') {
    return { graph: buildPresetGraph('benzene') };
  }
  if (lower === 'cyclohexane' || lower === 'c6h12') {
    return { graph: buildPresetGraph('cyclohexane') };
  }

  const atoms: GraphAtom[] = [];
  const bonds: GraphBond[] = [];

  const pushAtom = (el: BuilderElement): string => {
    const id = nextGraphId(el.toLowerCase());
    atoms.push({ id, el, x: 280, y: 150 });
    return id;
  };
  const pushBond = (a: string, b: string, order: 1 | 2 | 3) => {
    bonds.push({ id: nextGraphId('b'), a, b, order });
  };

  // Tokenize linear / branched condensed formula
  // Example tokens: CH3, CH2, CH, C, OH, CHO, COOH, CO, NH2, Cl, Br, F, I, -, =, ~, (, )
  const tokens: string[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === '-' || ch === '=' || ch === '~' || ch === '(' || ch === ')') {
      tokens.push(ch);
      i += 1;
      continue;
    }
    // Read unit until next operator
    let j = i;
    while (j < input.length && !['-', '=', '~', '(', ')'].includes(input[j])) {
      j += 1;
    }
    tokens.push(input.slice(i, j));
    i = j;
  }

  const parseUnit = (tok: string): { anchorId: string; explicitBondCount?: number } | null => {
    const t = tok.toUpperCase();
    // Functional shorthand tokens
    if (t === 'OH' || t === 'HO') {
      const o = pushAtom('O');
      return { anchorId: o };
    }
    if (t === 'NH2' || t === 'H2N') {
      const n = pushAtom('N');
      return { anchorId: n };
    }
    if (t === 'CL') return { anchorId: pushAtom('Cl') };
    if (t === 'BR') return { anchorId: pushAtom('Br') };
    if (t === 'F') return { anchorId: pushAtom('F') };
    if (t === 'I') return { anchorId: pushAtom('I') };
    if (t === 'O') return { anchorId: pushAtom('O') };
    if (t === 'N') return { anchorId: pushAtom('N') };
    if (t === 'H') return { anchorId: pushAtom('H') };

    if (t === 'COOH') {
      const c = pushAtom('C');
      const o1 = pushAtom('O');
      const o2 = pushAtom('O');
      pushBond(c, o1, 2);
      pushBond(c, o2, 1);
      return { anchorId: c };
    }
    if (t === 'CHO') {
      const c = pushAtom('C');
      const o = pushAtom('O');
      pushBond(c, o, 2);
      return { anchorId: c };
    }
    if (t === 'CO') {
      const c = pushAtom('C');
      const o = pushAtom('O');
      pushBond(c, o, 2);
      return { anchorId: c };
    }

    // Standard Carbon token: CH4, CH3, CH2, CH, C, or H3C
    const cMatch = t.match(/^(?:H(\d*)C|C(?:H(\d*))?)$/);
    if (cMatch) {
      const c = pushAtom('C');
      const hDigits = cMatch[1] ?? cMatch[2];
      const hasH = t.includes('H');
      const hCount = !hasH ? 0 : hDigits === '' || hDigits === undefined ? 1 : Number(hDigits);
      return { anchorId: c, explicitBondCount: hCount };
    }

    return null;
  };

  let prevId: string | null = null;
  let pendingOrder: 1 | 2 | 3 = 1;
  const branchStack: Array<string | null> = [];
  const writtenHCounts = new Map<string, number>();

  for (let idx = 0; idx < tokens.length; idx++) {
    const tk = tokens[idx];
    if (tk === '-') {
      pendingOrder = 1;
      continue;
    }
    if (tk === '=') {
      pendingOrder = 2;
      continue;
    }
    if (tk === '~') {
      pendingOrder = 3;
      continue;
    }
    if (tk === '(') {
      branchStack.push(prevId);
      pendingOrder = 1;
      continue;
    }
    if (tk === ')') {
      prevId = branchStack.pop() ?? prevId;
      pendingOrder = 1;
      continue;
    }

    const parsed = parseUnit(tk);
    if (!parsed) {
      return { graph: null, error: `Unrecognized group "${tk}". Use C, CH, CH2, CH3, CH4, OH, CHO, COOH, CO, NH2, Cl, Br, F with -, =, ~.` };
    }
    if (parsed.explicitBondCount !== undefined) {
      writtenHCounts.set(parsed.anchorId, parsed.explicitBondCount);
    }
    if (prevId) {
      pushBond(prevId, parsed.anchorId, pendingOrder);
    }
    prevId = parsed.anchorId;
    pendingOrder = 1;
  }

  if (atoms.length === 0) {
    return { graph: null, error: 'No atoms parsed from input.' };
  }

  // Check if user explicitly violated carbonpy tetravalency in the typed string (e.g. CH3-C=CH2)
  const g: ChemGraph = { atoms, bonds };
  for (const [cid, hWritten] of writtenHCounts.entries()) {
    const bSum = getExplicitBondSum(g, cid);
    if (bSum + hWritten !== 4) {
      return {
        graph: autoLayoutGraph2D(g),
        error: `ValencyError: Carbon atom has ${bSum} bond(s) + ${hWritten} H = ${bSum + hWritten} (expected 4). Check bonds or hydrogens!`,
      };
    }
  }

  return { graph: autoLayoutGraph2D(g) };
}

// =========================================================================
// GRAPH ANALYSIS & IUPAC NAMER (carbonpy + NCERT Functional Groups)
// =========================================================================
export function analyzeChemGraph(graph: ChemGraph, autoH = true): CompoundAnalysis {
  const atomMap = new Map(graph.atoms.map((a) => [a.id, a]));
  const atomDetails: Record<string, AtomAnalysis> = {};
  const valencyErrors: Array<{ atomId: string; message: string }> = [];

  // Check connectivity of heavy atoms
  const heavy = graph.atoms.filter((a) => a.el !== 'H');
  let disconnected = false;
  if (heavy.length > 1) {
    const seen = new Set<string>([heavy[0].id]);
    const q = [heavy[0].id];
    while (q.length > 0) {
      const cur = q.shift()!;
      for (const b of getAtomBonds(graph, cur)) {
        const nb = getBondNeighbor(b, cur);
        if (!seen.has(nb) && atomMap.get(nb)?.el !== 'H') {
          seen.add(nb);
          q.push(nb);
        }
      }
    }
    disconnected = seen.size < heavy.length;
  }

  // Compute canonical neighborhood signature for stereocenter detection
  const getBranchSig = (startId: string, forbiddenId: string, depth = 0): string => {
    if (depth > 5) return '';
    const atom = atomMap.get(startId);
    if (!atom) return '';
    const sub: string[] = [];
    for (const b of getAtomBonds(graph, startId)) {
      const nb = getBondNeighbor(b, startId);
      if (nb === forbiddenId) continue;
      sub.push(`${b.order}:${getBranchSig(nb, startId, depth + 1)}`);
    }
    sub.sort();
    return `${atom.el}(${sub.join(',')})`;
  };

  let totalC = 0;
  let totalH = 0;
  const counts: Record<string, number> = {};
  const chiralAtomIds: string[] = [];
  const hybridCounts = { 'sp³': 0, 'sp²': 0, sp: 0 };

  for (const a of graph.atoms) {
    const bList = getAtomBonds(graph, a.id);
    const bSum = bList.reduce((s, b) => s + b.order, 0);
    const expH = bList.filter((b) => atomMap.get(getBondNeighbor(b, a.id))?.el === 'H').length;
    const maxV = ELEMENT_VALENCE[a.el];
    const impH = autoH ? Math.max(0, maxV - bSum) : 0;
    const totVal = bSum + impH;

    let vErr: string | null = null;
    if (bSum > maxV) {
      vErr = `${a.el} has ${bSum} bonds (max ${maxV})`;
    } else if (!autoH && a.el === 'C' && bSum < 4) {
      vErr = `ValencyError: C has ${bSum}/4 bonds`;
    }
    if (vErr) valencyErrors.push({ atomId: a.id, message: vErr });

    let hyb: 'sp³' | 'sp²' | 'sp' | '—' = '—';
    let geom = 'Terminal';
    let ang = '—';
    let isChiral = false;

    if (a.el === 'C') {
      totalC += 1;
      const hasTriple = bList.some((b) => b.order === 3);
      const dblCount = bList.filter((b) => b.order === 2).length;
      if (hasTriple || dblCount >= 2) {
        hyb = 'sp';
        geom = 'Linear';
        ang = '180°';
        hybridCounts.sp += 1;
      } else if (dblCount === 1) {
        hyb = 'sp²';
        geom = 'Trigonal Planar';
        ang = '120°';
        hybridCounts['sp²'] += 1;
      } else {
        hyb = 'sp³';
        geom = 'Tetrahedral';
        ang = '109.5°';
        hybridCounts['sp³'] += 1;

        // Chirality check: 4 single attachments (including implicit H <= 1) with 4 distinct signatures
        if (bSum <= 4 && impH <= 1) {
          const sigs = bList.map((b) => `1:${getBranchSig(getBondNeighbor(b, a.id), a.id)}`);
          if (impH === 1) sigs.push('1:H()');
          if (sigs.length === 4 && new Set(sigs).size === 4) {
            isChiral = true;
            chiralAtomIds.push(a.id);
          }
        }
      }
    } else if (a.el === 'O') {
      const hasDbl = bList.some((b) => b.order === 2);
      hyb = hasDbl ? 'sp²' : 'sp³';
      geom = hasDbl ? 'Trigonal (2 LP)' : 'Bent (2 LP)';
      ang = hasDbl ? '120°' : '104.5°';
    } else if (a.el === 'N') {
      const hasDbl = bList.some((b) => b.order === 2);
      const hasTrp = bList.some((b) => b.order === 3);
      hyb = hasTrp ? 'sp' : hasDbl ? 'sp²' : 'sp³';
      geom = hasTrp ? 'Linear' : hasDbl ? 'Bent' : 'Trigonal Pyramidal';
      ang = hasTrp ? '180°' : hasDbl ? '120°' : '107°';
    }

    if (a.el === 'H') {
      totalH += 1;
    } else {
      counts[a.el] = (counts[a.el] || 0) + 1;
      totalH += impH;
    }

    atomDetails[a.id] = {
      id: a.id,
      el: a.el,
      explicitBondSum: bSum,
      explicitH: expH,
      implicitH: impH,
      totalValency: totVal,
      valencyError: vErr,
      hybridization: hyb,
      geometryLabel: geom,
      bondAngle: ang,
      isChiral,
    };
  }

  // Build Molecular Formula (Hill System: C first, H second, alphabetical rest)
  let formula = '';
  if (totalC > 0) formula += `C${totalC > 1 ? toSubscript(totalC) : ''}`;
  if (totalH > 0) formula += `H${totalH > 1 ? toSubscript(totalH) : ''}`;
  for (const el of Object.keys(counts).filter((k) => k !== 'C' && k !== 'H').sort()) {
    const n = counts[el];
    formula += `${el}${n > 1 ? toSubscript(n) : ''}`;
  }
  if (!formula) formula = '—';

  // Molar Mass
  let molarMass = totalH * ELEMENT_MASS.H;
  for (const [el, n] of Object.entries(counts)) {
    molarMass += (ELEMENT_MASS[el as BuilderElement] || 0) * n;
  }

  // Degree of Unsaturation (IHD): C + 1 - (H + X - N)/2
  const halogens = (counts.F || 0) + (counts.Cl || 0) + (counts.Br || 0) + (counts.I || 0);
  const dbe = Math.max(0, +(totalC + 1 - (totalH + halogens - (counts.N || 0)) / 2).toFixed(1));

  // Detect cis/trans capability across any C=C
  let cisTransCapable = false;
  for (const b of graph.bonds) {
    if (b.order !== 2) continue;
    const a1 = atomMap.get(b.a);
    const a2 = atomMap.get(b.b);
    if (a1?.el === 'C' && a2?.el === 'C') {
      const s1 = getAtomBonds(graph, b.a)
        .filter((x) => x.id !== b.id)
        .map((x) => `${x.order}:${getBranchSig(getBondNeighbor(x, b.a), b.a)}`);
      if (atomDetails[b.a].implicitH === 1) s1.push('1:H()');
      const s2 = getAtomBonds(graph, b.b)
        .filter((x) => x.id !== b.id)
        .map((x) => `${x.order}:${getBranchSig(getBondNeighbor(x, b.b), b.b)}`);
      if (atomDetails[b.b].implicitH === 1) s2.push('1:H()');
      if (s1.length === 2 && s2.length === 2 && s1[0] !== s1[1] && s2[0] !== s2[1]) {
        cisTransCapable = true;
      }
    }
  }

  // Naming + Chain Numbering
  const named =
    totalC === 0
      ? { iupacName: formula === '—' ? 'Empty Workbench' : formula, altNames: [], chainNumbering: {}, functionalClasses: [] as string[], carbonpyStr: formula }
      : computeIupacAndCarbonPy(graph, atomDetails, disconnected, valencyErrors.length > 0);

  // Assess whether 3D spatial view is genuinely needed
  const tags3D: string[] = [];
  if (chiralAtomIds.length > 0) tags3D.push(`${chiralAtomIds.length} Chiral Center (R/S 3D)`);
  if (hybridCounts['sp³'] > 0) tags3D.push('Tetrahedral 109.5°');
  if (cisTransCapable) tags3D.push('Cis / Trans (E/Z)');
  if ((counts.O || 0) > 0 || (counts.N || 0) > 0) tags3D.push('Lone Pairs & Dipole');
  const ring = findPrimaryRing(graph);
  if (ring && ring.length >= 4 && hybridCounts['sp³'] > 0) tags3D.push('3D Ring Pucker');

  const needs3D = tags3D.length > 0;
  const reason3D =
    chiralAtomIds.length > 0
      ? 'Contains asymmetric sp³ stereocenter — 3D wedge/orbital inspection shows non-superimposable configuration.'
      : hybridCounts['sp³'] > 0
      ? 'sp³ carbons adopt 109.5° tetrahedral geometry out of the 2D screen plane.'
      : cisTransCapable
      ? 'Restricted C=C rotation locks substituents in fixed spatial geometry.'
      : 'Planar / linear sp²–sp carbon backbone; 2D flat projection already captures geometry.';

  const hybParts: string[] = [];
  if (hybridCounts['sp³']) hybParts.push(`${hybridCounts['sp³']} sp³`);
  if (hybridCounts['sp²']) hybParts.push(`${hybridCounts['sp²']} sp²`);
  if (hybridCounts.sp) hybParts.push(`${hybridCounts.sp} sp`);

  return {
    valid: !disconnected && valencyErrors.length === 0 && totalC > 0,
    disconnected,
    valencyErrors,
    iupacName: named.iupacName,
    altNames: named.altNames,
    molecularFormula: formula,
    carbonpySyntax: named.carbonpyStr,
    carbonpyUnicode: named.carbonpyStr.replace(/~/g, '≡').replace(/[0-9]/g, (d) => toSubscript(d)),
    molarMass: +molarMass.toFixed(2),
    carbons: totalC,
    hydrogens: totalH,
    dbe,
    functionalClasses: named.functionalClasses,
    hybridSummary: hybParts.join(' · ') || '—',
    chiralAtomIds,
    cisTransCapable,
    needs3D,
    reason3D,
    tags3D,
    chainNumbering: named.chainNumbering,
    atomDetails,
  };
}

function computeIupacAndCarbonPy(
  graph: ChemGraph,
  details: Record<string, AtomAnalysis>,
  disconnected: boolean,
  hasValErr: boolean
): {
  iupacName: string;
  altNames: string[];
  chainNumbering: Record<string, number>;
  functionalClasses: string[];
  carbonpyStr: string;
} {
  const atomMap = new Map(graph.atoms.map((a) => [a.id, a]));
  const carbons = graph.atoms.filter((a) => a.el === 'C');
  if (carbons.length === 0) {
    return { iupacName: 'No Carbon Atoms', altNames: [], chainNumbering: {}, functionalClasses: [], carbonpyStr: '' };
  }
  if (carbons.length > 20) {
    return { iupacName: 'Max 20 Carbons (carbonpy limit)', altNames: [], chainNumbering: {}, functionalClasses: [], carbonpyStr: '' };
  }
  if (disconnected) {
    return { iupacName: 'Disconnected Fragments — Link Atoms', altNames: [], chainNumbering: {}, functionalClasses: [], carbonpyStr: '' };
  }
  if (hasValErr) {
    return { iupacName: 'ValencyError — Fix Carbon Bonds', altNames: [], chainNumbering: {}, functionalClasses: [], carbonpyStr: '' };
  }

  // Classify substituents & functional groups attached to each Carbon
  interface CarbonMeta {
    isAcid: boolean; // -COOH
    isAldehyde: boolean; // -CHO
    isKetone: boolean; // >C=O
    ohCount: number; // -OH
    nh2Count: number; // -NH2
    halogens: string[]; // chloro, bromo, fluoro, iodo
  }
  const cMeta = new Map<string, CarbonMeta>();
  const funcSet = new Set<string>();

  for (const c of carbons) {
    const cBonds = getAtomBonds(graph, c.id);
    const oxyNeighbors = cBonds
      .map((b) => ({ b, atom: atomMap.get(getBondNeighbor(b, c.id))! }))
      .filter((x) => x.atom.el === 'O');
    const dblO = oxyNeighbors.find((x) => x.b.order === 2);
    const singleOH = oxyNeighbors.filter(
      (x) => x.b.order === 1 && getAtomBonds(graph, x.atom.id).filter((ob) => atomMap.get(getBondNeighbor(ob, x.atom.id))?.el !== 'H').length === 1
    );
    const carbonNeighborCount = cBonds.filter((b) => atomMap.get(getBondNeighbor(b, c.id))?.el === 'C').length;

    const isAcid = !!(dblO && singleOH.length >= 1);
    const isAldehyde = !!(dblO && !isAcid && carbonNeighborCount <= 1);
    const isKetone = !!(dblO && !isAcid && carbonNeighborCount >= 2);
    const ohCount = isAcid ? singleOH.length - 1 : singleOH.length;
    const nh2Count = cBonds.filter((b) => b.order === 1 && atomMap.get(getBondNeighbor(b, c.id))?.el === 'N').length;
    const halogens: string[] = [];
    for (const b of cBonds) {
      const nb = atomMap.get(getBondNeighbor(b, c.id));
      if (!nb) continue;
      if (nb.el === 'Cl') halogens.push('chloro');
      if (nb.el === 'Br') halogens.push('bromo');
      if (nb.el === 'F') halogens.push('fluoro');
      if (nb.el === 'I') halogens.push('iodo');
    }

    if (isAcid) funcSet.add('Carboxylic Acid (-COOH)');
    if (isAldehyde) funcSet.add('Aldehyde (-CHO)');
    if (isKetone) funcSet.add('Ketone (>C=O)');
    if (ohCount > 0) funcSet.add('Alcohol (-OH)');
    if (nh2Count > 0) funcSet.add('Amine (-NH₂)');
    if (halogens.length > 0) funcSet.add('Haloalkane (-X)');
    if (cBonds.some((b) => b.order === 2 && atomMap.get(getBondNeighbor(b, c.id))?.el === 'C')) funcSet.add('Alkene (C=C)');
    if (cBonds.some((b) => b.order === 3 && atomMap.get(getBondNeighbor(b, c.id))?.el === 'C')) funcSet.add('Alkyne (C≡C)');

    cMeta.set(c.id, { isAcid, isAldehyde, isKetone, ohCount, nh2Count, halogens });
  }

  // Determine principal functional group priority (COOH > CHO > CO > OH > NH2)
  let principalType: 'acid' | 'aldehyde' | 'ketone' | 'alcohol' | 'amine' | 'hydrocarbon' = 'hydrocarbon';
  if (carbons.some((c) => cMeta.get(c.id)!.isAcid)) principalType = 'acid';
  else if (carbons.some((c) => cMeta.get(c.id)!.isAldehyde)) principalType = 'aldehyde';
  else if (carbons.some((c) => cMeta.get(c.id)!.isKetone)) principalType = 'ketone';
  else if (carbons.some((c) => cMeta.get(c.id)!.ohCount > 0)) principalType = 'alcohol';
  else if (carbons.some((c) => cMeta.get(c.id)!.nh2Count > 0)) principalType = 'amine';

  // Cyclic check on C-only graph
  const cAdj = new Map<string, Array<{ nb: string; order: 1 | 2 | 3 }>>();
  for (const c of carbons) cAdj.set(c.id, []);
  for (const b of graph.bonds) {
    if (cAdj.has(b.a) && cAdj.has(b.b)) {
      cAdj.get(b.a)!.push({ nb: b.b, order: b.order });
      cAdj.get(b.b)!.push({ nb: b.a, order: b.order });
    }
  }

  const ring = findPrimaryRing({ atoms: carbons, bonds: graph.bonds });
  if (ring && ring.length === carbons.length) {
    // Check Benzene
    const dblBondsInRing = ring.filter((cid, i) => {
      const next = ring[(i + 1) % ring.length];
      return cAdj.get(cid)?.some((e) => e.nb === next && e.order === 2);
    }).length;
    const numbering: Record<string, number> = {};
    ring.forEach((id, i) => {
      numbering[id] = i + 1;
    });
    if (ring.length === 6 && dblBondsInRing === 3 && principalType === 'hydrocarbon' && funcSet.size <= 1) {
      return {
        iupacName: 'Benzene',
        altNames: ['Cyclohexa-1,3,5-triene'],
        chainNumbering: numbering,
        functionalClasses: ['Aromatic (Benzene Ring)'],
        carbonpyStr: 'C6H6 (Benzene)',
      };
    }
    const root = CARBONPY_PREFIXES[ring.length] || `${ring.length}c`;
    const suffix = dblBondsInRing === 0 ? 'ane' : dblBondsInRing === 1 ? 'ene' : `a-${dblBondsInRing === 2 ? 'di' : 'tri'}ene`;
    const name = `Cyclo${root}${suffix}`;
    return {
      iupacName: name,
      altNames: [],
      chainNumbering: numbering,
      functionalClasses: dblBondsInRing > 0 ? ['Cycloalkene'] : ['Cycloalkane'],
      carbonpyStr: `${name} (${ring.length}-ring)`,
    };
  }

  // Find Longest Carbon Chain (all simple paths in C-tree)
  let allPaths: string[][] = [];
  const dfsPaths = (cur: string, path: string[]) => {
    let extended = false;
    for (const edge of cAdj.get(cur) || []) {
      if (!path.includes(edge.nb)) {
        extended = true;
        dfsPaths(edge.nb, [...path, edge.nb]);
      }
    }
    if (!extended) allPaths.push(path);
  };
  for (const c of carbons) {
    if ((cAdj.get(c.id)?.length || 0) <= 1) dfsPaths(c.id, [c.id]);
  }
  if (allPaths.length === 0) allPaths = [[carbons[0].id]];

  const hasPrincipal = (cid: string) => {
    const m = cMeta.get(cid)!;
    if (principalType === 'acid') return m.isAcid;
    if (principalType === 'aldehyde') return m.isAldehyde;
    if (principalType === 'ketone') return m.isKetone;
    if (principalType === 'alcohol') return m.ohCount > 0;
    if (principalType === 'amine') return m.nh2Count > 0;
    return false;
  };

  // Score candidate chains: 1) contains principal group, 2) count of C=C / C~C bonds, 3) chain length
  const scoreChain = (p: string[]) => {
    const pCount = p.filter(hasPrincipal).length;
    let multiCount = 0;
    for (let i = 0; i < p.length - 1; i++) {
      const ord = cAdj.get(p[i])?.find((e) => e.nb === p[i + 1])?.order || 1;
      if (ord > 1) multiCount += 1;
    }
    return pCount * 10000 + multiCount * 200 + p.length;
  };
  allPaths.sort((a, b) => scoreChain(b) - scoreChain(a));
  const bestForward = allPaths[0];
  const bestReverse = [...bestForward].reverse();

  // Compare numbering directions using IUPAC Lowest Locant Rule (first point of difference)
  const evalDirection = (chain: string[]) => {
    const pLocs: number[] = [];
    const dblLocs: number[] = [];
    const trpLocs: number[] = [];
    const subLocs: number[] = [];
    const chainSet = new Set(chain);

    chain.forEach((cid, idx) => {
      const loc = idx + 1;
      if (hasPrincipal(cid)) pLocs.push(loc);
      const m = cMeta.get(cid)!;
      if (m.halogens.length > 0) subLocs.push(loc);
      if (principalType !== 'alcohol' && m.ohCount > 0) subLocs.push(loc);
      if (principalType !== 'amine' && m.nh2Count > 0) subLocs.push(loc);
      for (const edge of cAdj.get(cid) || []) {
        if (!chainSet.has(edge.nb)) subLocs.push(loc);
      }
      if (idx < chain.length - 1) {
        const ord = cAdj.get(cid)?.find((e) => e.nb === chain[idx + 1])?.order || 1;
        if (ord === 2) dblLocs.push(loc);
        if (ord === 3) trpLocs.push(loc);
      }
    });

    const multiAll = [...dblLocs, ...trpLocs].sort((a, b) => a - b);
    return { chain, pLocs, dblLocs, trpLocs, multiAll, subLocs };
  };

  const fEval = evalDirection(bestForward);
  const rEval = evalDirection(bestReverse);

  const cmpVec = (a: number[], b: number[]): number => {
    const len = Math.min(a.length, b.length);
    for (let i = 0; i < len; i++) {
      if (a[i] !== b[i]) return a[i] - b[i];
    }
    return a.length - b.length;
  };

  let chosen = fEval;
  const pCmp = cmpVec(fEval.pLocs, rEval.pLocs);
  if (pCmp > 0) chosen = rEval;
  else if (pCmp === 0) {
    const mCmp = cmpVec(fEval.multiAll, rEval.multiAll);
    if (mCmp > 0) chosen = rEval;
    else if (mCmp === 0) {
      // Exact carbonpy rule: double bond gets priority over triple bond on tie!
      const dCmp = cmpVec(fEval.dblLocs, rEval.dblLocs);
      if (dCmp > 0) chosen = rEval;
      else if (dCmp === 0 && cmpVec(fEval.subLocs, rEval.subLocs) > 0) chosen = rEval;
    }
  }

  const chain = chosen.chain;
  const chainSet = new Set(chain);
  const numbering: Record<string, number> = {};
  chain.forEach((id, i) => {
    numbering[id] = i + 1;
  });

  // Collect prefixes (alkyl branches + halogens + non-principal groups)
  const subGroups = new Map<string, number[]>();
  const addSub = (label: string, loc: number) => {
    const arr = subGroups.get(label) || [];
    arr.push(loc);
    subGroups.set(label, arr);
  };

  const countSubtreeCarbons = (rootId: string, parentId: string): number => {
    let n = 1;
    for (const e of cAdj.get(rootId) || []) {
      if (e.nb !== parentId && !chainSet.has(e.nb)) n += countSubtreeCarbons(e.nb, rootId);
    }
    return n;
  };

  chain.forEach((cid, idx) => {
    const loc = idx + 1;
    const m = cMeta.get(cid)!;
    m.halogens.forEach((h) => addSub(h, loc));
    if (principalType !== 'alcohol' && m.ohCount > 0) {
      for (let k = 0; k < m.ohCount; k++) addSub('hydroxy', loc);
    }
    if (principalType !== 'amine' && m.nh2Count > 0) {
      for (let k = 0; k < m.nh2Count; k++) addSub('amino', loc);
    }
    if (principalType !== 'ketone' && principalType !== 'acid' && principalType !== 'aldehyde' && m.isKetone) {
      addSub('oxo', loc);
    }
    for (const e of cAdj.get(cid) || []) {
      if (!chainSet.has(e.nb)) {
        const subLen = countSubtreeCarbons(e.nb, cid);
        const subPrefix = `${CARBONPY_PREFIXES[subLen] || `${subLen}c`}yl`;
        addSub(subPrefix, loc);
      }
    }
  });

  const prefixParts: string[] = [];
  for (const name of Array.from(subGroups.keys()).sort()) {
    const locs = subGroups.get(name)!.sort((a, b) => a - b);
    const mult = locs.length >= 2 ? CARBONPY_MULT[locs.length] || '' : '';
    prefixParts.push(`${locs.join(',')}-${mult}${name}`);
  }
  const prefixStr = prefixParts.join('-');

  // Root & Multiple Bonds Suffix (matching carbonpy exact grammar!)
  const root = CARBONPY_PREFIXES[chain.length] || `C${chain.length}`;
  const dblCount = chosen.dblLocs.length;
  const trpCount = chosen.trpLocs.length;

  let unsatStr = '';
  let needsExtraA = false;
  if (dblCount === 0 && trpCount === 0) {
    unsatStr = 'ane';
  } else {
    if (dblCount > 1 || trpCount > 1) needsExtraA = true;
    const dbPart =
      dblCount > 0
        ? `${chosen.dblLocs.join(',')}-${dblCount > 1 ? CARBONPY_MULT[dblCount] || '' : ''}${
            trpCount > 0 && principalType === 'hydrocarbon' ? 'en' : dblCount > 1 ? 'ene' : 'ene'
          }`
        : '';
    const tbPart =
      trpCount > 0
        ? `${chosen.trpLocs.join(',')}-${trpCount > 1 ? CARBONPY_MULT[trpCount] || '' : ''}yne`
        : '';
    if (dbPart && tbPart) {
      // Per IUPAC & carbonpy: drop trailing 'e' on en- before yne (e.g. But-1-en-3-yne, Octa-1,2,3-trien-5,7-diyne)
      const dbTrim = dbPart.replace(/ene$/, 'en');
      unsatStr = `${dbTrim}-${tbPart}`;
    } else {
      unsatStr = dbPart || tbPart;
    }
  }

  // Principal Functional Suffix
  let funcSuffix = '';
  if (principalType === 'acid') {
    funcSuffix = 'oic acid';
  } else if (principalType === 'aldehyde') {
    funcSuffix = 'al';
  } else if (principalType === 'ketone') {
    const locs = chosen.pLocs;
    funcSuffix = chain.length <= 3 && locs.length === 1 ? 'one' : `-${locs.join(',')}-${locs.length > 1 ? CARBONPY_MULT[locs.length] || '' : ''}one`;
  } else if (principalType === 'alcohol') {
    const locs = chosen.pLocs;
    funcSuffix = chain.length <= 2 && locs.length === 1 ? 'ol' : `-${locs.join(',')}-${locs.length > 1 ? CARBONPY_MULT[locs.length] || '' : ''}ol`;
  } else if (principalType === 'amine') {
    const locs = chosen.pLocs;
    funcSuffix = chain.length <= 2 && locs.length === 1 ? 'amine' : `-${locs.join(',')}-${locs.length > 1 ? CARBONPY_MULT[locs.length] || '' : ''}amine`;
  }

  let stem = `${root}${needsExtraA ? 'a' : ''}${unsatStr === 'ane' ? 'ane' : `-${unsatStr}`}`;
  if (funcSuffix) {
    // Elide trailing 'e' before vowel suffix ('ol', 'al', 'one', 'oic acid', 'amine') when immediately adjacent
    if (funcSuffix.startsWith('-')) {
      stem = `${stem.replace(/e$/, '')}${funcSuffix}`;
    } else {
      stem = `${stem.replace(/e$/, '')}${funcSuffix}`;
    }
  }

  const rawFull = prefixStr ? `${prefixStr}${stem}` : stem;
  const iupacName = rawFull.charAt(0).toUpperCase() + rawFull.slice(1);

  const altNames: string[] = [];
  if (chain.length === 2 && dblCount === 1 && trpCount === 0 && !prefixStr && !funcSuffix) altNames.push('Ethene');
  if (chain.length === 2 && trpCount === 1 && dblCount === 0 && !prefixStr && !funcSuffix) altNames.push('Ethyne');
  if (iupacName === 'Propanone') altNames.push('Acetone');
  if (iupacName === 'Ethanoic acid') altNames.push('Acetic acid');

  // Serialize to carbonpy condensed string along principal chain
  const carbonpyStr = serializeChainToCarbonPy(graph, chain, details, atomMap, cAdj);

  return {
    iupacName,
    altNames,
    chainNumbering: numbering,
    functionalClasses: funcSet.size > 0 ? Array.from(funcSet) : ['Alkane (Saturated)'],
    carbonpyStr,
  };
}

function serializeChainToCarbonPy(
  graph: ChemGraph,
  chain: string[],
  details: Record<string, AtomAnalysis>,
  atomMap: Map<string, GraphAtom>,
  cAdj: Map<string, Array<{ nb: string; order: 1 | 2 | 3 }>>
): string {
  const chainSet = new Set(chain);
  const segs: string[] = [];

  for (let i = 0; i < chain.length; i++) {
    const cid = chain[i];
    const det = details[cid];
    const hCount = det ? det.implicitH + det.explicitH : 0;
    let tok = hCount === 0 ? 'C' : hCount === 1 ? 'CH' : `CH${hCount}`;

    // Inspect non-chain attachments
    const extras: string[] = [];
    const cBonds = getAtomBonds(graph, cid);
    const hasDblO = cBonds.some((b) => b.order === 2 && atomMap.get(getBondNeighbor(b, cid))?.el === 'O');
    const singleOH = cBonds.some((b) => b.order === 1 && atomMap.get(getBondNeighbor(b, cid))?.el === 'O');

    if (hasDblO && singleOH) {
      tok = 'COOH';
    } else if (hasDblO && hCount === 1 && i === chain.length - 1) {
      tok = 'CHO';
    } else if (hasDblO) {
      tok = 'CO';
    } else {
      for (const b of cBonds) {
        const nb = atomMap.get(getBondNeighbor(b, cid));
        if (!nb || nb.el === 'H' || chainSet.has(nb.id)) continue;
        if (nb.el === 'O') extras.push('OH');
        else if (nb.el === 'N') extras.push('NH2');
        else if (nb.el === 'C') {
          const bDet = details[nb.id];
          const bh = bDet ? bDet.implicitH + bDet.explicitH : 3;
          extras.push(bh === 0 ? 'C' : bh === 1 ? 'CH' : `CH${bh}`);
        } else {
          extras.push(nb.el);
        }
      }
    }

    if (extras.length > 0) {
      tok += extras.map((e) => `(${e})`).join('');
    }
    segs.push(tok);

    if (i < chain.length - 1) {
      const ord = cAdj.get(cid)?.find((e) => e.nb === chain[i + 1])?.order || 1;
      segs.push(ord === 1 ? '-' : ord === 2 ? '=' : '~');
    }
  }
  return segs.join('');
}

// =========================================================================
// AUTOMATIC 2D GRAPH -> 3D VSEPR CONFORMER GENERATOR (For Molecule3DViewer)
// =========================================================================
export function graphToMolecule3D(graph: ChemGraph, analysis: CompoundAnalysis): Molecule3DDef {
  const atoms3D: Atom3D[] = [];
  const bonds3D: Bond3D[] = [];
  const lonePairDirs: Array<{ atomIdx: number; dir: [number, number, number] }> = [];
  const atomMap = new Map(graph.atoms.map((a) => [a.id, a]));
  const heavy = graph.atoms.filter((a) => a.el !== 'H');
  const idxMap = new Map<string, number>();

  if (heavy.length === 0) {
    return {
      id: 'custom-empty',
      formula: '—',
      name: 'Empty',
      hybridisation: '—',
      geometry: 'Empty',
      bondAngle: '—',
      dipoleDebye: 0,
      bp: 0,
      lp: 0,
      atoms: [{ el: 'C', pos: [0, 0, 0] }],
      bonds: [],
    };
  }

  // Check if Benzene or ring exists -> place ring cleanly in 3D first (with chair pucker for sp3 6-ring)
  const posMap = new Map<string, [number, number, number]>();
  const ring = findPrimaryRing(graph);
  const visited = new Set<string>();

  if (ring && ring.length >= 3) {
    const rLen = ring.length;
    const rad = 1.38 * (rLen / 6);
    const hasSp3 = ring.some((id) => analysis.atomDetails[id]?.hybridization === 'sp³');
    ring.forEach((id, i) => {
      const th = (i * 2 * Math.PI) / rLen;
      const zPucker = hasSp3 && rLen >= 4 ? (i % 2 === 0 ? 0.24 : -0.24) : 0;
      posMap.set(id, [Math.cos(th) * rad, Math.sin(th) * rad, zPucker]);
      visited.add(id);
    });
  }

  // Recursive 3D placement with VSEPR bond vectors
  const placeNeighbors = (curId: string, curPos: [number, number, number], inVec: [number, number, number]) => {
    const curAtom = atomMap.get(curId)!;
    const det = analysis.atomDetails[curId];
    const bList = getAtomBonds(graph, curId);
    const hyb = det?.hybridization || 'sp³';

    const unplacedHeavy = bList
      .map((b) => ({ order: b.order, nb: getBondNeighbor(b, curId) }))
      .filter((x) => !visited.has(x.nb) && atomMap.get(x.nb)?.el !== 'H');

    const totalSlots = hyb === 'sp' ? 2 : hyb === 'sp²' ? 3 : 4;
    const dirList = computeVseprChildDirs(inVec, posMap.size <= 1, totalSlots, hyb);
    let slotIdx = 0;

    for (const child of unplacedHeavy) {
      visited.add(child.nb);
      const dir = dirList[slotIdx % dirList.length];
      slotIdx += 1;
      const bondDist = child.order === 3 ? 1.18 : child.order === 2 ? 1.32 : 1.48;
      const np: [number, number, number] = [
        curPos[0] + dir[0] * bondDist,
        curPos[1] + dir[1] * bondDist,
        curPos[2] + dir[2] * bondDist,
      ];
      posMap.set(child.nb, np);
      placeNeighbors(child.nb, np, dir);
    }

    // Add implicit & explicit H atoms cleanly on remaining slots
    const expHs = bList
      .map((b) => getBondNeighbor(b, curId))
      .filter((nid) => atomMap.get(nid)?.el === 'H' && !visited.has(nid));

    // Defer H attachment until idxMap is populated -> store temporary H dirs
    if (!pendingHMap.has(curId)) pendingHMap.set(curId, []);
    const impCount = det?.implicitH || 0;
    const neededHs = expHs.length + impCount;
    for (let k = 0; k < neededHs; k++) {
      const dir = dirList[(slotIdx + k) % dirList.length];
      pendingHMap.get(curId)!.push(dir);
    }

    // Add lone pair lobes on O or N
    if (curAtom.el === 'O' || curAtom.el === 'N') {
      const lpNeed = curAtom.el === 'O' ? 2 : 1;
      for (let k = 0; k < lpNeed; k++) {
        const dir = dirList[(slotIdx + neededHs + k) % dirList.length];
        pendingLpMap.set(curId, [...(pendingLpMap.get(curId) || []), dir]);
      }
    }
  };

  const pendingHMap = new Map<string, Array<[number, number, number]>>();
  const pendingLpMap = new Map<string, Array<[number, number, number]>>();

  const root = ring?.[0] ? atomMap.get(ring[0])! : heavy[0];
  if (!posMap.has(root.id)) {
    posMap.set(root.id, [0, 0, 0]);
    visited.add(root.id);
  }

  if (ring) {
    ring.forEach((id) => {
      const p = posMap.get(id)!;
      const len = Math.hypot(p[0], p[1]) || 1;
      placeNeighbors(id, p, [-p[0] / len, -p[1] / len, 0]);
    });
  } else {
    placeNeighbors(root.id, posMap.get(root.id)!, [-1, 0, 0]);
  }

  // Fallback for disconnected heavy nodes
  for (const h of heavy) {
    if (!posMap.has(h.id)) {
      posMap.set(h.id, [2.2, 0, 0]);
      visited.add(h.id);
      placeNeighbors(h.id, [2.2, 0, 0], [-1, 0, 0]);
    }
  }

  // Center coordinates around centroid
  const allHeavyCoords = Array.from(posMap.values());
  const cx = allHeavyCoords.reduce((s, p) => s + p[0], 0) / allHeavyCoords.length;
  const cy = allHeavyCoords.reduce((s, p) => s + p[1], 0) / allHeavyCoords.length;
  const cz = allHeavyCoords.reduce((s, p) => s + p[2], 0) / allHeavyCoords.length;

  for (const h of heavy) {
    const p = posMap.get(h.id) || [0, 0, 0];
    idxMap.set(h.id, atoms3D.length);
    atoms3D.push({ el: h.el, pos: [p[0] - cx, p[1] - cy, p[2] - cz] });
  }

  for (const b of graph.bonds) {
    const ia = idxMap.get(b.a);
    const ib = idxMap.get(b.b);
    if (ia !== undefined && ib !== undefined) {
      bonds3D.push({ a: ia, b: ib, order: b.order });
    }
  }

  // Materialize H atoms and Lone Pairs
  for (const h of heavy) {
    const pIdx = idxMap.get(h.id)!;
    const hp = atoms3D[pIdx].pos;
    for (const dir of pendingHMap.get(h.id) || []) {
      const hi = atoms3D.length;
      atoms3D.push({ el: 'H', pos: [hp[0] + dir[0] * 1.02, hp[1] + dir[1] * 1.02, hp[2] + dir[2] * 1.02] });
      bonds3D.push({ a: pIdx, b: hi, order: 1 });
    }
    for (const dir of pendingLpMap.get(h.id) || []) {
      lonePairDirs.push({ atomIdx: pIdx, dir });
    }
  }

  const hasPolar = heavy.some((a) => a.el === 'O' || a.el === 'N' || a.el === 'Cl' || a.el === 'Br' || a.el === 'F');
  return {
    id: `custom-${analysis.molecularFormula}`,
    formula: analysis.molecularFormula,
    name: analysis.iupacName,
    hybridisation: analysis.hybridSummary,
    geometry: analysis.chiralAtomIds.length > 0 ? '3D Chiral Stereocenter' : analysis.needs3D ? '3D Tetrahedral / Conformer' : 'Planar / Linear',
    bondAngle: analysis.atomDetails[heavy[0].id]?.bondAngle || '109.5°',
    dipoleDebye: hasPolar ? 1.7 : 0,
    dipoleVec: hasPolar ? [0.8, 1.1, 0] : undefined,
    bp: 4,
    lp: lonePairDirs.length,
    lonePairDirs,
    atoms: atoms3D,
    bonds: bonds3D,
  };
}

function computeVseprChildDirs(
  inVec: [number, number, number],
  isRoot: boolean,
  totalSlots: number,
  hyb: 'sp³' | 'sp²' | 'sp' | '—'
): Array<[number, number, number]> {
  const norm = (v: [number, number, number]): [number, number, number] => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const back = norm([-inVec[0], -inVec[1], -inVec[2]]);
  const fwd = norm(inVec);

  if (isRoot) {
    if (hyb === 'sp') return [[1, 0, 0], [-1, 0, 0]];
    if (hyb === 'sp²') return [[1, 0, 0], [-0.5, 0.866, 0], [-0.5, -0.866, 0]];
    const d = 1 / Math.sqrt(3);
    return [[d, d, d], [d, -d, -d], [-d, d, -d], [-d, -d, d]];
  }

  // Orthonormal frame around fwd axis
  const upRef: [number, number, number] = Math.abs(fwd[1]) < 0.85 ? [0, 1, 0] : [0, 0, 1];
  const u = norm([
    fwd[1] * upRef[2] - fwd[2] * upRef[1],
    fwd[2] * upRef[0] - fwd[0] * upRef[2],
    fwd[0] * upRef[1] - fwd[1] * upRef[0],
  ]);
  const v = norm([
    fwd[1] * u[2] - fwd[2] * u[1],
    fwd[2] * u[0] - fwd[0] * u[2],
    fwd[0] * u[1] - fwd[1] * u[0],
  ]);

  if (totalSlots === 2 || hyb === 'sp') {
    return [fwd, back];
  }
  if (totalSlots === 3 || hyb === 'sp²') {
    const cos60 = 0.5;
    const sin60 = Math.sqrt(3) / 2;
    return [
      norm([fwd[0] * cos60 + u[0] * sin60, fwd[1] * cos60 + u[1] * sin60, fwd[2] * cos60 + u[2] * sin60]),
      norm([fwd[0] * cos60 - u[0] * sin60, fwd[1] * cos60 - u[1] * sin60, fwd[2] * cos60 - u[2] * sin60]),
    ];
  }

  // Tetrahedral ~109.5 deg cone around forward axis (cos(70.5) = 1/3)
  const c = 1 / 3;
  const s = Math.sqrt(8 / 9);
  return [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((phi) =>
    norm([
      fwd[0] * c + s * (Math.cos(phi) * u[0] + Math.sin(phi) * v[0]),
      fwd[1] * c + s * (Math.cos(phi) * u[1] + Math.sin(phi) * v[1]),
      fwd[2] * c + s * (Math.cos(phi) * u[2] + Math.sin(phi) * v[2]),
    ])
  );
}

// =========================================================================
// PRESET CARBON COMPOUNDS & GUIDED BUILD CHALLENGES
// =========================================================================
export function buildPresetGraph(presetId: string): ChemGraph {
  if (presetId === 'methane') return parseCarbonPyString('CH4').graph!;
  if (presetId === 'ethane') return parseCarbonPyString('CH3-CH3').graph!;
  if (presetId === 'ethene') return parseCarbonPyString('CH2=CH2').graph!;
  if (presetId === 'ethyne') return parseCarbonPyString('CH~CH').graph!;
  if (presetId === 'but2yne') return parseCarbonPyString('CH3-C~C-CH3').graph!;
  if (presetId === 'but1en3yne') return parseCarbonPyString('CH~C-CH=CH2').graph!;
  if (presetId === 'hexatriene') return parseCarbonPyString('CH2=CH-CH=CH-CH=CH2').graph!;
  if (presetId === 'octatrienediyne') return parseCarbonPyString('CH~C-C~C-CH=C=C=CH2').graph!;
  if (presetId === 'isobutane') return parseCarbonPyString('CH3-CH(CH3)-CH3').graph!;
  if (presetId === 'ethanol') return parseCarbonPyString('CH3-CH2-OH').graph!;
  if (presetId === 'acetone') return parseCarbonPyString('CH3-CO-CH3').graph!;
  if (presetId === 'acetic') return parseCarbonPyString('CH3-COOH').graph!;
  if (presetId === 'lactic') return parseCarbonPyString('CH3-CH(OH)-COOH').graph!;
  if (presetId === 'chlorobutane') return parseCarbonPyString('CH3-CH(Cl)-CH2-CH3').graph!;

  if (presetId === 'benzene' || presetId === 'cyclohexane') {
    const isBenz = presetId === 'benzene';
    const ids = Array.from({ length: 6 }, () => nextGraphId('c'));
    const atoms: GraphAtom[] = ids.map((id) => ({ id, el: 'C', x: 200, y: 150 }));
    const bonds: GraphBond[] = ids.map((id, i) => ({
      id: nextGraphId('b'),
      a: id,
      b: ids[(i + 1) % 6],
      order: isBenz && i % 2 === 0 ? 2 : 1,
    }));
    return autoLayoutGraph2D({ atoms, bonds });
  }

  return parseCarbonPyString('CH3-CH3').graph!;
}

export interface BuilderChallenge {
  id: string;
  title: string;
  prompt: string;
  hint: string;
  targetFormula: string;
  targetNameMatch: string[];
  requireChiral?: boolean;
}

export const BUILDER_CHALLENGES: BuilderChallenge[] = [
  {
    id: 'ch-ethene',
    title: 'Build Ethene (C₂H₄)',
    prompt: 'Start from C, bond a second Carbon, and click the bond to upgrade it to a C=C double bond.',
    hint: '2 carbons connected by a double bond (=). Formula C₂H₄.',
    targetFormula: 'C₂H₄',
    targetNameMatch: ['eth-1-ene', 'ethene'],
  },
  {
    id: 'ch-but1en3yne',
    title: 'carbonpy Classic: But-1-en-3-yne',
    prompt: 'Build a 4-carbon chain with 1 double bond at C1 and 1 triple bond at C3 (CH₂=CH—C≡CH).',
    hint: 'Double bond (=) takes lowest locant 1 over triple bond (~) at tie!',
    targetFormula: 'C₄H₄',
    targetNameMatch: ['but-1-en-3-yne'],
  },
  {
    id: 'ch-isobutane',
    title: 'Branched Alkane: 2-Methylpropane',
    prompt: 'Attach 3 Carbons around a central Carbon to form a branched C₄H₁₀ isomer.',
    hint: 'Type CH3-CH(CH3)-CH3 or sprout a branch C off the middle carbon of propane.',
    targetFormula: 'C₄H₁₀',
    targetNameMatch: ['2-methylpropane'],
  },
  {
    id: 'ch-ethanol',
    title: 'Functional Group: Ethanol',
    prompt: 'Build a 2-carbon chain and attach an Oxygen (-OH) tool to form Ethanol (C₂H₅OH).',
    hint: 'C—C—OH (or CH3-CH2-OH). Notice how 3D View reveals the bent -OH lone pairs!',
    targetFormula: 'C₂H₆O',
    targetNameMatch: ['ethanol', 'ethan-1-ol'],
  },
  {
    id: 'ch-chiral',
    title: '3D Stereocenter: Chiral Carbon',
    prompt: 'Create any saturated sp³ Carbon bonded to 4 DIFFERENT groups (e.g. CH₃—CH(Cl)—CH₂—CH₃ or Lactic Acid).',
    hint: 'Attach H, CH₃, C₂H₅, and Cl (or OH) to one central C so all 4 bonds differ — triggering 3D Chiral alert!',
    targetFormula: '',
    targetNameMatch: [],
    requireChiral: true,
  },
  {
    id: 'ch-octa',
    title: 'carbonpy Stress Test: Octa-1,2,3-trien-5,7-diyne',
    prompt: 'Construct harshil21/carbonpy’s iconic 8-carbon polyyne-cumulene chain (C₈H₄)!',
    hint: '8 carbons: CH~C-C~C-CH=C=C=CH2',
    targetFormula: 'C₈H₄',
    targetNameMatch: ['octa-1,2,3-trien-5,7-diyne'],
  },
];
