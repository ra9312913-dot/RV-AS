import * as THREE from 'three';
import { ORGANS, type BodySystemId } from '../data/anatomyData';
import { createAnatomyTextureSet, type AnatomyTextureSet } from './proceduralTextures';

export interface BuiltAnatomyModel {
  group: THREE.Group;
  organGroups: Record<string, THREE.Group>;
  systemGroups: Record<BodySystemId, THREE.Group>;
  stageGroup: THREE.Group;
  organMeshes: Record<string, THREE.Mesh[]>;
  allPickMeshes: THREE.Mesh[];
  anchors: Record<string, THREE.Vector3>;
  center: THREE.Vector3;
  radius: number;
  updatePhysiology: (timeSec: number, bpm: number) => void;
  setExplode: (amount: number) => void;
  setXRay: (enabled: boolean) => void;
  setTheme: (theme: 'dark' | 'light') => void;
  setSystemVisibility: (vis: Record<BodySystemId, boolean>) => void;
  setHiddenOrgans: (hiddenIds: Set<string>) => void;
  setIsolateOrgan: (organId: string | null) => void;
  setSelectedOrgan: (organId: string | null) => void;
  setHoveredOrgan: (organId: string | null) => void;
  setClipPlane: (plane: THREE.Plane | null) => void;
  dispose: () => void;
}

const ACCENT_ORANGE = new THREE.Color('#ff6b1a');

