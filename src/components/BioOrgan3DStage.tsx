import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Eye, EyeOff, Pause, Play, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { isLowRamDevice } from '../utils/deviceMemory';

export type OrganModelId = 'stomach' | 'heart' | 'lungs' | 'liver_kidney';
type CamViewId = 'anterior' | 'posterior' | 'lateral';

export interface OrganRegionSpec {
  id: string;
  name: string;
  role: string;
  fact: string;
  colorHex: string;
}

export interface OrganModelSpec {
  id: OrganModelId;
  title: string;
  subtitle: string;
  regions: OrganRegionSpec[];
}

export const ORGAN_3D_MODELS: OrganModelSpec[] = [
  {
    id: 'stomach',
    title: 'Stomach (3D Gastric Model)',
    subtitle: 'Cardia, Fundus, Rugae Corpus, Pyloric Antrum & Sphincter',
    regions: [
      {
        id: 'esophagus',
        name: 'Abdominal Esophagus & Cardia',
        role: 'Conveys chewed bolus through the lower esophageal (cardiac) sphincter into the stomach.',
        fact: 'Reflux across the cardiac sphincter causes acid heartburn when pressure exceeds sphincter tone.',
        colorHex: '#f48fb1',
      },
      {
        id: 'fundus',
        name: 'Gastric Fundus',
        role: 'Dome-shaped superior pouch storing swallowed air bubbles and undigested food briefly.',
        fact: 'Fundic chief & parietal cells secrete pepsinogen, HCl (pH 1.5–2.0), and intrinsic factor.',
        colorHex: '#e57373',
      },
      {
        id: 'corpus',
        name: 'Gastric Body & Internal Rugae',
        role: 'Primary muscular mixing chamber lined by longitudinal rugae folds that flatten as meal volume rises.',
        fact: 'Three smooth muscle layers (oblique, circular, longitudinal) churn chyme mechanochemically.',
        colorHex: '#d32f2f',
      },
      {
        id: 'pylorus',
        name: 'Pyloric Antrum & Sphincter',
        role: 'G-cells release gastrin hormone; muscular pyloric ring meters 2–5 mL chyme squirts into duodenum.',
        fact: 'Stomach mucosa is shielded from autodigestion by thick bicarbonate-rich alkaline mucus.',
        colorHex: '#c62828',
      },
      {
        id: 'duodenum',
        name: 'Duodenal Bulb (Small Intestine Entry)',
        role: 'Neutralizes acidic chyme using Brunner’s glands and pancreatic NaHCO₃.',
        fact: 'Secretin & CCK triggered here regulate pancreatic enzyme secretion and gallbladder contraction.',
        colorHex: '#ffab91',
      },
    ],
  },
  {
    id: 'heart',
    title: 'Human Heart (4-Chamber 3D)',
    subtitle: 'Ventricles, Atria, Aortic Arch & Pulmonary Trunk',
    regions: [
      {
        id: 'ventricles',
        name: 'Left & Right Ventricles',
        role: 'Muscular lower pumping chambers propelling blood through systemic & pulmonary circuits.',
        fact: 'Left ventricular myocardium is ~3× thicker than right ventricle to drive high-pressure systemic flow.',
        colorHex: '#dc2626',
      },
      {
        id: 'atria',
        name: 'Left & Right Atria',
        role: 'Receiving chambers housing the sinoatrial (SA) pacemaker node and AV conduction relay.',
        fact: 'Deoxygenated venous return enters right atrium via Superior & Inferior Vena Cava.',
        colorHex: '#b91c1c',
      },
      {
        id: 'aorta',
        name: 'Aortic Arch & Carotid Branches',
        role: 'Elastic thick-walled main systemic artery carrying oxygenated blood from left ventricle.',
        fact: 'Elastic recoil during diastole maintains continuous arterial pressure (~80 mmHg diastolic).',
        colorHex: '#ef4444',
      },
      {
        id: 'pulmonary',
        name: 'Pulmonary Trunk & Vena Cava',
        role: 'Routes venous blood to lungs for alveolar CO₂/O₂ exchange.',
        fact: 'Pulmonary arteries are the only post-natal arteries carrying deoxygenated blood.',
        colorHex: '#2563eb',
      },
    ],
  },
  {
    id: 'lungs',
    title: 'Respiratory Lungs & Trachea',
    subtitle: 'Cartilaginous Trachea, Bronchi & Lobed Pleural Lungs',
    regions: [
      {
        id: 'trachea',
        name: 'Trachea & Primary Bronchi',
        role: 'Reinforced by 16–20 C-shaped hyaline cartilage rings to keep the airway patent during inhalation.',
        fact: 'Ciliated pseudostratified epithelium beats mucus upward (mucociliary escalator).',
        colorHex: '#93c5fd',
      },
      {
        id: 'right_lung',
        name: 'Right Lung (3 Lobes)',
        role: 'Superior, middle, and inferior lobes maximizing alveolar gas-exchange surface area (~70 m²).',
        fact: 'Right main bronchus is wider and more vertical than left, making aspirated objects more likely here.',
        colorHex: '#f9a8d4',
      },
      {
        id: 'left_lung',
        name: 'Left Lung (2 Lobes + Cardiac Notch)',
        role: 'Indented medially at the cardiac notch to cradle the apex of the heart.',
        fact: 'Type II pneumocytes secrete dipalmitoylphosphatidylcholine surfactant to prevent alveolar collapse.',
        colorHex: '#f472b6',
      },
    ],
  },
  {
    id: 'liver_kidney',
    title: 'Hepatic-Renal Filtration Pair',
    subtitle: 'Bile-Producing Liver Lobes & Retroperitoneal Kidneys',
    regions: [
      {
        id: 'liver',
        name: 'Right & Left Hepatic Lobes',
        role: 'Metabolic powerhouse receiving portal nutrient blood; synthesizes bile salts, urea, and albumin.',
        fact: 'Contains phagocytic Kupffer macrophages and regulates fasting blood glucose via glycogenolysis.',
        colorHex: '#8d3b2d',
      },
      {
        id: 'gallbladder',
        name: 'Gallbladder & Common Bile Duct',
        role: 'Stores and concentrates hepatic bile 5–10×; contracts under CCK after fatty meals.',
        fact: 'Bile salts emulsify large fat globules into micelles so pancreatic lipase can cleave triglycerides.',
        colorHex: '#15803d',
      },
      {
        id: 'kidneys',
        name: 'Kidneys & Renal Ureters',
        role: 'Each houses ~1 million nephrons filtering ~180 L/day of plasma ultrafiltrate into 1.5 L urine.',
        fact: 'Loop of Henle countercurrent multiplier establishes the medullary osmotic gradient for water conservation.',
        colorHex: '#b45309',
      },
    ],
  },
];

