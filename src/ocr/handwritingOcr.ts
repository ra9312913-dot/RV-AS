import type { Stroke, StrokePoint } from '../types';
import { KNOWLEDGE_BASE } from '../ai/knowledgeBase';

// 100% Offline On-Device Stylus Handwriting OCR Engine
// Pipeline:
//  1. Vector eraser clipping (removes erased pen ink before recognition)
//  2. Two-pass line grouping (main glyphs first, then dots/crossbars/punctuation)
//  3. 2D stroke-proximity & diacritic-aware character clustering
//  4. Multi-channel directional feature extraction (Intensity + H / V / D1 / D2)
//     + structural scanline-crossing & ascender/descender priors
//  5. Handwriting-native vector prototypes + supplementary printed templates
//  6. Adaptive word spacing, case/digit context disambiguation & beam-search lexicon

const GRID = 20;
const INNER = 16;
const DIR_GRID = 8;

interface BBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

interface GlyphSample {
  intensity: Float32Array; // 20x20 L2-normalized
  dirs: Float32Array; // 4 * 8x8 = 256 L2-normalized (H, V, /, \)
  hCrossTop: number;
  hCrossMid: number;
  hCrossBot: number;
  vCrossMid: number;
  holeCount: number;
  aspect: number; // bw / bh
  strokeCount: number;
}

interface GlyphTemplate {
  char: string;
  sample: GlyphSample;
  isSymbol?: boolean;
}

interface CharCandidate {
  char: string;
  score: number;
}

interface ClusterInfo {
  strokes: Stroke[];
  box: BBox;
  cands: CharCandidate[];
  aspect: number;
  isSmallMark: boolean;
  isFlatDash: boolean;
}

let cachedTemplates: GlyphTemplate[] | null = null;
let cachedLexicon: Set<string> | null = null;
let cachedLexiconByLen: Map<number, string[]> | null = null;

// Everyday English + School/STEM offline vocabulary (~1,100 words, ~8KB)
const OFFLINE_VOCABULARY = `
a an as at be by do go he if in is it me my no of on or so to up us we
act add age ago air all and any are arm art ask bad bag bar bat bed big bit box boy
bus but buy can cap car cat cup cut dad day did die dig dog dry ear eat egg end
eye fan far fat few fit fix fly for fun gap gas get god got gun guy had has hat
her hid him his hit hot how hub ice ill ink ion its job key kid kit law lay led
leg let lid lie lip log lot low mad man map mat may men met mix mob mod mom mud
net new nod nor not now nut odd off oil old one our out own pad pan pay pen per
pet pie pin pit pop pot pro put ran rat raw red rid rod row rub rug run sad sat
saw say sea see set she shy sin sir sit six sky son sum sun tab tag tap tax tea
ten the tie tin tip toe ton too top toy try tub two urn use van via war was wax
way web wet who why win wit won yes yet you zip zoo

able acid acre aged also area army atom aunt auto away axis baby back bake ball
band bank bare bark barn base bath beam bean bear beat became been beer bell belt
bend best beta bias bike bill bind bird bite blew blow blue blur boat body boil
bold bolt bomb bond bone book boom boot bore born boss both bowl bulk bull burn
burst bury bush busy cage cake calf call calm came camp cane cape card care cart
case cash cast cave cell cent chat chef chew chin chip cite city clad clam clan
clap claw clay clip club clue coal coat code coil coin cold cole comb come cone
cook cool cope copy cord core cork corn cost cozy crab cram crew crop crow cube
cult curb cure curl cute cycle dame damp dare dark dart dash data date dawn days
dead deaf deal dean dear debt deck deed deep deer demo dent deny desk dial dice
died diet dime dine dire dirt disc dish disk dive dock does doge dogs doll dome
done doom door dose dots dove down doze drab drag draw drew drip drop drug drum
dual duck duct dude duel duke dull dumb dump dune dunk dusk dust duty each earn
ears ease east easy echo edge edit eggs else emit ends envy epic even ever evil
exam exit expo eyes face fact fade fail fair fake fall fame fang fare farm fast
fate fear feat feed feel feet fell felt fend fern fest feud fiat file fill film
find fine fire firm fish fist five flag flak flap flat flaw fled flew flex flip
flit flow foam foil fold folk fond font food fool foot ford fore fork form fort
foul four free frog from fuel full fume fund funk fury fuse fuss gain gale game
gang gasp gate gave gaze gear gene germ gets gift gill gilt girl give glad glee
glen glow glue glum goad goal goat goes gold golf gone good goof gore gown grab
grad gram gray grew grid grim grin grip grit grow grub gulf gulp guru gush gust
guys hack hail hair half hall halt hand hang hard hare harm harp hart hash hasp
hate haul have hawk haze hazy head heal heap hear heat heed heel heir held hell
helm help hemp herb herd here hero hers hide high hike hill hilt hind hint hire
hiss hive hoax hold hole holy home hone hood hoof hook hoop hoot hope horn hose
host hour howl huge hull hump hung hunk hunt hurl hurt hush hymn iced icon idea
idle idol inch info into iron isle item jack jade jail jake jam jazz jean jeep
jerk jest jets joke jolt joys judo jump june junk jury just keen keep kelp kept
kern keys kick kids kill kilo kind king kiss kite kits knee knew knit knob knot
know labs lace lack lads lady laid lake lamb lame lamp land lane laps lard lark
lash lass last late laud lava lawn laws lays lazy lead leaf leak lean leap left
legs lend lens lent less lest liar lick lids life lift like lily limb lime limp
line link lint lion lips list lite live load loaf loam loan lobe lock loco loft
logo logs lone long look loom loop loot lord lore lose loss lost lots loud love
luck lull lump lung lure lurk lush lust lute lynx mace made mage maid mail main
make male mall malt mama mane many maps mare mark mars mash mask mass mast mate
math mats maul maze mead meal mean meat meek meet meld melt memo mend menu mere
mesh mess mice mild mile milk mill mime mind mine mini mink mint mire miss mist
mite mitt moan moat mock mode mold mole molt moms monk mono mood moon moor moot
more morn moss most moth move much muck muff mule mull mum mute myth nail name
nape navy near neat neck need neon nerd nest nets news next nice nick nine node
noel none noon norm nose nosy note noun nova nude nuke null numb nuts oars oath
obey odds odor oils okay olds omen omit once ones only onto onus open opts oral
orbs ores ours oust outs oval oven over owed owes owls owns pace pack pact pads
page paid pail pain pair pale pall palm pane pang pans pant papa pare park part
pass past path pats pave pawn pays peak peal pear peas peat peck peek peel peep
peer pelt pens pent peon perk perm pest pets pick pied pier pies pike pile pill
pine ping pink pins pint pipe pits pity plan play plea pled plod plop plot plow
ploy plug plum plus pock pods poem poet poke pole poll polo pols pomp pond pone
pony pool poor pope pops pore pork porn port pose posh post posy pour pout pray
prep prey prim prod prof prom prop pros prow pubs puck puff pugs pull pulp puma
pump punk puny pups pure purr push puts putt quad quay quit quiz race rack racy
raft rage rags raid rail rain rake ramp rams rang rank rant rape rare rash rasp
rate rats rave rays read real ream reap rear redo reed reef reek reel rein rely
rend rent repo rest rice rich rick ride rids rift rigs rile rill rime rind ring
rink riot ripe rips rise risk road roam roar robe robs rock rode rods roes role
roll rome romp roof rook room root rope rose rosy rote rots rout rove rows
rube rubs ruby ruck rude rugs ruin rule rump rums rune rung runs runt ruse rush
rust ruth sack safe saga sage sags said sail sake sale salt same sand sane sang
sank sans sari sash sate save saws says scab scam scan scar scat seal seam sear
seas seat sect seed seek seem seen seep sees self sell semi send sent sept sets
sewn sexy shad shag sham shed shin ship shod shoe shoo shop shot show shun
shut sick side sift sigh sign silk sill silo silt sine sing sink sins sips sire
site sits size skew skid skim skin skip skit slab slag slam slap slat slay
sled slew slid slim slip slit slob slog slop slot slow slug slum slur smock smog
snap snag snip snob snug soak soap soar sobs sock soda sods sofa soft soil sold
sole solo some song sons soon soot sore sort soul soup sour sown span spar spat
spec sped spin spit spot spry spud spun spur stab stag star stat stay stem step
stew stir stop stow stub stud stun subs such suck suds sued sues suit sulk sums
sung sunk suns sure surf swan swap swat sway swim swum sync tabs tack taco tact
tags tail take tale talk tall tame tamp tang tank tape taps tare tarn tarp tars
task taut taxi team tear teas tech teen tees tell tend tens tent term test text
than that thaw thee them then they thin this thou thud thug thus tick tide tidy
tied tier ties tiff tike tile till tilt time tine ting tins tint tiny tips tire
toad toed toes tofu toga togs toil told toll tomb tome tone tong tons took tool
toot tops tore torn tort toss tote tour tout town toys tram trap tray tree trek
trim trio trip trod trot true tuba tube tubs tuck tuft tugs tune turf turn tusk
tutu twig twin twit type typo ugly undo unit unto upon urge urns used user uses
vain vale vamp vane vans vary vase vast vats veal veer veil vein vend vent verb
very vest veto vets vial vice vide vied view vile vine visa vise void volt vote
vows wade wads waft wage wags waif wail wait wake walk wall wand wane want ward
ware warm warn warp wars wart wary wash wasp wave wavy wax waxy ways weak weal
wean wear webs weds weed week weep weft weld well welt wend went wept were west
what when whet whey whim whip whir whit whiz whom wick wide wife wild wile will
wilt wily wimp wind wine wing wink wins wipe wire wiry wise wish wisp wist with
wits wive woke wolf womb wonk wont wood woof wool woos word wore work worm worn
wort wove wrap wren writ yaks yams yank yard yarn yawn yeah year yell yelp yens
yeti yews yips yoga yogi yoke yolk yore your yowl yule zeal zero zest zeta zigs
zinc zing zion zips zone zoom zoos

about above abuse actor acute admit adopt adult after again agent agree ahead alarm
album alert alike alive allow alone along alter among anger angle angry apart apple
apply arena argue arise array aside asset audio audit avoid award aware badly baker
bases basic basis beach began begin begun being below bench billy birth black blade
blame blind block blood board boost booth bound brain brand bread break breed brief
bring broad broke brown build built buyer cable calif carry catch cause chain chair
chart chase cheap check chest chief child china chose civil claim class clean clear
click clock close coach coast could count court cover craft crash cream crime cross
crowd crown curve cycle daily dance dated dealt death debut delay depth doing doubt
dozen draft drama drawn dream dress drink drive drove dying eager early earth eight
elite empty enemy enjoy enter entry equal error event every exact exist extra faith
false fault fiber field fifth fifty fight final first fixed flash fleet floor fluid
focus force forth forty forum found frame frank fraud fresh front fruit fully funny
giant given glass globe going grace grade grand grant grass great green gross group
grown guard guess guest guide happy harry heart heavy hello hence henry horse hotel house
human ideal image index inner input issue japan jimmy joint jones judge known label
large laser later laugh layer learn lease least leave legal level lewis light limit
links lives local logic loose lower lucky lunch lying magic major maker march maria
match maybe mayor meant media metal might minor minus mixed model money month moral
motor mount mouse mouth movie music needs never newly night noise north noted novel
nurse occur ocean offer often order other ought paint panel paper party peace peter
phase phone photo piece pilot pitch place plain plane plant plate point pound power
press price pride prime print prior prize proof proud prove queen quick quiet quite
radio raise range rapid ratio reach react ready refer right rival river robin roger
roman rough round route royal rural scale scene scope score sense serve seven shall
shape share sharp sheet shelf shell shift shirt shock shoot short shown sight since
sixth sixty sized skill sleep slide small smart smile smith smoke solid solve sorry
sound south space spare speak speed spend spent split spoke sport staff stage stake
stand start state steam steel stick still stock stone stood store storm story strip
stuck study stuff style sugar suite super sweet table taken taste taxes teach teeth
terry texas thank theft their theme there these thick thing think third those three
threw throw tight times tired title today topic total touch tough tower track trade
train treat trend trial tried tries truck truly trust truth twice under undue union
unity until upper upset urban usage usual valid value video virus visit vital voice
waste watch water wheel where which while white whole whose woman women world worry
worse worst worth would wound write wrong wrote yield young youth

acceleration accuracy acid acids active addition aerobic algebra algorithm alkaline
alliteration altitude amino ampere amplitude anaerobic angle angles animal answer
anion anode answer area arithmetic artery atom atomic atoms average avogadro
balanced base bases battery binary biology boiling bond bonding botany boundary
capacitor carbon catalyst cation cell cells celsius center central charge chemical
chemistry chlorophyll chloroplast chord chromosome circuit circuits circle circumference
climate coefficient collision compound concave condensation conductor cone constant
conservation convection convex coordinate coordinates cosine covalent crystal cube
cubic current cylinder data decimal decomposition definition denominator density
derivative diagonal diameter diffraction diffusion dilution diode dipole direct
displacement distance distillation divide division dna domain dominant double
dynamic earth echo eclipse ecology ecosystem efficiency elastic electric electricity
electron electrons element elements ellipse emission empirical endothermic energy
engine entropy enzyme equation equations equilibrium equivalent erosion error
evaporation evolution example exothermic exponent exponential expression external
factor factorial fahrenheit farad fault female fertile filter fission fluid flux
focal focus force forces formula formulas fossil fraction freezing frequency
friction fulcrum function functions fusion galaxy gamma gas gases gene genes
genetics genome geometry glucose gradient gram graph gravity greenhouse grid
group habitat half-life halogen heat height helix hemisphere henry hertz hexagon
histogram homogeneous horizon horizontal hormone human humidity hydrocarbon hydrogen
hydrolysis hypotenuse hypothesis ideal igneous image impulse incident inclined
indicator induction inertia infinite infrared input insulator integer integral
intensity interference internal interval inverse ion ionic ionization isotope
isotopes joule kelvin kinetic kingdom knot laminar latent latitude law laws layer
leaf length lens lenses lever light lightning limit linear liquid liter litre
litmus load locus logarithm logic longitude longitudinal loop magnet magnetic
magnitude male malleable mammal mantle mass math maths matrix matter mean
measure measurement mechanical median meiosis melting membrane meniscus mental
metal metallic metamorphic metaphor meter method metric microscope midpoint
mineral mirror mitosis mixture modal mode model molar mole molecule molecules
moment momentum moon motion motor multiple multiply muscle mutation natural
negative nerve network neutral neutralization neutron neutrons newton node noise
normal north note notes noun nuclear nucleic nucleus number numerator nutrient
object oblique obtuse octagon octave ohm ohms opaque optics orbit orbital order
organ organelle organic organism osmosis output ovary overlap oxidation oxide
oxygen ozone parallel parallelogram particle pascal passive pendulum pentagon
percent percentage perimeter period periodic perpendicular petal petri ph phase
phenomenon phloem phosphate photon photosynthesis physical physics pigment piston
pitch pivot pixel planet plant plants plasma plastic plate plates point polar
polarity pole pollen polymer polynomial population positive potential power
precipitate pressure primary prime prism probability product projectile proof
property proportion protein proton protons pulley pulse pupil pure pyramid
quadrant quadratic quadrilateral qualitative quantitative quantum quark quarter
quartz quotient radiant radiation radical radio radius rainbow random range
rate ratio rational ray react reactant reaction reagent real reciprocal rectangle
rectangular rectifier redox reduce reduction reflect reflection refract refraction
region relative relay release renewable repel reproduce repulsion research residual
residue resistance resistor resolution resonance respiration respiratory resultant
retina reverse revolution rhombus ribonucleic ribosome right rigid ripple rna
robot rocket root roots rotate rotation rough round route routine rule ruler
runoff rust salt salts sample satellite saturated scalar scale scalene scatter
science scientific scientist scope screw season secant second secondary section
sector sediment sedimentary seed segment seismic select semi series shadow shape
shear shell shield shift shock short circuit si side sieve sigma signal silent
silicon silk silver similar similarity simile simple simplify simulate sine
single sink sinusoid skeleton sketch slant slide slope slot slow smooth snow
soap socket sodium soft solar solder solid soluble solute solution solve
solvent sonar sonic sound source south space spark spatial species specific
spectrum speed sphere spherical spike spin spiral spleen split sponge spore
spot spring square stable stack stage stain standard standing starch stars state
static station statistics stator steam steel steep stem step stereo sterile
stimulus stock stomata stone stop storage storm strain strait strand strata
stream strength stress stretch strike string strip stroke strong structure study
subject sublime subscript subset substance substitute substrate subtract sum
summary sun sunlight super superconductor superior superpose supply support
surface surge surplus survey suspend suspension sustain switch symbol symmetry
synapse synthesis synthetic system table tangent tank target taste taxonomy
tear tectonic teeth telemetry telescope temperature template tension term terminal
terrestrial test texture theorem theoretical theory thermal thermometer thermostat
thanks teacher test textbook theorem theoretical theory thermal thermometer thermostat
thesis think third those three threw throw tight times tired title today tomorrow topic total touch tough tower track trade
train treat trend trial tried tries truck truly trust truth twice under undue union
unity until upper upset urban usage use useful useless user usual utility
trace track traction trade trail train trait trajectory transfer transform
transformer transient transistor transit transition translate translation
translucent transmit transparent transpiration transport transverse trap
trapezium trapezoid trash travel tray treat tree trend triangle triangular
tributary trick trigger trigonometry trillion trim trio triple tripod trivial
trophic tropic trouble trough trout truck true truncate trunk trust truth tube
tuberculosis tuft tug tumor tune tungsten tuning tunnel turbine turbulent turf
turn turning turnover turtle tusk tutor twig twilight twin twist type typical
ultraviolet umbra unable unary unbalanced uncertainty under undergo underground
underline underneath understand uniform union unit unite unity universal
universe unknown unless unlike unlikely unlimited unload unlock unnatural
unpack unrelated unsafe unstable until unusual upthrust upward uranium urban
urea ureter urethra urgent urine usage use useful useless user usual utility
vacuole vacuum valence valency valid valley value valve vapor vapour variable
variance variation variety various vascular vector vein veins velocity vent
ventricle venus verb verify vernier vertex vertical vessel vestigial vibrate
vibration victor view vigor village vinegar violet viral virtual virus visible
vision visit visual vital vitamin vivid vocal voice void volatile volt voltage
voltameter voltmeter volume voluntary vortex vote vowel vulcanize vulnerable
wafer wage waist wait wake walk wall wallet wander want war ward warm warmth
warn warp warrant wash wasp waste watch water watt wave wavelength wax way
weak weakness wealth weapon wear weather weave web wedge weed week weigh weight
weird welcome weld well west wet whale wheat wheel when where whether which
while whip whirl whisper whistle white whole whom whose why wicked wide widen
widespread width wife wild will win wind window wine wing wink winner winter
wire wiring wisdom wise wish witch with withdraw within without witness wolf
woman women wonder wood wooden wool word work worker world worm worry worse
worship worst worth worthy would wound wrap wrath wreck wrench wrist write
writer writing written wrong wrote xenon x-ray xylem yard yarn yawn year yeast
yell yellow yes yesterday yet yield yoga yogurt yolk young youth zero zinc
zone zoology zoom zygote
because between through without another different important remember question answer
example student teacher notebook flashcard python pandas numpy matplotlib sklearn
photosynthesis mitochondria gravity velocity triangle equation fraction molecule electron
capital country planet energy system english history biology chemistry physics maths
hello world slate novi study write notes today tomorrow always never every
`.trim().split(/\s+/);