function buildVariableRadiusTube(
  points: Array<[number, number, number]>,
  rxAt: (t: number) => number,
  ryAt: (t: number) => number = rxAt,
  tubularSeg = 26,
  radialSeg = 14,
  capEnds = true
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const frames = curve.computeFrenetFrames(tubularSeg, false);

  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();

  for (let i = 0; i <= tubularSeg; i++) {
    const t = i / tubularSeg;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);
    const rx = Math.max(0.0005, rxAt(t));
    const ry = Math.max(0.0005, ryAt(t));

    for (let j = 0; j <= radialSeg; j++) {
      const v = j / radialSeg;
      const theta = v * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = Math.cos(theta);

      verts.push(
        P.x + cos * rx * N.x + sin * ry * B.x,
        P.y + cos * rx * N.y + sin * ry * B.y,
        P.z + cos * rx * N.z + sin * ry * B.z
      );
      uvs.push(t, v);
    }
  }

  const stride = radialSeg + 1;
  for (let i = 0; i < tubularSeg; i++) {
    for (let j = 0; j < radialSeg; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  if (capEnds) {
    curve.getPointAt(0, P);
    const startCenterIdx = verts.length / 3;
    verts.push(P.x, P.y, P.z);
    uvs.push(0, 0.5);
    for (let j = 0; j < radialSeg; j++) {
      indices.push(startCenterIdx, j + 1, j);
    }

    curve.getPointAt(1, P);
    const endCenterIdx = verts.length / 3;
    verts.push(P.x, P.y, P.z);
    uvs.push(1, 0.5);
    const lastRing = tubularSeg * stride;
    for (let j = 0; j < radialSeg; j++) {
      indices.push(endCenterIdx, lastRing + j, lastRing + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildKidneyGeometry(side: -1 | 1): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.036, 22, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);

    y *= 1.38;
    const pz = z * 0.58;
    const medialDir = -side;
    const isMedial = x * medialDir > 0;
    const midBand = Math.exp(-Math.pow(y / 0.025, 2));
    if (isMedial) {
      x -= medialDir * midBand * 0.014;
    } else {
      x += side * midBand * 0.004;
    }
    x *= 0.78;
    pos.setXYZ(i, x, y, pz);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildLungBodyGeometry(side: 'right' | 'left'): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.094, 24, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const apexT = (y + 0.094) / 0.188;
    const widthCurve = 0.56 + Math.sin(Math.min(1, apexT) * Math.PI * 0.85) * 0.52;
    x *= widthCurve * (side === 'right' ? 0.84 : 0.78);
    y *= 1.54;
    z *= 0.92 * (0.72 + (1 - apexT) * 0.35);

    if (y < -0.095) {
      y = -0.095 + (y + 0.095) * 0.25;
      y += Math.max(0, 0.018 - (x * x + z * z) * 1.4);
    }

    if (side === 'right' && x > 0.015) {
      x = 0.015 + (x - 0.015) * 0.38;
    }
    if (side === 'left' && x < -0.012) {
      x = -0.012 + (x + 0.012) * 0.36;
      if (y < 0.01 && y > -0.1 && z > -0.01) {
        x += 0.026 * Math.exp(-Math.pow((y + 0.045) / 0.05, 2));
      }
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildHumanAnatomyModel(maxAnisotropy = 4, lowMem = false): BuiltAnatomyModel {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const texSet: AnatomyTextureSet = createAnatomyTextureSet(maxAnisotropy, lowMem);
  disposables.push(texSet);

  const root = new THREE.Group();
  root.name = 'human_anatomy_root';

  const systemGroups: Record<BodySystemId, THREE.Group> = {
    integumentary: new THREE.Group(),
    skeletal: new THREE.Group(),
    articular: new THREE.Group(),
    muscular: new THREE.Group(),
    cardiovascular: new THREE.Group(),
    respiratory: new THREE.Group(),
    nervous: new THREE.Group(),
    digestive: new THREE.Group(),
    urinary: new THREE.Group(),
    endocrine: new THREE.Group(),
    lymphatic: new THREE.Group(),
  };

  Object.entries(systemGroups).forEach(([id, grp]) => {
    grp.name = `system_${id}`;
    root.add(grp);
  });

  const stageGroup = new THREE.Group();
  stageGroup.name = 'specimen_stage_plinth';
  root.add(stageGroup);

  const organGroups: Record<string, THREE.Group> = {};
  const organMeshes: Record<string, THREE.Mesh[]> = {};
  const organMaterials: Record<string, THREE.MeshStandardMaterial[]> = {};
  const baseMatState = new WeakMap<
    THREE.MeshStandardMaterial,
    {
      color: THREE.Color;
      opacity: number;
      transparent: boolean;
      roughness: number;
      metalness: number;
      emissive: THREE.Color;
      emissiveIntensity: number;
      depthWrite: boolean;
    }
  >();

  const allPickMeshes: THREE.Mesh[] = [];
  const anchors: Record<string, THREE.Vector3> = {};

  function getOrCreateOrganGroup(organId: string, systemId: BodySystemId): THREE.Group {
    if (!organGroups[organId]) {
      const g = new THREE.Group();
      g.name = `organ_${organId}`;
      g.userData.organId = organId;
      g.userData.systemId = systemId;
      systemGroups[systemId].add(g);
      organGroups[organId] = g;
      organMeshes[organId] = [];
      organMaterials[organId] = [];
    }
    return organGroups[organId];
  }

  function createOrganMaterial(
    colorHex: string,
    opts: {
      roughness?: number;
      metalness?: number;
      clearcoat?: number;
      clearcoatRoughness?: number;
      sheen?: number;
      sheenColor?: string;
      opacity?: number;
      map?: THREE.Texture | null;
      bumpMap?: THREE.Texture | null;
      bumpScale?: number;
      fresnelShell?: boolean;
    } = {}
  ): THREE.MeshStandardMaterial {
    const opacity = opts.opacity ?? 1.0;
    const baseCfg = {
      color: new THREE.Color(colorHex),
      map: opts.map ?? null,
      roughness: lowMem ? Math.max(0.22, (opts.roughness ?? 0.5) - (opts.clearcoat ?? 0.2) * 0.16) : (opts.roughness ?? 0.5),
      metalness: opts.metalness ?? 0.02,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 0.99,
      bumpMap: lowMem ? null : (opts.bumpMap ?? null),
      bumpScale: !lowMem && opts.bumpMap ? opts.bumpScale ?? 0.01 : 0,
    };
    const mat = trackMat(
      lowMem
        ? new THREE.MeshStandardMaterial(baseCfg)
        : new THREE.MeshPhysicalMaterial({
            ...baseCfg,
            clearcoat: opts.clearcoat ?? 0.22,
            clearcoatRoughness: opts.clearcoatRoughness ?? 0.34,
            sheen: opts.sheen ?? 0.16,
            sheenRoughness: 0.65,
            sheenColor: new THREE.Color(opts.sheenColor ?? '#ffeae3'),
          })
    );
    if (opts.fresnelShell) {
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `
          float fres = pow(clamp(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.0);
          gl_FragColor.a *= (0.42 + fres * 1.45);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.88, 0.93, 0.98), fres * 0.32);
          #include <dithering_fragment>
          `
        );
      };
    }
    baseMatState.set(mat, {
      color: mat.color.clone(),
      opacity: mat.opacity,
      transparent: mat.transparent,
      roughness: mat.roughness,
      metalness: mat.metalness,
      emissive: mat.emissive.clone(),
      emissiveIntensity: mat.emissiveIntensity,
      depthWrite: mat.depthWrite,
    });
    return mat;
  }

  function addPart(
    organId: string,
    systemId: BodySystemId,
    geometry: THREE.BufferGeometry,
    material: THREE.MeshStandardMaterial,
    pos: [number, number, number] = [0, 0, 0],
    rot: [number, number, number] = [0, 0, 0],
    scale: [number, number, number] = [1, 1, 1],
    opts: { noPick?: boolean; renderOrder?: number; noShadow?: boolean } = {}
  ): THREE.Mesh {
    trackGeo(geometry);
    const grp = getOrCreateOrganGroup(organId, systemId);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.scale.set(scale[0], scale[1], scale[2]);
    if (!opts.noShadow) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    if (opts.renderOrder !== undefined) mesh.renderOrder = opts.renderOrder;
    mesh.userData.organId = organId;
    mesh.userData.systemId = systemId;
    grp.add(mesh);
    organMeshes[organId].push(mesh);
    if (!organMaterials[organId].includes(material)) {
      organMaterials[organId].push(material);
    }
    if (opts.noPick) {
      mesh.raycast = () => {};
    } else {
      allPickMeshes.push(mesh);
    }
    return mesh;
  }

  function tube(
    points: Array<[number, number, number]>,
    radius: number,
    radialSeg = 10,
    tubularSeg = 20
  ): THREE.TubeGeometry {
    const rSeg = lowMem ? Math.max(5, Math.round(radialSeg * 0.7)) : radialSeg;
    const tSeg = lowMem ? Math.max(6, Math.round(tubularSeg * 0.72)) : tubularSeg;
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    return trackGeo(new THREE.TubeGeometry(curve, tSeg, radius, rSeg, false));
  }

  // Convenience material factories per organ so isolating/highlighting never leaks across organs
  const makeBoneMat = () =>
    createOrganMaterial('#ffffff', {
      map: texSet.boneAlbedo,
      bumpMap: texSet.boneBump,
      bumpScale: 0.005,
      roughness: 0.72,
      metalness: 0.01,
      clearcoat: 0.05,
    });
  const makeCartMat = () =>
    createOrganMaterial('#b6c6d8', { roughness: 0.34, clearcoat: 0.48 });
  const makeMuscleMat = () =>
    createOrganMaterial('#ffffff', {
      map: texSet.muscleAlbedo,
      bumpMap: texSet.muscleBump,
      bumpScale: 0.007,
      roughness: 0.55,
      metalness: 0.02,
      clearcoat: 0.14,
    });

  // ── 0. SPECIMEN STAGE PLINTH (Supports Light & Dark Theme Swapping) ────────
  const plinthY = -0.96;
  const plinthMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: texSet.stageRingDarkAlbedo,
      transparent: true,
      depthWrite: false,
    })
  );
  const plinthMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.95, 0.95)), plinthMat);
  plinthMesh.rotation.x = -Math.PI / 2;
  plinthMesh.position.y = plinthY + 0.003;
  plinthMesh.raycast = () => {};
  stageGroup.add(plinthMesh);

  const plinthBaseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1b2230',
      roughness: 0.7,
      metalness: 0.12,
    })
  );
  const plinthBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.39, 0.42, 0.018, 48)),
    plinthBaseMat
  );
  plinthBase.position.y = plinthY - 0.01;
  plinthBase.receiveShadow = true;
  plinthBase.raycast = () => {};
  stageGroup.add(plinthBase);

  // ── 1. INTEGUMENTARY / CUTANEOUS SURFACE ENVELOPE ────────────────────────
  const matSkinEnvelope = createOrganMaterial('#8ca6c2', {
    roughness: 0.25,
    metalness: 0.04,
    clearcoat: 0.6,
    opacity: 0.16,
    fresnelShell: true,
  });
  const addSkinPart = (
    geo: THREE.BufferGeometry,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    scl: [number, number, number] = [1, 1, 1]
  ) =>
    addPart('skin_envelope', 'integumentary', geo, matSkinEnvelope, pos, rot, scl, {
      noShadow: true,
      renderOrder: 4,
    });

  addSkinPart(new THREE.SphereGeometry(0.116, 24, 18), [0, 0.725, 0.008], [0, 0, 0], [0.87, 1.13, 0.96]);
  addSkinPart(new THREE.CylinderGeometry(0.054, 0.066, 0.13, 18), [0, 0.56, 0]);
  const torsoPts = [
    new THREE.Vector2(0.01, -0.34),
    new THREE.Vector2(0.168, -0.31),
    new THREE.Vector2(0.156, -0.15),
    new THREE.Vector2(0.142, 0.02),
    new THREE.Vector2(0.178, 0.22),
    new THREE.Vector2(0.212, 0.41),
    new THREE.Vector2(0.162, 0.5),
    new THREE.Vector2(0.068, 0.525),
  ];
  addSkinPart(new THREE.LatheGeometry(torsoPts, 28), [0, 0, 0], [0, 0, 0], [1.08, 1.0, 0.68]);
  for (const side of [-1, 1]) {
    addSkinPart(new THREE.CapsuleGeometry(0.05, 0.26, 8, 14), [side * 0.246, 0.275, -0.008], [0.04, 0, side * -0.14]);
    addSkinPart(new THREE.CapsuleGeometry(0.039, 0.24, 8, 12), [side * 0.28, -0.015, 0.022], [-0.14, 0, side * -0.06]);
    addSkinPart(new THREE.SphereGeometry(0.035, 10, 10), [side * 0.292, -0.18, 0.046], [0, 0, side * -0.06], [0.65, 1.45, 0.52]);
    addSkinPart(new THREE.CapsuleGeometry(0.072, 0.36, 8, 14), [side * 0.106, -0.49, 0], [0, 0, side * 0.03], [0.95, 1, 1.0]);
    addSkinPart(new THREE.CapsuleGeometry(0.052, 0.3, 8, 12), [side * 0.112, -0.78, -0.008], [0, 0, side * 0.01], [0.92, 1, 0.96]);
    addSkinPart(new THREE.BoxGeometry(0.075, 0.04, 0.14), [side * 0.115, -0.94, 0.028]);
  }
  anchors['skin_envelope'] = new THREE.Vector3(-0.22, 0.22, 0.09);

  // ── 2. NERVOUS SYSTEM ─────────────────────────────────────────────────────
  const matCerebrum = createOrganMaterial('#ffffff', {
    map: texSet.brainAlbedo,
    bumpMap: texSet.brainBump,
    bumpScale: 0.015,
    roughness: 0.44,
    clearcoat: 0.32,
  });
  addPart('cerebrum', 'nervous', new THREE.SphereGeometry(0.079, 26, 20), matCerebrum, [-0.034, 0.755, 0.005], [0, 0, 0.06], [0.76, 0.88, 1.07]);
  addPart('cerebrum', 'nervous', new THREE.SphereGeometry(0.079, 26, 20), matCerebrum, [0.034, 0.755, 0.005], [0, 0, -0.06], [0.76, 0.88, 1.07]);
  addPart('cerebrum', 'nervous', new THREE.BoxGeometry(0.026, 0.018, 0.064), createOrganMaterial('#efe4cd', { roughness: 0.5 }), [0, 0.745, 0.005]);
  anchors['cerebrum'] = new THREE.Vector3(0, 0.79, 0.06);

  const matCerebellum = createOrganMaterial('#ffffff', {
    map: texSet.cerebellumAlbedo,
    roughness: 0.48,
    clearcoat: 0.22,
  });
  addPart('cerebellum', 'nervous', new THREE.SphereGeometry(0.037, 18, 14), matCerebellum, [-0.026, 0.675, -0.045], [0, 0, 0], [0.92, 0.74, 0.82]);
  addPart('cerebellum', 'nervous', new THREE.SphereGeometry(0.037, 18, 14), matCerebellum, [0.026, 0.675, -0.045], [0, 0, 0], [0.92, 0.74, 0.82]);
  addPart('cerebellum', 'nervous', new THREE.CylinderGeometry(0.015, 0.011, 0.09, 12), createOrganMaterial('#ebd5aa', { roughness: 0.46 }), [0, 0.642, -0.02], [-0.15, 0, 0]);
  anchors['cerebellum'] = new THREE.Vector3(0, 0.66, -0.06);

  const matCord = createOrganMaterial('#f0ca54', { roughness: 0.38, clearcoat: 0.25 });
  addPart(
    'spinal_cord',
    'nervous',
    buildVariableRadiusTube(
      [[0, 0.61, -0.035], [0, 0.42, -0.055], [0, 0.22, -0.062], [0, 0.0, -0.048], [0, -0.17, -0.052]],
      (t) => 0.0105 - t * 0.0028,
      undefined,
      24,
      9
    ),
    matCord
  );
  // Cauda equina filaments
  for (let c = -2; c <= 2; c++) {
    addPart('spinal_cord', 'nervous', tube([[c * 0.0025, -0.165, -0.052], [c * 0.005, -0.24, -0.048]], 0.0022, 5, 6), matCord);
  }
  anchors['spinal_cord'] = new THREE.Vector3(0, 0.24, -0.06);

  const matPeriph = createOrganMaterial('#ebd06b', { roughness: 0.4, clearcoat: 0.2 });
  for (const side of [-1, 1]) {
    // Brachial plexus -> median/ulnar trunks
    addPart('peripheral_nerves', 'nervous', tube([[side * 0.014, 0.49, -0.045], [side * 0.14, 0.45, -0.02], [side * 0.24, 0.3, -0.01], [side * 0.275, 0.02, 0.025], [side * 0.29, -0.15, 0.044]], 0.0044, 7, 18), matPeriph);
    addPart('peripheral_nerves', 'nervous', tube([[side * 0.23, 0.33, -0.012], [side * 0.26, 0.16, 0.012], [side * 0.282, -0.02, 0.015]], 0.0032, 6, 12), matPeriph);
    // Sciatic & Femoral nerve trunks
    addPart('peripheral_nerves', 'nervous', tube([[side * 0.02, -0.17, -0.05], [side * 0.088, -0.29, -0.032], [side * 0.11, -0.52, -0.018], [side * 0.114, -0.82, -0.01]], 0.0052, 7, 18), matPeriph);
    addPart('peripheral_nerves', 'nervous', tube([[side * 0.032, -0.18, -0.02], [side * 0.095, -0.32, 0.02], [side * 0.106, -0.56, 0.02]], 0.0034, 6, 14), matPeriph);
  }
  anchors['peripheral_nerves'] = new THREE.Vector3(0.26, 0.24, 0.03);

  // ── 3. RESPIRATORY SYSTEM ─────────────────────────────────────────────────
  const matNasal = createOrganMaterial('#dc9b97', { roughness: 0.48, clearcoat: 0.22 });
  addPart('nasal_pharynx', 'respiratory', new THREE.BoxGeometry(0.03, 0.036, 0.052), matNasal, [0, 0.692, 0.044], [-0.12, 0, 0]);
  addPart('nasal_pharynx', 'respiratory', tube([[0, 0.688, 0.018], [0, 0.628, 0.01], [0, 0.585, 0.012]], 0.013, 10, 10), matNasal);
  anchors['nasal_pharynx'] = new THREE.Vector3(0, 0.675, 0.068);

  const matTrachea = createOrganMaterial('#d69a94', { roughness: 0.46, clearcoat: 0.26 });
  const matLarynxCart = createOrganMaterial('#cbd5e1', { roughness: 0.34, clearcoat: 0.45 });
  addPart('trachea_bronchi', 'respiratory', new THREE.CylinderGeometry(0.021, 0.017, 0.042, 14), matLarynxCart, [0, 0.562, 0.016]);
  addPart('trachea_bronchi', 'respiratory', tube([[0, 0.54, 0.012], [0, 0.44, 0.008], [0, 0.36, 0.002]], 0.0125, 12, 14), matTrachea);
  for (let r = 0; r < 9; r++) {
    addPart('trachea_bronchi', 'respiratory', new THREE.TorusGeometry(0.0135, 0.0024, 6, 14), matLarynxCart, [0, 0.52 - r * 0.017, 0.01 - r * 0.0008], [Math.PI / 2, 0, 0]);
  }
  addPart('trachea_bronchi', 'respiratory', tube([[0, 0.36, 0.002], [-0.052, 0.32, 0.0], [-0.092, 0.285, -0.005]], 0.009, 9, 10), matTrachea);
  addPart('trachea_bronchi', 'respiratory', tube([[-0.076, 0.3, -0.002], [-0.115, 0.34, -0.005]], 0.0052, 7, 7), matTrachea);
  addPart('trachea_bronchi', 'respiratory', tube([[-0.082, 0.295, -0.003], [-0.125, 0.23, -0.012]], 0.0055, 7, 7), matTrachea);
  addPart('trachea_bronchi', 'respiratory', tube([[0, 0.36, 0.002], [0.056, 0.328, 0.0], [0.096, 0.288, -0.005]], 0.0085, 9, 10), matTrachea);
  addPart('trachea_bronchi', 'respiratory', tube([[0.082, 0.302, -0.002], [0.122, 0.345, -0.005]], 0.005, 7, 7), matTrachea);
  addPart('trachea_bronchi', 'respiratory', tube([[0.086, 0.295, -0.003], [0.128, 0.235, -0.012]], 0.0054, 7, 7), matTrachea);
  anchors['trachea_bronchi'] = new THREE.Vector3(0, 0.48, 0.03);

  const matRLung = createOrganMaterial('#ffffff', {
    map: texSet.lungAlbedo,
    bumpMap: texSet.lungBump,
    bumpScale: 0.006,
    roughness: 0.56,
    clearcoat: 0.25,
    sheen: 0.25,
  });
  const matRFissure = createOrganMaterial('#7b3c41', { roughness: 0.68, clearcoat: 0.05 });
  const rLungMesh = addPart('right_lung', 'respiratory', buildLungBodyGeometry('right'), matRLung, [-0.098, 0.288, 0.004], [0.04, 0, 0.08]);
  addPart('right_lung', 'respiratory', tube([[-0.155, 0.31, 0.032], [-0.11, 0.305, 0.072], [-0.045, 0.298, 0.045]], 0.0022, 6, 10), matRFissure);
  addPart('right_lung', 'respiratory', tube([[-0.158, 0.32, -0.042], [-0.145, 0.24, 0.045], [-0.058, 0.175, 0.068]], 0.0022, 6, 10), matRFissure);
  anchors['right_lung'] = new THREE.Vector3(-0.11, 0.3, 0.06);

  const matLLung = createOrganMaterial('#ffffff', {
    map: texSet.lungAlbedo,
    bumpMap: texSet.lungBump,
    bumpScale: 0.006,
    roughness: 0.56,
    clearcoat: 0.25,
    sheen: 0.25,
  });
  const matLFissure = createOrganMaterial('#7b3c41', { roughness: 0.68, clearcoat: 0.05 });
  const lLungMesh = addPart('left_lung', 'respiratory', buildLungBodyGeometry('left'), matLLung, [0.104, 0.294, 0.004], [0.04, 0, -0.09]);
  addPart('left_lung', 'respiratory', tube([[0.154, 0.325, -0.042], [0.145, 0.242, 0.044], [0.068, 0.18, 0.066]], 0.0022, 6, 10), matLFissure);
  anchors['left_lung'] = new THREE.Vector3(0.11, 0.3, 0.06);

  const matDiaphragm = createOrganMaterial('#ffffff', {
    map: texSet.muscleAlbedo,
    bumpMap: texSet.muscleBump,
    bumpScale: 0.005,
    roughness: 0.56,
    clearcoat: 0.15,
  });
  const diaphragmMesh = addPart('diaphragm', 'respiratory', new THREE.SphereGeometry(0.148, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.44), matDiaphragm, [0, 0.09, -0.005], [0.05, 0, 0], [1.08, 0.48, 0.72]);
  anchors['diaphragm'] = new THREE.Vector3(0, 0.14, 0.06);

  // ── 4. CARDIOVASCULAR SYSTEM ──────────────────────────────────────────────
  const matHeart = createOrganMaterial('#ffffff', {
    map: texSet.heartAlbedo,
    bumpMap: texSet.heartBump,
    bumpScale: 0.007,
    roughness: 0.34,
    clearcoat: 0.48,
    clearcoatRoughness: 0.22,
  });
  const matAtrium = createOrganMaterial('#9c222a', { roughness: 0.4, clearcoat: 0.38 });
  const heartBody = addPart(
    'heart',
    'cardiovascular',
    buildVariableRadiusTube(
      [[0.002, 0.292, 0.024], [0.018, 0.258, 0.038], [0.036, 0.222, 0.052], [0.051, 0.194, 0.062]],
      (t) => 0.042 * (1 - t * 0.56) + Math.sin(t * Math.PI) * 0.011,
      (t) => 0.038 * (1 - t * 0.54) + Math.sin(t * Math.PI) * 0.009,
      18,
      18
    ),
    matHeart
  );
  const heartRightAtrium = addPart('heart', 'cardiovascular', new THREE.SphereGeometry(0.025, 14, 12), matAtrium, [-0.018, 0.292, 0.032]);
  const heartLeftAtrium = addPart('heart', 'cardiovascular', new THREE.SphereGeometry(0.023, 14, 12), matAtrium, [0.036, 0.296, 0.018]);
  anchors['heart'] = new THREE.Vector3(0.03, 0.26, 0.095);

  const matPulm = createOrganMaterial('#4c6ea8', { roughness: 0.38, clearcoat: 0.3 });
  const matPulmVein = createOrganMaterial('#b83e4a', { roughness: 0.38, clearcoat: 0.3 });
  const pulmTrunk = addPart('pulmonary_vessels', 'cardiovascular', tube([[0.012, 0.28, 0.042], [0.018, 0.33, 0.036], [-0.025, 0.342, 0.01], [-0.078, 0.31, 0.004]], 0.0082, 8, 14), matPulm);
  addPart('pulmonary_vessels', 'cardiovascular', tube([[0.018, 0.33, 0.036], [0.078, 0.315, 0.005]], 0.0078, 8, 10), matPulm);
  addPart('pulmonary_vessels', 'cardiovascular', tube([[-0.068, 0.285, 0.01], [-0.01, 0.29, 0.016], [0.035, 0.295, 0.014], [0.072, 0.29, 0.008]], 0.0055, 7, 12), matPulmVein);
  anchors['pulmonary_vessels'] = new THREE.Vector3(0.015, 0.335, 0.042);

  const matAorta = createOrganMaterial('#d92c2f', { roughness: 0.32, clearcoat: 0.34 });
  const aortaArch = addPart(
    'aorta_arteries',
    'cardiovascular',
    buildVariableRadiusTube(
      [[0.01, 0.295, 0.03], [0.0, 0.372, 0.025], [0.024, 0.392, -0.01], [0.018, 0.26, -0.028], [0.008, 0.02, -0.028], [0.006, -0.14, -0.022]],
      (t) => 0.0135 * (1 - t * 0.26),
      undefined,
      26,
      11
    ),
    matAorta
  );
  for (const side of [-1, 1]) {
    addPart('aorta_arteries', 'cardiovascular', tube([[0.005, 0.385, 0.01], [side * 0.024, 0.52, 0.008], [side * 0.03, 0.67, 0.01]], 0.0056, 7, 12), matAorta);
    addPart('aorta_arteries', 'cardiovascular', tube([[0.006, -0.14, -0.022], [side * 0.065, -0.24, -0.005], [side * 0.092, -0.46, 0.01], [side * 0.098, -0.82, 0.01]], 0.0068, 7, 16), matAorta);
    addPart('aorta_arteries', 'cardiovascular', tube([[side * 0.02, 0.38, 0.01], [side * 0.14, 0.42, 0.0], [side * 0.24, 0.28, 0.0], [side * 0.275, 0.01, 0.025]], 0.0052, 6, 12), matAorta);
    addPart('aorta_arteries', 'cardiovascular', tube([[0.008, 0.032, -0.028], [side * 0.044, side < 0 ? 0.025 : 0.04, -0.036]], 0.0038, 6, 6), matAorta);
  }
  anchors['aorta_arteries'] = new THREE.Vector3(-0.01, 0.395, 0.04);

  const matVein = createOrganMaterial('#2e62a0', { roughness: 0.38, clearcoat: 0.24 });
  addPart('vena_cava_veins', 'cardiovascular', tube([[-0.026, 0.43, 0.02], [-0.022, 0.31, 0.022]], 0.011, 9, 9), matVein);
  addPart('vena_cava_veins', 'cardiovascular', tube([[-0.02, 0.25, 0.008], [-0.018, 0.08, -0.012], [-0.016, -0.14, -0.018]], 0.0115, 9, 16), matVein);
  for (const side of [-1, 1]) {
    addPart('vena_cava_veins', 'cardiovascular', tube([[-0.026, 0.43, 0.02], [side * 0.036, 0.54, 0.012], [side * 0.038, 0.66, 0.012]], 0.0054, 7, 10), matVein);
    addPart('vena_cava_veins', 'cardiovascular', tube([[-0.024, 0.41, 0.016], [side * 0.14, 0.41, 0.004], [side * 0.242, 0.27, 0.005], [side * 0.278, -0.01, 0.028]], 0.0048, 6, 12), matVein);
    addPart('vena_cava_veins', 'cardiovascular', tube([[-0.016, -0.14, -0.018], [side * 0.072, -0.25, -0.002], [side * 0.1, -0.48, 0.012], [side * 0.106, -0.82, 0.012]], 0.0068, 7, 14), matVein);
    addPart('vena_cava_veins', 'cardiovascular', tube([[-0.018, 0.032, -0.014], [side * 0.044, side < 0 ? 0.022 : 0.038, -0.034]], 0.0038, 6, 6), matVein);
  }
  anchors['vena_cava_veins'] = new THREE.Vector3(-0.04, 0.36, 0.04);

  // ── 5. DIGESTIVE SYSTEM ───────────────────────────────────────────────────
  const matEsophagus = createOrganMaterial('#d47c5d', { roughness: 0.44, clearcoat: 0.24 });
  addPart('esophagus', 'digestive', tube([[0, 0.555, -0.005], [0, 0.36, -0.014], [0.008, 0.16, -0.006], [0.042, 0.118, 0.022]], 0.0095, 9, 20), matEsophagus);
  anchors['esophagus'] = new THREE.Vector3(0.005, 0.39, 0.005);

  const matLiver = createOrganMaterial('#ffffff', {
    map: texSet.liverAlbedo,
    roughness: 0.32,
    clearcoat: 0.46,
    clearcoatRoughness: 0.24,
  });
  addPart('liver', 'digestive', new THREE.SphereGeometry(0.088, 22, 16), matLiver, [-0.074, 0.088, 0.028], [0.16, 0.22, -0.28], [1.18, 0.68, 0.86]);
  addPart('liver', 'digestive', new THREE.SphereGeometry(0.056, 18, 14), matLiver, [0.02, 0.102, 0.044], [0.1, -0.1, -0.15], [1.0, 0.55, 0.65]);
  addPart('liver', 'digestive', new THREE.BoxGeometry(0.006, 0.058, 0.042), createOrganMaterial('#d6c6b8', { roughness: 0.45 }), [-0.015, 0.095, 0.068], [0.12, 0, -0.12]);
  anchors['liver'] = new THREE.Vector3(-0.08, 0.1, 0.085);

  const matGallbladder = createOrganMaterial('#2f7842', { roughness: 0.28, clearcoat: 0.55 });
  addPart('gallbladder', 'digestive', new THREE.SphereGeometry(0.016, 14, 12), matGallbladder, [-0.055, 0.042, 0.07], [0.5, 0, -0.2], [0.76, 1.48, 0.76]);
  addPart('gallbladder', 'digestive', tube([[-0.052, 0.048, 0.064], [-0.032, 0.035, 0.042], [-0.014, 0.022, 0.02]], 0.0032, 6, 8), matGallbladder);
  anchors['gallbladder'] = new THREE.Vector3(-0.055, 0.042, 0.082);

  const matStomach = createOrganMaterial('#cf724e', { roughness: 0.4, clearcoat: 0.32, sheen: 0.22 });
  addPart(
    'stomach',
    'digestive',
    buildVariableRadiusTube(
      [
        [0.052, 0.128, 0.02],
        [0.086, 0.118, 0.024],
        [0.095, 0.068, 0.032],
        [0.065, 0.028, 0.042],
        [0.018, 0.022, 0.036],
        [-0.014, 0.026, 0.016],
      ],
      (t) => {
        if (t < 0.25) return 0.032 + Math.sin((t / 0.25) * (Math.PI / 2)) * 0.02;
        if (t < 0.7) return 0.052 - ((t - 0.25) / 0.45) * 0.022;
        return 0.03 - ((t - 0.7) / 0.3) * 0.014;
      },
      (t) => 0.034 - Math.abs(t - 0.35) * 0.02,
      24,
      16
    ),
    matStomach
  );
  anchors['stomach'] = new THREE.Vector3(0.085, 0.082, 0.075);

  const matPancreas = createOrganMaterial('#cfa35a', { roughness: 0.54, clearcoat: 0.18 });
  addPart(
    'pancreas',
    'digestive',
    buildVariableRadiusTube(
      [[-0.022, 0.015, 0.004], [0.018, 0.032, -0.006], [0.062, 0.045, -0.012], [0.096, 0.055, -0.018]],
      (t) => 0.022 * (1 - t * 0.58),
      undefined,
      14,
      10
    ),
    matPancreas
  );
  anchors['pancreas'] = new THREE.Vector3(0.02, 0.03, 0.02);

  const matSmallInt = createOrganMaterial('#ffffff', {
    map: texSet.intestineAlbedo,
    bumpMap: texSet.intestineBump,
    bumpScale: 0.006,
    roughness: 0.42,
    clearcoat: 0.32,
  });
  const smPts: Array<[number, number, number]> = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    smPts.push([
      Math.sin(t * Math.PI * 5.6) * 0.064,
      -0.012 - t * 0.168,
      0.036 + Math.cos(t * Math.PI * 6.4) * 0.018,
    ]);
  }
  addPart('small_intestine', 'digestive', tube(smPts, 0.0145, 10, 56), matSmallInt);
  anchors['small_intestine'] = new THREE.Vector3(0, -0.09, 0.065);

  const matColon = createOrganMaterial('#b5664b', {
    bumpMap: texSet.intestineBump,
    bumpScale: 0.01,
    roughness: 0.48,
    clearcoat: 0.24,
  });
  addPart(
    'large_intestine',
    'digestive',
    tube(
      [
        [-0.088, -0.178, 0.022],
        [-0.098, -0.07, 0.024],
        [-0.088, 0.015, 0.034],
        [0.0, 0.008, 0.054],
        [0.092, 0.022, 0.028],
        [0.096, -0.08, 0.022],
        [0.084, -0.175, 0.014],
        [0.025, -0.215, 0.0],
        [0.0, -0.258, -0.015],
      ],
      0.022,
      11,
      40
    ),
    matColon
  );
  // Vermiform appendix
  addPart('large_intestine', 'digestive', tube([[-0.086, -0.185, 0.022], [-0.072, -0.215, 0.028], [-0.058, -0.228, 0.022]], 0.0055, 7, 8), matColon);
  anchors['large_intestine'] = new THREE.Vector3(-0.1, -0.04, 0.055);

  // ── 6. URINARY SYSTEM ─────────────────────────────────────────────────────
  const matKidney = createOrganMaterial('#8a3843', { roughness: 0.34, clearcoat: 0.42 });
  addPart('kidneys', 'urinary', buildKidneyGeometry(-1), matKidney, [-0.058, 0.025, -0.038], [0.1, 0.22, 0.08]);
  addPart('kidneys', 'urinary', buildKidneyGeometry(1), matKidney, [0.058, 0.042, -0.038], [0.1, -0.22, -0.08]);
  anchors['kidneys'] = new THREE.Vector3(-0.065, 0.03, -0.05);

  const matUrinaryTube = createOrganMaterial('#be7b6e', { roughness: 0.42, clearcoat: 0.24 });
  for (const side of [-1, 1]) {
    addPart('ureters_bladder', 'urinary', tube([[side * 0.046, side < 0 ? 0.012 : 0.028, -0.034], [side * 0.042, -0.11, -0.022], [side * 0.022, -0.225, 0.018]], 0.0042, 7, 14), matUrinaryTube);
  }
  addPart('ureters_bladder', 'urinary', new THREE.SphereGeometry(0.036, 16, 14), matUrinaryTube, [0, -0.242, 0.028], [0.15, 0, 0], [1.04, 0.9, 0.9]);
  anchors['ureters_bladder'] = new THREE.Vector3(0, -0.24, 0.065);

  // ── 7. ENDOCRINE SYSTEM ───────────────────────────────────────────────────
  const matPituitary = createOrganMaterial('#e0829d', { roughness: 0.35, clearcoat: 0.36 });
  addPart('pituitary_pineal', 'endocrine', new THREE.SphereGeometry(0.01, 12, 10), matPituitary, [0, 0.694, 0.022]);
  addPart('pituitary_pineal', 'endocrine', new THREE.SphereGeometry(0.007, 10, 8), matPituitary, [0, 0.718, -0.018]);
  anchors['pituitary_pineal'] = new THREE.Vector3(0, 0.695, 0.03);

  const matThyroid = createOrganMaterial('#cc707f', { roughness: 0.42, clearcoat: 0.28 });
  addPart('thyroid', 'endocrine', new THREE.SphereGeometry(0.016, 14, 12), matThyroid, [-0.016, 0.525, 0.022], [0, 0, 0.15], [0.72, 1.28, 0.65]);
  addPart('thyroid', 'endocrine', new THREE.SphereGeometry(0.016, 14, 12), matThyroid, [0.016, 0.525, 0.022], [0, 0, -0.15], [0.72, 1.28, 0.65]);
  addPart('thyroid', 'endocrine', new THREE.BoxGeometry(0.022, 0.012, 0.008), matThyroid, [0, 0.522, 0.026]);
  anchors['thyroid'] = new THREE.Vector3(0, 0.53, 0.055);

  const matAdrenal = createOrganMaterial('#daa43d', { roughness: 0.46, clearcoat: 0.2 });
  addPart('adrenals', 'endocrine', new THREE.ConeGeometry(0.017, 0.022, 10), matAdrenal, [-0.056, 0.076, -0.036], [0, 0, 0.12]);
  addPart('adrenals', 'endocrine', new THREE.ConeGeometry(0.017, 0.022, 10), matAdrenal, [0.056, 0.094, -0.036], [0, 0, -0.12]);
  anchors['adrenals'] = new THREE.Vector3(0.06, 0.1, -0.04);

  // ── 8. LYMPHATIC & IMMUNE SYSTEM ──────────────────────────────────────────
  const matThymus = createOrganMaterial('#6fb37f', { roughness: 0.42, clearcoat: 0.28 });
  addPart('thymus', 'lymphatic', new THREE.SphereGeometry(0.018, 12, 10), matThymus, [-0.011, 0.405, 0.052], [0.1, 0, 0.14], [0.75, 1.38, 0.5]);
  addPart('thymus', 'lymphatic', new THREE.SphereGeometry(0.018, 12, 10), matThymus, [0.011, 0.405, 0.052], [0.1, 0, -0.14], [0.75, 1.38, 0.5]);
  anchors['thymus'] = new THREE.Vector3(0, 0.408, 0.072);

  const matSpleen = createOrganMaterial('#74395c', { roughness: 0.34, clearcoat: 0.38 });
  addPart('spleen', 'lymphatic', new THREE.SphereGeometry(0.036, 16, 14), matSpleen, [0.118, 0.088, -0.022], [0.2, 0.4, -0.35], [0.64, 1.24, 0.92]);
  anchors['spleen'] = new THREE.Vector3(0.132, 0.09, 0.0);

  const matLymph = createOrganMaterial('#52a167', { roughness: 0.4, clearcoat: 0.26 });
  addPart('lymph_nodes_duct', 'lymphatic', tube([[0.008, 0.01, -0.022], [0.012, 0.22, -0.024], [0.018, 0.38, -0.01], [0.044, 0.44, 0.008]], 0.0036, 6, 16), matLymph);
  const lymphNodeCoords: Array<[number, number, number]> = [
    [-0.042, 0.55, 0.014], [-0.046, 0.52, 0.016], [0.042, 0.55, 0.014], [0.046, 0.52, 0.016], // cervical
    [-0.17, 0.36, 0.018], [-0.185, 0.33, 0.01], [0.17, 0.36, 0.018], [0.185, 0.33, 0.01], // axillary
    [-0.075, -0.25, 0.045], [-0.085, -0.28, 0.042], [0.075, -0.25, 0.045], [0.085, -0.28, 0.042], // inguinal
  ];
  for (const lc of lymphNodeCoords) {
    addPart('lymph_nodes_duct', 'lymphatic', new THREE.SphereGeometry(0.0095, 8, 8), matLymph, lc, [0, 0, 0], [0.9, 1.3, 0.85]);
  }
  anchors['lymph_nodes_duct'] = new THREE.Vector3(-0.17, 0.36, 0.04);

  // ── 9. SKELETAL SYSTEM (Articulated Multi-Part Osteology) ──────────────────
  const matSkull = makeBoneMat();
  addPart('skull', 'skeletal', new THREE.SphereGeometry(0.095, 22, 18), matSkull, [0, 0.755, -0.006], [0, 0, 0], [0.84, 1.02, 0.98]);
  addPart('skull', 'skeletal', new THREE.CylinderGeometry(0.012, 0.012, 0.096, 10), matSkull, [0, 0.73, 0.072], [0, 0, Math.PI / 2], [1, 1, 0.7]);
  addPart('skull', 'skeletal', new THREE.BoxGeometry(0.024, 0.038, 0.032), matSkull, [0, 0.706, 0.072], [-0.22, 0, 0]);
  addPart('skull', 'skeletal', new THREE.BoxGeometry(0.094, 0.042, 0.068), matSkull, [0, 0.684, 0.04]);
  for (const side of [-1, 1]) {
    addPart('skull', 'skeletal', tube([[side * 0.036, 0.715, 0.074], [side * 0.068, 0.705, 0.048], [side * 0.072, 0.705, 0.008]], 0.0065, 7, 10), matSkull);
  }
  anchors['skull'] = new THREE.Vector3(0, 0.77, 0.085);

  const matMandible = makeBoneMat();
  const matEnamel = createOrganMaterial('#f8f6ef', { roughness: 0.2, clearcoat: 0.6 });
  addPart('mandible', 'skeletal', tube([[-0.058, 0.692, 0.014], [-0.048, 0.642, 0.038], [0, 0.632, 0.074], [0.048, 0.642, 0.038], [0.058, 0.692, 0.014]], 0.012, 8, 16), matMandible);
  addPart('mandible', 'skeletal', new THREE.TorusGeometry(0.03, 0.0055, 6, 14, Math.PI), matEnamel, [0, 0.662, 0.044], [Math.PI / 2, 0, 0]);
  addPart('mandible', 'skeletal', new THREE.TorusGeometry(0.028, 0.0052, 6, 14, Math.PI), matEnamel, [0, 0.649, 0.044], [Math.PI / 2, 0, 0]);
  anchors['mandible'] = new THREE.Vector3(0, 0.645, 0.082);

  // Cervical Spine (C1–C7)
  const matCervical = makeBoneMat();
  const matCervDisc = makeCartMat();
  for (let v = 0; v < 5; v++) {
    const y = 0.62 - v * 0.028;
    const zCurve = Math.sin(v * 0.4) * 0.008 - 0.038;
    addPart('cervical_spine', 'skeletal', new THREE.CylinderGeometry(0.014, 0.015, 0.016, 10), matCervical, [0, y, zCurve]);
    addPart('cervical_spine', 'skeletal', new THREE.BoxGeometry(0.006, 0.011, 0.018), matCervical, [0, y - 0.002, zCurve - 0.018], [-0.35, 0, 0]);
    if (v < 4) addPart('cervical_spine', 'skeletal', new THREE.CylinderGeometry(0.013, 0.013, 0.006, 10), matCervDisc, [0, y - 0.013, zCurve]);
  }
  anchors['cervical_spine'] = new THREE.Vector3(0, 0.56, -0.055);

  // Thoracic & Lumbar Spine (T1–L5)
  const matThorLumbar = makeBoneMat();
  const matSpineDisc = makeCartMat();
  for (let v = 0; v < 16; v++) {
    const y = 0.46 - v * 0.038;
    const zCurve = Math.sin(v * 0.34) * 0.018 - 0.048;
    const r = 0.017 + v * 0.00055;
    addPart('thoracic_lumbar_spine', 'skeletal', new THREE.CylinderGeometry(r, r * 1.05, 0.022, 11), matThorLumbar, [0, y, zCurve]);
    addPart('thoracic_lumbar_spine', 'skeletal', new THREE.BoxGeometry(0.007, 0.014, 0.022), matThorLumbar, [0, y - 0.004, zCurve - r - 0.009], [-0.35, 0, 0]);
    if (v < 15) {
      addPart('thoracic_lumbar_spine', 'skeletal', new THREE.CylinderGeometry(r * 0.94, r * 0.94, 0.008, 11), matSpineDisc, [0, y - 0.016, zCurve]);
    }
  }
  anchors['thoracic_lumbar_spine'] = new THREE.Vector3(0, 0.14, -0.075);

  // Sacrum & Pelvis
  const matPelvis = makeBoneMat();
  addPart('sacrum_pelvis', 'skeletal', new THREE.SphereGeometry(0.076, 16, 12), matPelvis, [-0.095, -0.22, -0.012], [0.25, -0.35, -0.45], [0.98, 1.08, 0.42]);
  addPart('sacrum_pelvis', 'skeletal', new THREE.SphereGeometry(0.076, 16, 12), matPelvis, [0.095, -0.22, -0.012], [0.25, 0.35, 0.45], [0.98, 1.08, 0.42]);
  addPart('sacrum_pelvis', 'skeletal', new THREE.ConeGeometry(0.048, 0.11, 11), matPelvis, [0, -0.23, -0.048], [Math.PI + 0.18, 0, 0]);
  addPart('sacrum_pelvis', 'skeletal', tube([[-0.07, -0.26, 0.01], [-0.02, -0.285, 0.048], [0.02, -0.285, 0.048], [0.07, -0.26, 0.01]], 0.012, 8, 12), matPelvis);
  anchors['sacrum_pelvis'] = new THREE.Vector3(0, -0.23, 0.045);

  // Sternum & Costal Cartilages
  const matSternum = makeBoneMat();
  const matCostalCart = makeCartMat();
  addPart('sternum_ribs', 'skeletal', new THREE.BoxGeometry(0.042, 0.052, 0.015), matSternum, [0, 0.425, 0.098], [0.18, 0, 0]);
  addPart('sternum_ribs', 'skeletal', new THREE.BoxGeometry(0.028, 0.145, 0.013), matSternum, [0, 0.325, 0.106], [0.06, 0, 0]);
  addPart('sternum_ribs', 'skeletal', new THREE.ConeGeometry(0.011, 0.032, 6), matCostalCart, [0, 0.238, 0.102], [Math.PI, 0, 0]);
  for (let i = 0; i < 9; i++) {
    const y = 0.43 - i * 0.032;
    const w = 0.104 + Math.sin((i / 9) * Math.PI * 0.85) * 0.065;
    const d = 0.082 + Math.sin((i / 9) * Math.PI * 0.85) * 0.034;
    for (const side of [-1, 1]) {
      const endX = side * (i < 6 ? 0.016 : 0.062);
      const endY = y - 0.018 + (i >= 6 ? (i - 5) * 0.016 : 0);
      addPart('sternum_ribs', 'skeletal', tube([[side * w * 0.64, y - 0.022, d * 0.9], [endX, endY, d * 0.97]], 0.0058, 6, 8), matCostalCart);
    }
  }
  anchors['sternum_ribs'] = new THREE.Vector3(0, 0.33, 0.125);

  // Curved Bony Ribs (I–XII)
  const matRibs = makeBoneMat();
  for (let i = 0; i < 11; i++) {
    const y = 0.43 - i * 0.031;
    const w = 0.104 + Math.sin((Math.min(i, 9) / 9) * Math.PI * 0.85) * 0.065;
    const d = 0.082 + Math.sin((Math.min(i, 9) / 9) * Math.PI * 0.85) * 0.034;
    const arcScale = i >= 10 ? 0.68 : 1.0;
    for (const side of [-1, 1]) {
      const bonePts: Array<[number, number, number]> = [
        [side * 0.02, y + 0.015, -0.055],
        [side * w * 0.78 * arcScale, y + 0.005, -0.03],
        [side * w * arcScale, y - 0.01, 0.026 * arcScale],
      ];
      if (i < 10) {
        bonePts.push([side * w * 0.64, y - 0.022, d * 0.9]);
      }
      addPart('rib_cage', 'skeletal', tube(bonePts, 0.0066, 6, 12), matRibs);
    }
  }
  anchors['rib_cage'] = new THREE.Vector3(-0.145, 0.3, 0.04);

  // Clavicles & Scapulae
  const matPecGirdle = makeBoneMat();
  for (const side of [-1, 1]) {
    addPart('pectoral_girdle', 'skeletal', tube([[side * 0.022, 0.465, 0.085], [side * 0.1, 0.48, 0.068], [side * 0.188, 0.468, 0.01]], 0.009, 8, 12), matPecGirdle);
    addPart('pectoral_girdle', 'skeletal', new THREE.BoxGeometry(0.086, 0.125, 0.014), matPecGirdle, [side * 0.115, 0.38, -0.074], [0.12, side * 0.25, side * -0.14]);
  }
  anchors['pectoral_girdle'] = new THREE.Vector3(0.12, 0.475, 0.072);

  // Upper Limb Bones (Humerus, Radius, Ulna, Hand)
  const matUpperBones = makeBoneMat();
  for (const side of [-1, 1]) {
    addPart('upper_limb_bones', 'skeletal', new THREE.SphereGeometry(0.022, 11, 10), matUpperBones, [side * 0.215, 0.435, -0.005]);
    addPart('upper_limb_bones', 'skeletal', new THREE.CylinderGeometry(0.016, 0.013, 0.3, 10), matUpperBones, [side * 0.242, 0.28, -0.008], [0.04, 0, side * -0.14]);
    addPart('upper_limb_bones', 'skeletal', new THREE.CylinderGeometry(0.0085, 0.007, 0.255, 8), matUpperBones, [side * 0.286, -0.01, 0.02], [-0.14, 0, side * -0.06]);
    addPart('upper_limb_bones', 'skeletal', new THREE.CylinderGeometry(0.0075, 0.008, 0.255, 8), matUpperBones, [side * 0.268, -0.01, 0.01], [-0.14, 0, side * -0.06]);
    addPart('upper_limb_bones', 'skeletal', new THREE.BoxGeometry(0.032, 0.055, 0.015), matUpperBones, [side * 0.292, -0.17, 0.042], [-0.14, 0, side * -0.06]);
  }
  anchors['upper_limb_bones'] = new THREE.Vector3(-0.245, 0.28, 0.01);

  // Lower Limb Bones (Femur, Patella, Tibia, Fibula, Foot)
  const matLowerBones = makeBoneMat();
  for (const side of [-1, 1]) {
    addPart('lower_limb_bones', 'skeletal', new THREE.SphereGeometry(0.026, 11, 10), matLowerBones, [side * 0.095, -0.28, 0.0]);
    addPart('lower_limb_bones', 'skeletal', new THREE.CylinderGeometry(0.023, 0.019, 0.4, 11), matLowerBones, [side * 0.106, -0.49, 0.0], [0, 0, side * 0.03]);
    addPart('lower_limb_bones', 'skeletal', new THREE.SphereGeometry(0.017, 10, 8), matLowerBones, [side * 0.112, -0.68, 0.026], [0, 0, 0], [0.95, 0.9, 0.55]); // Patella
    addPart('lower_limb_bones', 'skeletal', new THREE.CylinderGeometry(0.017, 0.013, 0.3, 10), matLowerBones, [side * 0.106, -0.82, -0.004], [0, 0, side * 0.01]); // Tibia
    addPart('lower_limb_bones', 'skeletal', new THREE.CylinderGeometry(0.008, 0.0065, 0.28, 8), matLowerBones, [side * 0.128, -0.822, -0.01], [0, 0, side * 0.01]); // Fibula
    addPart('lower_limb_bones', 'skeletal', new THREE.BoxGeometry(0.052, 0.022, 0.11), matLowerBones, [side * 0.114, -0.944, 0.022]); // Foot
  }
  anchors['lower_limb_bones'] = new THREE.Vector3(-0.108, -0.5, 0.03);

  // ── 10. ARTICULAR / JOINT CAPSULES & MENISCI ──────────────────────────────
  const matJoints = createOrganMaterial('#93c5fd', { roughness: 0.22, clearcoat: 0.72, clearcoatRoughness: 0.12 });
  for (const side of [-1, 1]) {
    addPart('major_joints_cartilage', 'articular', new THREE.TorusGeometry(0.02, 0.006, 8, 16), matJoints, [side * 0.214, 0.436, -0.004], [0, Math.PI / 2, 0]);
    addPart('major_joints_cartilage', 'articular', new THREE.CylinderGeometry(0.016, 0.016, 0.012, 12), matJoints, [side * 0.264, 0.135, 0.006], [0.1, 0, side * -0.1]);
    addPart('major_joints_cartilage', 'articular', new THREE.TorusGeometry(0.024, 0.006, 8, 16), matJoints, [side * 0.095, -0.28, 0.0], [0, Math.PI / 2, 0]);
    addPart('major_joints_cartilage', 'articular', new THREE.CylinderGeometry(0.023, 0.023, 0.016, 14), matJoints, [side * 0.112, -0.68, -0.002]);
    addPart('major_joints_cartilage', 'articular', new THREE.CylinderGeometry(0.016, 0.016, 0.012, 12), matJoints, [side * 0.112, -0.928, 0.0]);
  }
  anchors['major_joints_cartilage'] = new THREE.Vector3(0.112, -0.68, 0.035);

  // ── 11. MUSCULAR SYSTEM (Individually Pickable Muscle Groups) ─────────────
  const matHeadNeckMus = makeMuscleMat();
  for (const side of [-1, 1]) {
    addPart('head_neck_muscles', 'muscular', tube([[side * 0.056, 0.655, -0.028], [side * 0.034, 0.56, 0.016], [side * 0.016, 0.47, 0.088]], 0.014, 8, 12), matHeadNeckMus);
    addPart('head_neck_muscles', 'muscular', new THREE.BoxGeometry(0.016, 0.044, 0.034), matHeadNeckMus, [side * 0.064, 0.682, 0.022], [0.1, side * 0.2, 0]);
  }
  anchors['head_neck_muscles'] = new THREE.Vector3(0.042, 0.57, 0.036);

  const matPecMajor = makeMuscleMat();
  for (const side of [-1, 1]) {
    addPart('pectoralis_major', 'muscular', new THREE.SphereGeometry(0.076, 16, 14), matPecMajor, [side * 0.082, 0.355, 0.095], [0.1, side * 0.18, side * -0.22], [1.18, 0.85, 0.48]);
  }
  anchors['pectoralis_major'] = new THREE.Vector3(-0.09, 0.36, 0.14);

  const matDeltoid = makeMuscleMat();
  for (const side of [-1, 1]) {
    addPart('deltoids', 'muscular', new THREE.SphereGeometry(0.056, 14, 12), matDeltoid, [side * 0.225, 0.425, 0.0], [0, 0, side * 0.28], [0.92, 1.32, 0.95]);
  }
  anchors['deltoids'] = new THREE.Vector3(-0.23, 0.43, 0.04);

  const matArmMus = makeMuscleMat();
  for (const side of [-1, 1]) {
    addPart('arm_muscles', 'muscular', new THREE.CapsuleGeometry(0.032, 0.18, 8, 12), matArmMus, [side * 0.244, 0.275, 0.008], [0.04, 0, side * -0.14], [0.85, 1, 1.05]);
    addPart('arm_muscles', 'muscular', new THREE.CapsuleGeometry(0.028, 0.17, 8, 12), matArmMus, [side * 0.248, 0.275, -0.024], [0.04, 0, side * -0.14], [0.9, 1, 0.95]);
    addPart('arm_muscles', 'muscular', new THREE.CapsuleGeometry(0.025, 0.18, 8, 10), matArmMus, [side * 0.278, 0.015, 0.02], [-0.14, 0, side * -0.06], [0.95, 1, 0.88]);
  }
  anchors['arm_muscles'] = new THREE.Vector3(0.256, 0.26, 0.035);

  const matRectus = makeMuscleMat();
  for (const side of [-1, 1]) {
    for (let seg = 0; seg < 3; seg++) {
      addPart('rectus_abdominis', 'muscular', new THREE.SphereGeometry(0.036, 12, 10), matRectus, [side * 0.038, 0.14 - seg * 0.078, 0.098], [0, 0, 0], [0.95, 1.05, 0.55]);
    }
  }
  anchors['rectus_abdominis'] = new THREE.Vector3(0.042, 0.05, 0.128);

  const matObliques = makeMuscleMat();
  for (const side of [-1, 1]) {
    addPart('obliques_core', 'muscular', new THREE.SphereGeometry(0.065, 14, 12), matObliques, [side * 0.125, 0.04, 0.03], [0, side * 0.3, 0], [0.56, 2.05, 0.92]);
  }
  anchors['obliques_core'] = new THREE.Vector3(-0.142, 0.04, 0.05);

  const matTrapsLats = makeMuscleMat();
  for (const side of [-1, 1]) {
    addPart('trapezius_lats', 'muscular', new THREE.SphereGeometry(0.076, 14, 12), matTrapsLats, [side * 0.072, 0.405, -0.075], [-0.15, 0, side * -0.25], [1.05, 1.48, 0.42]);
    addPart('trapezius_lats', 'muscular', new THREE.SphereGeometry(0.088, 14, 12), matTrapsLats, [side * 0.096, 0.19, -0.078], [0.06, side * -0.24, side * -0.18], [1.06, 1.65, 0.38]);
  }
  anchors['trapezius_lats'] = new THREE.Vector3(0.08, 0.34, -0.105);

  const matGlutes = makeMuscleMat();
  for (const side of [-1, 1]) {
    addPart('gluteals', 'muscular', new THREE.SphereGeometry(0.082, 14, 12), matGlutes, [side * 0.082, -0.23, -0.072], [0.12, side * 0.18, 0], [1.02, 1.16, 0.72]);
  }
  anchors['gluteals'] = new THREE.Vector3(-0.082, -0.23, -0.12);

  const matQuads = makeMuscleMat();
  for (const side of [-1, 1]) {
    addPart('quadriceps_hamstrings', 'muscular', new THREE.CapsuleGeometry(0.054, 0.32, 8, 12), matQuads, [side * 0.106, -0.5, 0.015], [0, 0, side * 0.03]);
    addPart('quadriceps_hamstrings', 'muscular', new THREE.CapsuleGeometry(0.048, 0.3, 8, 12), matQuads, [side * 0.106, -0.505, -0.024], [0, 0, side * 0.03]);
  }
  anchors['quadriceps_hamstrings'] = new THREE.Vector3(-0.11, -0.49, 0.07);

  const matCalves = makeMuscleMat();
  for (const side of [-1, 1]) {
    addPart('calves_tibialis', 'muscular', new THREE.CapsuleGeometry(0.038, 0.24, 8, 12), matCalves, [side * 0.112, -0.78, -0.018], [0, 0, side * 0.01]);
    addPart('calves_tibialis', 'muscular', new THREE.CapsuleGeometry(0.024, 0.22, 6, 10), matCalves, [side * 0.098, -0.78, 0.012], [0, 0, side * 0.01]);
  }
  anchors['calves_tibialis'] = new THREE.Vector3(0.112, -0.78, -0.052);

  // Bounding box
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  const radius = box.getSize(new THREE.Vector3()).length() * 0.5;

  let curSelected: string | null = null;
  let curHovered: string | null = null;
  let curIsolated: string | null = null;
  let curXRay = false;
  let curClipPlane: THREE.Plane | null = null;
  let hiddenOrgans = new Set<string>();
  let systemVis: Record<BodySystemId, boolean> = {
    integumentary: true,
    skeletal: true,
    articular: true,
    muscular: false,
    cardiovascular: true,
    respiratory: true,
    nervous: true,
    digestive: true,
    urinary: true,
    endocrine: true,
    lymphatic: true,
  };

  function applyVisibilityStates() {
    (Object.keys(systemGroups) as BodySystemId[]).forEach((sysId) => {
      systemGroups[sysId].visible = systemVis[sysId] !== false;
    });
    for (const organ of ORGANS) {
      const grp = organGroups[organ.id];
      if (grp) {
        grp.visible = !hiddenOrgans.has(organ.id);
      }
    }
  }

  function applyMaterialStates(onlyOrganIds?: Array<string | null>) {
    const list = onlyOrganIds
      ? onlyOrganIds
          .filter((id): id is string => Boolean(id && organMaterials[id]))
          .map((id) => ({ id }))
      : ORGANS;
    for (const organ of list) {
      const mats = organMaterials[organ.id] || [];
      const isSelected = curSelected === organ.id;
      const isHovered = curHovered === organ.id;
      const isDimmedByIsolation = curIsolated !== null && curIsolated !== organ.id;

      for (const m of mats) {
        const base = baseMatState.get(m);
        if (!base) continue;

        const prevClipLen = m.clippingPlanes ? m.clippingPlanes.length : 0;
        const nextClipLen = curClipPlane ? 1 : 0;
        m.clippingPlanes = curClipPlane ? [curClipPlane] : [];
        m.clipShadows = true;

        const prevTransparent = m.transparent;
        if (isDimmedByIsolation) {
          m.color.copy(base.color);
          m.transparent = true;
          m.opacity = organ.id === 'skin_envelope' ? 0.03 : 0.06;
          m.depthWrite = false;
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        } else if (curXRay) {
          m.color.copy(base.color);
          m.transparent = true;
          m.opacity =
            organ.id === 'skin_envelope'
              ? 0.08
              : isSelected
              ? 0.94
              : isHovered
              ? 0.78
              : 0.34;
          m.depthWrite = isSelected;
          m.emissive.copy(isSelected || isHovered ? ACCENT_ORANGE : base.color);
          m.emissiveIntensity = isSelected ? 0.45 : isHovered ? 0.26 : 0.14;
        } else {
          m.color.copy(base.color);
          m.transparent = base.transparent;
          m.opacity = base.opacity;
          m.depthWrite = base.depthWrite;
          m.emissive.copy(isSelected || isHovered ? ACCENT_ORANGE : base.emissive);
          m.emissiveIntensity = isSelected ? 0.36 : isHovered ? 0.2 : base.emissiveIntensity;
        }
        if (prevTransparent !== m.transparent || (prevClipLen > 0) !== (nextClipLen > 0)) {
          m.needsUpdate = true;
        }
      }
    }
  }

  applyVisibilityStates();
  applyMaterialStates();

  return {
    group: root,
    organGroups,
    systemGroups,
    stageGroup,
    organMeshes,
    allPickMeshes,
    anchors,
    center,
    radius,
    updatePhysiology(timeSec: number, bpm: number) {
      const freq = Math.max(0.5, bpm / 60);
      const beatPhase = (timeSec * freq) % 1;
      const ventPulse =
        Math.exp(-Math.pow((beatPhase - 0.16) * 9, 2)) * 0.088 +
        Math.exp(-Math.pow((beatPhase - 0.34) * 11, 2)) * 0.034;
      const atrialPulse = Math.exp(-Math.pow((beatPhase - 0.04) * 12, 2)) * 0.065;

      heartBody.scale.set(1 + ventPulse, 1 + ventPulse * 0.55, 1 + ventPulse);
      heartRightAtrium.scale.setScalar(1 + atrialPulse);
      heartLeftAtrium.scale.setScalar(1 + atrialPulse);
      aortaArch.scale.setScalar(1 + ventPulse * 0.18);
      pulmTrunk.scale.setScalar(1 + ventPulse * 0.15);

      const breath = (Math.sin(timeSec * freq * 1.45) + 1) * 0.5;
      rLungMesh.scale.set(1 + breath * 0.05, 1 + breath * 0.038, 1 + breath * 0.06);
      lLungMesh.scale.set(1 + breath * 0.05, 1 + breath * 0.038, 1 + breath * 0.06);
      diaphragmMesh.position.y = 0.09 - breath * 0.022;
    },
    setExplode(amount: number) {
      const k = Math.max(0, Math.min(1, amount));
      for (const organ of ORGANS) {
        const g = organGroups[organ.id];
        if (!g) continue;
        g.position.set(organ.explode[0] * k, organ.explode[1] * k, organ.explode[2] * k);
      }
    },
    setSystemVisibility(vis: Record<BodySystemId, boolean>) {
      systemVis = { ...vis };
      applyVisibilityStates();
    },
    setHiddenOrgans(hiddenIds: Set<string>) {
      hiddenOrgans = new Set(hiddenIds);
      applyVisibilityStates();
    },
    setXRay(enabled: boolean) {
      if (curXRay === enabled) return;
      curXRay = enabled;
      applyMaterialStates();
    },
    setTheme(theme: 'dark' | 'light') {
      if (theme === 'dark') {
        plinthMat.map = texSet.stageRingDarkAlbedo;
        plinthBaseMat.color.set('#1b2230');
      } else {
        plinthMat.map = texSet.stageRingLightAlbedo;
        plinthBaseMat.color.set('#dedcd5');
      }
      plinthMat.needsUpdate = true;
      plinthBaseMat.needsUpdate = true;
    },
    setIsolateOrgan(organId: string | null) {
      if (curIsolated === organId) return;
      curIsolated = organId;
      applyMaterialStates();
    },
    setSelectedOrgan(organId: string | null) {
      if (curSelected === organId) return;
      const prev = curSelected;
      curSelected = organId;
      applyMaterialStates([prev, organId]);
    },
    setHoveredOrgan(organId: string | null) {
      if (curHovered === organId) return;
      const prev = curHovered;
      curHovered = organId;
      applyMaterialStates([prev, organId]);
    },
    setClipPlane(plane: THREE.Plane | null) {
      curClipPlane = plane;
      applyMaterialStates();
    },
    dispose() {
      for (const d of disposables) {
        try {
          d.dispose();
        } catch {
          // Ignore
        }
      }
      disposables.length = 0;
    },
  };
}
