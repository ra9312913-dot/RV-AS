import * as THREE from 'three';
import { ORGANS, type BodySystemId } from '../data/anatomyData';
import { createAnatomyTextureSet, type AnatomyTextureSet } from './proceduralTextures';

export interface BuiltAnatomyModel {
  group: THREE.Group;
  organGroups: Record<string, THREE.Group>;
  systemGroups: Record<BodySystemId, THREE.Group>;
  shellGroup: THREE.Group;
  stageGroup: THREE.Group;
  organMeshes: Record<string, THREE.Mesh[]>;
  allPickMeshes: THREE.Mesh[];
  anchors: Record<string, THREE.Vector3>;
  center: THREE.Vector3;
  radius: number;
  updatePhysiology: (timeSec: number, bpm: number) => void;
  setExplode: (amount: number) => void;
  setXRay: (enabled: boolean) => void;
  setSystemVisibility: (vis: Record<BodySystemId, boolean>) => void;
  setShellMode: (mode: 'ghost' | 'hidden') => void;
  setIsolateOrgan: (organId: string | null) => void;
  setSelectedOrgan: (organId: string | null) => void;
  setHoveredOrgan: (organId: string | null) => void;
  setClipPlane: (plane: THREE.Plane | null) => void;
  dispose: () => void;
}

const ACCENT_ORANGE = new THREE.Color('#ff6b1a');

/**
 * Generates an organic sculpted tube with continuously varying elliptical radii along a 3D spline.
 * Lets us build tapered ventricles, J-shaped stomach fundus->body->pylorus, bean-shaped kidneys, etc.
 */
function buildVariableRadiusTube(
  points: Array<[number, number, number]>,
  rxAt: (t: number) => number,
  ryAt: (t: number) => number = rxAt,
  tubularSeg = 28,
  radialSeg = 16,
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

      const vx = P.x + cos * rx * N.x + sin * ry * B.x;
      const vy = P.y + cos * rx * N.y + sin * ry * B.y;
      const vz = P.z + cos * rx * N.z + sin * ry * B.z;

      verts.push(vx, vy, vz);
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
    // Start cap
    curve.getPointAt(0, P);
    const startCenterIdx = verts.length / 3;
    verts.push(P.x, P.y, P.z);
    uvs.push(0, 0.5);
    for (let j = 0; j < radialSeg; j++) {
      indices.push(startCenterIdx, j + 1, j);
    }

    // End cap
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

/**
 * Sculpts a deformed kidney / bean mesh by indenting the medial border into a realistic renal hilum.
 */
function buildKidneyGeometry(side: -1 | 1): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.036, 26, 20);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);

    // Elongate vertically & flatten AP
    y *= 1.38;
    const pz = z * 0.58;

    // Curve inward on medial side (toward spine, i.e. opposite of `side`)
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

/**
 * Sculpts an asymmetrical lung lobe cluster with concave mediastinal surface and diaphragmatic base.
 */