function getLexicon(): { set: Set<string>; byLen: Map<number, string[]> } {
  if (cachedLexicon && cachedLexiconByLen) {
    return { set: cachedLexicon, byLen: cachedLexiconByLen };
  }
  const set = new Set<string>();
  for (const w of OFFLINE_VOCABULARY) {
    if (w) set.add(w.toLowerCase());
  }
  for (const entry of KNOWLEDGE_BASE) {
    const words = `${entry.topic} ${entry.summary} ${entry.keywords.join(' ')}`
      .toLowerCase()
      .match(/[a-z]{2,}/g);
    if (words) {
      for (const w of words) set.add(w);
    }
  }
  const byLen = new Map<number, string[]>();
  for (const w of set) {
    const arr = byLen.get(w.length);
    if (arr) arr.push(w);
    else byLen.set(w.length, [w]);
  }
  cachedLexicon = set;
  cachedLexiconByLen = byLen;
  return { set, byLen };
}

// ---------- Stage 1: Exact Vector Eraser Clipping ----------

function distPointToSegSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-6) {
    const dx = px - ax;
    const dy = py - ay;
    return dx * dx + dy * dy;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const cx = ax + t * vx;
  const cy = ay + t * vy;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

function isPointErased(px: number, py: number, eraserPts: StrokePoint[], rSq: number): boolean {
  if (eraserPts.length === 0) return false;
  if (eraserPts.length === 1) {
    const dx = px - eraserPts[0].x;
    const dy = py - eraserPts[0].y;
    return dx * dx + dy * dy <= rSq;
  }
  for (let i = 0; i < eraserPts.length - 1; i++) {
    if (
      distPointToSegSq(
        px,
        py,
        eraserPts[i].x,
        eraserPts[i].y,
        eraserPts[i + 1].x,
        eraserPts[i + 1].y
      ) <= rSq
    ) {
      return true;
    }
  }
  return false;
}

function densifyPoints(pts: StrokePoint[], stepPx = 4): StrokePoint[] {
  if (pts.length <= 1) return pts;
  const out: StrokePoint[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d > stepPx) {
      const steps = Math.min(80, Math.ceil(d / stepPx));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, p: a.p });
      }
    }
    out.push(b);
  }
  return out;
}

export function applyErasersToPenStrokes(strokes: Stroke[]): Stroke[] {
  let active: Stroke[] = [];

  for (const s of strokes) {
    if (s.tool === 'pen' && !s.geometric && s.points.length > 0) {
      active.push({ ...s, points: densifyPoints(s.points, 4) });
    } else if (s.tool === 'eraser' && s.points.length > 0 && active.length > 0) {
      const r = Math.max(7, s.width * 0.55);
      const rSq = r * r;
      const ePts = s.points;
      const nextActive: Stroke[] = [];

      for (const pen of active) {
        let segment: StrokePoint[] = [];
        for (const pt of pen.points) {
          if (isPointErased(pt.x, pt.y, ePts, rSq)) {
            if (segment.length >= 2 || (segment.length === 1 && pen.points.length === 1)) {
              nextActive.push({ ...pen, id: `${pen.id}_${nextActive.length}`, points: segment });
            }
            segment = [];
          } else {
            segment.push(pt);
          }
        }
        if (segment.length >= 2 || (segment.length === 1 && pen.points.length === 1)) {
          nextActive.push({ ...pen, id: `${pen.id}_${nextActive.length}`, points: segment });
        }
      }
      active = nextActive;
    }
  }

  return active;
}

// ---------- Stage 2: Feature Extraction (Intensity + 4 Directional Maps + Crossings) ----------

function l2Normalize(arr: Float32Array): void {
  let sq = 0;
  for (let i = 0; i < arr.length; i++) sq += arr[i] * arr[i];
  const mag = Math.sqrt(sq) || 1;
  for (let i = 0; i < arr.length; i++) arr[i] /= mag;
}

function gaussianBlurGrid(src: Float32Array, size: number): Float32Array {
  const dst = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let acc = 0;
      let wSum = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const nx = x + kx;
          const ny = y + ky;
          if (nx >= 0 && nx < size && ny >= 0 && ny < size) {
            const w = kx === 0 && ky === 0 ? 4 : kx === 0 || ky === 0 ? 2 : 1;
            acc += src[ny * size + nx] * w;
            wSum += w;
          }
        }
      }
      dst[y * size + x] = acc / wSum;
    }
  }
  return dst;
}