const _tmpVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function makeShadowDisc(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(12,18,28,0.42)');
  grad.addColorStop(0.55, 'rgba(12,18,28,0.16)');
  grad.addColorStop(1, 'rgba(12,18,28,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function tagMesh(mesh: THREE.Object3D, partId: string, explodeVec: [number, number, number]) {
  mesh.traverse((child) => {
    child.userData.partId = partId;
    child.userData.basePos = child.position.clone();
  });
  mesh.userData.partId = partId;
  mesh.userData.basePos = mesh.position.clone();
  mesh.userData.explodeVec = new THREE.Vector3(...explodeVec);
}

function buildStomachGroup(segs: number): THREE.Group {
  const root = new THREE.Group();

  // Esophagus tube
  const esoCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.32, 2.25, 0.05),
    new THREE.Vector3(-0.34, 1.55, 0.04),
    new THREE.Vector3(-0.42, 0.96, 0.02),
  ]);
  const esoMat = new THREE.MeshPhysicalMaterial({
    color: 0xe88a96,
    roughness: 0.42,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  });
  const eso = new THREE.Mesh(new THREE.TubeGeometry(esoCurve, segs, 0.23, segs, false), esoMat);
  tagMesh(eso, 'esophagus', [-0.25, 0.85, 0]);
  root.add(eso);

  // Esophageal smooth ring sphincter
  const cardiaRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.075, 10, segs),
    new THREE.MeshStandardMaterial({ color: 0xf4a4af, roughness: 0.5 })
  );
  cardiaRing.position.set(-0.41, 0.95, 0.02);
  cardiaRing.rotation.x = Math.PI / 2;
  tagMesh(cardiaRing, 'esophagus', [-0.25, 0.85, 0]);
  root.add(cardiaRing);

  // Fundus upper dome
  const fundus = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, segs, segs),
    new THREE.MeshPhysicalMaterial({
      color: 0xd95f6b,
      roughness: 0.36,
      clearcoat: 0.55,
      clearcoatRoughness: 0.2,
    })
  );
  fundus.scale.set(1.06, 0.92, 0.86);
  fundus.position.set(-0.92, 0.82, -0.02);
  tagMesh(fundus, 'fundus', [-0.75, 0.65, 0]);
  root.add(fundus);

  // Main J-shaped gastric corpus (multi-radius custom curve)
  const corpusGroup = new THREE.Group();
  const bodyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.85, 0.68, 0),
    new THREE.Vector3(-0.98, 0.08, 0.06),
    new THREE.Vector3(-0.74, -0.58, 0.08),
    new THREE.Vector3(-0.18, -0.88, 0.04),
    new THREE.Vector3(0.45, -0.78, -0.04),
  ]);
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xc9424f,
    roughness: 0.34,
    clearcoat: 0.62,
    clearcoatRoughness: 0.18,
  });
  const bodyMesh = new THREE.Mesh(new THREE.TubeGeometry(bodyCurve, segs * 2, 0.66, segs, false), bodyMat);
  corpusGroup.add(bodyMesh);

  // Internal Rugae folds visible when X-Ray cutaway is toggled
  const rugaeMat = new THREE.MeshStandardMaterial({
    color: 0xffb3ba,
    roughness: 0.68,
    metalness: 0.02,
  });
  for (let i = -2; i <= 2; i++) {
    const foldCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.75 + i * 0.07, 0.45, i * 0.05),
      new THREE.Vector3(-0.82 + i * 0.08, -0.1, i * 0.07),
      new THREE.Vector3(-0.42 + i * 0.06, -0.68, i * 0.04),
      new THREE.Vector3(0.25, -0.72 + i * 0.05, 0),
    ]);
    const fold = new THREE.Mesh(new THREE.TubeGeometry(foldCurve, segs, 0.055, 8, false), rugaeMat);
    corpusGroup.add(fold);
  }
  tagMesh(corpusGroup, 'corpus', [-0.2, 0, 0.35]);
  root.add(corpusGroup);

  // Pyloric antrum & muscular sphincter ring
  const pylorusGroup = new THREE.Group();
  const pylCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.42, -0.78, -0.04),
    new THREE.Vector3(0.95, -0.54, -0.1),
    new THREE.Vector3(1.26, -0.18, -0.12),
  ]);
  const pylMesh = new THREE.Mesh(
    new THREE.TubeGeometry(pylCurve, segs, 0.38, segs, false),
    new THREE.MeshPhysicalMaterial({ color: 0xb93845, roughness: 0.38, clearcoat: 0.5 })
  );
  pylorusGroup.add(pylMesh);
  const sphincter = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.095, 10, segs),
    new THREE.MeshStandardMaterial({ color: 0x9e2531, roughness: 0.52 })
  );
  sphincter.position.set(1.26, -0.18, -0.12);
  sphincter.rotation.set(0.35, 1.0, 0);
  pylorusGroup.add(sphincter);
  tagMesh(pylorusGroup, 'pylorus', [0.65, -0.25, 0]);
  root.add(pylorusGroup);

  // C-shaped Duodenum entry
  const duoCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.28, -0.16, -0.12),
    new THREE.Vector3(1.62, 0.08, -0.16),
    new THREE.Vector3(1.76, -0.45, -0.25),
    new THREE.Vector3(1.42, -1.12, -0.22),
  ]);
  const duo = new THREE.Mesh(
    new THREE.TubeGeometry(duoCurve, segs, 0.25, segs, false),
    new THREE.MeshPhysicalMaterial({ color: 0xec9e8d, roughness: 0.44, clearcoat: 0.4 })
  );
  tagMesh(duo, 'duodenum', [1.1, -0.15, -0.2]);
  root.add(duo);

  return root;
}