function buildLungBodyGeometry(side: 'right' | 'left'): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.094, 28, 22);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Taper toward apex at top (+y) and flare slightly at diaphragmatic base (-y)
    const apexT = (y + 0.094) / 0.188; // 0 bottom .. 1 top
    const widthCurve = 0.56 + Math.sin(Math.min(1, apexT) * Math.PI * 0.85) * 0.52;
    x *= widthCurve * (side === 'right' ? 0.84 : 0.78);
    y *= 1.54;
    z *= 0.92 * (0.72 + (1 - apexT) * 0.35);

    // Flatten slightly at the bottom diaphragmatic surface
    if (y < -0.095) {
      y = -0.095 + (y + 0.095) * 0.25;
      // Gentle concavity upward for diaphragm dome
      y += Math.max(0, 0.018 - (x * x + z * z) * 1.4);
    }

    // Flatten medial mediastinal wall
    if (side === 'right' && x > 0.015) {
      x = 0.015 + (x - 0.015) * 0.38;
    }
    if (side === 'left' && x < -0.012) {
      x = -0.012 + (x + 0.012) * 0.36;
      // Carve distinct anterior cardiac notch for left lung
      if (y < 0.01 && y > -0.10 && z > -0.01) {
        x += 0.026 * Math.exp(-Math.pow((y + 0.045) / 0.05, 2));
      }
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildHumanAnatomyModel(maxAnisotropy = 4): BuiltAnatomyModel {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const texSet: AnatomyTextureSet = createAnatomyTextureSet(maxAnisotropy);
  disposables.push(texSet);

  const root = new THREE.Group();
  root.name = 'human_anatomy_root';

  const systemGroups: Record<BodySystemId, THREE.Group> = {
    skeletal: new THREE.Group(),
    muscular: new THREE.Group(),
    cardiovascular: new THREE.Group(),
    respiratory: new THREE.Group(),
    nervous: new THREE.Group(),
    digestive: new THREE.Group(),
    urinary: new THREE.Group(),
    endocrine: new THREE.Group(),
  };

  Object.entries(systemGroups).forEach(([id, grp]) => {
    grp.name = `system_${id}`;
    root.add(grp);
  });

  const shellGroup = new THREE.Group();
  shellGroup.name = 'body_ghost_shell';
  root.add(shellGroup);

  const stageGroup = new THREE.Group();
  stageGroup.name = 'specimen_stage_plinth';
  root.add(stageGroup);

  const organGroups: Record<string, THREE.Group> = {};
  const organMeshes: Record<string, THREE.Mesh[]> = {};
  const organMaterials: Record<string, THREE.MeshPhysicalMaterial[]> = {};
  const baseMatState = new WeakMap<
    THREE.MeshPhysicalMaterial,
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

  const shellMaterials: THREE.MeshPhysicalMaterial[] = [];
  const allPickMeshes: THREE.Mesh[] = [];
  const anchors: Record<string, THREE.Vector3> = {};

  function getOrCreateOrganGroup(organId: string, systemId: BodySystemId): THREE.Group {
    if (!organGroups[organId]) {
      const g = new THREE.Group();
      g.name = `organ_${organId}`;
      g.userData.organId = organId;
      g.userData.systemId = systemId;
      g.userData.basePos = new THREE.Vector3(0, 0, 0);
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
    } = {}
  ): THREE.MeshPhysicalMaterial {
    const opacity = opts.opacity ?? 1.0;
    const mat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(colorHex),
        map: opts.map ?? null,
        roughness: opts.roughness ?? 0.5,
        metalness: opts.metalness ?? 0.02,
        clearcoat: opts.clearcoat ?? 0.22,
        clearcoatRoughness: opts.clearcoatRoughness ?? 0.34,
        sheen: opts.sheen ?? 0.16,
        sheenRoughness: 0.65,
        sheenColor: new THREE.Color(opts.sheenColor ?? '#ffeae3'),
        transparent: opacity < 1,
        opacity,
        depthWrite: opacity >= 0.99,
        bumpMap: opts.bumpMap ?? null,
        bumpScale: opts.bumpMap ? opts.bumpScale ?? 0.01 : 0,
      })
    );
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
    material: THREE.MeshPhysicalMaterial,
    pos: [number, number, number] = [0, 0, 0],
    rot: [number, number, number] = [0, 0, 0],
    scale: [number, number, number] = [1, 1, 1]
  ): THREE.Mesh {
    trackGeo(geometry);
    const grp = getOrCreateOrganGroup(organId, systemId);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.scale.set(scale[0], scale[1], scale[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.organId = organId;
    mesh.userData.systemId = systemId;
    grp.add(mesh);
    organMeshes[organId].push(mesh);
    if (!organMaterials[organId].includes(material)) {
      organMaterials[organId].push(material);
    }
    allPickMeshes.push(mesh);
    return mesh;
  }

  function tube(
    points: Array<[number, number, number]>,
    radius: number,
    radialSeg = 11,
    tubularSeg = 22
  ): THREE.TubeGeometry {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    return trackGeo(new THREE.TubeGeometry(curve, tubularSeg, radius, radialSeg, false));
  }

  // ── 0. CALIBRATED SPECIMEN STAGE PLINTH & FRESNEL GLASS BODY SHELL ────────
  const plinthY = -0.96;
  const plinthMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.95, 0.95)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: texSet.stageRingAlbedo,
        transparent: true,
        depthWrite: false,
      })
    )
  );
  plinthMesh.rotation.x = -Math.PI / 2;
  plinthMesh.position.y = plinthY + 0.003;
  plinthMesh.raycast = () => {};
  stageGroup.add(plinthMesh);

  // Subtle low architectural base disc
  const plinthBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.39, 0.42, 0.018, 48)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: '#dedcd5',
        roughness: 0.72,
        metalness: 0.06,
      })
    )
  );
  plinthBase.position.y = plinthY - 0.01;
  plinthBase.receiveShadow = true;
  plinthBase.raycast = () => {};
  stageGroup.add(plinthBase);

  // Fresnel Rim Glass Shell Material
  const shellMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#d2d6dc'),
      roughness: 0.25,
      metalness: 0.04,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.FrontSide,
    })
  );
  // Subtle view-angle Fresnel edge glow so interior organs read crisply while silhouette stays glassy
  shellMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      float fres = pow(clamp(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.1);
      gl_FragColor.a *= (0.42 + fres * 1.45);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.95, 0.96, 0.98), fres * 0.35);
      #include <dithering_fragment>
      `
    );
  };
  shellMaterials.push(shellMat);

  const addShellPart = (
    geo: THREE.BufferGeometry,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    scl: [number, number, number] = [1, 1, 1]
  ) => {
    trackGeo(geo);
    const m = new THREE.Mesh(geo, shellMat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.scale.set(scl[0], scl[1], scl[2]);
    m.raycast = () => {};
    m.renderOrder = 4;
    shellGroup.add(m);
  };

  // Head + Jawline + Neck + Lathe Sculpted Torso + Limbs + Feet resting on Plinth
  addShellPart(new THREE.SphereGeometry(0.116, 26, 20), [0, 0.725, 0.008], [0, 0, 0], [0.87, 1.13, 0.96]);
  addShellPart(new THREE.CylinderGeometry(0.054, 0.066, 0.13, 20), [0, 0.56, 0]);
  const torsoPts = [
    new THREE.Vector2(0.01, -0.34),
    new THREE.Vector2(0.168, -0.31),
    new THREE.Vector2(0.156, -0.15),
    new THREE.Vector2(0.142, 0.02),
    new THREE.Vector2(0.178, 0.22),
    new THREE.Vector2(0.212, 0.41),
    new THREE.Vector2(0.162, 0.50),
    new THREE.Vector2(0.068, 0.525),
  ];
  addShellPart(new THREE.LatheGeometry(torsoPts, 32), [0, 0, 0], [0, 0, 0], [1.08, 1.0, 0.68]);

  for (const side of [-1, 1]) {
    // Upper arm + Deltoid + Forearm + Hand
    addShellPart(new THREE.CapsuleGeometry(0.05, 0.26, 10, 16), [side * 0.246, 0.275, -0.008], [0.04, 0, side * -0.14]);
    addShellPart(new THREE.CapsuleGeometry(0.039, 0.24, 10, 14), [side * 0.28, -0.015, 0.022], [-0.14, 0, side * -0.06]);
    addShellPart(new THREE.SphereGeometry(0.035, 12, 10), [side * 0.292, -0.18, 0.046], [0, 0, side * -0.06], [0.65, 1.45, 0.52]);
    // Thigh + Knee + Calf + Foot planted at y = plinthY (-0.96)
    addShellPart(new THREE.CapsuleGeometry(0.072, 0.36, 10, 16), [side * 0.106, -0.49, 0], [0, 0, side * 0.03], [0.95, 1, 1.0]);
    addShellPart(new THREE.CapsuleGeometry(0.052, 0.30, 10, 14), [side * 0.112, -0.78, -0.008], [0, 0, side * 0.01], [0.92, 1, 0.96]);
    addShellPart(new THREE.BoxGeometry(0.075, 0.04, 0.14), [side * 0.115, -0.94, 0.028]);
  }

  // ── 1. NERVOUS SYSTEM ─────────────────────────────────────────────────────
  const matCerebrum = createOrganMaterial('#ffffff', {
    map: texSet.brainAlbedo,
    bumpMap: texSet.brainBump,
    bumpScale: 0.015,
    roughness: 0.44,
    clearcoat: 0.32,
  });
  addPart('cerebrum', 'nervous', new THREE.SphereGeometry(0.079, 28, 22), matCerebrum, [-0.034, 0.755, 0.005], [0, 0, 0.06], [0.76, 0.88, 1.07]);
  addPart('cerebrum', 'nervous', new THREE.SphereGeometry(0.079, 28, 22), matCerebrum, [0.034, 0.755, 0.005], [0, 0, -0.06], [0.76, 0.88, 1.07]);
  // Corpus callosum bridge inside longitudinal fissure
  addPart('cerebrum', 'nervous', new THREE.BoxGeometry(0.026, 0.018, 0.064), createOrganMaterial('#efe4cd', { roughness: 0.5 }), [0, 0.745, 0.005]);
  anchors['cerebrum'] = new THREE.Vector3(0, 0.79, 0.06);

  const matCerebellum = createOrganMaterial('#ffffff', {
    map: texSet.cerebellumAlbedo,
    roughness: 0.48,
    clearcoat: 0.22,
  });
  addPart('cerebellum', 'nervous', new THREE.SphereGeometry(0.037, 20, 16), matCerebellum, [-0.026, 0.675, -0.045], [0, 0, 0], [0.92, 0.74, 0.82]);
  addPart('cerebellum', 'nervous', new THREE.SphereGeometry(0.037, 20, 16), matCerebellum, [0.026, 0.675, -0.045], [0, 0, 0], [0.92, 0.74, 0.82]);
  addPart('cerebellum', 'nervous', new THREE.CylinderGeometry(0.015, 0.011, 0.09, 14), createOrganMaterial('#ebd5aa', { roughness: 0.46 }), [0, 0.642, -0.02], [-0.15, 0, 0]);
  anchors['cerebellum'] = new THREE.Vector3(0, 0.66, -0.06);

  const matCord = createOrganMaterial('#f0ca54', { roughness: 0.38, clearcoat: 0.25 });
  addPart(
    'spinal_cord',
    'nervous',
    buildVariableRadiusTube(
      [[0, 0.61, -0.035], [0, 0.42, -0.055], [0, 0.22, -0.062], [0, 0.0, -0.048], [0, -0.17, -0.052]],
      (t) => 0.0105 - t * 0.0028,
      undefined,
      26,
      10
    ),
    matCord
  );
  for (const side of [-1, 1]) {
    addPart('spinal_cord', 'nervous', tube([[side * 0.01, 0.49, -0.045], [side * 0.14, 0.45, -0.02], [side * 0.24, 0.30, -0.01], [side * 0.275, 0.02, 0.025]], 0.0044, 7, 18), matCord);
    addPart('spinal_cord', 'nervous', tube([[side * 0.02, -0.17, -0.05], [side * 0.09, -0.29, -0.03], [side * 0.11, -0.52, -0.01], [side * 0.112, -0.82, 0]], 0.005, 7, 18), matCord);
  }
  anchors['spinal_cord'] = new THREE.Vector3(0, 0.24, -0.06);

  // ── 2. RESPIRATORY SYSTEM ─────────────────────────────────────────────────
  const matTrachea = createOrganMaterial('#d69a94', { roughness: 0.46, clearcoat: 0.26 });
  const matCartilage = createOrganMaterial('#cbd5e1', { roughness: 0.34, clearcoat: 0.45 });
  // Larynx thyroid cartilage shield + tracheal tube
  addPart('trachea_bronchi', 'respiratory', new THREE.CylinderGeometry(0.021, 0.017, 0.042, 16), matCartilage, [0, 0.562, 0.016]);
  addPart('trachea_bronchi', 'respiratory', tube([[0, 0.54, 0.012], [0, 0.44, 0.008], [0, 0.36, 0.002]], 0.0125, 14, 16), matTrachea);
  for (let r = 0; r < 9; r++) {
    addPart('trachea_bronchi', 'respiratory', new THREE.TorusGeometry(0.0135, 0.0024, 7, 16), matCartilage, [0, 0.52 - r * 0.017, 0.01 - r * 0.0008], [Math.PI / 2, 0, 0]);
  }
  // Primary & Lobar Bronchial Bifurcation into Hila
  addPart('trachea_bronchi', 'respiratory', tube([[0, 0.36, 0.002], [-0.052, 0.32, 0.0], [-0.092, 0.285, -0.005]], 0.009, 10, 12), matTrachea);
  addPart('trachea_bronchi', 'respiratory', tube([[-0.076, 0.30, -0.002], [-0.115, 0.34, -0.005]], 0.0052, 8, 8), matTrachea);
  addPart('trachea_bronchi', 'respiratory', tube([[-0.082, 0.295, -0.003], [-0.125, 0.23, -0.012]], 0.0055, 8, 8), matTrachea);
  addPart('trachea_bronchi', 'respiratory', tube([[0, 0.36, 0.002], [0.056, 0.328, 0.0], [0.096, 0.288, -0.005]], 0.0085, 10, 12), matTrachea);
  addPart('trachea_bronchi', 'respiratory', tube([[0.082, 0.302, -0.002], [0.122, 0.345, -0.005]], 0.005, 8, 8), matTrachea);
  addPart('trachea_bronchi', 'respiratory', tube([[0.086, 0.295, -0.003], [0.128, 0.235, -0.012]], 0.0054, 8, 8), matTrachea);
  anchors['trachea_bronchi'] = new THREE.Vector3(0, 0.48, 0.03);

  const matLung = createOrganMaterial('#ffffff', {
    map: texSet.lungAlbedo,
    bumpMap: texSet.lungBump,
    bumpScale: 0.006,
    roughness: 0.56,
    clearcoat: 0.25,
    sheen: 0.25,
  });
  const rLungMesh = addPart('right_lung', 'respiratory', buildLungBodyGeometry('right'), matLung, [-0.098, 0.288, 0.004], [0.04, 0, 0.08]);
  // Right Lung horizontal & oblique interlobar fissure lines
  const matFissure = createOrganMaterial('#7b3c41', { roughness: 0.68, clearcoat: 0.05 });
  addPart('right_lung', 'respiratory', tube([[-0.155, 0.31, 0.032], [-0.11, 0.305, 0.072], [-0.045, 0.298, 0.045]], 0.0022, 6, 12), matFissure);
  addPart('right_lung', 'respiratory', tube([[-0.158, 0.32, -0.042], [-0.145, 0.24, 0.045], [-0.058, 0.175, 0.068]], 0.0022, 6, 12), matFissure);
  anchors['right_lung'] = new THREE.Vector3(-0.11, 0.30, 0.06);

  const lLungMesh = addPart('left_lung', 'respiratory', buildLungBodyGeometry('left'), matLung, [0.104, 0.294, 0.004], [0.04, 0, -0.09]);
  addPart('left_lung', 'respiratory', tube([[0.154, 0.325, -0.042], [0.145, 0.242, 0.044], [0.068, 0.18, 0.066]], 0.0022, 6, 12), matFissure);
  anchors['left_lung'] = new THREE.Vector3(0.11, 0.30, 0.06);

  const matDiaphragm = createOrganMaterial('#ffffff', {
    map: texSet.muscleAlbedo,
    bumpMap: texSet.muscleBump,
    bumpScale: 0.005,
    roughness: 0.56,
    clearcoat: 0.15,
  });
  const diaphragmMesh = addPart('diaphragm', 'respiratory', new THREE.SphereGeometry(0.148, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.44), matDiaphragm, [0, 0.09, -0.005], [0.05, 0, 0], [1.08, 0.48, 0.72]);
  anchors['diaphragm'] = new THREE.Vector3(0, 0.14, 0.06);

  // ── 3. CARDIOVASCULAR SYSTEM ──────────────────────────────────────────────
  const matHeart = createOrganMaterial('#ffffff', {
    map: texSet.heartAlbedo,
    bumpMap: texSet.heartBump,
    bumpScale: 0.007,
    roughness: 0.34,
    clearcoat: 0.48,
    clearcoatRoughness: 0.22,
  });
  const matAtrium = createOrganMaterial('#9c222a', { roughness: 0.4, clearcoat: 0.38 });
  // Sculpted Ventricular Cone tapering down-left to cardiac apex
  const heartBody = addPart(
    'heart',
    'cardiovascular',
    buildVariableRadiusTube(
      [[0.002, 0.292, 0.024], [0.018, 0.258, 0.038], [0.036, 0.222, 0.052], [0.051, 0.194, 0.062]],
      (t) => 0.042 * (1 - t * 0.56) + Math.sin(t * Math.PI) * 0.011,
      (t) => 0.038 * (1 - t * 0.54) + Math.sin(t * Math.PI) * 0.009,
      20,
      20
    ),
    matHeart
  );
  // Right Atrium & Left Auricle + Pulmonary Trunk
  const heartRightAtrium = addPart('heart', 'cardiovascular', new THREE.SphereGeometry(0.025, 16, 14), matAtrium, [-0.018, 0.292, 0.032]);
  const heartLeftAtrium = addPart('heart', 'cardiovascular', new THREE.SphereGeometry(0.023, 16, 14), matAtrium, [0.036, 0.296, 0.018]);
  addPart(
    'heart',
    'cardiovascular',
    tube([[0.012, 0.28, 0.042], [0.018, 0.33, 0.036], [-0.025, 0.342, 0.01]], 0.0085, 9, 12),
    createOrganMaterial('#43659b', { roughness: 0.4, clearcoat: 0.28 })
  );
  addPart(
    'heart',
    'cardiovascular',
    tube([[0.018, 0.33, 0.036], [0.058, 0.34, 0.012]], 0.008, 9, 10),
    createOrganMaterial('#43659b', { roughness: 0.4, clearcoat: 0.28 })
  );
  anchors['heart'] = new THREE.Vector3(0.03, 0.26, 0.095);

  const matAorta = createOrganMaterial('#d92c2f', { roughness: 0.32, clearcoat: 0.34 });
  addPart(
    'aorta_arteries',
    'cardiovascular',
    buildVariableRadiusTube(
      [[0.01, 0.295, 0.03], [0.0, 0.372, 0.025], [0.024, 0.392, -0.01], [0.018, 0.26, -0.028], [0.008, 0.02, -0.028], [0.006, -0.14, -0.022]],
      (t) => 0.0135 * (1 - t * 0.26),
      undefined,
      30,
      12
    ),
    matAorta
  );
  for (const side of [-1, 1]) {
    addPart('aorta_arteries', 'cardiovascular', tube([[0.005, 0.385, 0.01], [side * 0.024, 0.52, 0.008], [side * 0.03, 0.67, 0.01]], 0.0056, 8, 14), matAorta);
    addPart('aorta_arteries', 'cardiovascular', tube([[0.006, -0.14, -0.022], [side * 0.065, -0.24, -0.005], [side * 0.092, -0.46, 0.01], [side * 0.098, -0.82, 0.01]], 0.0068, 8, 18), matAorta);
    addPart('aorta_arteries', 'cardiovascular', tube([[side * 0.02, 0.38, 0.01], [side * 0.14, 0.42, 0.0], [side * 0.24, 0.28, 0.0], [side * 0.275, 0.01, 0.025]], 0.0052, 7, 14), matAorta);
    // Renal arteries feeding kidneys
    addPart('aorta_arteries', 'cardiovascular', tube([[0.008, 0.032, -0.028], [side * 0.044, side < 0 ? 0.025 : 0.04, -0.036]], 0.0038, 6, 8), matAorta);
  }
  anchors['aorta_arteries'] = new THREE.Vector3(-0.01, 0.395, 0.04);

  const matVein = createOrganMaterial('#2e62a0', { roughness: 0.38, clearcoat: 0.24 });
  addPart('vena_cava_veins', 'cardiovascular', tube([[-0.026, 0.43, 0.02], [-0.022, 0.31, 0.022]], 0.011, 10, 10), matVein);
  addPart('vena_cava_veins', 'cardiovascular', tube([[-0.02, 0.25, 0.008], [-0.018, 0.08, -0.012], [-0.016, -0.14, -0.018]], 0.0115, 10, 18), matVein);
  for (const side of [-1, 1]) {
    addPart('vena_cava_veins', 'cardiovascular', tube([[-0.026, 0.43, 0.02], [side * 0.036, 0.54, 0.012], [side * 0.038, 0.66, 0.012]], 0.0054, 8, 12), matVein);
    addPart('vena_cava_veins', 'cardiovascular', tube([[-0.016, -0.14, -0.018], [side * 0.072, -0.25, -0.002], [side * 0.10, -0.48, 0.012], [side * 0.106, -0.82, 0.012]], 0.0068, 8, 16), matVein);
    addPart('vena_cava_veins', 'cardiovascular', tube([[-0.018, 0.032, -0.014], [side * 0.044, side < 0 ? 0.022 : 0.038, -0.034]], 0.0038, 6, 8), matVein);
  }
  anchors['vena_cava_veins'] = new THREE.Vector3(-0.04, 0.36, 0.04);

  // ── 4. DIGESTIVE SYSTEM ───────────────────────────────────────────────────
  const matLiver = createOrganMaterial('#ffffff', {
    map: texSet.liverAlbedo,
    roughness: 0.32,
    clearcoat: 0.46,
    clearcoatRoughness: 0.24,
  });
  addPart('liver', 'digestive', new THREE.SphereGeometry(0.088, 24, 18), matLiver, [-0.074, 0.088, 0.028], [0.16, 0.22, -0.28], [1.18, 0.68, 0.86]);
  addPart('liver', 'digestive', new THREE.SphereGeometry(0.056, 20, 16), matLiver, [0.02, 0.102, 0.044], [0.1, -0.1, -0.15], [1.0, 0.55, 0.65]);
  // Falciform ligament divider
  addPart('liver', 'digestive', new THREE.BoxGeometry(0.006, 0.058, 0.042), createOrganMaterial('#d6c6b8', { roughness: 0.45 }), [-0.015, 0.095, 0.068], [0.12, 0, -0.12]);
  // Gallbladder + Common bile duct
  const matGallbladder = createOrganMaterial('#2f7842', { roughness: 0.28, clearcoat: 0.55 });
  addPart('liver', 'digestive', new THREE.SphereGeometry(0.016, 14, 12), matGallbladder, [-0.055, 0.042, 0.07], [0.5, 0, -0.2], [0.76, 1.48, 0.76]);
  addPart('liver', 'digestive', tube([[-0.052, 0.048, 0.064], [-0.032, 0.035, 0.042], [-0.014, 0.022, 0.02]], 0.003, 6, 8), matGallbladder);
  anchors['liver'] = new THREE.Vector3(-0.08, 0.10, 0.085);

  const matStomach = createOrganMaterial('#cf724e', { roughness: 0.4, clearcoat: 0.32, sheen: 0.22 });
  // Esophagus
  addPart('stomach', 'digestive', tube([[0, 0.495, -0.008], [0, 0.31, -0.014], [0.008, 0.15, -0.006], [0.042, 0.115, 0.024]], 0.0098, 10, 20), matStomach);
  // Sculpted J-shaped Stomach (Fundus dome -> Greater Curvature Body -> Narrow Pyloric Antrum -> Duodenal C-loop)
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
      28,
      18
    ),
    matStomach
  );
  anchors['stomach'] = new THREE.Vector3(0.085, 0.082, 0.075);

  const matPancreas = createOrganMaterial('#cfa35a', { roughness: 0.54, clearcoat: 0.18 });
  addPart(
    'pancreas_spleen',
    'digestive',
    buildVariableRadiusTube(
      [[-0.022, 0.015, 0.004], [0.018, 0.032, -0.006], [0.062, 0.045, -0.012], [0.096, 0.055, -0.018]],
      (t) => 0.022 * (1 - t * 0.58),
      undefined,
      16,
      12
    ),
    matPancreas
  );
  anchors['pancreas_spleen'] = new THREE.Vector3(0.02, 0.03, 0.02);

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
    const x = Math.sin(t * Math.PI * 5.6) * 0.064;
    const y = -0.012 - t * 0.168;
    const z = 0.036 + Math.cos(t * Math.PI * 6.4) * 0.018;
    smPts.push([x, y, z]);
  }
  addPart('small_intestine', 'digestive', tube(smPts, 0.0145, 11, 64), matSmallInt);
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
      12,
      44
    ),
    matColon
  );
  anchors['large_intestine'] = new THREE.Vector3(-0.10, -0.04, 0.055);

  // ── 5. URINARY SYSTEM ─────────────────────────────────────────────────────
  const matKidney = createOrganMaterial('#8a3843', { roughness: 0.34, clearcoat: 0.42 });
  addPart('kidneys', 'urinary', buildKidneyGeometry(-1), matKidney, [-0.058, 0.025, -0.038], [0.1, 0.22, 0.08]);
  addPart('kidneys', 'urinary', buildKidneyGeometry(1), matKidney, [0.058, 0.042, -0.038], [0.1, -0.22, -0.08]);
  anchors['kidneys'] = new THREE.Vector3(-0.065, 0.03, -0.05);

  const matUrinaryTube = createOrganMaterial('#be7b6e', { roughness: 0.42, clearcoat: 0.24 });
  for (const side of [-1, 1]) {
    addPart('ureters_bladder', 'urinary', tube([[side * 0.046, side < 0 ? 0.012 : 0.028, -0.034], [side * 0.042, -0.11, -0.022], [side * 0.022, -0.225, 0.018]], 0.0042, 8, 16), matUrinaryTube);
  }
  addPart('ureters_bladder', 'urinary', new THREE.SphereGeometry(0.036, 18, 16), matUrinaryTube, [0, -0.242, 0.028], [0.15, 0, 0], [1.04, 0.9, 0.9]);
  anchors['ureters_bladder'] = new THREE.Vector3(0, -0.24, 0.065);

  // ── 6. ENDOCRINE & LYMPHATIC ──────────────────────────────────────────────
  const matThyroid = createOrganMaterial('#cc707f', { roughness: 0.42, clearcoat: 0.28 });
  addPart('thyroid', 'endocrine', new THREE.SphereGeometry(0.016, 14, 12), matThyroid, [-0.016, 0.525, 0.022], [0, 0, 0.15], [0.72, 1.28, 0.65]);
  addPart('thyroid', 'endocrine', new THREE.SphereGeometry(0.016, 14, 12), matThyroid, [0.016, 0.525, 0.022], [0, 0, -0.15], [0.72, 1.28, 0.65]);
  addPart('thyroid', 'endocrine', new THREE.BoxGeometry(0.022, 0.012, 0.008), matThyroid, [0, 0.522, 0.026]);
  anchors['thyroid'] = new THREE.Vector3(0, 0.53, 0.055);

  const matAdrenal = createOrganMaterial('#daa43d', { roughness: 0.46, clearcoat: 0.2 });
  addPart('adrenals', 'endocrine', new THREE.ConeGeometry(0.017, 0.022, 10), matAdrenal, [-0.056, 0.076, -0.036], [0, 0, 0.12]);
  addPart('adrenals', 'endocrine', new THREE.ConeGeometry(0.017, 0.022, 10), matAdrenal, [0.056, 0.094, -0.036], [0, 0, -0.12]);
  anchors['adrenals'] = new THREE.Vector3(0.06, 0.10, -0.04);

  const matSpleen = createOrganMaterial('#74395c', { roughness: 0.34, clearcoat: 0.38 });
  addPart('spleen', 'endocrine', new THREE.SphereGeometry(0.036, 18, 16), matSpleen, [0.118, 0.088, -0.022], [0.2, 0.4, -0.35], [0.64, 1.24, 0.92]);
  anchors['spleen'] = new THREE.Vector3(0.132, 0.09, 0.0);

  // ── 7. SKELETAL SYSTEM (Bone vs Hyaline Costal Cartilage & Teeth) ─────────
  const matBone = createOrganMaterial('#ffffff', {
    map: texSet.boneAlbedo,
    bumpMap: texSet.boneBump,
    bumpScale: 0.005,
    roughness: 0.72,
    metalness: 0.01,
    clearcoat: 0.04,
  });
  const matEnamel = createOrganMaterial('#f8f6ef', { roughness: 0.22, clearcoat: 0.55 });
  const matCostalCart = createOrganMaterial('#b6c2cd', { roughness: 0.34, clearcoat: 0.42 });

  // Cranium Vault + Zygomatic Cheekbones + Nose Bridge + Mandible + Teeth Arcades
  addPart('skull', 'skeletal', new THREE.SphereGeometry(0.095, 24, 20), matBone, [0, 0.755, -0.006], [0, 0, 0], [0.84, 1.02, 0.98]);
  // Brow supraorbital ridge
  addPart('skull', 'skeletal', new THREE.CylinderGeometry(0.012, 0.012, 0.096, 10), matBone, [0, 0.73, 0.072], [0, 0, Math.PI / 2], [1, 1, 0.7]);
  // Nasal bridge & Maxilla cheekbones
  addPart('skull', 'skeletal', new THREE.BoxGeometry(0.024, 0.038, 0.032), matBone, [0, 0.706, 0.072], [-0.22, 0, 0]);
  addPart('skull', 'skeletal', new THREE.BoxGeometry(0.094, 0.042, 0.068), matBone, [0, 0.684, 0.04]);
  for (const side of [-1, 1]) {
    // Zygomatic arches framing recessed orbits
    addPart('skull', 'skeletal', tube([[side * 0.036, 0.715, 0.074], [side * 0.068, 0.705, 0.048], [side * 0.072, 0.705, 0.008]], 0.0065, 7, 10), matBone);
  }
  // Jaw + Upper/Lower Dental Arcades
  addPart('skull', 'skeletal', tube([[-0.058, 0.692, 0.014], [-0.048, 0.642, 0.038], [0, 0.632, 0.074], [0.048, 0.642, 0.038], [0.058, 0.692, 0.014]], 0.012, 9, 18), matBone);
  addPart('skull', 'skeletal', new THREE.TorusGeometry(0.03, 0.0055, 7, 16, Math.PI), matEnamel, [0, 0.662, 0.044], [Math.PI / 2, 0, 0]);
  addPart('skull', 'skeletal', new THREE.TorusGeometry(0.028, 0.0052, 7, 16, Math.PI), matEnamel, [0, 0.649, 0.044], [Math.PI / 2, 0, 0]);
  anchors['skull'] = new THREE.Vector3(0, 0.77, 0.085);

  // Vertebral Column + Intervertebral Discs + Dorsal Processes + Pelvis
  for (let v = 0; v < 21; v++) {
    const y = 0.59 - v * 0.036;
    const zCurve = Math.sin(v * 0.28) * 0.018 - 0.048;
    const r = 0.016 + v * 0.00055;
    addPart('vertebral_column', 'skeletal', new THREE.CylinderGeometry(r, r * 1.05, 0.021, 12), matBone, [0, y, zCurve]);
    addPart('vertebral_column', 'skeletal', new THREE.BoxGeometry(0.007, 0.014, 0.022), matBone, [0, y - 0.004, zCurve - r - 0.009], [-0.35, 0, 0]);
    if (v < 20) {
      addPart('vertebral_column', 'skeletal', new THREE.CylinderGeometry(r * 0.94, r * 0.94, 0.008, 12), matCostalCart, [0, y - 0.016, zCurve]);
    }
  }
  addPart('vertebral_column', 'skeletal', new THREE.SphereGeometry(0.076, 18, 14), matBone, [-0.095, -0.22, -0.012], [0.25, -0.35, -0.45], [0.98, 1.08, 0.42]);
  addPart('vertebral_column', 'skeletal', new THREE.SphereGeometry(0.076, 18, 14), matBone, [0.095, -0.22, -0.012], [0.25, 0.35, 0.45], [0.98, 1.08, 0.42]);
  addPart('vertebral_column', 'skeletal', new THREE.ConeGeometry(0.048, 0.11, 12), matBone, [0, -0.23, -0.048], [Math.PI + 0.18, 0, 0]);
  anchors['vertebral_column'] = new THREE.Vector3(0, -0.20, -0.05);

  // Manubrium + Sternal Body + Xiphoid + Bony Ribs transitioning to Costal Cartilage
  addPart('rib_cage', 'skeletal', new THREE.BoxGeometry(0.042, 0.052, 0.015), matBone, [0, 0.425, 0.098], [0.18, 0, 0]);
  addPart('rib_cage', 'skeletal', new THREE.BoxGeometry(0.028, 0.145, 0.013), matBone, [0, 0.325, 0.106], [0.06, 0, 0]);
  addPart('rib_cage', 'skeletal', new THREE.ConeGeometry(0.011, 0.032, 6), matCostalCart, [0, 0.238, 0.102], [Math.PI, 0, 0]);

  for (let i = 0; i < 10; i++) {
    const y = 0.43 - i * 0.032;
    const w = 0.104 + Math.sin((i / 9) * Math.PI * 0.85) * 0.065;
    const d = 0.082 + Math.sin((i / 9) * Math.PI * 0.85) * 0.034;
    for (const side of [-1, 1]) {
      // Bony lateral-posterior rib segment
      const bonePts: Array<[number, number, number]> = [
        [side * 0.02, y + 0.015, -0.055],
        [side * w * 0.78, y + 0.005, -0.03],
        [side * w, y - 0.01, 0.026],
        [side * w * 0.64, y - 0.022, d * 0.9],
      ];
      addPart('rib_cage', 'skeletal', tube(bonePts, 0.0066, 7, 14), matBone);

      // Anterior hyaline costal cartilage joining sternum (ribs 1-7 direct, 8-10 coastal arch)
      if (i < 9) {
        const endX = side * (i < 6 ? 0.016 : 0.062);
        const endY = y - 0.018 + (i >= 6 ? (i - 5) * 0.016 : 0);
        addPart(
          'rib_cage',
          'skeletal',
          tube([[side * w * 0.64, y - 0.022, d * 0.9], [endX, endY, d * 0.97]], 0.0058, 6, 8),
          matCostalCart
        );
      }
    }
  }
  anchors['rib_cage'] = new THREE.Vector3(0, 0.33, 0.125);

  // Clavicles + Humeri + Forearms + Femurs + Tibiae with Epiphyseal Joint Knobs
  for (const side of [-1, 1]) {
    addPart('limb_bones', 'skeletal', tube([[side * 0.022, 0.465, 0.085], [side * 0.10, 0.48, 0.068], [side * 0.188, 0.468, 0.01]], 0.009, 8, 12), matBone);
    addPart('limb_bones', 'skeletal', new THREE.SphereGeometry(0.022, 12, 10), matBone, [side * 0.215, 0.435, -0.005]);
    addPart('limb_bones', 'skeletal', new THREE.CylinderGeometry(0.016, 0.013, 0.30, 11), matBone, [side * 0.242, 0.28, -0.008], [0.04, 0, side * -0.14]);
    addPart('limb_bones', 'skeletal', new THREE.CylinderGeometry(0.013, 0.011, 0.26, 11), matBone, [side * 0.28, -0.01, 0.018], [-0.14, 0, side * -0.06]);
    addPart('limb_bones', 'skeletal', new THREE.SphereGeometry(0.026, 12, 10), matBone, [side * 0.095, -0.28, 0.0]);
    addPart('limb_bones', 'skeletal', new THREE.CylinderGeometry(0.023, 0.019, 0.40, 12), matBone, [side * 0.106, -0.49, 0.0], [0, 0, side * 0.03]);
    addPart('limb_bones', 'skeletal', new THREE.SphereGeometry(0.025, 12, 10), matBone, [side * 0.112, -0.68, 0.0]);
    addPart('limb_bones', 'skeletal', new THREE.CylinderGeometry(0.018, 0.014, 0.30, 11), matBone, [side * 0.112, -0.82, -0.005], [0, 0, side * 0.01]);
  }
  anchors['limb_bones'] = new THREE.Vector3(-0.24, 0.30, 0.02);

  // ── 8. MUSCULAR SYSTEM (Striated Muscle Texture) ──────────────────────────
  const matMuscle = createOrganMaterial('#ffffff', {
    map: texSet.muscleAlbedo,
    bumpMap: texSet.muscleBump,
    bumpScale: 0.007,
    roughness: 0.56,
    metalness: 0.02,
    clearcoat: 0.12,
  });
  for (const side of [-1, 1]) {
    addPart('pectoralis_deltoids', 'muscular', new THREE.SphereGeometry(0.076, 18, 14), matMuscle, [side * 0.082, 0.355, 0.095], [0.1, side * 0.18, side * -0.22], [1.18, 0.85, 0.48]);
    addPart('pectoralis_deltoids', 'muscular', new THREE.SphereGeometry(0.056, 16, 14), matMuscle, [side * 0.225, 0.425, 0.0], [0, 0, side * 0.28], [0.92, 1.32, 0.95]);
  }
  anchors['pectoralis_deltoids'] = new THREE.Vector3(-0.10, 0.36, 0.14);

  for (const side of [-1, 1]) {
    for (let seg = 0; seg < 3; seg++) {
      addPart('rectus_abdominis', 'muscular', new THREE.SphereGeometry(0.036, 14, 12), matMuscle, [side * 0.038, 0.14 - seg * 0.078, 0.098], [0, 0, 0], [0.95, 1.05, 0.55]);
    }
    addPart('rectus_abdominis', 'muscular', new THREE.SphereGeometry(0.065, 16, 14), matMuscle, [side * 0.125, 0.04, 0.03], [0, side * 0.3, 0], [0.56, 2.05, 0.92]);
  }
  anchors['rectus_abdominis'] = new THREE.Vector3(0.05, 0.05, 0.13);

  for (const side of [-1, 1]) {
    addPart('quadriceps_traps', 'muscular', new THREE.CapsuleGeometry(0.054, 0.32, 10, 14), matMuscle, [side * 0.106, -0.50, 0.015], [0, 0, side * 0.03]);
    addPart('quadriceps_traps', 'muscular', new THREE.CapsuleGeometry(0.038, 0.24, 8, 12), matMuscle, [side * 0.112, -0.78, -0.018], [0, 0, side * 0.01]);
    addPart('quadriceps_traps', 'muscular', new THREE.SphereGeometry(0.076, 16, 14), matMuscle, [side * 0.072, 0.405, -0.075], [-0.15, 0, side * -0.25], [1.05, 1.48, 0.42]);
  }
  anchors['quadriceps_traps'] = new THREE.Vector3(-0.11, -0.48, 0.07);

  // Compute accurate bounding box & center
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  const radius = box.getSize(new THREE.Vector3()).length() * 0.5;

  let curSelected: string | null = null;
  let curHovered: string | null = null;
  let curIsolated: string | null = null;
  let curXRay = false;
  let curShellMode: 'ghost' | 'hidden' = 'ghost';
  let curClipPlane: THREE.Plane | null = null;

  function applyMaterialStates() {
    for (const organ of ORGANS) {
      const mats = organMaterials[organ.id] || [];
      const isSelected = curSelected === organ.id;
      const isHovered = curHovered === organ.id;
      const isDimmedByIsolation = curIsolated !== null && curIsolated !== organ.id;

      for (const m of mats) {
        const base = baseMatState.get(m);
        if (!base) continue;

        m.clippingPlanes = curClipPlane ? [curClipPlane] : [];
        m.clipShadows = true;

        if (isDimmedByIsolation) {
          m.color.copy(base.color);
          m.transparent = true;
          m.opacity = 0.08;
          m.depthWrite = false;
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        } else if (curXRay) {
          m.color.copy(base.color);
          m.transparent = true;
          m.opacity = isSelected ? 0.94 : isHovered ? 0.76 : 0.32;
          m.depthWrite = isSelected;
          m.emissive.copy(isSelected || isHovered ? ACCENT_ORANGE : base.color);
          m.emissiveIntensity = isSelected ? 0.42 : isHovered ? 0.25 : 0.14;
        } else {
          m.color.copy(base.color);
          m.transparent = base.transparent;
          m.opacity = base.opacity;
          m.depthWrite = base.depthWrite;
          m.emissive.copy(isSelected || isHovered ? ACCENT_ORANGE : base.emissive);
          m.emissiveIntensity = isSelected ? 0.34 : isHovered ? 0.18 : base.emissiveIntensity;
        }
        m.needsUpdate = true;
      }
    }

    for (const sm of shellMaterials) {
      sm.clippingPlanes = curClipPlane ? [curClipPlane] : [];
      sm.opacity = curShellMode === 'hidden' ? 0 : curXRay ? 0.1 : 0.17;
      sm.needsUpdate = true;
    }
    shellGroup.visible = curShellMode !== 'hidden';
  }

  return {
    group: root,
    organGroups,
    systemGroups,
    shellGroup,
    stageGroup,
    organMeshes,
    allPickMeshes,
    anchors,
    center,
    radius,
    updatePhysiology(timeSec: number, bpm: number) {
      const freq = Math.max(0.5, bpm / 60);
      const beatPhase = (timeSec * freq) % 1;
      // Ventricular systolic contraction (QRS) vs slight atrial kick offset
      const ventPulse =
        Math.exp(-Math.pow((beatPhase - 0.16) * 9, 2)) * 0.085 +
        Math.exp(-Math.pow((beatPhase - 0.34) * 11, 2)) * 0.032;
      const atrialPulse = Math.exp(-Math.pow((beatPhase - 0.04) * 12, 2)) * 0.065;

      heartBody.scale.set(1 + ventPulse, 1 + ventPulse * 0.55, 1 + ventPulse);
      heartRightAtrium.scale.setScalar(1 + atrialPulse);
      heartLeftAtrium.scale.setScalar(1 + atrialPulse);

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
      (Object.keys(systemGroups) as BodySystemId[]).forEach((sysId) => {
        systemGroups[sysId].visible = vis[sysId] !== false;
      });
    },
    setXRay(enabled: boolean) {
      curXRay = enabled;
      applyMaterialStates();
    },
    setShellMode(mode: 'ghost' | 'hidden') {
      curShellMode = mode;
      applyMaterialStates();
    },
    setIsolateOrgan(organId: string | null) {
      curIsolated = organId;
      applyMaterialStates();
    },
    setSelectedOrgan(organId: string | null) {
      curSelected = organId;
      applyMaterialStates();
    },
    setHoveredOrgan(organId: string | null) {
      curHovered = organId;
      applyMaterialStates();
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