function countCrossingsRow(grid: Float32Array, size: number, y: number): number {
  let crossings = 0;
  let inside = false;
  for (let x = 0; x < size; x++) {
    const on = grid[y * size + x] > 0.25;
    if (on && !inside) crossings++;
    inside = on;
  }
  return crossings;
}

function countCrossingsCol(grid: Float32Array, size: number, x: number): number {
  let crossings = 0;
  let inside = false;
  for (let y = 0; y < size; y++) {
    const on = grid[y * size + x] > 0.25;
    if (on && !inside) crossings++;
    inside = on;
  }
  return crossings;
}

function countEnclosedHoles(rawInt: Float32Array, size: number): number {
  const thresh = 0.24;
  const visited = new Uint8Array(size * size);
  const queue: number[] = [];

  // Flood-fill all exterior empty cells starting from the outer 1px border
  for (let i = 0; i < size; i++) {
    const borderCells = [i, (size - 1) * size + i, i * size, i * size + (size - 1)];
    for (const idx of borderCells) {
      if (!visited[idx] && rawInt[idx] <= thresh) {
        visited[idx] = 1;
        queue.push(idx);
      }
    }
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const x = cur % size;
    const y = (cur - x) / size;
    if (x > 0 && !visited[cur - 1] && rawInt[cur - 1] <= thresh) {
      visited[cur - 1] = 1;
      queue.push(cur - 1);
    }
    if (x + 1 < size && !visited[cur + 1] && rawInt[cur + 1] <= thresh) {
      visited[cur + 1] = 1;
      queue.push(cur + 1);
    }
    if (y > 0 && !visited[cur - size] && rawInt[cur - size] <= thresh) {
      visited[cur - size] = 1;
      queue.push(cur - size);
    }
    if (y + 1 < size && !visited[cur + size] && rawInt[cur + size] <= thresh) {
      visited[cur + size] = 1;
      queue.push(cur + size);
    }
  }

  // Count distinct interior empty pockets (minimum 2 cells to ignore 1px speckle)
  let holes = 0;
  for (let idx = 0; idx < size * size; idx++) {
    if (!visited[idx] && rawInt[idx] <= thresh) {
      const compQueue = [idx];
      visited[idx] = 1;
      let count = 0;
      let ch = 0;
      while (ch < compQueue.length) {
        const cur = compQueue[ch++];
        count++;
        const x = cur % size;
        const y = (cur - x) / size;
        const nbrs = [
          x > 0 ? cur - 1 : -1,
          x + 1 < size ? cur + 1 : -1,
          y > 0 ? cur - size : -1,
          y + 1 < size ? cur + size : -1,
        ];
        for (const n of nbrs) {
          if (n >= 0 && !visited[n] && rawInt[n] <= thresh) {
            visited[n] = 1;
            compQueue.push(n);
          }
        }
      }
      if (count >= 2) holes++;
    }
  }
  return Math.min(3, holes);
}

function extractFeaturesFromPolylines(
  polylines: Array<Array<{ x: number; y: number }>>,
  overrideBox?: BBox
): GlyphSample {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const poly of polylines) {
    for (const p of poly) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
  }
  if (!Number.isFinite(minX)) {
    return {
      intensity: new Float32Array(GRID * GRID),
      dirs: new Float32Array(4 * DIR_GRID * DIR_GRID),
      hCrossTop: 0,
      hCrossMid: 0,
      hCrossBot: 0,
      vCrossMid: 0,
      holeCount: 0,
      aspect: 1,
      strokeCount: 0,
    };
  }

  const bw = overrideBox ? Math.max(2, overrideBox.w) : Math.max(2, maxX - minX);
  const bh = overrideBox ? Math.max(2, overrideBox.h) : Math.max(2, maxY - minY);
  const bx = overrideBox ? overrideBox.minX : minX;
  const by = overrideBox ? overrideBox.minY : minY;

  const scale = Math.min(INNER / Math.max(3, bw), INNER / Math.max(3, bh));
  const dw = bw * scale;
  const dh = bh * scale;
  const ox = (GRID - dw) / 2 - bx * scale;
  const oy = (GRID - dh) / 2 - by * scale;

  const rawInt = new Float32Array(GRID * GRID);
  const dirs = new Float32Array(4 * DIR_GRID * DIR_GRID);
  const dirPlane = DIR_GRID * DIR_GRID;

  const splat = (gx: number, gy: number, dirWeights: [number, number, number, number]) => {
    // Splat smooth ink disk of radius ~1.05px onto 20x20 grid
    const x0 = Math.max(0, Math.floor(gx - 1.5));
    const x1 = Math.min(GRID - 1, Math.ceil(gx + 1.5));
    const y0 = Math.max(0, Math.floor(gy - 1.5));
    const y1 = Math.min(GRID - 1, Math.ceil(gy + 1.5));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x + 0.5 - gx, y + 0.5 - gy);
        if (d < 1.35) {
          const val = Math.max(0, 1 - d / 1.35);
          const idx = y * GRID + x;
          if (val > rawInt[idx]) rawInt[idx] = val;
        }
      }
    }

    // Splat orientation energy onto 4 directional 8x8 maps
    const dxCell = Math.max(0, Math.min(DIR_GRID - 1, (gx / GRID) * DIR_GRID));
    const dyCell = Math.max(0, Math.min(DIR_GRID - 1, (gy / GRID) * DIR_GRID));
    const cx0 = Math.max(0, Math.floor(dxCell));
    const cx1 = Math.min(DIR_GRID - 1, Math.ceil(dxCell));
    const cy0 = Math.max(0, Math.floor(dyCell));
    const cy1 = Math.min(DIR_GRID - 1, Math.ceil(dyCell));
    for (let cy = cy0; cy <= cy1; cy++) {
      const wy = 1 - Math.abs(cy - dyCell) * 0.7;
      for (let cx = cx0; cx <= cx1; cx++) {
        const wx = 1 - Math.abs(cx - dxCell) * 0.7;
        const w = Math.max(0, wx * wy);
        const idx = cy * DIR_GRID + cx;
        for (let ch = 0; ch < 4; ch++) {
          dirs[ch * dirPlane + idx] += dirWeights[ch] * w;
        }
      }
    }
  };

  for (const poly of polylines) {
    if (poly.length === 0) continue;
    if (poly.length === 1) {
      splat(poly[0].x * scale + ox, poly[0].y * scale + oy, [0.25, 0.25, 0.25, 0.25]);
      continue;
    }
    for (let i = 0; i < poly.length - 1; i++) {
      const x1 = poly[i].x * scale + ox;
      const y1 = poly[i].y * scale + oy;
      const x2 = poly[i + 1].x * scale + ox;
      const y2 = poly[i + 1].y * scale + oy;
      const vx = x2 - x1;
      const vy = y2 - y1;
      const len = Math.hypot(vx, vy);

      // Compute soft 4-direction weights: [Horizontal, Vertical, Slash(/), Backslash(\)]
      let dirW: [number, number, number, number] = [0.25, 0.25, 0.25, 0.25];
      if (len > 1e-4) {
        const ux = vx / len;
        const uy = vy / len;
        // Projection onto unit axes: (1,0), (0,1), (1/s2, -1/s2), (1/s2, 1/s2)
        const h = Math.pow(Math.abs(ux), 2);
        const v = Math.pow(Math.abs(uy), 2);
        const d1 = Math.pow(Math.abs(ux - uy) * Math.SQRT1_2, 2); // '/' in screen coords
        const d2 = Math.pow(Math.abs(ux + uy) * Math.SQRT1_2, 2); // '\' in screen coords
        dirW = [h, v, d1, d2];
      }

      const steps = Math.max(1, Math.ceil(len / 0.45));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        splat(x1 + vx * t, y1 + vy * t, dirW);
      }
    }
  }

  const hCrossTop = countCrossingsRow(rawInt, GRID, 5);
  const hCrossMid = countCrossingsRow(rawInt, GRID, 10);
  const hCrossBot = countCrossingsRow(rawInt, GRID, 14);
  const vCrossMid = countCrossingsCol(rawInt, GRID, 10);
  const holeCount = countEnclosedHoles(rawInt, GRID);

  const intensity = gaussianBlurGrid(rawInt, GRID);
  l2Normalize(intensity);
  l2Normalize(dirs);

  return {
    intensity,
    dirs,
    hCrossTop,
    hCrossMid,
    hCrossBot,
    vCrossMid,
    holeCount,
    aspect: bw / bh,
    strokeCount: polylines.length,
  };
}

function extractFeaturesFromImageData(img: ImageData): GlyphSample | null {
  const { width, height, data } = img;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;

  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;

  // Sample into 20x20 grid directly by bilinear alpha sampling
  const rawInt = new Float32Array(GRID * GRID);
  const scale = Math.min(INNER / bw, INNER / bh);
  const dw = bw * scale;
  const dh = bh * scale;
  const dx0 = (GRID - dw) / 2;
  const dy0 = (GRID - dh) / 2;

  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      const sx = minX + (gx + 0.5 - dx0) / scale;
      const sy = minY + (gy + 0.5 - dy0) / scale;
      if (sx >= minX - 0.5 && sx <= maxX + 0.5 && sy >= minY - 0.5 && sy <= maxY + 0.5) {
        const ix = Math.max(0, Math.min(width - 1, Math.round(sx)));
        const iy = Math.max(0, Math.min(height - 1, Math.round(sy)));
        rawInt[gy * GRID + gx] = data[(iy * width + ix) * 4 + 3] / 255;
      }
    }
  }

  // Compute Sobel gradient orientation on rawInt -> 4 directional channels (tangent is perpendicular to gradient)
  const dirs = new Float32Array(4 * DIR_GRID * DIR_GRID);
  const dirPlane = DIR_GRID * DIR_GRID;
  for (let gy = 1; gy < GRID - 1; gy++) {
    for (let gx = 1; gx < GRID - 1; gx++) {
      const val = rawInt[gy * GRID + gx];
      if (val < 0.08) continue;
      const gxGrad =
        -rawInt[(gy - 1) * GRID + (gx - 1)] +
        rawInt[(gy - 1) * GRID + (gx + 1)] -
        2 * rawInt[gy * GRID + (gx - 1)] +
        2 * rawInt[gy * GRID + (gx + 1)] -
        rawInt[(gy + 1) * GRID + (gx - 1)] +
        rawInt[(gy + 1) * GRID + (gx + 1)];
      const gyGrad =
        -rawInt[(gy - 1) * GRID + (gx - 1)] -
        2 * rawInt[(gy - 1) * GRID + gx] -
        rawInt[(gy - 1) * GRID + (gx + 1)] +
        rawInt[(gy + 1) * GRID + (gx - 1)] +
        2 * rawInt[(gy + 1) * GRID + gx] +
        rawInt[(gy + 1) * GRID + (gx + 1)];
      // Stroke tangent is (-gyGrad, gxGrad)
      const mag = Math.hypot(gxGrad, gyGrad);
      if (mag < 0.1) continue;
      const ux = -gyGrad / mag;
      const uy = gxGrad / mag;
      const h = ux * ux;
      const v = uy * uy;
      const d1 = Math.pow(Math.abs(ux - uy) * Math.SQRT1_2, 2);
      const d2 = Math.pow(Math.abs(ux + uy) * Math.SQRT1_2, 2);

      const cx = Math.min(DIR_GRID - 1, Math.floor((gx / GRID) * DIR_GRID));
      const cy = Math.min(DIR_GRID - 1, Math.floor((gy / GRID) * DIR_GRID));
      const idx = cy * DIR_GRID + cx;
      dirs[idx] += h * val;
      dirs[dirPlane + idx] += v * val;
      dirs[2 * dirPlane + idx] += d1 * val;
      dirs[3 * dirPlane + idx] += d2 * val;
    }
  }

  const hCrossTop = countCrossingsRow(rawInt, GRID, 5);
  const hCrossMid = countCrossingsRow(rawInt, GRID, 10);
  const hCrossBot = countCrossingsRow(rawInt, GRID, 14);
  const vCrossMid = countCrossingsCol(rawInt, GRID, 10);
  const holeCount = countEnclosedHoles(rawInt, GRID);

  const intensity = gaussianBlurGrid(rawInt, GRID);
  l2Normalize(intensity);
  l2Normalize(dirs);

  return {
    intensity,
    dirs,
    hCrossTop,
    hCrossMid,
    hCrossBot,
    vCrossMid,
    holeCount,
    aspect: bw / bh,
    strokeCount: 1,
  };
}