function buildHeartGroup(segs: number): THREE.Group {
  const root = new THREE.Group();
  const muscleMat = new THREE.MeshPhysicalMaterial({
    color: 0xc2272d,
    roughness: 0.34,
    clearcoat: 0.65,
    clearcoatRoughness: 0.2,
  });

  const vents = new THREE.Group();
  const lv = new THREE.Mesh(new THREE.SphereGeometry(0.95, segs, segs), muscleMat);
  lv.scale.set(0.86, 1.32, 0.85);
  lv.rotation.z = 0.28;
  lv.position.set(-0.22, -0.25, 0.05);
  const rv = new THREE.Mesh(new THREE.SphereGeometry(0.75, segs, segs), muscleMat);
  rv.scale.set(0.82, 1.15, 0.78);
  rv.position.set(0.42, -0.12, 0.24);
  vents.add(lv, rv);
  tagMesh(vents, 'ventricles', [0, -0.65, 0.25]);
  root.add(vents);

  const atria = new THREE.Group();
  const atriumMat = new THREE.MeshPhysicalMaterial({ color: 0xa61d24, roughness: 0.4, clearcoat: 0.5 });
  const la = new THREE.Mesh(new THREE.SphereGeometry(0.48, segs, segs), atriumMat);
  la.position.set(-0.56, 0.78, -0.1);
  const ra = new THREE.Mesh(new THREE.SphereGeometry(0.5, segs, segs), atriumMat);
  ra.position.set(0.58, 0.72, 0.06);
  atria.add(la, ra);
  tagMesh(atria, 'atria', [0, 0.45, -0.25]);
  root.add(atria);

  const aortaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.55, 0),
    new THREE.Vector3(-0.18, 1.32, 0.12),
    new THREE.Vector3(0.24, 1.62, -0.08),
    new THREE.Vector3(0.45, 1.12, -0.45),
    new THREE.Vector3(0.28, -0.4, -0.58),
  ]);
  const aorta = new THREE.Mesh(
    new THREE.TubeGeometry(aortaCurve, segs * 2, 0.24, segs, false),
    new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.38, clearcoat: 0.45 })
  );
  tagMesh(aorta, 'aorta', [-0.3, 0.9, 0]);
  root.add(aorta);

  const pulmGroup = new THREE.Group();
  const venousMat = new THREE.MeshPhysicalMaterial({ color: 0x2563eb, roughness: 0.44, clearcoat: 0.35 });
  const pulmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.28, 0.45, 0.28),
    new THREE.Vector3(0.18, 1.15, 0.22),
    new THREE.Vector3(-0.55, 1.24, -0.05),
  ]);
  pulmGroup.add(new THREE.Mesh(new THREE.TubeGeometry(pulmCurve, segs, 0.2, segs, false), venousMat));
  const svc = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 1.15, segs), venousMat);
  svc.position.set(0.74, 1.25, -0.08);
  pulmGroup.add(svc);
  tagMesh(pulmGroup, 'pulmonary', [0.65, 0.6, 0.2]);
  root.add(pulmGroup);

  return root;
}

