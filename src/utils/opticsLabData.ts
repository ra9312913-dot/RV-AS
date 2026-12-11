import type { LabVivaItem } from './newLabsShared';

export interface LensPresetDef {
  id: string;
  label: string;
  kind: 'convex' | 'concave' | 'combination';
  baseF: number; // cm (positive converging, negative diverging)
  f2?: number;
}

export const LENS_PRESETS: LensPresetDef[] = [
  { id: 'convex-15', label: 'Convex Lens (f ≈ +15 cm)', kind: 'convex', baseF: 15.0 },
  { id: 'convex-20', label: 'Convex Lens (f ≈ +20 cm)', kind: 'convex', baseF: 20.0 },
  { id: 'concave-20', label: 'Concave Lens (f ≈ −20 cm)', kind: 'concave', baseF: -20.0 },
  { id: 'combo-12', label: 'Lens Combination (+20 cm & +30 cm → +12 cm)', kind: 'combination', baseF: 20.0, f2: 30.0 },
];

export interface PrismMaterialDef {
  id: string;
  label: string;
  muYellow: number; // refractive index at 589 nm
  dispersionSlope: number; // delta mu between Violet and Red
}

export const PRISM_MATERIALS: PrismMaterialDef[] = [
  { id: 'crown', label: 'Crown Glass (μ ≈ 1.52)', muYellow: 1.52, dispersionSlope: 0.022 },
  { id: 'flint', label: 'Dense Flint Glass (μ ≈ 1.65)', muYellow: 1.65, dispersionSlope: 0.036 },
  { id: 'unknown', label: 'Unknown Optical Prism (μ randomized)', muYellow: 1.58, dispersionSlope: 0.028 },
];

export const MIRROR_PRESETS = [
  { id: 'concave-m15', label: 'Concave Mirror (f ≈ 15 cm)', kind: 'concave' as const, baseF: 15.0 },
  { id: 'concave-m20', label: 'Concave Mirror (f ≈ 20 cm)', kind: 'concave' as const, baseF: 20.0 },
  { id: 'convex-m15', label: 'Convex Mirror (f ≈ −15 cm)', kind: 'convex' as const, baseF: -15.0 },
];

export const OPTICS_VIVA: Record<'lenses' | 'prism' | 'microscope' | 'mirrors', LabVivaItem[]> = {
  lenses: [
    {
      q: 'What is the Cartesian sign convention in the lens formula 1/v − 1/u = 1/f?',
      a: 'Object distance u is always negative (in front of lens). For a real inverted image on the far side, v > 0 and f > 0 (convex lens).',
    },
    {
      q: 'What happens to a convex lens immersed in a liquid of higher refractive index than glass?',
      a: 'Since n_lens < n_liquid, the lens reverses behaviour and acts as a diverging (concave) lens!',
    },
    {
      q: 'How does the Displacement Method avoid measuring optical centre distance directly?',
      a: 'Using two sharp lens positions separated by d across screen span D > 4f gives f = (D² − d²) / (4D).',
    },
  ],
  prism: [
    {
      q: 'At minimum deviation (δ_m), what condition holds inside the glass prism?',
      a: 'Angle of incidence equals angle of emergence (i = e), internal angles r₁ = r₂ = A/2, and the refracted ray travels parallel to the prism base.',
    },
    {
      q: 'Why does Violet deviate more than Red in a glass prism?',
      a: 'By Cauchy’s relation μ = A + B/λ², shorter wavelength Violet experiences a higher refractive index μ and bends further toward the base.',
    },
  ],
  microscope: [
    {
      q: 'What is the Least Count (LC) of a standard travelling microscope?',
      a: 'With 1 MSD = 0.05 cm and 50 VSD = 49 MSD, LC = 0.05 / 50 = 0.001 cm.',
    },
    {
      q: 'Why is lycopodium powder sprinkled on top of the glass slab?',
      a: 'Transparent glass surfaces are hard to focus precisely with the crosswire; fine grains give a crisp top-surface reference plane R₃.',
    },
  ],
  mirrors: [
    {
      q: 'How is parallax completely removed between the image and pin?',
      a: 'Move your eye side-to-side; if the real inverted image tip and upright pin move together as one fixed unit without relative separation, parallax is zero.',
    },
    {
      q: 'Why can’t a convex mirror form a real image on a screen from a real object?',
      a: 'Diverging rays never physically intersect; they only appear to diverge from a diminished virtual erect image behind the mirror.',
    },
  ],
};