// ---------- Handwritten Vector Prototypes (Font-Independent & WebView-Safe) ----------
// Format: strokes separated by '|', points separated by ' ', coords in [0..100] box.
const HANDWRITTEN_PROTOTYPES: Array<[string, string]> = [
  // Lowercase (including authentic handwritten single-storey forms)
  ['a', '68,28 38,20 18,40 16,70 36,88 66,76 72,26|72,22 72,82 82,88'],
  ['a', '66,30 36,22 18,46 20,76 44,88 68,72 72,24 74,88'],
  ['a', '68,40 42,35 20,52 22,78 44,90 68,76|72,36 74,90'],
  ['a', '28,22 58,18 72,32 72,85|72,52 38,52 20,66 26,84 52,86 72,72'],
  ['b', '22,8 22,90|22,52 46,42 74,52 78,72 62,88 38,90 22,82'],
  ['b', '24,8 24,88 52,88 76,74 74,50 48,42 24,54'],
  ['c', '76,32 54,18 28,26 16,52 24,78 52,88 78,76'],
  ['d', '68,48 44,40 20,54 18,78 40,90 66,80|70,8 70,90'],
  ['d', '68,48 42,40 18,56 20,80 44,90 68,76 70,8 70,88'],
  ['e', '18,56 76,52 72,30 48,18 22,32 16,60 32,84 62,88 78,74'],
  ['e', '22,60 74,54 68,34 46,24 22,38 18,66 36,86 68,86 78,72'],
  ['e', '20,52 72,48 64,24 38,20 18,46 22,78 50,88 78,76'],
  ['f', '74,16 56,8 42,20 40,90|20,44 68,44'],
  ['g', '68,26 42,18 20,34 20,58 44,66 68,54|70,22 70,78 56,95 30,94 20,82'],
  ['g', '66,26 40,18 18,36 22,60 48,66 68,50 70,24 68,80 50,95 24,90'],
  ['h', '22,8 22,90|22,54 44,40 68,48 72,90'],
  ['h', '22,8 22,90 26,56 48,40 70,50 74,90'],
  ['i', '50,36 50,90|50,12 50,18'],
  ['i', '46,36 48,82 62,88|46,12 46,18'],
  ['j', '62,36 62,76 48,94 26,90 20,76|62,12 62,18'],
  ['k', '22,8 22,90|70,38 24,62 74,90'],
  ['k', '22,8 22,90|68,40 24,60|42,54 74,90'],
  ['l', '48,8 48,88'],
  ['l', '44,8 44,78 58,88 72,82'],
  ['m', '12,38 12,90|12,48 30,36 48,48 48,90|48,48 68,36 86,48 86,90'],
  ['m', '12,40 12,88 28,36 48,48 48,88 68,36 86,48 86,88'],
  ['n', '20,38 20,90|20,52 44,36 72,48 76,90'],
  ['n', '20,38 20,88 38,38 70,46 74,88'],
  ['o', '50,18 22,30 16,56 26,82 52,88 78,76 82,48 70,24 50,18'],
  ['p', '24,20 24,95|24,34 50,20 76,34 78,56 54,70 24,62'],
  ['q', '68,34 42,20 18,36 18,60 44,68 68,54|70,22 70,94 82,82'],
  ['r', '26,32 26,90|26,50 48,34 74,40'],
  ['r', '26,32 26,88 38,44 62,34 76,42'],
  ['s', '74,30 48,20 24,32 28,50 68,60 76,78 52,88 22,80'],
  ['t', '46,12 46,78 58,88 74,84|22,38 72,38'],
  ['u', '20,32 22,74 44,88 68,76 74,32|74,32 76,88'],
  ['u', '20,32 24,78 48,88 72,72 74,32'],
  ['v', '18,30 50,88 82,30'],
  ['w', '10,30 30,88 50,44 70,88 90,30'],
  ['x', '20,30 80,88|80,30 20,88'],
  ['y', '20,26 48,68|80,26 32,96'],
  ['y', '22,26 28,62 50,68 74,26 74,78 54,96 28,90'],
  ['z', '20,32 80,32 20,86 80,86'],
  ['z', '20,32 80,32 20,86 80,86|34,58 66,58'],

  // Uppercase
  ['A', '50,10 16,90|50,10 84,90|28,62 72,62'],
  ['A', '16,90 50,10 84,90|28,62 72,62'],
  ['B', '20,10 20,90|20,10 62,12 74,28 60,48 20,50 66,52 78,72 62,88 20,90'],
  ['C', '80,22 54,10 26,22 16,52 26,80 54,90 80,76'],
  ['D', '20,10 20,90|20,10 58,14 80,36 80,66 58,86 20,90'],
  ['E', '22,10 22,90|22,10 78,10|22,50 66,50|22,90 78,90'],
  ['F', '24,10 24,90|24,10 78,10|24,50 68,50'],
  ['G', '78,24 52,10 24,24 16,54 28,82 58,88 78,74 78,52 52,52'],
  ['H', '20,10 20,90|80,10 80,90|20,50 80,50'],
  ['I', '50,10 50,90|26,10 74,10|26,90 74,90'],
  ['I', '50,10 50,90'],
  ['J', '68,10 68,70 50,88 26,84 18,68|38,10 84,10'],
  ['J', '68,10 68,72 48,88 24,80 20,64'],
  ['K', '22,10 22,90|76,12 24,52 78,90'],
  ['K', '22,10 22,90|76,12 24,52|40,40 78,90'],
  ['L', '24,10 24,90 80,90'],
  ['M', '14,90 14,12 50,62 86,12 86,90'],
  ['M', '14,90 14,12|14,12 50,62 86,12|86,12 86,90'],
  ['N', '18,90 18,12 82,88 82,12'],
  ['N', '18,90 18,12|18,12 82,88|82,12 82,90'],
  ['O', '50,10 20,24 14,52 24,82 52,90 80,76 86,46 74,20 50,10'],
  ['P', '22,10 22,90|22,12 64,14 78,30 64,50 22,52'],
  ['Q', '50,10 20,24 16,54 28,82 56,88 80,72 82,42 70,18 50,10|54,66 84,92'],
  ['R', '22,10 22,90|22,12 64,14 76,30 60,48 22,50|46,50 80,90'],
  ['S', '76,22 50,10 24,22 26,42 70,54 78,76 52,90 22,78'],
  ['T', '14,12 86,12|50,12 50,90'],
  ['U', '20,12 22,72 48,90 76,74 80,12'],
  ['V', '16,12 50,88 84,12'],
  ['W', '10,12 30,88 50,36 70,88 90,12'],
  ['X', '16,12 84,88|84,12 16,88'],
  ['Y', '18,12 50,52 82,12|50,52 50,90'],
  ['Z', '18,14 82,14 18,86 82,86'],
  ['Z', '18,14 82,14 18,86 82,86|32,50 68,50'],

  // Digits
  ['0', '52,10 24,24 18,52 26,80 52,90 78,76 82,46 72,20 52,10'],
  ['1', '50,10 50,90'],
  ['1', '30,26 52,10 52,90|26,90 78,90'],
  ['1', '28,26 52,10 52,90'],
  ['2', '22,28 42,12 68,16 78,34 62,56 20,88 82,88'],
  ['3', '24,20 52,10 74,24 62,46 40,48 68,54 76,74 52,90 22,80'],
  ['4', '58,10 18,62 84,62|64,12 64,90'],
  ['4', '26,12 24,56 80,56|66,12 66,90'],
  ['5', '76,14 28,14 24,46 58,44 78,60 72,82 44,90 20,80'],
  ['5', '28,14 24,46 58,44 78,60 72,82 44,90 20,80|28,14 78,14'],
  ['6', '68,14 40,18 22,42 18,72 38,88 68,84 78,64 60,50 32,54 20,70'],
  ['7', '18,14 82,14 38,90'],
  ['7', '18,14 82,14 38,90|32,52 68,52'],
  // Additional authentic handwritten & lightly slanted variants
  ['c', '74,34 52,20 26,28 18,54 28,80 56,88 78,74'],
  ['f', '76,18 60,8 46,20 42,88|22,42 70,40'],
  ['i', '52,36 46,90|54,12 56,18'],
  ['l', '54,8 44,88'],
  ['r', '24,34 24,88|24,48 42,34 68,36'],
  ['s', '72,26 44,18 22,30 28,48 66,58 72,78 46,88 20,78'],
  ['t', '48,12 44,86|20,36 74,34'],
  ['t', '46,12 46,88|26,38 72,38'],
  ['2', '24,26 46,12 72,20 74,40 48,60 20,88 82,88'],
  ['4', '28,12 20,56 78,56|66,14 66,90'],
  ['8', '50,48 26,36 28,16 52,10 74,20 72,38 50,48 22,64 26,84 52,90 78,80 74,60 50,48'],
  ['9', '74,34 52,12 24,24 22,46 48,56 74,40|74,20 72,90'],
  ['9', '74,34 50,12 24,24 22,46 50,54 74,36 70,86'],

  // Authentic cursive & connected-handwriting forms (with entry/exit ligature curves)
  ['a', '10,74 28,58 66,30 42,22 20,44 20,76 44,86 68,54 72,26 70,76 88,78'],
  ['b', '12,78 36,36 50,10 38,14 26,52 24,84 48,88 72,72 64,48 40,56 88,68'],
  ['c', '12,76 34,54 72,28 48,22 24,42 24,78 52,88 86,74'],
  ['d', '12,74 44,32 22,48 22,78 46,88 68,54 72,10 68,82 88,76'],
  ['e', '10,78 42,60 66,38 56,22 34,30 22,62 38,86 70,82 90,68'],
  ['e', '14,76 58,46 60,24 38,24 22,56 36,84 72,82 88,68'],
  ['f', '14,68 44,36 62,10 46,10 38,52 38,94 58,84 46,60 86,62'],
  ['g', '12,68 58,30 34,24 18,46 28,68 62,48 64,26 58,84 40,96 22,86 84,60'],
  ['h', '12,76 38,34 48,10 34,14 24,56 24,88 46,44 68,46 70,82 88,76'],
  ['h', '12,82 32,40 44,12 28,14 28,84 44,50 66,50 68,84 88,76'],
  ['i', '14,78 42,46 44,82 78,74|48,14 48,22'],
  ['i', '14,78 44,38 46,84 84,74'],
  ['k', '12,76 38,32 48,10 34,14 24,88 30,54 64,42 40,62 66,84 88,74'],
  ['l', '12,80 42,44 60,12 46,12 30,54 32,84 62,86 88,72'],
  ['l', '14,82 44,38 56,12 40,14 38,84 84,74'],
  ['m', '10,74 22,38 22,86 38,38 48,86 64,38 74,84 90,74'],
  ['n', '12,74 28,36 28,86 52,38 68,84 88,74'],
  ['o', '14,72 44,30 22,42 22,76 48,86 70,64 62,32 88,52'],
  ['p', '12,70 36,24 30,96 34,42 62,28 76,52 54,74 32,68 88,72'],
  ['r', '14,78 36,36 44,24 68,36 62,78 88,74'],
  ['r', '16,78 32,32 58,34 62,80 86,74'],
  ['s', '14,78 48,24 68,44 70,76 42,88 22,78 88,72'],
  ['t', '14,78 46,38 52,12 48,82 70,84 88,74|26,38 76,34'],
  ['u', '12,74 30,36 30,82 54,84 70,36 72,82 88,74'],
  ['v', '14,68 34,32 48,84 72,34 88,46'],
  ['w', '10,68 24,32 36,84 52,42 66,84 80,34 92,46'],
  ['y', '14,66 32,32 32,72 56,70 68,30 62,86 40,96 22,84 86,58'],
  ['z', '16,36 66,34 32,66 64,74 44,96 22,86 86,66'],

  // Math & Punctuation
  ['+', '50,16 50,84|16,50 84,50'],
  ['-', '12,50 88,50'],
  ['=', '14,34 86,34|14,66 86,66'],
  ['/', '78,10 22,90'],
  ['(', '66,10 38,30 34,50 40,72 66,90'],
  [')', '34,10 62,30 66,50 60,72 34,90'],
  ['?', '26,26 48,12 72,22 68,44 48,58 48,70|48,84 48,90'],
  ['!', '50,10 50,68|50,84 50,90'],
  [':', '50,24 50,30|50,72 50,78'],
  [';', '50,24 50,30|54,70 46,90'],
  [',', '54,30 50,66 36,90'],
];