function buildLungsGroup(segs: number): THREE.Group {
  const root = new THREE.Group();

  const tracheaGroup = new THREE.Group();
  const airwayMat = new THREE.MeshStandardMaterial({ color: 0xbfdbfe, roughness: 0.48 });
  const trachea = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.5, segs), airwayMat);
  trachea.position.set(0, 1.15, 0);
  tracheaGroup.add(trachea);
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.035, 8, segs),
      new THREE.MeshStandardMaterial({ color: 0xeff6ff, roughness: 0.35 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.65 + i * 0.22, 0);
    tracheaGroup.add(ring);
  }
  const brR = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.85, segs), airwayMat);
  brR.position.set(0.35, 0.32, 0);
  brR.rotation.z = -0.95;
  const brL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.85, segs), airwayMat);
  brL.position.set(-0.35, 0.32, 0);
  brL.rotation.z = 0.95;
  tracheaGroup.add(brR, brL);
  tagMesh(tracheaGroup, 'trachea', [0, 0.9, 0]);
  root.add(tracheaGroup);

  const lungMatR = new THREE.MeshPhysicalMaterial({ color: 0xf48fb1, roughness: 0.46, clearcoat: 0.38 });
  const rLung = new THREE.Mesh(new THREE.SphereGeometry(0.95, segs, segs), lungMatR);
  rLung.scale.set(0.76, 1.48, 0.68);
  rLung.position.set(0.98, -0.25, 0.05);
  tagMesh(rLung, 'right_lung', [0.85, -0.1, 0]);
  root.add(rLung);

  const lungMatL = new THREE.MeshPhysicalMaterial({ color: 0xf06292, roughness: 0.46, clearcoat: 0.38 });
  const lLung = new THREE.Mesh(new THREE.SphereGeometry(0.92, segs, segs), lungMatL);
  lLung.scale.set(0.72, 1.45, 0.68);
  lLung.position.set(-0.98, -0.25, 0.05);
  tagMesh(lLung, 'left_lung', [-0.85, -0.1, 0]);
  root.add(lLung);

  return root;
}