function parsePrototype(spec: string): Array<Array<{ x: number; y: number }>> {
  return spec.split('|').map((strokeStr) =>
    strokeStr.split(' ').map((pair) => {
      const [xs, ys] = pair.split(',');
      return { x: Number(xs), y: Number(ys) };
    })
  );
}

function getTemplates(): GlyphTemplate[] {
  if (cachedTemplates) return cachedTemplates;
  const list: GlyphTemplate[] = [];

  for (const [char, spec] of HANDWRITTEN_PROTOTYPES) {
    const polys = parsePrototype(spec);
    const sample = extractFeaturesFromPolylines(polys);
    list.push({
      char,
      sample,
      isSymbol: /[^a-zA-Z0-9]/.test(char),
    });
  }

  // Supplement with clean printed templates in browser for ultra-neat printed handwriting
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const chars = [
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
        ...'abcdefghijklmnopqrstuvwxyz',
        ...'0123456789',
        '+', '=', '/', '(', ')', '?', '!',
      ];
      const fonts = [
        { font: '500 34px sans-serif', tilt: 0 },
        { font: 'italic 500 34px serif', tilt: 0.1 },
        { font: 'italic 500 34px Georgia, serif', tilt: 0.2 },
      ];
      for (const ch of chars) {
        for (const st of fonts) {
          ctx.clearRect(0, 0, 48, 48);
          ctx.save();
          ctx.translate(24, 26);
          if (st.tilt) ctx.transform(1, 0, st.tilt, 1, 0, 0);
          ctx.font = st.font;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#000000';
          ctx.fillText(ch, 0, 0);
          ctx.restore();

          const sample = extractFeaturesFromImageData(ctx.getImageData(0, 0, 48, 48));
          if (sample) {
            list.push({
              char: ch,
              sample,
              isSymbol: /[^a-zA-Z0-9]/.test(ch),
            });
          }
        }
      }
    }
  }

  cachedTemplates = list;
  return list;
}

// ---------- Stage 2.5: Geometry & BBox Utilities ----------