function buildLiverKidneyGroup(segs: number): THREE.Group {
  const root = new THREE.Group();

  const liverGroup = new THREE.Group();
  const liverMat = new THREE.MeshPhysicalMaterial({ color: 0x8f3427, roughness: 0.32, clearcoat: 0.58 });
  const rLobe = new THREE.Mesh(new THREE.SphereGeometry(0.92, segs, segs), liverMat);
  rLobe.scale.set(1.18, 0.85, 0.82);
  rLobe.position.set(-0.32, 0.72, 0.08);
  const lLobe = new THREE.Mesh(new THREE.SphereGeometry(0.65, segs, segs), liverMat);
  lLobe.scale.set(1.1, 0.65, 0.72);
  lLobe.position.set(0.62, 0.88, 0.08);
  liverGroup.add(rLobe, lLobe);
  tagMesh(liverGroup, 'liver', [0, 0.85, 0.2]);
  root.add(liverGroup);

  const gallGroup = new THREE.Group();
  const gb = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, segs, segs),
    new THREE.MeshPhysicalMaterial({ color: 0x16a34a, roughness: 0.35, clearcoat: 0.5 })
  );
  gb.scale.set(0.75, 1.35, 0.75);
  gb.position.set(-0.22, 0.08, 0.42);
  gallGroup.add(gb);
  tagMesh(gallGroup, 'gallbladder', [0, 0.1, 0.85]);
  root.add(gallGroup);

  const kidneyGroup = new THREE.Group();
  const kidMat = new THREE.MeshPhysicalMaterial({ color: 0x9f3f26, roughness: 0.4, clearcoat: 0.45 });
  const kL = new THREE.Mesh(new THREE.SphereGeometry(0.45, segs, segs), kidMat);
  kL.scale.set(0.66, 1.18, 0.56);
  kL.position.set(-0.76, -0.78, -0.25);
  const kR = new THREE.Mesh(new THREE.SphereGeometry(0.45, segs, segs), kidMat);
  kR.scale.set(0.66, 1.18, 0.56);
  kR.position.set(0.76, -0.92, -0.25);
  const urMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.55 });
  const uL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.0, 8), urMat);
  uL.position.set(-0.56, -1.55, -0.25);
  const uR = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.9, 8), urMat);
  uR.position.set(0.56, -1.62, -0.25);
  kidneyGroup.add(kL, kR, uL, uR);
  tagMesh(kidneyGroup, 'kidneys', [0, -0.65, -0.5]);
  root.add(kidneyGroup);

  return root;
}