function strokeBox(stroke: Stroke): BBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of stroke.points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const w = Math.max(2, maxX - minX);
  const h = Math.max(2, maxY - minY);
  return { minX, minY, maxX, maxY, w, h, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

function mergeBox(a: BBox, b: BBox): BBox {
  const minX = Math.min(a.minX, b.minX);
  const minY = Math.min(a.minY, b.minY);
  const maxX = Math.max(a.maxX, b.maxX);
  const maxY = Math.max(a.maxY, b.maxY);
  const w = Math.max(2, maxX - minX);
  const h = Math.max(2, maxY - minY);
  return { minX, minY, maxX, maxY, w, h, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

function minDistBetweenStrokes(a: Stroke[], b: Stroke): number {
  let bestSq = Infinity;
  // Points are already densified to ~4px, step by 2 for fast exact proximity check
  for (const sa of a) {
    const ptsA = sa.points;
    const stepA = ptsA.length > 24 ? 2 : 1;
    for (let i = 0; i < ptsA.length; i += stepA) {
      const pa = ptsA[i];
      const ptsB = b.points;
      const stepB = ptsB.length > 24 ? 2 : 1;
      for (let j = 0; j < ptsB.length; j += stepB) {
        const pb = ptsB[j];
        const dx = pa.x - pb.x;
        const dy = pa.y - pb.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestSq) bestSq = dSq;
      }
    }
  }
  return Math.sqrt(bestSq);
}

// ---------- Stage 3: Classification with Directional + Line-Relative Priors ----------

interface LineMetrics {
  medianH: number;
  capTopY: number;
  baselineY: number;
  lineCapH: number;
}

const DESCENDERS = new Set(['g', 'j', 'p', 'q', 'y', ',']);
const ASCENDERS_AND_CAPS = new Set([
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  ...'0123456789',
  'b', 'd', 'f', 'h', 'k', 'l', 't', 'i', 'j', '!', '?', '(', ')', '/',
]);
const XHEIGHT_ONLY = new Set([
  'a', 'c', 'e', 'm', 'n', 'o', 'r', 's', 'u', 'v', 'w', 'x', 'z',
]);

function scoreSampleAgainstTemplates(
  sample: GlyphSample,
  box: BBox | null,
  line: LineMetrics,
  forbidSymbols = false
): CharCandidate[] {
  const templates = getTemplates();
  const bestPerChar = new Map<string, number>();

  const relH = box ? box.h / Math.max(16, line.lineCapH) : 0.7;
  const extendsBelow = box ? box.maxY > line.baselineY + line.lineCapH * 0.18 : false;
  const startsNearCap = box ? box.minY < line.capTopY + line.lineCapH * 0.16 : false;
  const isCompactXHeight = box
    ? relH < 0.76 && !startsNearCap && !extendsBelow
    : false;

  for (const tpl of templates) {
    if (forbidSymbols && (tpl.isSymbol || /^[0-9]$/.test(tpl.char))) continue;
    const ratioDiff = Math.abs(
      Math.log(Math.max(0.15, sample.aspect) / Math.max(0.15, tpl.sample.aspect))
    );
    if (ratioDiff > 1.05) continue;

    let dotInt = 0;
    const sInt = sample.intensity;
    const tInt = tpl.sample.intensity;
    for (let i = 0; i < sInt.length; i++) dotInt += sInt[i] * tInt[i];

    let dotDir = 0;
    const sDir = sample.dirs;
    const tDir = tpl.sample.dirs;
    for (let i = 0; i < sDir.length; i++) dotDir += sDir[i] * tDir[i];

    // Structural scanline crossing similarity
    const crossPenalty =
      (Math.abs(sample.hCrossMid - tpl.sample.hCrossMid) +
        Math.abs(sample.vCrossMid - tpl.sample.vCrossMid) +
        0.6 * Math.abs(sample.hCrossTop - tpl.sample.hCrossTop) +
        0.6 * Math.abs(sample.hCrossBot - tpl.sample.hCrossBot)) *
      0.028;

    let score = 0.56 * dotInt + 0.44 * dotDir - ratioDiff * 0.14 - crossPenalty;

    // Topological hole-count similarity (distinguishes o/a/b/d/p/q/8/B vs c/u/n/h/3/S)
    if (sample.holeCount === tpl.sample.holeCount) {
      if (sample.holeCount > 0) score += 0.055;
    } else {
      score -= Math.min(0.08, Math.abs(sample.holeCount - tpl.sample.holeCount) * 0.042);
    }

    // Line-relative height & baseline bonuses/penalties
    if (box) {
      if (isCompactXHeight) {
        if (XHEIGHT_ONLY.has(tpl.char)) score += 0.045;
        else if (ASCENDERS_AND_CAPS.has(tpl.char)) score -= 0.055;
      } else if (relH >= 0.85 && startsNearCap) {
        if (ASCENDERS_AND_CAPS.has(tpl.char)) score += 0.035;
        else if (XHEIGHT_ONLY.has(tpl.char)) score -= 0.04;
      }
      if (extendsBelow) {
        if (DESCENDERS.has(tpl.char)) score += 0.05;
        else if (XHEIGHT_ONLY.has(tpl.char) || /[0-9A-Z]/.test(tpl.char)) score -= 0.04;
      }
    }

    // Stroke count consistency hint for multi-stroke glyphs (=, +, x, t, f, i, j, A, H, E, F, K, T)
    if (sample.strokeCount >= 2 && tpl.sample.strokeCount >= 2) {
      score += 0.015;
    }

    const prev = bestPerChar.get(tpl.char) ?? -Infinity;
    if (score > prev) bestPerChar.set(tpl.char, score);
  }

  const ranked = Array.from(bestPerChar.entries())
    .map(([char, score]) => ({ char, score }))
    .sort((a, b) => b.score - a.score);

  return ranked.length > 0 ? ranked.slice(0, 8) : [{ char: '?', score: 0 }];
}

function classifyCluster(
  strokes: Stroke[],
  box: BBox,
  line: LineMetrics
): { cands: CharCandidate[]; isSmallMark: boolean; isFlatDash: boolean } {
  const aspect = box.w / box.h;
  const H = line.lineCapH;

  // Unambiguous small punctuation based on vertical placement relative to baseline
  if (box.w < H * 0.24 && box.h < H * 0.24) {
    if (box.cy < line.capTopY + H * 0.35) {
      return {
        cands: [{ char: "'", score: 0.9 }, { char: '.', score: 0.5 }],
        isSmallMark: true,
        isFlatDash: false,
      };
    }
    if (box.maxY > line.baselineY + H * 0.14 && box.h > box.w * 1.25) {
      return {
        cands: [{ char: ',', score: 0.92 }, { char: '.', score: 0.6 }],
        isSmallMark: true,
        isFlatDash: false,
      };
    }
    return {
      cands: [{ char: '.', score: 0.94 }, { char: ',', score: 0.5 }],
      isSmallMark: true,
      isFlatDash: false,
    };
  }

  // Horizontal dash '-'
  if (strokes.length === 1 && aspect > 2.0 && box.h < H * 0.28) {
    return {
      cands: [{ char: '-', score: 0.95 }, { char: '=', score: 0.45 }],
      isSmallMark: false,
      isFlatDash: true,
    };
  }

  // Double horizontal '='
  if (strokes.length === 2 && aspect > 1.05 && box.h < H * 0.65) {
    const b0 = strokeBox(strokes[0]);
    const b1 = strokeBox(strokes[1]);
    if (
      b0.w > b0.h * 1.45 &&
      b1.w > b1.h * 1.45 &&
      Math.abs(b0.cx - b1.cx) < box.w * 0.45
    ) {
      return {
        cands: [{ char: '=', score: 0.96 }],
        isSmallMark: false,
        isFlatDash: false,
      };
    }
  }

  // Colon ':'
  if (strokes.length === 2 && box.w < H * 0.28 && box.h < H * 0.85) {
    const b0 = strokeBox(strokes[0]);
    const b1 = strokeBox(strokes[1]);
    if (
      b0.w < H * 0.24 &&
      b0.h < H * 0.24 &&
      b1.w < H * 0.24 &&
      b1.h < H * 0.24 &&
      Math.abs(b0.cy - b1.cy) > H * 0.15
    ) {
      return {
        cands: [{ char: ':', score: 0.93 }],
        isSmallMark: false,
        isFlatDash: false,
      };
    }
  }

  const polys = strokes.map((s) => s.points);
  const sample = extractFeaturesFromPolylines(polys, box);
  return {
    cands: scoreSampleAgainstTemplates(sample, box, line),
    isSmallMark: false,
    isFlatDash: false,
  };
}

// Estimate dominant horizontal slant (dx/dy) across strokes in a cluster and return deskewed polylines
function estimateAndDeskewCluster(
  strokes: Stroke[],
  cy: number
): { polys: Array<Array<{ x: number; y: number }>>; minX: number; minY: number; maxX: number; maxY: number } {
  const slopes: number[] = [];
  for (const s of strokes) {
    const pts = s.points;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].x - pts[i - 1].x;
      const dy = pts[i].y - pts[i - 1].y;
      if (Math.abs(dy) >= 2.5 && Math.abs(dy) >= Math.abs(dx) * 0.8) {
        // Screen Y increases downward: forward cursive top-right slant means moving down-left (dx/dy < 0)
        // or moving up-right (dx > 0, dy < 0) => dx / dy is negative for forward slant
        const ratio = -dx / dy;
        if (ratio >= -0.25 && ratio <= 0.65) {
          slopes.push(ratio);
        }
      }
    }
  }

  let shear = 0;
  if (slopes.length >= 4) {
    slopes.sort((a, b) => a - b);
    const med = slopes[Math.floor(slopes.length * 0.5)];
    if (Math.abs(med) > 0.08) {
      shear = Math.max(-0.18, Math.min(0.45, med * 0.85));
    }
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const polys = strokes.map((s) =>
    s.points.map((p) => {
      const nx = p.x + shear * (p.y - cy);
      if (nx < minX) minX = nx;
      if (p.y < minY) minY = p.y;
      if (nx > maxX) maxX = nx;
      if (p.y > maxY) maxY = p.y;
      return { x: nx, y: p.y };
    })
  );

  return { polys, minX, minY, maxX, maxY };
}

function slicePolylinesByX(
  polys: Array<Array<{ x: number; y: number }>>,
  xMin: number,
  xMax: number
): { subPolys: Array<Array<{ x: number; y: number }>>; subBox: BBox } | null {
  const subPolys: Array<Array<{ x: number; y: number }>> = [];
  for (const pts of polys) {
    let cur: Array<{ x: number; y: number }> = [];
    for (const p of pts) {
      if (p.x >= xMin - 1 && p.x <= xMax + 1) {
        cur.push(p);
      } else if (cur.length > 0) {
        subPolys.push(cur);
        cur = [];
      }
    }
    if (cur.length > 0) subPolys.push(cur);
  }
  if (subPolys.length === 0) return null;

  let sMinX = Infinity;
  let sMinY = Infinity;
  let sMaxX = -Infinity;
  let sMaxY = -Infinity;
  let ptCount = 0;
  for (const poly of subPolys) {
    for (const p of poly) {
      ptCount++;
      if (p.x < sMinX) sMinX = p.x;
      if (p.y < sMinY) sMinY = p.y;
      if (p.x > sMaxX) sMaxX = p.x;
      if (p.y > sMaxY) sMaxY = p.y;
    }
  }
  if (ptCount < 2 && sMaxX - sMinX < 2 && sMaxY - sMinY < 2) return null;

  const subBox: BBox = {
    minX: sMinX,
    minY: sMinY,
    maxX: sMaxX,
    maxY: sMaxY,
    w: Math.max(2, sMaxX - sMinX),
    h: Math.max(2, sMaxY - sMinY),
    cx: (sMinX + sMaxX) / 2,
    cy: (sMinY + sMaxY) / 2,
  };
  return { subPolys, subBox };
}

// Estimate horizontal x-height body & split wide cursive clusters via slant-deskewed ligature valleys + DP
function trySplitWideCluster(
  strokes: Stroke[],
  box: BBox,
  line: LineMetrics,
  wholeCands: CharCandidate[]
): CharCandidate[][] | null {
  const roughH = Math.max(18, Math.min(line.lineCapH, box.h));
  const aspectByLine = box.w / roughH;
  const aspectByBox = box.w / box.h;
  const topChar = wholeCands[0]?.char || '?';
  const topScore = wholeCands[0]?.score || 0;

  // Preserve naturally wide single letters (W, w, M, m) when they match cleanly
  const naturallyWide = /^[WwMm]$/.test(topChar);
  if (aspectByBox < 0.85 && aspectByLine < 0.92) return null;
  if (aspectByBox < 1.18 && aspectByLine < 1.22 && topScore >= 0.74) return null;
  if (naturallyWide && aspectByLine < 1.85 && topScore >= 0.72) return null;
  if (!naturallyWide && aspectByLine < 1.45 && topScore >= 0.82) return null;

  const { polys, minX, minY, maxX, maxY } = estimateAndDeskewCluster(strokes, box.cy);
  const dW = Math.max(4, maxX - minX);
  const dH = Math.max(4, maxY - minY);

  // Build 2D occupancy grid (bins x vRows) to find x-height body band AND ligature valleys
  const bins = Math.min(300, Math.max(28, Math.ceil(dW / 2)));
  const vRows = 28;
  const binW = dW / bins;
  const occ = new Uint8Array(bins * vRows);

  for (const pts of polys) {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = i + 1 < pts.length ? pts[i + 1] : a;
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.ceil(dist / 1.5));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = a.x + (b.x - a.x) * t;
        const py = a.y + (b.y - a.y) * t;
        const bx = Math.max(0, Math.min(bins - 1, Math.floor(((px - minX) / dW) * bins)));
        const by = Math.max(0, Math.min(vRows - 1, Math.floor(((py - minY) / dH) * vRows)));
        occ[by * bins + bx] = 1;
      }
    }
  }

  // Compute the true x-height body span from rows active across >= 42% of horizontal bins
  // (all letters pass through the x-height band, whereas multiple ascenders like h/l/l only hit ~25-35%)
  let coreTopRow = vRows;
  let coreBotRow = -1;
  const rowThresh = Math.max(3, Math.floor(bins * 0.42));
  for (let y = 0; y < vRows; y++) {
    let rowHits = 0;
    for (let x = 0; x < bins; x++) {
      if (occ[y * bins + x]) rowHits++;
    }
    if (rowHits >= rowThresh) {
      if (y < coreTopRow) coreTopRow = y;
      if (y > coreBotRow) coreBotRow = y;
    }
  }
  const coreSpanH =
    coreBotRow > coreTopRow ? ((coreBotRow - coreTopRow + 1) / vRows) * dH : roughH * 0.6;
  const xBodyH = Math.max(16, Math.min(roughH, Math.max(coreSpanH * 1.15, roughH * 0.44)));

  // Score each column for how likely it is to be an inter-letter ligature cut (LOWER = better cut!)
  const valleyCost = new Float32Array(bins);
  for (let x = 0; x < bins; x++) {
    let filledRows = 0;
    let transitions = 0;
    let inInk = false;
    let colMinR = vRows;
    let colMaxR = -1;
    for (let y = 0; y < vRows; y++) {
      const on = occ[y * bins + x] === 1;
      if (on) {
        filledRows++;
        if (y < colMinR) colMinR = y;
        if (y > colMaxR) colMaxR = y;
      }
      if (on && !inInk) transitions++;
      inInk = on;
    }
    if (filledRows === 0) {
      valleyCost[x] = 0; // Pure white-space gap inside cluster!
    } else {
      const spanFrac = (colMaxR - colMinR + 1) / vRows;
      // Penalize loops (transitions >= 2) and tall vertical stems (spanFrac > 0.36)
      const loopPenalty = Math.max(0, transitions - 1) * 4.5;
      const stemPenalty = spanFrac > 0.36 ? (spanFrac - 0.36) * 9.0 : 0;
      valleyCost[x] = 0.55 + filledRows * 0.22 + spanFrac * 2.2 + loopPenalty + stemPenalty;
    }
  }

  const minCharBins = Math.max(4, Math.round((xBodyH * 0.45) / binW));
  const maxCharBins = Math.max(minCharBins + 4, Math.round((xBodyH * 1.35) / binW));
  const targetStepBins = Math.max(minCharBins + 2, Math.round((xBodyH * 0.92) / binW));

  const cuts: number[] = [0];
  let cursor = minCharBins;

  while (bins - cuts[cuts.length - 1] > maxCharBins && cursor < bins - minCharBins) {
    const winStart = Math.max(cuts[cuts.length - 1] + minCharBins, cursor);
    const winEnd = Math.min(bins - minCharBins, cuts[cuts.length - 1] + maxCharBins);
    if (winEnd <= winStart) break;

    let bestBin = -1;
    let bestCost = Infinity;
    for (let b = winStart; b <= winEnd; b++) {
      const smoothed =
        valleyCost[b] +
        0.35 * (valleyCost[b - 1] ?? valleyCost[b]) +
        0.35 * (valleyCost[b + 1] ?? valleyCost[b]);
      const distFromTarget =
        Math.abs(b - (cuts[cuts.length - 1] + targetStepBins)) / Math.max(1, targetStepBins);
      const cost = smoothed + distFromTarget * 0.05;
      if (cost < bestCost) {
        bestCost = cost;
        bestBin = b;
      }
    }

    const remBins = bins - cuts[cuts.length - 1];
    const acceptCut =
      bestBin > 0 &&
      (remBins > maxCharBins * 1.05 ? bestCost <= 7.2 || dW > xBodyH * 1.45 : bestCost <= 5.2);

    if (acceptCut) {
      cuts.push(bestBin);
      cursor = bestBin + minCharBins;
    } else {
      cursor = winStart + Math.max(2, Math.round(minCharBins * 0.5));
    }
  }
  cuts.push(bins);

  if (cuts.length <= 2) return null;

  // Score single atomic slices AND adjacent 2-slice merges via 1D Dynamic Programming
  // so wide cursive letters (m, w, u, n, a, o, d, h) aren't accidentally left split!
  const k = cuts.length - 1;
  const forbidNonLetters = dW > xBodyH * 1.4 || k >= 3;
  const atomicCands: Array<{ cands: CharCandidate[]; aspect: number } | null> = [];
  for (let idx = 0; idx < k; idx++) {
    const xMin = minX + cuts[idx] * binW;
    const xMax = minX + cuts[idx + 1] * binW;
    const sliced = slicePolylinesByX(polys, xMin, xMax);
    if (!sliced) {
      atomicCands.push(null);
    } else {
      const sample = extractFeaturesFromPolylines(sliced.subPolys, sliced.subBox);
      atomicCands.push({
        cands: scoreSampleAgainstTemplates(sample, sliced.subBox, line, forbidNonLetters),
        aspect: sliced.subBox.w / xBodyH,
      });
    }
  }

  const dpScore = new Float32Array(k + 1).fill(-Infinity);
  const dpChoice: Array<{ take: 1 | 2; cands: CharCandidate[] } | null> = Array(k + 1).fill(null);
  dpScore[0] = 0;

  for (let i = 0; i < k; i++) {
    if (!Number.isFinite(dpScore[i])) continue;

    // Option 1: take single slice i
    const a1 = atomicCands[i];
    if (a1) {
      const s1 = (a1.cands[0]?.score || 0) + (a1.aspect >= 0.35 && a1.aspect <= 1.45 ? 0.04 : -0.04);
      if (dpScore[i] + s1 > dpScore[i + 1]) {
        dpScore[i + 1] = dpScore[i] + s1;
        dpChoice[i + 1] = { take: 1, cands: a1.cands };
      }
    } else if (dpScore[i] > dpScore[i + 1]) {
      dpScore[i + 1] = dpScore[i];
      dpChoice[i + 1] = { take: 1, cands: [] };
    }

    // Option 2: merge slices i and i+1 ONLY if at least one slice is a genuinely narrow fragment (< 0.48 xBodyH)
    if (i + 1 < k) {
      const xMin = minX + cuts[i] * binW;
      const xMax = minX + cuts[i + 2] * binW;
      const mergedW = xMax - xMin;
      const aspL = atomicCands[i]?.aspect ?? 0;
      const aspR = atomicCands[i + 1]?.aspect ?? 0;
      const sLeft = atomicCands[i]?.cands[0]?.score || 0;
      const sRight = atomicCands[i + 1]?.cands[0]?.score || 0;
      const isNarrowFragment =
        Math.min(aspL, aspR) < 0.48 || Math.min(sLeft, sRight) < 0.54;
      if (isNarrowFragment && mergedW <= xBodyH * 1.65) {
        const sliced2 = slicePolylinesByX(polys, xMin, xMax);
        if (sliced2) {
          const sample2 = extractFeaturesFromPolylines(sliced2.subPolys, sliced2.subBox);
          const cands2 = scoreSampleAgainstTemplates(sample2, sliced2.subBox, line, forbidNonLetters);
          const top2Char = cands2[0]?.char || '?';
          const top2Score = cands2[0]?.score || 0;
          const singleAvg = (sLeft + sRight) / 2;
          const isWideGlyph = /^[mwMW]$/.test(top2Char);
          if (
            top2Score >= 0.74 &&
            top2Score > Math.max(sLeft, sRight) + 0.04 &&
            ((isWideGlyph && top2Score + 0.04 > singleAvg) ||
              (/^[mwMWunoadh]$/.test(top2Char) && top2Score > singleAvg + 0.1))
          ) {
            const pairEquivalent = dpScore[i] + top2Score * 2 + 0.04;
            if (pairEquivalent > dpScore[i + 2]) {
              dpScore[i + 2] = pairEquivalent;
              dpChoice[i + 2] = { take: 2, cands: cands2 };
            }
          }
        }
      }
    }
  }

  const splitResults: CharCandidate[][] = [];
  let back = k;
  while (back > 0 && dpChoice[back]) {
    const ch = dpChoice[back]!;
    if (ch.cands.length > 0) splitResults.unshift(ch.cands);
    back -= ch.take;
  }

  if (splitResults.length <= 1) return null;

  const avgSplitScore =
    splitResults.reduce((acc, cs) => acc + (cs[0]?.score || 0), 0) / splitResults.length;

  // Always prefer multi-letter split for wide cursive words unless whole word is already a high-confidence single glyph
  if (dW > xBodyH * 1.45 || avgSplitScore >= topScore - 0.1 || topScore < 0.78) {
    return splitResults;
  }
  return null;
}

// ---------- Stage 4: Word Refinement, Context Disambiguation & Beam-Search Lexicon ----------

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp: number[] = Array(n + 1).fill(0);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return dp[n];
}

// Deduplicate bicameral twins (e.g. 'O' and 'o') when generating candidate beams for words
function uniqueLowerOptions(cands: CharCandidate[], limit = 4): CharCandidate[] {
  const seen = new Set<string>();
  const out: CharCandidate[] = [];
  for (const c of cands) {
    const key = c.char.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(c);
      if (out.length >= limit) break;
    }
  }
  return out;
}

function disambiguateNumericOrAlpha(token: string): string {
  if (!token) return token;
  // Count clear letters vs clear digits
  const letters = (token.match(/[a-zA-Z]/g) || []).length;
  const digits = (token.match(/[0-9]/g) || []).length;
  const hasMathOp = /[+\-*/=()]/.test(token);

  if (hasMathOp && digits >= letters) {
    return token
      .replace(/[Oo]/g, '0')
      .replace(/[Il]/g, '1')
      .replace(/[Zz]/g, '2')
      .replace(/[Ss]/g, '5');
  }

  if (letters >= 2 && digits <= 2 && !hasMathOp) {
    // Convert stray digit confusions inside alphabetical words
    return token
      .replace(/0/g, 'o')
      .replace(/1/g, 'l')
      .replace(/5/g, 's')
      .replace(/2/g, 'z');
  }

  return token;
}

function fixWordCasing(
  word: string,
  firstCharTall: boolean,
  mostlyUpperRaw: boolean
): string {
  if (!/^[a-zA-Z]+$/.test(word)) return word;
  if (mostlyUpperRaw && word.length <= 4) {
    return word.toUpperCase();
  }
  if (firstCharTall) {
    return word[0].toUpperCase() + word.slice(1).toLowerCase();
  }
  return word.toLowerCase();
}