interface BioOrgan3DStageProps {
  organId: OrganModelId;
  onChangeOrgan: (id: OrganModelId) => void;
}

export const BioOrgan3DStage: React.FC<BioOrgan3DStageProps> = ({ organId, onChangeOrgan }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [xray, setXray] = useState(false);
  const [explode, setExplode] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [camView, setCamView] = useState<CamViewId>('anterior');
  const [mountErr, setMountErr] = useState<string | null>(null);

  const activeSpec = useMemo(
    () => ORGAN_3D_MODELS.find((m) => m.id === organId) || ORGAN_3D_MODELS[0],
    [organId]
  );

  const activeRegion = useMemo(
    () =>
      activeSpec.regions.find((r) => r.id === selectedRegionId) || activeSpec.regions[0] || null,
    [activeSpec, selectedRegionId]
  );

  // Refs for WebGL imperative bridge without rebuilding WebGLRenderer on slider moves
  const stateRef = useRef({
    organId,
    xray,
    explode,
    playing,
    selectedRegionId,
  });
  stateRef.current = { organId, xray, explode, playing, selectedRegionId };

  const cameraPresetRef = useRef<((v: CamViewId) => void) | null>(null);

  useEffect(() => {
    setSelectedRegionId(activeSpec.regions[0]?.id || null);
    setExplode(0);
  }, [activeSpec]);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;

    const lowMem = isLowRamDevice();
    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !lowMem,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      setMountErr(err instanceof Error ? err.message : 'WebGL unavailable on this device');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, lowMem ? 1.0 : 1.75));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0f1620');
    scene.fog = new THREE.FogExp2('#0f1620', 0.048);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmrem.dispose();

    const width = Math.max(240, host.clientWidth || 640);
    const height = Math.max(240, host.clientHeight || 420);
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 45);
    camera.position.set(0, 0.35, 6.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.6;
    controls.maxDistance = 12.5;
    controls.target.set(0, 0, 0);
    controls.update();

    // 3-point warm/cool studio lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.1);
    keyLight.position.set(4, 6, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.0);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    const shadowTex = makeShadowDisc();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 4.4),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.6, depthWrite: false })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -2.1;
    scene.add(shadowPlane);

    let currentGroup: THREE.Group | null = null;
    let builtId: OrganModelId | null = null;
    const segs = lowMem || isSoftwareGl ? 16 : 24;

    const rebuildOrgan = (nextId: OrganModelId) => {
      if (currentGroup) {
        scene.remove(currentGroup);
        currentGroup.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (m.material) {
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mt) => mt.dispose());
          }
        });
      }
      builtId = nextId;
      currentGroup =
        nextId === 'stomach'
          ? buildStomachGroup(segs)
          : nextId === 'heart'
          ? buildHeartGroup(segs)
          : nextId === 'lungs'
          ? buildLungsGroup(segs)
          : buildLiverKidneyGroup(segs);
      scene.add(currentGroup);
      if (!isSoftwareGl) renderer.compile(scene, camera);
    };

    rebuildOrgan(stateRef.current.organId);

    // Smooth camera preset setter
    let camLerp: { targetPos: THREE.Vector3; t: number } | null = null;
    cameraPresetRef.current = (v: CamViewId) => {
      const targetPos =
        v === 'posterior'
          ? new THREE.Vector3(0, 0.35, -6.2)
          : v === 'lateral'
          ? new THREE.Vector3(6.2, 0.35, 0.2)
          : new THREE.Vector3(0, 0.35, 6.2);
      camLerp = { targetPos, t: 1 };
    };
    controls.addEventListener('start', () => {
      camLerp = null;
    });

    // Click / tap raycaster
    const raycaster = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let downPos: { x: number; y: number } | null = null;
    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!downPos || !currentGroup) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (dist > 8) return;
      const rect = renderer.domElement.getBoundingClientRect();
      ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ptr, camera);
      const hits = raycaster.intersectObjects(currentGroup.children, true);
      const hitPart = hits.find((h) => h.object.userData?.partId)?.object.userData.partId as string | undefined;
      if (hitPart) setSelectedRegionId(hitPart);
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver
    const onResize = () => {
      const w = Math.max(240, host.clientWidth);
      const h = Math.max(240, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    onResize();
    const ro = new ResizeObserver(onResize);
    ro.observe(host);

    // Animation loop (software-GL afterDraw paced)
    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let prevMs = performance.now();
    let elapsed = 0;
    let currentExplode = 0;

    const afterDraw = (cb: () => void) => {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) {
              try { if (sync) gl.deleteSync(sync); } catch {}
              return;
            }
            const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
            if (status === gl.UNSIGNALED) {
              timerId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              timerId = window.setTimeout(cb, 80);
            }
          };
          timerId = window.setTimeout(poll, 5);
          return;
        }
      } catch {
        // fallback below
      }
      timerId = window.setTimeout(cb, 80);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevMs) / 1000));
      prevMs = now;

      const s = stateRef.current;
      if (s.organId !== builtId) {
        rebuildOrgan(s.organId);
      }

      if (camLerp) {
        camera.position.lerp(camLerp.targetPos, 1 - Math.exp(-7 * dt));
        camera.lookAt(controls.target);
        if (camera.position.distanceTo(camLerp.targetPos) < 0.03) camLerp = null;
      }

      if (s.playing) {
        elapsed += dt;
      }

      currentExplode = THREE.MathUtils.damp(currentExplode, s.explode, 8, dt);

      if (currentGroup) {
        // Physiological live organ motion
        const pulse = s.playing ? Math.sin(elapsed * 4.5) : 0;
        const breath = s.playing ? Math.sin(elapsed * 1.9) : 0;
        if (builtId === 'stomach') {
          const wave = s.playing ? Math.sin(elapsed * 2.4) * 0.035 : 0;
          currentGroup.scale.set(1 + wave, 1 - wave * 0.6, 1 + wave * 0.4);
        } else if (builtId === 'heart') {
          const systole = s.playing ? Math.pow(Math.max(0, pulse), 3) * 0.08 : 0;
          currentGroup.scale.setScalar(1 + systole);
        } else if (builtId === 'lungs') {
          currentGroup.scale.set(1 + breath * 0.055, 1 + breath * 0.04, 1 + breath * 0.06);
        } else {
          currentGroup.rotation.y = Math.sin(elapsed * 0.35) * 0.06;
        }

        // Apply X-ray opacity, selection emissive glow, and damped explode offset
        currentGroup.children.forEach((topChild) => {
          const base = topChild.userData.basePos as THREE.Vector3 | undefined;
          const ev = topChild.userData.explodeVec as THREE.Vector3 | undefined;
          if (base && ev) {
            _tmpVec.copy(base).addScaledVector(ev, currentExplode);
            topChild.position.copy(_tmpVec);
          }
          const isSel = topChild.userData.partId === s.selectedRegionId;
          topChild.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (!mesh.material) return;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((mt) => {
              const std = mt as THREE.MeshStandardMaterial;
              std.transparent = s.xray;
              std.opacity = s.xray ? 0.38 : 1;
              if (std.emissive) {
                std.emissive.setHex(isSel ? 0xff6b1a : 0x000000);
                std.emissiveIntensity = isSel ? 0.28 : 0;
              }
            });
          });
        });
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      envTex.dispose();
      shadowTex.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mt) => mt.dispose());
        }
      });
      try {
        const gl = renderer.getContext();
        renderer.dispose();
        gl?.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        // ignore context release errors
      }
      renderer.domElement.remove();
    };
  }, []);

  if (mountErr) {
    return (
      <div className="frost p-6 text-center">
        <p className="font-semibold text-sm">{mountErr}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative h-[430px] sm:h-[480px] rounded-2xl border border-[var(--line-2)] bg-[#0f1620] overflow-hidden text-slate-100">
        {/* Three.js Canvas Mount */}
        <div ref={mountRef} className="absolute top-0 right-0 bottom-0 left-0" />

        {/* Minimal Top-Left Organ Badge */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 z-10">
          <div className="pointer-events-auto rounded-xl border border-slate-700 bg-[#151c27]/95 px-3 py-1.5 shadow-lg">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#ff8c4d]">
              3D Organ Studio
            </div>
            <div className="text-xs font-semibold text-white">{activeSpec.title}</div>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-700 bg-[#151c27]/95 p-1">
            {ORGAN_3D_MODELS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeOrgan(m.id)}
                className={`min-h-[38px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  organId === m.id
                    ? 'bg-[#ff6b1a] text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {m.id === 'stomach'
                  ? 'Stomach 3D'
                  : m.id === 'heart'
                  ? 'Heart 3D'
                  : m.id === 'lungs'
                  ? 'Lungs 3D'
                  : 'Liver & Kidney'}
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Dock Controls (Zero Center Viewport Occlusion) */}
        <div className="pointer-events-auto absolute bottom-3 left-3 right-3 z-10 mx-auto max-w-3xl rounded-2xl border border-slate-700 bg-[#151c27]/95 px-3 py-2 shadow-xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['anterior', 'posterior', 'lateral'] as CamViewId[]).map((cv) => (
              <button
                key={cv}
                type="button"
                onClick={() => {
                  setCamView(cv);
                  cameraPresetRef.current?.(cv);
                }}
                className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold capitalize ${
                  camView === cv
                    ? 'bg-[#ff6b1a] text-white'
                    : 'border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {cv}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setXray((v) => !v)}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                xray
                  ? 'bg-sky-600 text-white'
                  : 'border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {xray ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>X-Ray Cutaway</span>
            </button>

            <button
              type="button"
              onClick={() => setPlaying((v) => !v)}
              className="min-h-[36px] px-2.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playing ? 'Motion On' : 'Paused'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs font-semibold text-slate-300">Dissect</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(explode * 100)}
              onChange={(e) => setExplode(Number(e.target.value) / 100)}
              className="w-24 accent-[#ff6b1a]"
              aria-label="Dissect organ layers"
            />
            <button
              type="button"
              onClick={() => {
                setExplode(0);
                setXray(false);
                cameraPresetRef.current?.('anterior');
              }}
              aria-label="Reset camera and layers"
              className="min-h-[36px] px-2.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Region Chips + Clinical Structure Fact Card below 3D viewport */}
      <div className="frost p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {activeSpec.regions.map((r) => {
            const on = activeRegion?.id === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRegionId(r.id)}
                className={`btn btn--sm ${on ? 'btn--accent' : 'btn--ghost'}`}
              >
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: r.colorHex }}
                />
                <span>{r.name}</span>
              </button>
            );
          })}
        </div>

        {activeRegion && (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-2)] p-3.5">
            <div className="font-semibold text-sm">{activeRegion.name}</div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-dim)]">{activeRegion.role}</p>
            <p className="mt-1.5 text-xs font-medium text-[var(--accent-ink)]">
              Clinical Note: {activeRegion.fact}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