function refineWordWithLexicon(
  wordClusters: ClusterInfo[],
  charCandidates: CharCandidate[][],
  line: LineMetrics
): string {
  if (charCandidates.length === 0) return '';

  // Strip leading/trailing unambiguous punctuation before dictionary lookup
  let leadPunct = '';
  let trailPunct = '';
  let start = 0;
  let end = charCandidates.length - 1;

  while (start <= end && /^[('"-]$/.test(charCandidates[start][0]?.char || '')) {
    leadPunct += charCandidates[start][0].char;
    start++;
  }
  while (end >= start && /^[.,?!:;)'"-]$/.test(charCandidates[end][0]?.char || '')) {
    trailPunct = charCandidates[end][0].char + trailPunct;
    end--;
  }

  if (start > end) {
    return charCandidates.map((cs) => cs[0]?.char || '').join('');
  }

  const coreCands = charCandidates.slice(start, end + 1);
  const rawCore = coreCands.map((c) => c[0]?.char || '').join('');
  const firstCluster = wordClusters[0];
  const firstCharTall = firstCluster
    ? (firstCluster.box.h >= line.lineCapH * 0.72 &&
        firstCluster.box.minY < line.capTopY + line.lineCapH * 0.25 &&
        /^[A-Z]/.test(rawCore[0] || '')) ||
      /^[A-Z]/.test(rawCore[0] || '')
    : false;
  const upperRawCount = (rawCore.match(/[A-Z]/g) || []).length;
  const mostlyUpperRaw =
    rawCore.length >= 2 &&
    upperRawCount >= Math.ceil(rawCore.length * 0.75) &&
    wordClusters.every((c) => c.box.h >= line.lineCapH * 0.74);

  // Keep pure math expressions or numbers intact (with numeric disambiguation)
  if (/^[0-9+\-*/=().]+$/.test(rawCore) || /[0-9].*[+\-*/=]/.test(rawCore)) {
    return leadPunct + disambiguateNumericOrAlpha(rawCore) + trailPunct;
  }

  const normalizedCore = disambiguateNumericOrAlpha(rawCore);
  const lowerRaw = normalizedCore.toLowerCase();
  const { set: lexicon, byLen } = getLexicon();

  if (lexicon.has(lowerRaw)) {
    return leadPunct + fixWordCasing(normalizedCore, firstCharTall, mostlyUpperRaw) + trailPunct;
  }

  // Beam search over top distinct-letter candidates (width 96) to find highest-scoring lexicon match
  if (coreCands.length >= 2 && coreCands.length <= 14) {
    interface BeamNode {
      str: string;
      score: number;
    }
    let beam: BeamNode[] = [{ str: '', score: 0 }];

    for (let i = 0; i < coreCands.length; i++) {
      const opts = uniqueLowerOptions(coreCands[i], 6);
      const next: BeamNode[] = [];
      for (const b of beam) {
        for (const o of opts) {
          const ch = o.char
            .replace('0', 'o')
            .replace('1', 'l')
            .replace('5', 's')
            .replace('2', 'z')
            .toLowerCase();
          next.push({ str: b.str + ch, score: b.score + o.score });
        }
      }
      next.sort((a, b) => b.score - a.score);
      beam = next.slice(0, 96);
    }

    const rawBeamScore = beam.length > 0 ? beam[0].score : 0;
    for (const node of beam) {
      if (lexicon.has(node.str) && node.score >= rawBeamScore - 0.28 * coreCands.length) {
        return leadPunct + fixWordCasing(node.str, firstCharTall, mostlyUpperRaw) + trailPunct;
      }
    }
  }

  // Fuzzy lexicon match: check exact length FIRST, and allow dist 2 for cursive ambiguity when confidence is moderate
  if (/^[a-zA-Z]{3,}$/.test(lowerRaw)) {
    const minCharScore = coreCands.reduce(
      (min, cs) => Math.min(min, cs[0]?.score ?? 0),
      1
    );
    const maxDist = lowerRaw.length >= 4 && minCharScore < 0.76 ? 2 : 1;
    let bestWord: string | null = null;
    let bestDist = maxDist + 1;
    let bestOcrRankScore = -Infinity;
    const lenOrder =
      minCharScore < 0.72
        ? [lowerRaw.length, lowerRaw.length + 1, Math.max(2, lowerRaw.length - 1)]
        : [lowerRaw.length];

    const scoreWordByCands = (w: string): number => {
      let s = 0;
      const n = Math.min(w.length, coreCands.length);
      for (let i = 0; i < n; i++) {
        const hit = coreCands[i].find((c) => c.char.toLowerCase() === w[i]);
        s += hit ? hit.score : (coreCands[i][0]?.score ?? 0) - 0.35;
      }
      return s;
    };

    for (const len of lenOrder) {
      const bucket = byLen.get(len);
      if (!bucket) continue;
      for (const w of bucket) {
        const d = editDistance(lowerRaw, w);
        if (d < bestDist) {
          bestDist = d;
          bestWord = w;
          bestOcrRankScore = len === coreCands.length ? scoreWordByCands(w) : -1;
        } else if (d === bestDist && len === coreCands.length) {
          const ocrScore = scoreWordByCands(w);
          if (ocrScore > bestOcrRankScore) {
            bestOcrRankScore = ocrScore;
            bestWord = w;
          }
        }
      }
      if (bestWord && bestDist === 1 && len === lowerRaw.length) break;
    }

    if (bestWord && bestDist <= maxDist && (bestDist === 1 || minCharScore < 0.72)) {
      return leadPunct + fixWordCasing(bestWord, firstCharTall, mostlyUpperRaw) + trailPunct;
    }
  }

  return leadPunct + fixWordCasing(normalizedCore, firstCharTall, mostlyUpperRaw) + trailPunct;
}

// ---------- Stage 5: Main Offline OCR Entry Point ----------

export async function recognizeStrokesOffline(strokes: Stroke[]): Promise<string> {
  if (!strokes || strokes.length === 0) return '';

  // 1. Apply any eraser strokes precisely to pen strokes
  const visiblePenStrokes = applyErasersToPenStrokes(strokes);
  if (visiblePenStrokes.length === 0) return '';

  const allItems = visiblePenStrokes
    .map((s) => ({ stroke: s, box: strokeBox(s) }))
    .filter((it) => it.box.w > 1.2 || it.box.h > 1.2);

  if (allItems.length === 0) return '';

  // Estimate typical character body height from non-tiny strokes (70th percentile)
  const significantHeights = allItems
    .map((it) => it.box.h)
    .filter((h) => h >= 8)
    .sort((a, b) => a - b);
  const typicalH = Math.max(
    18,
    significantHeights.length > 0
      ? significantHeights[Math.floor(significantHeights.length * 0.7)]
      : 32
  );

  // Separate main body strokes from small marks (dots on i/j, periods, short crossbars)
  const mainItems = allItems
    .filter((it) => it.box.h >= Math.max(8, typicalH * 0.34) || it.box.w >= Math.max(12, typicalH * 0.45))
    .sort((a, b) => a.box.cy - b.box.cy);
  const smallItems = allItems.filter(
    (it) => !(it.box.h >= Math.max(8, typicalH * 0.34) || it.box.w >= Math.max(12, typicalH * 0.45))
  );

  // 2. Group main strokes into horizontal lines first (prevents dots on i/j from forming phantom lines!)
  interface LineBucket {
    items: typeof allItems;
    minY: number;
    maxY: number;
    cy: number;
  }
  const lines: LineBucket[] = [];

  for (const it of mainItems.length > 0 ? mainItems : allItems) {
    let matched: LineBucket | null = null;
    let bestDist = Infinity;
    for (const line of lines) {
      const overlapY = Math.min(line.maxY, it.box.maxY) - Math.max(line.minY, it.box.minY);
      const minH = Math.min(line.maxY - line.minY, it.box.h);
      const lineH = Math.max(typicalH, line.maxY - line.minY);
      const dist = Math.abs(it.box.cy - line.cy);
      if ((overlapY > minH * 0.18 || dist < lineH * 0.68) && dist < bestDist) {
        bestDist = dist;
        matched = line;
      }
    }
    if (matched) {
      matched.items.push(it);
      matched.minY = Math.min(matched.minY, it.box.minY);
      matched.maxY = Math.max(matched.maxY, it.box.maxY);
      matched.cy = (matched.minY + matched.maxY) / 2;
    } else {
      lines.push({
        items: [it],
        minY: it.box.minY,
        maxY: it.box.maxY,
        cy: it.box.cy,
      });
    }
  }

  // Attach small marks (dots, periods, commas, apostrophes, hyphens) to their parent line
  if (mainItems.length > 0) {
    for (const sm of smallItems) {
      let bestLine: LineBucket | null = null;
      let bestScore = Infinity;
      for (const line of lines) {
        if (sm.box.cy < line.minY - typicalH * 0.7 || sm.box.cy > line.maxY + typicalH * 0.45) {
          continue;
        }
        // Prefer the line that contains a stem/stroke horizontally close to this mark
        let minHoriz = Infinity;
        for (const lit of line.items) {
          const dx = Math.abs(sm.box.cx - lit.box.cx);
          if (dx < minHoriz) minHoriz = dx;
        }
        const vertDist = Math.abs(sm.box.cy - line.cy);
        const score = vertDist + (minHoriz < typicalH * 0.6 ? -20 : minHoriz * 0.35);
        if (score < bestScore) {
          bestScore = score;
          bestLine = line;
        }
      }
      if (bestLine) {
        bestLine.items.push(sm);
      } else {
        lines.push({
          items: [sm],
          minY: sm.box.minY,
          maxY: sm.box.maxY,
          cy: sm.box.cy,
        });
      }
    }
  }

  lines.sort((a, b) => a.minY - b.minY);

  const outputLines: string[] = [];

  for (const line of lines) {
    line.items.sort((a, b) => a.box.minX - b.box.minX);
    const bodyHeights = line.items
      .map((x) => x.box.h)
      .filter((h) => h >= Math.max(8, typicalH * 0.35))
      .sort((a, b) => a - b);
    const medianH = Math.max(
      18,
      bodyHeights.length > 0 ? bodyHeights[Math.floor(bodyHeights.length * 0.5)] : typicalH
    );

    // 3. 2D stroke-proximity & diacritic-aware character clustering
    const clusters: Array<{ strokes: Stroke[]; box: BBox }> = [];

    for (const it of line.items) {
      const itIsFlat =
        it.box.w > it.box.h * 1.45 &&
        it.box.w >= Math.max(7, medianH * 0.18) &&
        it.box.h < medianH * 0.45;
      const itIsDot = !itIsFlat && it.box.w < medianH * 0.42 && it.box.h < medianH * 0.42;
      let targetIdx = -1;

      for (let idx = clusters.length - 1; idx >= Math.max(0, clusters.length - 4); idx--) {
        const cl = clusters[idx];
        const clIsFlat =
          cl.box.w > cl.box.h * 1.45 &&
          cl.box.w >= Math.max(7, medianH * 0.18) &&
          cl.box.h < medianH * 0.45;
        const clIsDot = !clIsFlat && cl.box.w < medianH * 0.42 && cl.box.h < medianH * 0.42;
        const merged = mergeBox(cl.box, it.box);

        // Rule A: Diacritic dot above/below a stem (i, j, !, ?, :) or anywhere above a wide cursive word
        if (itIsDot || clIsDot) {
          const dot = itIsDot ? it.box : cl.box;
          const host = itIsDot ? cl.box : it.box;
          const isWideHost = host.w > medianH * 1.1;
          const xClose = isWideHost
            ? dot.cx >= host.minX - 6 && dot.cx <= host.maxX + 6
            : Math.abs(dot.cx - host.cx) <= Math.max(medianH * 0.36, host.w * 0.65);
          const isVertStacked = isWideHost
            ? dot.cy >= host.minY - medianH * 0.55 && dot.cy <= host.minY + host.h * 0.58
            : dot.cy < host.minY + host.h * 0.32 || dot.minY > host.maxY - 2;
          const vertGap =
            dot.cy < host.cy
              ? host.minY - dot.maxY
              : dot.minY - host.maxY;
          const isBaselinePunctAfterLetter =
            !clIsDot &&
            itIsDot &&
            dot.minX > host.maxX - 2 &&
            dot.cy > host.cy;

          if (
            xClose &&
            isVertStacked &&
            !isBaselinePunctAfterLetter &&
            vertGap <= medianH * 0.65
          ) {
            targetIdx = idx;
            break;
          }
          continue;
        }

        // Rule B2: Cursive 't' / 'f' crossbar overlapping a wide cursive word cluster
        if (itIsFlat && !clIsFlat && cl.box.w > medianH * 0.95 && it.box.w < medianH * 1.55) {
          const cxInside = it.box.cx >= cl.box.minX - 10 && it.box.cx <= cl.box.maxX + 10;
          const inUpperHalf =
            it.box.cy >= cl.box.minY - medianH * 0.25 &&
            it.box.cy <= cl.box.maxY - cl.box.h * 0.16;
          if (cxInside && inUpperHalf) {
            targetIdx = idx;
            break;
          }
        }

        // Skip merging unrelated wide blocks
        if (merged.w > medianH * 1.65) continue;

        // Rule B: Double horizontal ('=')
        if (itIsFlat && clIsFlat) {
          const xOverlap = Math.min(cl.box.maxX, it.box.maxX) - Math.max(cl.box.minX, it.box.minX);
          const minW = Math.min(cl.box.w, it.box.w);
          const vGap =
            it.box.cy > cl.box.cy ? it.box.minY - cl.box.maxY : cl.box.minY - it.box.maxY;
          if (xOverlap > minW * 0.35 && vGap <= medianH * 0.55) {
            targetIdx = idx;
            break;
          }
        }

        // Rule C: Crossbar + stem (T, t, F, f, H, E, A, 4, 5, 7)
        if (itIsFlat || clIsFlat) {
          const hGap = Math.max(0, it.box.minX - cl.box.maxX, cl.box.minX - it.box.maxX);
          const vGap = Math.max(0, it.box.minY - cl.box.maxY, cl.box.minY - it.box.maxY);
          if (hGap <= medianH * 0.22 && vGap <= medianH * 0.26) {
            const d2 = minDistBetweenStrokes(cl.strokes, it.stroke);
            if (d2 <= Math.max(10, medianH * 0.28)) {
              targetIdx = idx;
              break;
            }
          }
        }

        // Rule D: Actual 2D stroke touch/intersection (x, k, +, A, K, M, N, W, d, b, p)
        const d2 = minDistBetweenStrokes(cl.strokes, it.stroke);
        if (d2 <= Math.max(3.5, medianH * 0.085) && merged.w <= medianH * 1.38) {
          targetIdx = idx;
          break;
        }

        // Rule E: Strong horizontal containment (> 52% of narrower glyph overlaps)
        const xOverlap = Math.min(cl.box.maxX, it.box.maxX) - Math.max(cl.box.minX, it.box.minX);
        const minW = Math.min(cl.box.w, it.box.w);
        const vGap = Math.max(0, it.box.minY - cl.box.maxY, cl.box.minY - it.box.maxY);
        if (xOverlap >= minW * 0.52 && vGap <= medianH * 0.35 && merged.w <= medianH * 1.35) {
          targetIdx = idx;
          break;
        }
      }

      if (targetIdx >= 0) {
        clusters[targetIdx].strokes.push(it.stroke);
        clusters[targetIdx].box = mergeBox(clusters[targetIdx].box, it.box);
      } else {
        clusters.push({ strokes: [it.stroke], box: it.box });
      }
    }

    clusters.sort((a, b) => a.box.minX - b.box.minX);

    // Estimate line cap-height & baseline from point distribution (resilient to descender tails in cursive)
    const mainClusters = clusters.filter(
      (c) => c.box.h >= medianH * 0.35 || c.box.w >= medianH * 0.45
    );
    const allYs: number[] = [];
    for (const c of mainClusters.length > 0 ? mainClusters : clusters) {
      for (const s of c.strokes) {
        for (const p of s.points) allYs.push(p.y);
      }
    }
    allYs.sort((a, b) => a - b);
    const tops = (mainClusters.length > 0 ? mainClusters : clusters)
      .map((c) => c.box.minY)
      .sort((a, b) => a - b);
    const bottoms = (mainClusters.length > 0 ? mainClusters : clusters)
      .map((c) => c.box.maxY)
      .sort((a, b) => a - b);
    const capTopY = tops[Math.floor(tops.length * 0.2)] ?? line.minY;
    const rawBaselineY = bottoms[Math.floor(bottoms.length * 0.72)] ?? line.maxY;
    const q86Y = allYs.length > 0 ? allYs[Math.floor(allYs.length * 0.86)] : rawBaselineY;
    const baselineY = mainClusters.length <= 2 ? Math.min(rawBaselineY, q86Y + 4) : rawBaselineY;
    const lineCapH = Math.max(medianH * 0.85, baselineY - capTopY);

    const lineMetrics: LineMetrics = { medianH, capTopY, baselineY, lineCapH };

    // Classify every cluster with line-relative metrics
    const classifiedClusters: ClusterInfo[] = clusters.map((cl) => {
      const res = classifyCluster(cl.strokes, cl.box, lineMetrics);
      return {
        strokes: cl.strokes,
        box: cl.box,
        cands: res.cands,
        aspect: cl.box.w / cl.box.h,
        isSmallMark: res.isSmallMark,
        isFlatDash: res.isFlatDash,
      };
    });

    // 4. Adaptive word spacing (handles both tight cursive and neatly spaced block letters)
    const posGaps = classifiedClusters
      .slice(1)
      .map((c, idx) => c.box.minX - classifiedClusters[idx].box.maxX)
      .filter((g) => g > 0)
      .sort((a, b) => a - b);

    let wordGapThreshold = Math.max(18, lineCapH * 0.62);
    if (posGaps.length >= 2) {
      const smallGap = posGaps[Math.floor(posGaps.length * 0.35)];
      const adaptive = smallGap * 1.9;
      wordGapThreshold = Math.max(
        Math.max(16, lineCapH * 0.48),
        Math.min(lineCapH * 0.92, Math.max(wordGapThreshold * 0.9, adaptive))
      );
    }

    const words: ClusterInfo[][] = [];
    let curWord: ClusterInfo[] = [];
    for (let i = 0; i < classifiedClusters.length; i++) {
      const cl = classifiedClusters[i];
      if (i > 0) {
        const prev = classifiedClusters[i - 1];
        const gap = cl.box.minX - prev.box.maxX;
        const hasNarrow = prev.box.w < lineCapH * 0.38 || cl.box.w < lineCapH * 0.38;
        const centerDist = cl.box.cx - prev.box.cx;
        const isSpace = hasNarrow
          ? gap > wordGapThreshold + lineCapH * 0.32 && centerDist > lineCapH * 1.85
          : gap > wordGapThreshold;
        if (isSpace) {
          if (curWord.length > 0) words.push(curWord);
          curWord = [];
        }
      }
      curWord.push(cl);
    }
    if (curWord.length > 0) words.push(curWord);

    // 5. Refine each word (splitting wide connected clusters when beneficial) + lexicon beam search
    const lineWords: string[] = [];
    for (const wordClusters of words) {
      const charCands: CharCandidate[][] = [];
      for (const cl of wordClusters) {
        const splitCands = trySplitWideCluster(cl.strokes, cl.box, lineMetrics, cl.cands);
        if (splitCands) {
          charCands.push(...splitCands);
        } else {
          charCands.push(cl.cands);
        }
      }
      const wordStr = refineWordWithLexicon(wordClusters, charCands, lineMetrics);
      if (wordStr) lineWords.push(wordStr);
    }

    if (lineWords.length > 0) {
      outputLines.push(lineWords.join(' '));
    }
  }

  return outputLines.join('\n').trim();
}
