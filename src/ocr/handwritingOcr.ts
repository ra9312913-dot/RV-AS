import type { Stroke, StrokePoint } from '../types';
import { KNOWLEDGE_BASE } from '../ai/knowledgeBase';
import { ocrCoordinator } from './ocrRouter';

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
  holeY: number; // average normalized Y of enclosed holes in [0..1], -1 if none
  comX: number; // normalized ink center-of-mass X in [0..1]
  comY: number; // normalized ink center-of-mass Y in [0..1]
  traj: Float32Array | null; // 8 resampled normalized (x,y) points along main stroke trajectory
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
let cachedPrefixSet: Set<string> | null = null;

const TOP_COMMON_WORDS = new Set(
  `the be to of and a in that have i it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us am is are was were been being has had did does doing done`
    .trim()
    .split(/\s+/)
);

// High-frequency everyday & STEM words receive a tie-break over rare words
const COMMON_WORDS = new Set(
  `water heat math maths learn study studied studying physics chemistry biology science formula solve solved find found equation equations graph line point circle area volume angle triangle
quick brown fox jumps over lazy dog cat sat mat today tomorrow yesterday morning night school class teacher student exam test question answer problem solution note notes page write writing read reading book books
hydrogen oxygen carbon nitrogen energy kinetic potential force mass speed velocity gravity light wave waves atom atoms cell cells molecule molecules reaction reactions acid base
bond bonds form grow flows object objects pull pulls travel travels act acts times equals earth moon orbits sunlight plants make food motion changes clean cleanly conserve conserved conservation fast down
quadratic derivative integral tangent sine cosine algebra geometry acceleration formula daily degrees celsius density
hello hi ok okay yes no please thank thanks sorry great fun made make`
    .trim()
    .split(/\s+/)
);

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
focus force forces forget forgot forgotten form forth forty forum found frame frank fraud fresh front fruit fully funny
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
zone zoology zoom zygote conserve conserved conserves conserving around cleanly
because between through without another different important remember question answer
example student teacher notebook flashcard python pandas numpy matplotlib sklearn
photosynthesis mitochondria gravity velocity triangle equation fraction molecule electron
capital country planet energy system english history biology chemistry physics maths
hello world slate novi study write notes today tomorrow always never every
am hi ok mr ms dr pm
sentence sentences paragraph letter letters book books page pages line lines
problem problems question questions answer answers reading writing solving studying
learning playing walking talking testing trying running looking feeling thinking knowing
wanting needing getting giving seeing hearing saying telling asking helping called
worked wanted needed started stopped turned moved lived loved liked looked helped asked
showed tried used wrote read went came saw got made took gave found told said knew
thought felt left kept put set let ran sat stood
quick brown fox jumps over lazy dog sleeping sofa morning evening night afternoon
formula formulas quadratic derivative integral kinetic potential hydrogen oxygen nitrogen
helium sodium carbon lithium potassium calcium magnesium aluminum
this that these those there here where when why how what which who whose whom
they them their theirs our ours your yours his her hers
could would should shall might must will being been were was are have has had does did
yes no maybe often sometimes usually really very quite rather almost already still yet
please sorry thank thanks welcome friend friends family school college class teacher
student students exam exams test tests chapter chapters topic topics subject subjects
monday tuesday wednesday thursday friday saturday sunday
january february march april may june july august september october november december
zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million
first second third fourth fifth sixth seventh eighth ninth tenth
north south east west left right top bottom center middle front back inside outside above below under beside near far away
always never sometimes often usually rarely soon later early late now then already still yet
happy sad angry tired excited worried calm proud glad afraid
big small large little tall short long wide narrow high low deep shallow fast slow hot cold warm cool dry wet clean dirty hard soft heavy light strong weak
faster quicker slower higher lower larger smaller longer shorter wider deeper heavier lighter stronger weaker hotter colder warmer cooler better older newer cleaner sharper brighter darker closer further earlier later simpler easier harder teacher writer worker reader learner solver player maker helper starter computer server filter
don't can't won't it's i'm you're we're they're isn't aren't wasn't weren't hasn't haven't didn't doesn't couldn't wouldn't shouldn't that's what's there's here's let's i've i'll i'd you'll we'll
`.trim().split(/\s+/);

function addAllPrefixes(word: string, prefixSet: Set<string>): void {
  for (let i = 1; i <= word.length; i++) {
    prefixSet.add(word.slice(0, i));
  }
}

function wordFrequencyBonus(word: string): number {
  if (TOP_COMMON_WORDS.has(word)) return 0.30;
  if (COMMON_WORDS.has(word)) return 0.25;
  return 0;
}

const VALID_LY_ADVERBS = new Set(
  `quickly slowly safely easily happily simply nearly mainly mostly clearly cleanly exactly usually finally recently strongly directly gradually naturally similarly carefully completely actually probably certainly obviously rapidly widely tightly lightly softly loudly quietly deeply highly purely newly truly duly fully only early daily weekly monthly yearly`
    .trim()
    .split(/\s+/)
);

const NO_INFLECT_WORDS = new Set(
  `wove wrote drove spoke stole broke chose froze forgot took shook gave came became made said went sent spent built held told sold kept slept felt left met sat stood flew blew grew knew threw drew caught taught brought bought fought thought sought found bound wound into onto upon from with what that this then when where here there whose whom which while since until unless about above below under after before between through without because though although against toward within across along among around behind beside beyond during except inside outside`
    .trim()
    .split(/\s+/)
);

function getLexicon(): {
  set: Set<string>;
  byLen: Map<number, string[]>;
  prefixSet: Set<string>;
} {
  if (cachedLexicon && cachedLexiconByLen && cachedPrefixSet) {
    return { set: cachedLexicon, byLen: cachedLexiconByLen, prefixSet: cachedPrefixSet };
  }
  const set = new Set<string>();
  const prefixSet = new Set<string>();
  for (const w of OFFLINE_VOCABULARY) {
    if (w) set.add(w.toLowerCase());
  }
  for (const w of TOP_COMMON_WORDS) {
    if (w) set.add(w.toLowerCase());
  }
  for (const w of COMMON_WORDS) {
    if (w) set.add(w.toLowerCase());
  }
  for (const w of VALID_LY_ADVERBS) {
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
  const sibilantEnd = /(?:s|x|z|ch|sh)$/;
  const consYEnd = /[bcdfghjklmnpqrstvwxz]y$/;
  const vowelYEnd = /[aeiou]y$/;
  const nonPluralizableEnd = /(?:ly|ed|ing|ous|ful|less|ness|ism|ity|ive)$/;

  for (const w of set) {
    const arr = byLen.get(w.length);
    if (arr) arr.push(w);
    else byLen.set(w.length, [w]);

    // Populate prefix trie set for base words + grammatically valid English inflections only
    addAllPrefixes(w, prefixSet);
    if (w.length >= 3 && !NO_INFLECT_WORDS.has(w)) {
      if (sibilantEnd.test(w)) {
        addAllPrefixes(`${w}es`, prefixSet);
      } else if (consYEnd.test(w)) {
        addAllPrefixes(`${w.slice(0, -1)}ies`, prefixSet);
        addAllPrefixes(`${w.slice(0, -1)}ied`, prefixSet);
      } else if (vowelYEnd.test(w) || (!nonPluralizableEnd.test(w) && !w.endsWith('y'))) {
        addAllPrefixes(`${w}s`, prefixSet);
      }
      if (w.endsWith('e')) {
        addAllPrefixes(`${w}d`, prefixSet);
        if (w.length >= 4 && !w.endsWith('ee') && !w.endsWith('ie')) {
          addAllPrefixes(`${w.slice(0, -1)}ing`, prefixSet);
        }
      } else if (!nonPluralizableEnd.test(w) && !w.endsWith('y')) {
        addAllPrefixes(`${w}ed`, prefixSet);
        addAllPrefixes(`${w}ing`, prefixSet);
      }
    }
  }
  prefixSet.add('a');
  prefixSet.add('i');

  cachedLexicon = set;
  cachedLexiconByLen = byLen;
  cachedPrefixSet = prefixSet;
  return { set, byLen, prefixSet };
}

function isInLexicon(word: string, lexicon: Set<string>): boolean {
  if (!word) return false;
  if (word === 'a' || word === 'i') return true;
  if (lexicon.has(word)) return true;
  if (word.includes("'")) {
    const stripped = word.replace(/'/g, '');
    if (lexicon.has(word) || lexicon.has(stripped)) return true;
    const base = word.replace(/'s$/, '');
    if (base.length >= 2 && lexicon.has(base)) return true;
  }
  if (word.length >= 4) {
    if (word.endsWith('es') && word.length >= 5) {
      const stem = word.slice(0, -2);
      if (/(?:s|x|z|ch|sh)$/.test(stem) && !NO_INFLECT_WORDS.has(stem) && lexicon.has(stem)) return true;
    }
    if (word.endsWith('ies') && word.length >= 5) {
      const stem = `${word.slice(0, -3)}y`;
      if (/[bcdfghjklmnpqrstvwxz]y$/.test(stem) && lexicon.has(stem)) return true;
    }
    if (word.endsWith('ied') && word.length >= 5) {
      const stem = `${word.slice(0, -3)}y`;
      if (/[bcdfghjklmnpqrstvwxz]y$/.test(stem) && lexicon.has(stem)) return true;
    }
    if (word.endsWith('s') && !word.endsWith('ss')) {
      const stem = word.slice(0, -1);
      if (
        !NO_INFLECT_WORDS.has(stem) &&
        !/(?:s|x|z|ch|sh|ly|ed|ing|ous|ful|less|ness|ism|ity|ive)$/.test(stem) &&
        !/[bcdfghjklmnpqrstvwxz]y$/.test(stem) &&
        lexicon.has(stem)
      ) {
        return true;
      }
    }
    if (word.endsWith('ed') && (lexicon.has(word.slice(0, -2)) || lexicon.has(word.slice(0, -1)))) {
      return true;
    }
    if (
      word.endsWith('ing') &&
      word.length >= 5 &&
      (lexicon.has(word.slice(0, -3)) || lexicon.has(word.slice(0, -3) + 'e'))
    ) {
      return true;
    }
  }
  return false;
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

function countEnclosedHoles(
  rawInt: Float32Array,
  size: number
): { holeCount: number; holeY: number } {
  const thresh = 0.24;
  const visited = new Uint8Array(size * size);
  const queue: number[] = [];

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

  let holes = 0;
  let holeYSum = 0;
  let holeCells = 0;
  for (let idx = 0; idx < size * size; idx++) {
    if (!visited[idx] && rawInt[idx] <= thresh) {
      const compQueue = [idx];
      visited[idx] = 1;
      let count = 0;
      let sumY = 0;
      let ch = 0;
      while (ch < compQueue.length) {
        const cur = compQueue[ch++];
        count++;
        const x = cur % size;
        const y = (cur - x) / size;
        sumY += y / (size - 1);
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
      if (count >= 2) {
        holes++;
        holeYSum += sumY;
        holeCells += count;
      }
    }
  }
  return {
    holeCount: Math.min(3, holes),
    holeY: holeCells > 0 ? holeYSum / holeCells : -1,
  };
}

function computeCenterOfMass(rawInt: Float32Array, size: number): { comX: number; comY: number } {
  let wSum = 0;
  let xSum = 0;
  let ySum = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = rawInt[y * size + x];
      if (v > 0.05) {
        wSum += v;
        xSum += (x / (size - 1)) * v;
        ySum += (y / (size - 1)) * v;
      }
    }
  }
  if (wSum <= 1e-6) return { comX: 0.5, comY: 0.5 };
  return { comX: xSum / wSum, comY: ySum / wSum };
}

function resampleTrajectory8(
  pts: Array<{ x: number; y: number }>,
  bx: number,
  by: number,
  bw: number,
  bh: number
): Float32Array | null {
  if (pts.length < 2) return null;
  const N = 8;
  const cum: number[] = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    cum.push(total);
  }
  if (total < 1e-4) return null;

  const out = new Float32Array(N * 2);
  let j = 0;
  for (let k = 0; k < N; k++) {
    const target = (k / (N - 1)) * total;
    while (j < cum.length - 2 && cum[j + 1] < target) j++;
    const segLen = Math.max(1e-6, cum[j + 1] - cum[j]);
    const t = Math.max(0, Math.min(1, (target - cum[j]) / segLen));
    const px = pts[j].x + (pts[j + 1].x - pts[j].x) * t;
    const py = pts[j].y + (pts[j + 1].y - pts[j].y) * t;
    out[k * 2] = Math.max(0, Math.min(1, (px - bx) / Math.max(2, bw)));
    out[k * 2 + 1] = Math.max(0, Math.min(1, (py - by) / Math.max(2, bh)));
  }
  return out;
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
      holeY: -1,
      comX: 0.5,
      comY: 0.5,
      traj: null,
      aspect: 1,
      strokeCount: 0,
    };
  }

  const bw = overrideBox ? Math.max(2, overrideBox.w) : Math.max(2, maxX - minX);
  const bh = overrideBox ? Math.max(2, overrideBox.h) : Math.max(2, maxY - minY);
  const bx = overrideBox ? overrideBox.minX : minX;
  const by = overrideBox ? overrideBox.minY : minY;

  const rawScaleX = INNER / Math.max(3, bw);
  const rawScaleY = INNER / Math.max(3, bh);
  const baseScale = Math.min(rawScaleX, rawScaleY);
  const boxAspect = bw / Math.max(2, bh);
  const maxStretch = boxAspect >= 0.34 && boxAspect <= 2.35 ? 1.55 : 1.08;
  const scaleX = Math.min(rawScaleX, baseScale * maxStretch);
  const scaleY = Math.min(rawScaleY, baseScale * maxStretch);
  const dw = bw * scaleX;
  const dh = bh * scaleY;
  const ox = (GRID - dw) / 2 - bx * scaleX;
  const oy = (GRID - dh) / 2 - by * scaleY;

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
      splat(poly[0].x * scaleX + ox, poly[0].y * scaleY + oy, [0.25, 0.25, 0.25, 0.25]);
      continue;
    }
    for (let i = 0; i < poly.length - 1; i++) {
      const x1 = poly[i].x * scaleX + ox;
      const y1 = poly[i].y * scaleY + oy;
      const x2 = poly[i + 1].x * scaleX + ox;
      const y2 = poly[i + 1].y * scaleY + oy;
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
  const { holeCount, holeY } = countEnclosedHoles(rawInt, GRID);
  const { comX, comY } = computeCenterOfMass(rawInt, GRID);
  const traj = polylines.length === 1 ? resampleTrajectory8(polylines[0], bx, by, bw, bh) : null;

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
    holeY,
    comX,
    comY,
    traj,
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
  const rawScaleX = INNER / bw;
  const rawScaleY = INNER / bh;
  const baseScale = Math.min(rawScaleX, rawScaleY);
  const imgAspect = bw / bh;
  const maxStretch = imgAspect >= 0.34 && imgAspect <= 1.9 ? 1.55 : 1.08;
  const scaleX = Math.min(rawScaleX, baseScale * maxStretch);
  const scaleY = Math.min(rawScaleY, baseScale * maxStretch);
  const dw = bw * scaleX;
  const dh = bh * scaleY;
  const dx0 = (GRID - dw) / 2;
  const dy0 = (GRID - dh) / 2;

  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      const sx = minX + (gx + 0.5 - dx0) / scaleX;
      const sy = minY + (gy + 0.5 - dy0) / scaleY;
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
  const { holeCount, holeY } = countEnclosedHoles(rawInt, GRID);
  const { comX, comY } = computeCenterOfMass(rawInt, GRID);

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
    holeY,
    comX,
    comY,
    traj: null,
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
  ['j', '56,36 56,78 44,94 26,88|56,12 58,18'],
  ['j', '58,36 58,76 42,92 22,84|58,12 60,18'],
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

  // Additional authentic cursive & 2-stroke variants
  ['F', '82,10 20,10 20,90|20,50 70,50'],
  ['D', '18,8 18,90|18,10 66,14 84,48 66,86 18,90'],
  ['L', '22,8 22,90 82,90'],
  ['a', '10,74 28,58 66,30 42,22 20,44 20,76 44,86 68,54 72,26 70,76 88,78'],
  ['a', '12,78 44,40 20,56 22,86 52,92 76,56 76,42 76,90 90,78'],
  ['a', '10,74 36,52 64,34 32,36 16,66 42,88 68,54 70,32 70,84 86,78'],
  ['b', '12,78 36,36 50,10 38,14 26,52 24,84 48,88 72,72 64,48 40,56 88,68'],
  ['c', '12,76 34,54 72,28 48,22 24,42 24,78 52,88 86,74'],
  ['c', '10,78 45,44 74,44 42,40 20,60 26,88 64,92 90,76'],
  ['d', '12,74 44,32 22,48 22,78 46,88 68,54 72,10 68,82 88,76'],
  ['d', '12,78 45,40 18,58 22,88 54,94 76,56 78,8 76,88 90,78'],
  ['e', '10,78 42,60 66,38 56,22 34,30 22,62 38,86 70,82 90,68'],
  ['e', '14,76 58,46 60,24 38,24 22,56 36,84 72,82 88,68'],
  ['f', '14,68 44,36 62,10 46,10 38,52 38,94 58,84 46,60 86,62'],
  ['f', '12,72 44,36 62,6 46,10 38,54 38,94 58,82 46,56 90,58'],
  ['f', '22,68 44,36 54,8 42,12 38,56 38,94 52,84 44,58 66,60'],
  ['f', '10,64 36,34 52,8 36,12 30,52 30,94 48,84 36,60 82,62'],
  ['g', '12,68 58,30 34,24 18,46 28,68 62,48 64,26 58,84 40,96 22,86 84,60'],
  ['g', '10,72 46,38 20,54 24,78 56,80 74,50 74,38 68,94 44,98 26,88 88,72'],
  ['h', '12,76 38,34 48,10 34,14 24,56 24,88 46,44 68,46 70,82 88,76'],
  ['h', '12,82 32,40 44,12 28,14 28,84 44,50 66,50 68,84 88,76'],
  ['i', '14,78 42,46 44,82 78,74|48,14 48,22'],
  ['i', '14,78 44,38 46,84 84,74'],
  ['j', '10,66 56,30 56,86 36,96 18,86 84,60'],
  ['k', '12,76 38,32 48,10 34,14 24,88 30,54 64,42 40,62 66,84 88,74'],
  ['l', '12,80 42,44 60,12 46,12 30,54 32,84 62,86 88,72'],
  ['l', '14,82 44,38 56,12 40,14 38,84 84,74'],
  ['m', '10,74 22,38 22,86 38,38 48,86 64,38 74,84 90,74'],
  ['n', '12,74 28,36 28,86 52,38 68,84 88,74'],
  ['o', '14,72 44,30 22,42 22,76 48,86 70,64 62,32 88,52'],
  ['o', '10,74 40,46 66,30 38,34 24,66 48,86 72,66 68,36 90,50'],
  ['p', '12,70 36,24 30,96 34,42 62,28 76,52 54,74 32,68 88,72'],
  ['q', '10,74 48,34 20,52 24,78 56,80 74,48 72,96 88,82'],
  ['r', '14,78 36,36 44,24 68,36 62,78 88,74'],
  ['r', '16,78 32,32 58,34 62,80 86,74'],
  ['r', '12,78 32,38 54,36 68,46 64,88 90,76'],
  ['s', '14,78 48,24 68,44 70,76 42,88 22,78 88,72'],
  ['t', '14,78 46,38 52,12 48,82 70,84 88,74|26,38 76,34'],
  ['t', '12,78 46,32 50,8 48,86 72,90 90,76|24,38 76,38'],
  ['u', '12,74 30,36 30,82 54,84 70,36 72,82 88,74'],
  ['v', '14,68 34,32 48,84 72,34 88,46'],
  ['v', '12,70 32,38 48,92 74,40 90,52'],
  ['v', '18,52 34,28 50,88 74,30 88,42'],
  ['w', '10,68 24,32 36,84 52,42 66,84 80,34 92,46'],
  ['y', '14,66 32,32 32,72 56,70 68,30 62,86 40,96 22,84 86,58'],
  ['z', '16,36 66,34 32,66 64,74 44,96 22,86 86,66'],

  // Math & Punctuation
  ['+', '50,16 50,84|16,50 84,50'],
  ['-', '12,50 88,50'],
  ['=', '14,34 86,34|14,66 86,66'],
  ['^', '20,44 50,12 80,44'],
  ['*', '50,14 50,86|18,32 82,68|82,32 18,68'],
  ['<', '76,18 22,50 76,82'],
  ['>', '24,18 78,50 24,82'],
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
  lineXHeight: number;
  slope: number;
  anchorX: number;
  lineSlant: number;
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

function localLineBands(line: LineMetrics, x: number): { capTopY: number; baselineY: number } {
  const dy = line.slope * (x - line.anchorX);
  return {
    capTopY: line.capTopY + dy,
    baselineY: line.baselineY + dy,
  };
}

function scoreSampleAgainstTemplates(
  sample: GlyphSample,
  box: BBox | null,
  line: LineMetrics,
  forbidSymbols = false,
  proseBias = false,
  isSlicedSegment = false
): CharCandidate[] {
  const templates = getTemplates();
  const bestPerChar = new Map<string, number>();

  const bands = box ? localLineBands(line, box.cx) : { capTopY: line.capTopY, baselineY: line.baselineY };
  const relH = box ? box.h / Math.max(16, line.lineCapH) : 0.7;
  const extendsBelow = box ? box.maxY > bands.baselineY + line.lineCapH * 0.2 : false;
  const startsNearCap = box ? box.minY < bands.capTopY + line.lineCapH * 0.16 : false;
  const isCompactXHeight = box
    ? relH < 0.76 && !startsNearCap && !extendsBelow
    : false;

  for (const tpl of templates) {
    if (forbidSymbols && (tpl.isSymbol || /^[0-9]$/.test(tpl.char))) continue;
    const ratioDiff = Math.abs(
      Math.log(Math.max(0.15, sample.aspect) / Math.max(0.15, tpl.sample.aspect))
    );
    if (ratioDiff > 1.2) continue;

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
      0.025;

    const aspectPenalty = Math.max(0, ratioDiff - 0.38) * 0.1;
    let score = 0.56 * dotInt + 0.44 * dotDir - aspectPenalty - crossPenalty;

    // Topological hole-count + vertical hole position similarity (b/d/a/6 low hole vs p/9/e high hole)
    if (sample.holeCount === tpl.sample.holeCount) {
      if (sample.holeCount > 0) {
        score += 0.045;
        if (sample.holeY >= 0 && tpl.sample.holeY >= 0) {
          score -= Math.min(0.05, Math.abs(sample.holeY - tpl.sample.holeY) * 0.08);
        }
      }
    } else {
      score -= Math.min(0.075, Math.abs(sample.holeCount - tpl.sample.holeCount) * 0.038);
    }

    // Center-of-mass moment & dynamic 8-point stroke trajectory similarity
    const comDist = Math.hypot(sample.comX - tpl.sample.comX, sample.comY - tpl.sample.comY);
    score -= Math.min(0.06, comDist * 0.09);

    if (sample.traj && tpl.sample.traj && sample.strokeCount === 1 && tpl.sample.strokeCount === 1) {
      let ptDistSum = 0;
      for (let ti = 0; ti < 16; ti += 2) {
        ptDistSum += Math.hypot(
          sample.traj[ti] - tpl.sample.traj[ti],
          sample.traj[ti + 1] - tpl.sample.traj[ti + 1]
        );
      }
      const avgTrajDist = ptDistSum / 8;
      // On sliced cursive segments, entry/exit points lie on arbitrary cut walls, so keep trajectory gentle
      const trajWeight = isSlicedSegment ? 0.05 : 0.16;
      const trajCap = isSlicedSegment ? 0.035 : 0.11;
      score -= Math.min(trajCap, avgTrajDist * trajWeight);
    }

    // Line-relative height & baseline bonuses/penalties
    if (box) {
      if (isCompactXHeight) {
        if (XHEIGHT_ONLY.has(tpl.char)) score += 0.045;
        else if (ASCENDERS_AND_CAPS.has(tpl.char)) score -= relH < 0.72 ? 0.075 : 0.055;
      } else if (relH >= 0.84 && startsNearCap) {
        if (ASCENDERS_AND_CAPS.has(tpl.char)) score += 0.035;
        else if (XHEIGHT_ONLY.has(tpl.char)) score -= 0.035;
      }
      if (extendsBelow) {
        if (DESCENDERS.has(tpl.char)) score += 0.055;
        else if (tpl.char === 'f') score += startsNearCap ? 0.055 : 0.015;
        else score -= 0.048;
      }
    }

    // Stroke count consistency hint for multi-stroke glyphs (=, +, x, t, f, i, j, A, H, E, F, K, T)
    if (sample.strokeCount >= 2 && tpl.sample.strokeCount >= 2) {
      score += isSlicedSegment && /^[tfix]$/.test(tpl.char) ? 0.048 : 0.022;
    } else if (isSlicedSegment && sample.strokeCount >= 2 && tpl.sample.strokeCount === 1 && !/^[tfixj]$/.test(tpl.char)) {
      score -= 0.032;
    }
    if (sample.strokeCount >= 2 && tpl.char === ',') {
      score -= 0.085;
    }

    if (proseBias) {
      if (/^[a-z]$/.test(tpl.char)) score += 0.028;
      else if (/^[A-Z]$/.test(tpl.char)) score += 0.012;
      else if (tpl.isSymbol && !/^[.,?!:;'-]$/.test(tpl.char)) score -= 0.04;
      else if (/^[0-9]$/.test(tpl.char)) score -= 0.025;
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
  line: LineMetrics,
  proseBias = false
): { cands: CharCandidate[]; isSmallMark: boolean; isFlatDash: boolean } {
  const aspect = box.w / box.h;
  const H = line.lineCapH;
  const bands = localLineBands(line, box.cx);

  // Unambiguous small punctuation based on vertical placement relative to local baseline
  if (box.w < H * 0.32 && box.h < H * 0.48 && (box.h < H * 0.25 || box.cy > bands.baselineY - H * 0.16)) {
    if (box.h < H * 0.36 && box.cy < bands.capTopY + H * 0.35) {
      return {
        cands: [{ char: "'", score: 0.9 }, { char: '.', score: 0.5 }],
        isSmallMark: true,
        isFlatDash: false,
      };
    }
    if (box.maxY > bands.baselineY + H * 0.04 && box.h > box.w * 1.1) {
      return {
        cands: [{ char: ',', score: 0.93 }, { char: '.', score: 0.6 }],
        isSmallMark: true,
        isFlatDash: false,
      };
    }
    if (box.w < H * 0.24 && box.h < H * 0.24) {
      return {
        cands: [{ char: '.', score: 0.94 }, { char: ',', score: 0.5 }],
        isSmallMark: true,
        isFlatDash: false,
      };
    }
  }

  // Horizontal dash '-'
  if (strokes.length === 1 && aspect > 2.0 && box.h < H * 0.28) {
    return {
      cands: [{ char: '-', score: 0.95 }, { char: '=', score: 0.45 }],
      isSmallMark: false,
      isFlatDash: true,
    };
  }

  // Double horizontal '=' (strictly equal-ish narrow flat bars, never wide cursive word + 't' crossbar!)
  if (strokes.length === 2 && aspect > 0.9 && box.w < H * 1.35 && box.h < H * 0.72) {
    const b0 = strokeBox(strokes[0]);
    const b1 = strokeBox(strokes[1]);
    if (
      b0.w > b0.h * 1.35 &&
      b1.w > b1.h * 1.35 &&
      b0.h < H * 0.34 &&
      b1.h < H * 0.34 &&
      Math.max(b0.w, b1.w) <= Math.min(b0.w, b1.w) * 1.85 &&
      Math.abs(b0.cx - b1.cx) < Math.max(12, box.w * 0.5)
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

  // Exclamation mark '!' (tall upper stem + small bottom dot below gap)
  if (strokes.length === 2 && box.w < H * 0.38 && box.h >= H * 0.45) {
    const b0 = strokeBox(strokes[0]);
    const b1 = strokeBox(strokes[1]);
    const topB = b0.cy <= b1.cy ? b0 : b1;
    const botB = b0.cy <= b1.cy ? b1 : b0;
    if (
      botB.w < H * 0.26 &&
      botB.h < H * 0.26 &&
      topB.h >= H * 0.30 &&
      topB.w < H * 0.32 &&
      botB.minY > topB.maxY + Math.max(2, H * 0.04)
    ) {
      return {
        cands: [{ char: '!', score: 0.96 }, { char: 'l', score: 0.45 }],
        isSmallMark: false,
        isFlatDash: false,
      };
    }
  }

  const polys = strokes.map((s) => s.points);
  const rawSample = extractFeaturesFromPolylines(polys, box);
  let bestMap = new Map<string, number>();
  for (const c of scoreSampleAgainstTemplates(rawSample, box, line, false, proseBias)) {
    bestMap.set(c.char, c.score);
  }

  // Deskew single/compact clusters using line slant (or cluster slant) to fix slanted l/t/e/a/y/W/k
  let useShear = line.lineSlant;
  if (Math.abs(useShear) < 0.06 && box.h >= H * 0.45) {
    const est = estimateAndDeskewCluster(strokes, box.cy);
    if (Math.abs(est.shear) > 0.06) useShear = est.shear;
  }
  if (Math.abs(useShear) > 0.06 && box.h >= H * 0.4) {
    let dMinX = Infinity, dMinY = Infinity, dMaxX = -Infinity, dMaxY = -Infinity;
    const deskewPolys = strokes.map((s) =>
      s.points.map((p) => {
        const nx = p.x + useShear * (p.y - box.cy);
        if (nx < dMinX) dMinX = nx;
        if (p.y < dMinY) dMinY = p.y;
        if (nx > dMaxX) dMaxX = nx;
        if (p.y > dMaxY) dMaxY = p.y;
        return { x: nx, y: p.y };
      })
    );
    const deskewBox: BBox = {
      minX: dMinX,
      minY: dMinY,
      maxX: dMaxX,
      maxY: dMaxY,
      w: Math.max(2, dMaxX - dMinX),
      h: Math.max(2, dMaxY - dMinY),
      cx: (dMinX + dMaxX) / 2,
      cy: (dMinY + dMaxY) / 2,
    };
    const dSample = extractFeaturesFromPolylines(deskewPolys, deskewBox);
    const dCands = scoreSampleAgainstTemplates(dSample, deskewBox, line, false, proseBias);
    for (const c of dCands) {
      const prev = bestMap.get(c.char) ?? -Infinity;
      if (c.score > prev) bestMap.set(c.char, c.score);
    }
  }

  const mergedCands = Array.from(bestMap.entries())
    .map(([char, score]) => ({ char, score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  return {
    cands: mergedCands.length > 0 ? mergedCands : [{ char: '?', score: 0 }],
    isSmallMark: false,
    isFlatDash: false,
  };
}

// Estimate dominant horizontal slant (dx/dy) using longer stem segments so curves don't false-trigger
function estimateAndDeskewCluster(
  strokes: Stroke[],
  cy: number,
  fallbackSlant = 0
): { polys: Array<Array<{ x: number; y: number }>>; minX: number; minY: number; maxX: number; maxY: number; shear: number } {
  const stemSlopes: number[] = [];
  for (const s of strokes) {
    const pts = s.points;
    const step = 2;
    for (let i = step; i < pts.length; i++) {
      const dx = pts[i].x - pts[i - step].x;
      const dy = pts[i].y - pts[i - step].y;
      if (dy >= 6 && Math.abs(dy) >= Math.abs(dx) * 1.4) {
        const ratio = -dx / dy;
        if (ratio >= -0.22 && ratio <= 0.62) {
          stemSlopes.push(ratio);
        }
      }
    }
  }

  let shear = fallbackSlant;
  if (stemSlopes.length >= 6) {
    stemSlopes.sort((a, b) => a - b);
    const med = stemSlopes[Math.floor(stemSlopes.length * 0.5)];
    if (Math.abs(med) > 0.08) {
      const est = Math.max(-0.20, Math.min(0.48, med * 0.88));
      shear = Math.abs(fallbackSlant) > 0.06 ? 0.55 * fallbackSlant + 0.45 * est : est;
    } else if (Math.abs(fallbackSlant) <= 0.06) {
      shear = 0;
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

  return { polys, minX, minY, maxX, maxY, shear };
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

// Estimate x-height body & decode wide cursive words via Segmentation-Lattice + Prefix-Trie Beam Search
function trySplitWideCluster(
  strokes: Stroke[],
  box: BBox,
  line: LineMetrics,
  wholeCands: CharCandidate[],
  proseLine = true
): CharCandidate[][] | null {
  const topChar = wholeCands[0]?.char || '?';
  const topScore = wholeCands[0]?.score || 0;

  // Never split compact math operators or punctuation symbols (wide clusters > 1.25*H are words, not symbols!)
  if (box.w <= line.lineCapH * 1.25 && /^[=+\-*/^<>().,?!:;'"|[\]{}]$/.test(topChar) && topScore >= 0.55) {
    return null;
  }

  const roughH = Math.max(18, Math.max(box.h, line.lineCapH * 0.68));
  const aspectByLine = box.w / roughH;
  const aspectByBox = box.w / box.h;

  // Preserve naturally wide single letters (W, w, M, m) when they match cleanly
  const naturallyWide = /^[WwMm]$/.test(topChar);
  if (aspectByBox < 0.85 && aspectByLine < 0.88) return null;
  if (aspectByBox < 1.1 && aspectByLine < 1.08 && topScore >= 0.72) return null;
  if (naturallyWide && aspectByBox < 1.55 && topScore >= 0.58) return null;
  if (!naturallyWide && aspectByLine < 1.38 && topScore >= 0.82) return null;

  const { polys, minX, minY, maxX, maxY } = estimateAndDeskewCluster(strokes, box.cy, line.lineSlant);
  const dW = Math.max(4, maxX - minX);
  const dH = Math.max(4, maxY - minY);

  // Build 2D occupancy grid (bins x vRows)
  const bins = Math.min(360, Math.max(32, Math.ceil(dW / 2)));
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

  // Estimate true x-height body span from non-connector columns (ignores thin baseline tails & tall ascenders)
  const bodyColTops: number[] = [];
  const bodyColBots: number[] = [];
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
    if (filledRows > 0) {
      const spanFrac = (colMaxR - colMinR + 1) / vRows;
      if (spanFrac >= 0.32 || transitions >= 2) {
        bodyColTops.push(colMinR);
        bodyColBots.push(colMaxR);
      }
    }
  }
  bodyColTops.sort((a, b) => a - b);
  bodyColBots.sort((a, b) => a - b);
  const coreSpanH =
    bodyColTops.length >= 6 && bodyColBots.length >= 6
      ? ((bodyColBots[Math.floor(bodyColBots.length * 0.72)] -
          bodyColTops[Math.floor(bodyColTops.length * 0.42)] +
          1) /
          vRows) *
        dH
      : line.lineXHeight;
  const xBodyH = Math.max(
    18,
    Math.min(line.lineCapH * 0.90, Math.max(line.lineXHeight * 0.95, coreSpanH))
  );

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
      valleyCost[x] = 0;
    } else {
      const spanFrac = (colMaxR - colMinR + 1) / vRows;
      const isLowerLigature = transitions === 1 && spanFrac <= 0.24 && colMinR >= Math.floor(vRows * 0.42);
      const loopPenalty = Math.max(0, transitions - 1) * 4.5;
      const stemPenalty = spanFrac > 0.36 ? (spanFrac - 0.36) * 9.0 : 0;
      valleyCost[x] = isLowerLigature
        ? 0.28 + spanFrac * 1.1
        : 0.65 + filledRows * 0.22 + spanFrac * 2.2 + loopPenalty + stemPenalty;
    }
  }

  // Priority-ordered local-minimum cut lattice (NMS on deepest valleys so narrow letters are never skipped!)
  const minCutSep = Math.max(2, Math.round((xBodyH * 0.28) / binW));
  const smoothedCost = new Float32Array(bins);
  for (let x = 0; x < bins; x++) {
    smoothedCost[x] =
      valleyCost[x] +
      0.3 * (valleyCost[x - 1] ?? valleyCost[x]) +
      0.3 * (valleyCost[x + 1] ?? valleyCost[x]);
  }

  const localMins: Array<{ b: number; cost: number }> = [];
  for (let b = minCutSep; b <= bins - minCutSep; b++) {
    if (smoothedCost[b] <= smoothedCost[b - 1] && smoothedCost[b] <= smoothedCost[b + 1]) {
      localMins.push({ b, cost: smoothedCost[b] });
    }
  }
  localMins.sort((a, b) => a.cost - b.cost);

  const chosen: number[] = [0, bins];
  for (const m of localMins) {
    if (chosen.every((c) => Math.abs(c - m.b) >= minCutSep)) {
      chosen.push(m.b);
    }
  }
  chosen.sort((a, b) => a - b);

  // Fill any overly wide inter-cut span (> 0.85 * xBodyH) with the lowest-cost intermediate valley
  const maxSpanBins = Math.max(minCutSep * 2, Math.round((xBodyH * 0.85) / binW));
  let guard = 0;
  while (guard++ < 32) {
    let inserted = false;
    for (let k = 0; k < chosen.length - 1; k++) {
      if (chosen[k + 1] - chosen[k] > maxSpanBins) {
        const lo = chosen[k] + minCutSep;
        const hi = chosen[k + 1] - minCutSep;
        if (lo <= hi) {
          let bestB = lo;
          let bestC = Infinity;
          for (let b = lo; b <= hi; b++) {
            if (smoothedCost[b] < bestC) {
              bestC = smoothedCost[b];
              bestB = b;
            }
          }
          chosen.splice(k + 1, 0, bestB);
          inserted = true;
          break;
        }
      }
    }
    if (!inserted) break;
  }

  const candidateCuts = chosen;
  const C = candidateCuts.length;
  if (C <= 2) return null;

  // Lazy memoized segment scoring for valid glyph-width edges (i -> j) in the cut lattice
  const minSegW = xBodyH * 0.28;
  const maxSegW = xBodyH * 2.65;
  const forbidNonLetters = (proseLine || dW > xBodyH * 1.22) && (dW > xBodyH * 1.22 || C >= 4);
  const segCache = new Map<string, { cands: CharCandidate[]; aspect: number } | null>();

  const getSeg = (i: number, j: number) => {
    const key = `${i}:${j}`;
    const hit = segCache.get(key);
    if (hit !== undefined) return hit;

    const xMin = minX + candidateCuts[i] * binW;
    const xMax = minX + candidateCuts[j] * binW;
    const segW = xMax - xMin;
    if (segW < minSegW || segW > maxSegW) {
      segCache.set(key, null);
      return null;
    }
    const sliced = slicePolylinesByX(polys, xMin, xMax);
    if (!sliced) {
      segCache.set(key, null);
      return null;
    }
    const sample = extractFeaturesFromPolylines(sliced.subPolys, sliced.subBox);
    const val = {
      cands: scoreSampleAgainstTemplates(sample, sliced.subBox, line, forbidNonLetters, true, true),
      aspect: sliced.subBox.w / xBodyH,
    };
    segCache.set(key, val);
    return val;
  };

  // Path 1: Free DP across lattice (regularized gently per segment count so whole letters beat over-cuts)
  const dpScore = new Float32Array(C).fill(-Infinity);
  const dpPrev: Array<{ from: number; cands: CharCandidate[] } | null> = Array(C).fill(null);
  dpScore[0] = 0;

  for (let i = 0; i < C - 1; i++) {
    if (!Number.isFinite(dpScore[i])) continue;
    for (let j = i + 1; j < Math.min(C, i + 9); j++) {
      const seg = getSeg(i, j);
      if (!seg) continue;
      const topC = seg.cands[0]?.char || '?';
      const topS = seg.cands[0]?.score || 0;
      const spanSteps = j - i;
      const widthBonus =
        seg.aspect >= 0.50 && seg.aspect <= 1.75
          ? 0.04
          : /^[mwMW]$/.test(topC) && seg.aspect <= 2.35
          ? 0.05
          : -0.05;
      // Normalize over spans so whole cursive glyph beats broken half-glyphs
      const edgeGain = (topS + widthBonus) * spanSteps - 0.06;
      if (dpScore[i] + edgeGain > dpScore[j]) {
        dpScore[j] = dpScore[i] + edgeGain;
        dpPrev[j] = { from: i, cands: seg.cands };
      }
    }
  }

  const freeResults: CharCandidate[][] = [];
  let cursor = C - 1;
  while (cursor > 0 && dpPrev[cursor]) {
    const p = dpPrev[cursor]!;
    freeResults.unshift(p.cands);
    cursor = p.from;
  }

  // Path 2: Prefix-Trie Lexicon Beam Search directly on the Cut Lattice (solves cursive words globally!)
  const { set: lexSet, prefixSet } = getLexicon();
  interface LatticeBeam {
    cutIdx: number;
    word: string;
    score: number;
    chars: CharCandidate[][];
  }

  if (dW > xBodyH * 1.15 && C <= 96) {
    const beamsByCut: Map<number, LatticeBeam[]> = new Map([[0, [{ cutIdx: 0, word: '', score: 0, chars: [] }]]]);
    const completed: LatticeBeam[] = [];

    for (let i = 0; i < C - 1; i++) {
      const activeBeams = beamsByCut.get(i);
      if (!activeBeams || activeBeams.length === 0) continue;

      for (let j = i + 1; j < Math.min(C, i + 9); j++) {
        const seg = getSeg(i, j);
        if (!seg) continue;
        const alphaOpts = expandAlphaOptions(seg.cands, 10);
        if (alphaOpts.length === 0) continue;

        const spanSteps = j - i;
        const bucket = beamsByCut.get(j) || [];
        for (const b of activeBeams) {
          for (const opt of alphaOpts) {
            const nextWord = b.word + opt.char;
            if (!prefixSet.has(nextWord)) continue;

            // Calibrated cursive per-letter aspect discipline (accounts for entry/exit connector tails)
            const isMW = opt.char === 'm' || opt.char === 'w';
            const isNarrow = /^[iltfjr]$/.test(opt.char);
            let widthAdj = 0;
            if (isMW) {
              if (seg.aspect < 0.85) widthAdj = -(0.85 - seg.aspect) * 0.25;
              else if (seg.aspect > 2.40) widthAdj = -(seg.aspect - 2.40) * 0.20;
              else if (seg.aspect >= 1.05 && seg.aspect <= 2.25) widthAdj = 0.025;
            } else if (isNarrow) {
              if (seg.aspect > 1.40) widthAdj = -(seg.aspect - 1.40) * 0.22;
              else if (seg.aspect >= 0.34 && seg.aspect <= 1.24) widthAdj = 0.015;
            } else {
              if (seg.aspect > 1.88) widthAdj = -(seg.aspect - 1.88) * 0.22;
              else if (seg.aspect < 0.48) widthAdj = -(0.48 - seg.aspect) * 0.18;
              else if (seg.aspect >= 0.62 && seg.aspect <= 1.72) widthAdj = 0.02;
            }

            const nextScore = b.score + (opt.score + widthAdj) * spanSteps;
            const nextNode: LatticeBeam = {
              cutIdx: j,
              word: nextWord,
              score: nextScore,
              chars: [
                ...b.chars,
                [{ char: opt.char, score: opt.score }, ...seg.cands.filter((c) => c.char.toLowerCase() !== opt.char).slice(0, 3)],
              ],
            };
            if (j === C - 1) {
              if (isInLexicon(nextWord, lexSet)) {
                completed.push({
                  ...nextNode,
                  score: nextScore + wordFrequencyBonus(nextWord) * Math.max(1, (C - 1) * 0.16),
                });
              }
            } else {
              bucket.push(nextNode);
            }
          }
        }
        if (bucket.length > 0) {
          bucket.sort((a, b) => b.score - a.score);
          const deduped: LatticeBeam[] = [];
          const seenWords = new Set<string>();
          for (const node of bucket) {
            if (seenWords.has(node.word)) continue;
            seenWords.add(node.word);
            deduped.push(node);
            if (deduped.length >= 220) break;
          }
          beamsByCut.set(j, deduped);
        }
      }
    }

    if (completed.length > 0) {
      completed.sort((a, b) => b.score - a.score);
      const bestLex = completed[0];
      const freeScore = Number.isFinite(dpScore[C - 1]) ? dpScore[C - 1] : 0;
      if (bestLex.chars.length >= 2 && bestLex.score >= freeScore - 0.30 * C) {
        return bestLex.chars;
      }
    }
  }

  if (freeResults.length <= 1) return null;
  const avgSplitScore =
    freeResults.reduce((acc, cs) => acc + (cs[0]?.score || 0), 0) / freeResults.length;

  if (dW > xBodyH * 1.55 || avgSplitScore >= topScore - 0.1 || topScore < 0.78) {
    return freeResults;
  }
  return null;
}

// ---------- Stage 4: Word Refinement, Context Disambiguation & Beam-Search Lexicon ----------

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 4) return 99;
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

function disambiguateNumericOrAlpha(token: string): string {
  if (!token) return token;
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
  if (!/^[a-zA-Z][a-zA-Z']*$/.test(word)) return word;
  if (mostlyUpperRaw && word.length <= 4 && !word.includes("'")) {
    return word.toUpperCase();
  }
  if (firstCharTall) {
    return word[0].toUpperCase() + word.slice(1).toLowerCase();
  }
  return word.toLowerCase();
}

// Map classic OCR digit/symbol/case confusions back to plausible letters for English word matching
const OCR_CONFUSION_MAP: Record<string, string[]> = {
  '0': ['o', 'a', 'd'],
  '1': ['l', 'i', 't'],
  '/': ['l', 'i', 'y'],
  '(': ['c', 'k', 'l'],
  ')': ['j', 'l', 'i'],
  '[': ['c', 'l'],
  '|': ['l', 'i'],
  '2': ['z'],
  '4': ['y', 'a', 'g'],
  '5': ['s'],
  '6': ['b', 'g'],
  '8': ['e', 'b', 'g'],
  '9': ['g', 'q', 'a'],
  '+': ['t', 'x'],
  'u': ['u', 'n'],
  'n': ['n', 'u', 'm'],
  'p': ['p', 'n', 'r'],
  'g': ['g', 'a', 'e', 'q'],
  'k': ['k', 'w', 'h'],
  'i': ['i', 'n', 'l'],
  'l': ['l', 'i', 't'],
};

function expandAlphaOptions(cands: CharCandidate[], limit = 7): CharCandidate[] {
  const scores = new Map<string, number>();
  for (const c of cands) {
    const ch = c.char.toLowerCase();
    if (/^[a-z]$/.test(ch)) {
      scores.set(ch, Math.max(scores.get(ch) ?? -Infinity, c.score));
    }
    const alts = OCR_CONFUSION_MAP[c.char] || OCR_CONFUSION_MAP[ch];
    if (alts) {
      alts.forEach((alt, idx) => {
        const penalty = /^[0-9/()+|[]$/.test(c.char) ? 0.04 + idx * 0.035 : 0.1 + idx * 0.045;
        scores.set(alt, Math.max(scores.get(alt) ?? -Infinity, c.score - penalty));
      });
    }
  }
  return Array.from(scores.entries())
    .map(([char, score]) => ({ char, score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

function trySplitMergedLexiconWord(word: string, lexicon: Set<string>): string | null {
  if (word.length < 4 || !/^[a-z]+$/.test(word)) return null;
  let bestSplit: [string, string] | null = null;
  let bestScore = -1;
  for (let i = 1; i <= word.length - 2; i++) {
    const left = word.slice(0, i);
    const right = word.slice(i);
    if (isInLexicon(left, lexicon) && isInLexicon(right, lexicon)) {
      const s = Math.min(left.length, right.length) + (left === 'a' || left === 'i' || left === 'is' ? 0.5 : 0);
      if (s > bestScore) {
        bestScore = s;
        bestSplit = [left, right];
      }
    }
  }
  if (bestSplit) return `${bestSplit[0]} ${bestSplit[1]}`;
  return null;
}

function refineWordWithLexicon(
  wordClusters: ClusterInfo[],
  charCandidates: CharCandidate[][],
  line: LineMetrics,
  proseLine = false,
  isSentenceStart = false
): string {
  if (charCandidates.length === 0) return '';

  // Strip leading/trailing unambiguous punctuation before dictionary lookup
  let leadPunct = '';
  let trailPunct = '';
  let start = 0;
  let end = charCandidates.length - 1;

  const isLeadPunct = (ch: string, idx: number): boolean => {
    if (/^['"-]$/.test(ch)) return true;
    // Only strip '(' if the cluster is genuinely small/punct or matching ')' exists, NOT when '(' is misread 'k'
    if (ch === '(' && charCandidates.length > 1) {
      const alts = charCandidates[idx].map((c) => c.char.toLowerCase());
      return !alts.some((a) => a === 'k' || a === 'c');
    }
    return false;
  };

  while (start <= end && isLeadPunct(charCandidates[start][0]?.char || '', start)) {
    leadPunct += charCandidates[start][0].char;
    start++;
  }
  while (end >= start && /^[.,?!:;)'"-]$/.test(charCandidates[end][0]?.char || '')) {
    const ch = charCandidates[end][0].char;
    if (ch === ')' && charCandidates[end].some((c) => c.char.toLowerCase() === 'j' || c.char.toLowerCase() === 'l')) {
      break;
    }
    trailPunct = ch + trailPunct;
    end--;
  }

  if (start > end) {
    return charCandidates.map((cs) => cs[0]?.char || '').join('');
  }

  const coreCands = charCandidates.slice(start, end + 1);
  const rawCore = coreCands.map((c) => c[0]?.char || '').join('');
  const unsplitFirstCluster = wordClusters.length === charCandidates.length ? wordClusters[start] : null;
  const firstBands = unsplitFirstCluster
    ? localLineBands(line, unsplitFirstCluster.box.cx)
    : { capTopY: line.capTopY, baselineY: line.baselineY };

  const shouldCapitalizeWord = (wordStr: string): boolean => {
    if (!unsplitFirstCluster || !wordStr) return false;
    const chLower = wordStr[0].toLowerCase();
    const chUpper = chLower.toUpperCase();
    if (!/^[a-z]$/.test(chLower)) return false;
    const upperCand = unsplitFirstCluster.cands.find((c) => c.char === chUpper);
    const lowerCand = unsplitFirstCluster.cands.find((c) => c.char === chLower);
    const hasDistinctUpper = /[abdefghijlmnqrt]/.test(chLower);
    const isTall =
      unsplitFirstCluster.box.minY <= firstBands.capTopY + line.lineCapH * 0.12 &&
      unsplitFirstCluster.box.h >= line.lineCapH * 0.85;

    if (hasDistinctUpper) {
      // For natural lowercase ascenders (b,d,f,h,l,t) height alone proves nothing: require shape evidence
      const isNaturalAsc = /[bdfhklt]/.test(chLower);
      if (upperCand && (!lowerCand || upperCand.score >= lowerCand.score - (isSentenceStart ? 0.03 : isNaturalAsc ? 0.002 : 0.015))) {
        return unsplitFirstCluster.box.h >= line.lineCapH * 0.72;
      }
      return Boolean(isSentenceStart && upperCand && upperCand.score >= (lowerCand?.score ?? 0) - 0.045);
    }

    // Visually similar caps/lowercase (c, o, p, s, u, v, w, x, y, z): judge primarily by cap-height & top placement
    if (isSentenceStart && unsplitFirstCluster.box.h >= line.lineCapH * 0.80) return true;
    const otherXClusters = wordClusters
      .slice(start + 1)
      .filter((c) => /^[acemnorsuvwxz]$/.test((c.cands[0]?.char || '').toLowerCase()));
    const otherXHeights = otherXClusters.map((c) => c.box.h).sort((a, b) => a - b);
    const otherXTops = otherXClusters.map((c) => c.box.minY).sort((a, b) => a - b);
    const medOtherX = otherXHeights.length > 0 ? otherXHeights[Math.floor(otherXHeights.length / 2)] : 0;
    const medOtherTop = otherXTops.length > 0 ? otherXTops[Math.floor(otherXTops.length / 2)] : 0;
    const clearlyTallerThanRest = medOtherX > 0 ? unsplitFirstCluster.box.h >= medOtherX * 1.14 : isTall;
    const clearlyHigherTop = medOtherTop > 0 ? unsplitFirstCluster.box.minY <= medOtherTop - Math.max(3, line.lineCapH * 0.06) : isTall;
    return isTall && (clearlyTallerThanRest || clearlyHigherTop) && Boolean(upperCand && upperCand.score >= (lowerCand?.score ?? 0) - 0.025);
  };

  const firstCharTall = shouldCapitalizeWord(rawCore);
  const upperRawCount = (rawCore.match(/[A-Z]/g) || []).length;
  const mostlyUpperRaw =
    rawCore.length >= 2 &&
    upperRawCount >= Math.ceil(rawCore.length * 0.75) &&
    wordClusters.every((c) => c.box.h >= line.lineCapH * 0.74);

  // Keep math expressions, formulas, and numbers intact (never pass formulas through English word lexicon)
  const hasMathOperator = /[=+\-*^<>()]/.test(rawCore) || (/[0-9]/.test(rawCore) && /\//.test(rawCore));
  const isPureNumericOrMath =
    /^[0-9+\-*/^=().<>]+$/.test(rawCore) ||
    (hasMathOperator && (!proseLine || /[0-9^=+]/.test(rawCore)));
  if (isPureNumericOrMath) {
    return leadPunct + disambiguateNumericOrAlpha(rawCore) + trailPunct;
  }

  // Standalone multi-digit numbers in prose lines (e.g. "100", "25", "10") where all digits are cap-height
  if (wordClusters.length === charCandidates.length && coreCands.length >= 2) {
    const coreClusters = wordClusters.slice(start, end + 1);
    const allCapHeight = coreClusters.every((cl) => cl.box.h >= line.lineCapH * 0.76);
    if (allCapHeight) {
      let allHaveCloseDigit = true;
      let digitStr = '';
      for (const cs of coreCands) {
        const topS = cs[0]?.score ?? 0;
        const dCand = cs.find((c) => /^[0-9]$/.test(c.char) && c.score >= topS - 0.09);
        if (!dCand) {
          allHaveCloseDigit = false;
          break;
        }
        digitStr += dCand.char;
      }
      if (allHaveCloseDigit) {
        return leadPunct + digitStr + trailPunct;
      }
    }
  }

  // Standalone 1-char word on prose line: resolve 'l'/'/'/'1'/'I' to 'I', keep 'a'
  if (coreCands.length === 1 && proseLine) {
    const c0 = rawCore.toLowerCase();
    if (c0 === 'l' || c0 === '/' || c0 === '1' || c0 === '|' || c0 === 'i') {
      return leadPunct + 'I' + trailPunct;
    }
  }

  const normalizedCore = disambiguateNumericOrAlpha(
    rawCore
      .replace(/\//g, 'l')
      .replace(/\(/g, 'k')
      .replace(/4/g, 'y')
      .replace(/9/g, 'g')
      .replace(/8/g, 'e')
      .replace(/6/g, 'b')
  );
  const lowerRaw = normalizedCore.toLowerCase();
  const { set: lexicon, byLen } = getLexicon();

  if (isInLexicon(lowerRaw, lexicon)) {
    return leadPunct + fixWordCasing(normalizedCore, shouldCapitalizeWord(normalizedCore), mostlyUpperRaw) + trailPunct;
  }

  // Beam search over top alpha + confusion-mapped candidates (width 128) with COMMON_WORDS tie-break
  if (coreCands.length >= 2 && coreCands.length <= 16) {
    interface BeamNode {
      str: string;
      score: number;
    }
    let beam: BeamNode[] = [{ str: '', score: 0 }];

    for (let i = 0; i < coreCands.length; i++) {
      const chRaw = coreCands[i][0]?.char || '';
      const opts =
        chRaw === "'" && i > 0 && i < coreCands.length - 1
          ? [{ char: "'", score: 0.92 }]
          : expandAlphaOptions(coreCands[i], 7);
      if (opts.length === 0) {
        opts.push({ char: (lowerRaw[i] || 'a').toLowerCase(), score: 0.2 });
      }
      const next: BeamNode[] = [];
      for (const b of beam) {
        for (const o of opts) {
          next.push({ str: b.str + o.char, score: b.score + o.score });
        }
      }
      next.sort((a, b) => b.score - a.score);
      beam = next.slice(0, 128);
    }

    const rawBeamScore = beam.length > 0 ? beam[0].score : 0;
    const lexHits = beam
      .filter((node) => isInLexicon(node.str, lexicon) && node.score >= rawBeamScore - 0.36 * coreCands.length)
      .map((node) => ({
        str: node.str,
        rankScore: node.score + wordFrequencyBonus(node.str) * 0.4,
      }))
      .sort((a, b) => b.rankScore - a.rankScore);

    if (lexHits.length > 0) {
      return leadPunct + fixWordCasing(lexHits[0].str, shouldCapitalizeWord(lexHits[0].str), mostlyUpperRaw) + trailPunct;
    }

    // Check if any top beam string splits cleanly into two dictionary words (e.g. "whatis" -> "what is")
    for (const node of beam.slice(0, 16)) {
      const splitWords = trySplitMergedLexiconWord(node.str, lexicon);
      if (splitWords && node.score >= rawBeamScore - 0.22 * coreCands.length) {
        const parts = splitWords.split(' ');
        parts[0] = fixWordCasing(parts[0], shouldCapitalizeWord(parts[0]), false);
        return leadPunct + parts.join(' ') + trailPunct;
      }
    }
  }

  // Fuzzy lexicon match: check exact length FIRST, then +/- length when confidence is moderate
  if (/^[a-zA-Z]{3,}$/.test(lowerRaw)) {
    const expandedCands = coreCands.map((cs) => expandAlphaOptions(cs, 7));
    const minCharScore = coreCands.reduce((min, cs) => Math.min(min, cs[0]?.score ?? 0), 1);
    const maxDist =
      lowerRaw.length >= 9 && minCharScore < 0.78
        ? 4
        : lowerRaw.length >= 7 && minCharScore < 0.78
        ? 3
        : lowerRaw.length >= 4 && minCharScore < 0.8
        ? 2
        : 1;
    let bestWord: string | null = null;
    let bestDist = maxDist + 1;
    let bestOcrRankScore = -Infinity;
    const lenOrder =
      minCharScore < 0.78
        ? lowerRaw.length >= 7
          ? [lowerRaw.length, lowerRaw.length + 1, Math.max(2, lowerRaw.length - 1), lowerRaw.length - 2, lowerRaw.length - 3, lowerRaw.length + 2]
          : [lowerRaw.length, lowerRaw.length + 1, Math.max(2, lowerRaw.length - 1)]
        : [lowerRaw.length];

    const scoreWordByCands = (w: string): number => {
      let s = wordFrequencyBonus(w) * 0.45;
      const n = Math.min(w.length, expandedCands.length);
      for (let i = 0; i < n; i++) {
        const hit = expandedCands[i].find((c) => c.char === w[i]);
        s += hit ? hit.score : (expandedCands[i][0]?.score ?? 0) - 0.35;
      }
      return s;
    };

    for (const len of lenOrder) {
      if (len < 2) continue;
      const bucket = byLen.get(len);
      if (!bucket) continue;
      for (const w of bucket) {
        if (maxDist >= 3 && w.length < 6 && Math.abs(w.length - lowerRaw.length) >= 2) continue;
        const d = editDistance(lowerRaw, w);
        if (d < bestDist) {
          bestDist = d;
          bestWord = w;
          bestOcrRankScore = scoreWordByCands(w);
        } else if (d === bestDist) {
          const ocrScore = scoreWordByCands(w);
          if (ocrScore > bestOcrRankScore) {
            bestOcrRankScore = ocrScore;
            bestWord = w;
          }
        }
      }
      if (bestWord && bestDist === 1 && len === lowerRaw.length) break;
    }

    if (bestWord && bestDist <= maxDist && (bestDist === 1 || minCharScore < 0.78)) {
      return leadPunct + fixWordCasing(bestWord, shouldCapitalizeWord(bestWord), mostlyUpperRaw) + trailPunct;
    }
  }

  const splitRaw = trySplitMergedLexiconWord(lowerRaw, lexicon);
  if (splitRaw) {
    const parts = splitRaw.split(' ');
    parts[0] = fixWordCasing(parts[0], shouldCapitalizeWord(parts[0]), false);
    return leadPunct + parts.join(' ') + trailPunct;
  }

  return leadPunct + fixWordCasing(normalizedCore, firstCharTall, mostlyUpperRaw) + trailPunct;
}

// ---------- Stage 5: Main Offline OCR Entry Point ----------

export async function recognizeStrokesOffline(strokes: Stroke[]): Promise<string> {
  if (!strokes || strokes.length === 0) return '';
  const visiblePenStrokes = applyErasersToPenStrokes(strokes);
  if (visiblePenStrokes.length === 0) return '';
  const res = await ocrCoordinator.recognizeWithBestNeuralEngine(
    visiblePenStrokes,
    recognizeStrokesBuiltIn
  );
  return res.text;
}

export async function recognizeStrokesBuiltIn(visiblePenStrokes: Stroke[]): Promise<string> {
  if (!visiblePenStrokes || visiblePenStrokes.length === 0) return '';

  const allItems = visiblePenStrokes
    .map((s) => ({ stroke: s, box: strokeBox(s) }))
    .filter((it) => it.box.w > 1.2 || it.box.h > 1.2);

  if (allItems.length === 0) return '';

  // Estimate typical character body height from non-tiny strokes (55th percentile so tall capitals don't inflate it)
  const significantHeights = allItems
    .map((it) => it.box.h)
    .filter((h) => h >= 8)
    .sort((a, b) => a - b);
  const typicalH = Math.max(
    18,
    significantHeights.length > 0
      ? significantHeights[Math.floor(significantHeights.length * 0.55)]
      : 32
  );

  // Separate main body strokes from tiny marks AND flat horizontal bars (dots, serifs, crossbars)
  // so flat bars like the bottom serif of 'I' or 't' crossbars never create phantom lines!
  const isFlatBar = (b: BBox) =>
    b.w > b.h * 1.6 && b.h < Math.max(10, typicalH * 0.34);
  const isMainBodyStroke = (b: BBox) =>
    !isFlatBar(b) && (b.h >= Math.max(7, typicalH * 0.28) || b.w >= Math.max(10, typicalH * 0.34));
  const mainItems = allItems
    .filter((it) => isMainBodyStroke(it.box))
    .sort((a, b) => a.box.minX - b.box.minX);
  const smallItems = allItems.filter((it) => !isMainBodyStroke(it.box));

  // 2. Group main strokes into horizontal lines using left-to-right running edge (handles gently tilted lines!)
  interface LineBucket {
    items: typeof allItems;
    minY: number;
    maxY: number;
    cy: number;
    rightEdgeY: number;
  }
  const lines: LineBucket[] = [];

  for (const it of mainItems.length > 0 ? mainItems : allItems) {
    let matched: LineBucket | null = null;
    let bestDist = Infinity;
    for (const line of lines) {
      const overlapY = Math.min(line.maxY, it.box.maxY) - Math.max(line.minY, it.box.minY);
      const minH = Math.min(line.maxY - line.minY, it.box.h);
      const lineH = Math.max(typicalH, line.maxY - line.minY);
      const dist = Math.min(
        Math.abs(it.box.cy - line.cy),
        Math.abs(it.box.cy - line.rightEdgeY)
      );
      if ((overlapY > minH * 0.14 || dist < lineH * 0.72) && dist < bestDist) {
        bestDist = dist;
        matched = line;
      }
    }
    if (matched) {
      matched.items.push(it);
      matched.minY = Math.min(matched.minY, it.box.minY);
      matched.maxY = Math.max(matched.maxY, it.box.maxY);
      matched.cy = (matched.minY + matched.maxY) / 2;
      matched.rightEdgeY = matched.rightEdgeY * 0.65 + it.box.cy * 0.35;
    } else {
      lines.push({
        items: [it],
        minY: it.box.minY,
        maxY: it.box.maxY,
        cy: it.box.cy,
        rightEdgeY: it.box.cy,
      });
    }
  }

  // Attach small marks (dots, periods, commas, apostrophes, crossbars, serifs) to their parent line
  if (mainItems.length > 0) {
    for (const sm of smallItems) {
      let bestLine: LineBucket | null = null;
      let bestScore = Infinity;
      for (const line of lines) {
        if (sm.box.cy < line.minY - typicalH * 0.75 || sm.box.cy > line.maxY + typicalH * 0.5) {
          continue;
        }
        let minHoriz = Infinity;
        let nearestLitY = line.cy;
        for (const lit of line.items) {
          const dx = Math.abs(sm.box.cx - lit.box.cx);
          if (dx < minHoriz) {
            minHoriz = dx;
            nearestLitY = lit.box.cy;
          }
        }
        const vertDist = Math.abs(sm.box.cy - nearestLitY);
        const score = vertDist + (minHoriz < typicalH * 0.7 ? -20 : minHoriz * 0.35);
        if (score < bestScore) {
          bestScore = score;
          bestLine = line;
        }
      }
      if (bestLine) {
        bestLine.items.push(sm);
        bestLine.minY = Math.min(bestLine.minY, sm.box.minY);
        bestLine.maxY = Math.max(bestLine.maxY, sm.box.maxY);
      } else {
        lines.push({
          items: [sm],
          minY: sm.box.minY,
          maxY: sm.box.maxY,
          cy: sm.box.cy,
          rightEdgeY: sm.box.cy,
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
      .filter((h) => h >= Math.max(7, typicalH * 0.3))
      .sort((a, b) => a - b);
    const medianH = Math.max(
      18,
      bodyHeights.length > 0 ? bodyHeights[Math.floor(bodyHeights.length * 0.5)] : typicalH
    );

    // 3. 2D stroke-proximity & union-find multi-stroke character clustering (handles serifed I, H, E, T, A)
    const clusters: Array<{ strokes: Stroke[]; box: BBox }> = [];

    for (const it of line.items) {
      const itIsFlat =
        it.box.w > it.box.h * 1.45 &&
        it.box.w >= Math.max(7, medianH * 0.18) &&
        it.box.h < medianH * 0.45;
      const itIsDot = !itIsFlat && it.box.w < medianH * 0.32 && it.box.h < medianH * 0.32;
      const matchedIdxs: number[] = [];

      for (let idx = clusters.length - 1; idx >= Math.max(0, clusters.length - 6); idx--) {
        const cl = clusters[idx];
        const clIsFlat =
          cl.box.w > cl.box.h * 1.45 &&
          cl.box.w >= Math.max(7, medianH * 0.18) &&
          cl.box.h < medianH * 0.45;
        const clIsDot = !clIsFlat && cl.box.w < medianH * 0.32 && cl.box.h < medianH * 0.32;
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
            ? dot.cy >= host.minY - medianH * 0.55 && dot.cy <= host.maxY - host.h * 0.2
            : dot.cy < host.minY + host.h * 0.32 || dot.minY > host.maxY - 2;
          const vertGap =
            dot.cy < host.cy
              ? host.minY - dot.maxY
              : dot.minY - host.maxY;
          const isBaselinePunctAfterLetter =
            !clIsDot &&
            itIsDot &&
            (dot.minX > host.maxX + Math.max(1.5, medianH * 0.04) ||
              dot.cx - host.cx > Math.max(medianH * 0.24, host.w * 0.65)) &&
            dot.cy > host.cy;
          const isApostropheAfterLetter =
            !clIsDot &&
            itIsDot &&
            !isWideHost &&
            dot.minX > host.maxX + Math.max(2, medianH * 0.06) &&
            (host.w >= medianH * 0.3 || dot.cx - host.maxX > medianH * 0.12) &&
            dot.cy < host.minY + host.h * 0.3;

          if (
            xClose &&
            isVertStacked &&
            !isBaselinePunctAfterLetter &&
            !isApostropheAfterLetter &&
            vertGap <= medianH * 0.65
          ) {
            matchedIdxs.push(idx);
            break; // Dots attach to a single nearest host only
          }
          continue;
        }

        // Rule B2: Cursive 't' / 'f' crossbar overlapping a wide cursive word cluster (either order!)
        if (
          ((itIsFlat && !clIsFlat && cl.box.w > medianH * 0.95 && it.box.w < medianH * 1.55) ||
            (clIsFlat && !itIsFlat && it.box.w > medianH * 0.95 && cl.box.w < medianH * 1.55))
        ) {
          const bar = itIsFlat ? it.box : cl.box;
          const wordB = itIsFlat ? cl.box : it.box;
          const cxInside = bar.cx >= wordB.minX - 10 && bar.cx <= wordB.maxX + 10;
          const inUpperHalf =
            bar.cy >= wordB.minY - medianH * 0.25 &&
            bar.cy <= wordB.maxY - wordB.h * 0.16;
          if (cxInside && inUpperHalf) {
            matchedIdxs.push(idx);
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
          if (xOverlap > minW * 0.42 && vGap <= medianH * 0.68) {
            matchedIdxs.push(idx);
            continue;
          }
        }

        // Rule C: Crossbar + stem (T, t, F, f, H, I, E, A, 4, 5, 7) - require touch or horizontal overlap so '=' never merges into '3'
        if (itIsFlat || clIsFlat) {
          const xOverlapC = Math.min(cl.box.maxX, it.box.maxX) - Math.max(cl.box.minX, it.box.minX);
          const vGap = Math.max(0, it.box.minY - cl.box.maxY, cl.box.minY - it.box.maxY);
          if (vGap <= medianH * 0.24) {
            const d2 = minDistBetweenStrokes(cl.strokes, it.stroke);
            if (
              d2 <= Math.max(4.5, medianH * 0.11) ||
              (xOverlapC > -2 && d2 <= Math.max(9, medianH * 0.24))
            ) {
              matchedIdxs.push(idx);
              continue;
            }
          }
        }

        // Rule D: Actual 2D stroke touch/intersection (m, w, x, k, +, A, K, M, N, W, d, b, p)
        const d2 = minDistBetweenStrokes(cl.strokes, it.stroke);
        if (
          d2 <= Math.max(3.5, medianH * 0.085) &&
          merged.w <= Math.max(typicalH * 1.62, medianH * 1.75)
        ) {
          matchedIdxs.push(idx);
          continue;
        }

        // Rule E: Strong horizontal containment (> 54% of narrower glyph overlaps vertically close)
        const xOverlap = Math.min(cl.box.maxX, it.box.maxX) - Math.max(cl.box.minX, it.box.minX);
        const minW = Math.min(cl.box.w, it.box.w);
        const vGap = Math.max(0, it.box.minY - cl.box.maxY, cl.box.minY - it.box.maxY);
        if (
          xOverlap >= minW * 0.54 &&
          vGap <= medianH * 0.35 &&
          merged.w <= Math.max(typicalH * 1.48, medianH * 1.55)
        ) {
          matchedIdxs.push(idx);
        }
      }

      if (matchedIdxs.length > 0) {
        matchedIdxs.sort((a, b) => a - b);
        const primary = matchedIdxs[0];
        let nextBox = mergeBox(clusters[primary].box, it.box);
        const mergedStrokes = [...clusters[primary].strokes, it.stroke];
        const absorbed: number[] = [];

        for (let k = 1; k < matchedIdxs.length; k++) {
          const j = matchedIdxs[k];
          const candBox = mergeBox(nextBox, clusters[j].box);
          if (candBox.w <= Math.max(typicalH * 1.68, medianH * 1.82)) {
            nextBox = candBox;
            mergedStrokes.push(...clusters[j].strokes);
            absorbed.push(j);
          }
        }
        clusters[primary] = { strokes: mergedStrokes, box: nextBox };
        for (let k = absorbed.length - 1; k >= 0; k--) {
          clusters.splice(absorbed[k], 1);
        }
      } else {
        clusters.push({ strokes: [it.stroke], box: it.box });
      }
    }

    // Post-merge delayed/pre-sorted crossbars & dots into overlapping non-flat host letters/cursive words
    for (let i = clusters.length - 1; i >= 0; i--) {
      const c = clusters[i];
      const isFlatC =
        c.box.w > c.box.h * 1.45 && c.box.w >= Math.max(7, medianH * 0.18) && c.box.h < medianH * 0.45;
      const isDotC = !isFlatC && c.box.w < medianH * 0.32 && c.box.h < medianH * 0.32;
      if (!isFlatC && !isDotC) continue;

      let bestHost = -1;
      for (let j = 0; j < clusters.length; j++) {
        if (i === j) continue;
        const h = clusters[j];
        const isFlatH = h.box.w > h.box.h * 1.45 && h.box.h < medianH * 0.45;
        const isDotH = !isFlatH && h.box.w < medianH * 0.32 && h.box.h < medianH * 0.32;
        if (isFlatH || isDotH) continue;

        if (isFlatC && c.box.w < medianH * 1.55) {
          const cxIn = c.box.cx >= h.box.minX - 10 && c.box.cx <= h.box.maxX + 10;
          const upper = c.box.cy >= h.box.minY - medianH * 0.25 && c.box.cy <= h.box.maxY - h.box.h * 0.16;
          if (h.box.w > medianH * 0.95 && cxIn && upper) {
            bestHost = j;
            break;
          }
          if (h.box.h >= medianH * 0.65 && cxIn && upper) {
            const d2 = minDistBetweenStrokes(h.strokes, c.strokes[0]);
            if (d2 <= Math.max(10, medianH * 0.28)) {
              bestHost = j;
              break;
            }
          }
        } else if (isDotC) {
          const isWideH = h.box.w > medianH * 1.05;
          if (
            isWideH &&
            c.box.cx >= h.box.minX - 6 &&
            c.box.cx <= h.box.maxX + 6 &&
            c.box.cy >= h.box.minY - medianH * 0.55 &&
            c.box.cy <= h.box.maxY - h.box.h * 0.2
          ) {
            bestHost = j;
            break;
          }
        }
      }
      if (bestHost >= 0) {
        clusters[bestHost] = {
          strokes: [...clusters[bestHost].strokes, ...c.strokes],
          box: mergeBox(clusters[bestHost].box, c.box),
        };
        clusters.splice(i, 1);
      }
    }

    clusters.sort((a, b) => a.box.minX - b.box.minX);

    // Estimate dominant slant across the line using longer stem segments
    const lineSlopes: number[] = [];
    for (const c of clusters) {
      for (const s of c.strokes) {
        const pts = s.points;
        for (let i = 2; i < pts.length; i++) {
          const dx = pts[i].x - pts[i - 2].x;
          const dy = pts[i].y - pts[i - 2].y;
          if (dy >= 6 && Math.abs(dy) >= Math.abs(dx) * 1.4) {
            const ratio = -dx / dy;
            if (ratio >= -0.22 && ratio <= 0.62) lineSlopes.push(ratio);
          }
        }
      }
    }
    let lineSlant = 0;
    if (lineSlopes.length >= 6) {
      lineSlopes.sort((a, b) => a - b);
      const med = lineSlopes[Math.floor(lineSlopes.length * 0.5)];
      if (Math.abs(med) > 0.07) lineSlant = Math.max(-0.18, Math.min(0.45, med * 0.88));
    }

    // Estimate tilted baseline slope FIRST, then compute slope-detrended column envelopes for xHeight, capTopY, baselineY
    const mainClusters = clusters.filter(
      (c) => c.box.h >= medianH * 0.34 || c.box.w >= medianH * 0.42
    );
    const bandClusters = mainClusters.length > 0 ? mainClusters : clusters;
    const allYs: number[] = [];
    let bandMinX = Infinity;
    let bandMaxX = -Infinity;
    for (const c of bandClusters) {
      for (const s of c.strokes) {
        for (const p of s.points) {
          allYs.push(p.y);
          if (p.x < bandMinX) bandMinX = p.x;
          if (p.x > bandMaxX) bandMaxX = p.x;
        }
      }
    }
    allYs.sort((a, b) => a - b);

    let slope = 0;
    const anchorX =
      bandClusters.reduce((acc, c) => acc + c.box.cx, 0) / Math.max(1, bandClusters.length);
    if (bandClusters.length >= 6) {
      const half = Math.floor(bandClusters.length / 2);
      const leftC = bandClusters.slice(0, half);
      const rightC = bandClusters.slice(half);
      const medBot = (arr: typeof bandClusters) => {
        const bs = arr.map((c) => c.box.maxY).sort((a, b) => a - b);
        return bs[Math.floor(bs.length * 0.68)];
      };
      const lx = leftC.reduce((a, c) => a + c.box.cx, 0) / leftC.length;
      const rx = rightC.reduce((a, c) => a + c.box.cx, 0) / rightC.length;
      if (rx - lx > medianH * 2.5) {
        const rawSlope = (medBot(rightC) - medBot(leftC)) / (rx - lx);
        slope = Math.max(-0.14, Math.min(0.14, rawSlope));
      }
    }

    const tops = bandClusters
      .map((c) => c.box.minY - slope * (c.box.cx - anchorX))
      .sort((a, b) => a - b);
    const bottoms = bandClusters
      .map((c) => c.box.maxY - slope * (c.box.cx - anchorX))
      .sort((a, b) => a - b);
    const capTopYInit = tops[Math.floor(tops.length * 0.16)] ?? line.minY;
    const rawBaselineY = bottoms[Math.floor(bottoms.length * 0.72)] ?? line.maxY;
    const rawSpanH = Math.max(medianH, rawBaselineY - capTopYInit);
    const wideBandCount = bandClusters.filter(
      (c) => c.box.w > Math.max(medianH * 1.65, rawSpanH * 1.25)
    ).length;
    const isMainlyCursiveBand =
      wideBandCount >= 2 && wideBandCount >= bandClusters.length * 0.5;

    // Column-wise detrended minY/maxY envelopes filtered to body columns (ignores thin baseline connectors)
    const colStep = Math.max(6, typicalH * 0.16);
    const numCols = Math.max(1, Math.min(240, Math.ceil((bandMaxX - bandMinX + 1) / colStep)));
    const colMinY = new Float32Array(numCols).fill(Infinity);
    const colMaxY = new Float32Array(numCols).fill(-Infinity);
    for (const c of bandClusters) {
      for (const s of c.strokes) {
        for (const p of s.points) {
          const ci = Math.max(0, Math.min(numCols - 1, Math.floor((p.x - bandMinX) / colStep)));
          const dy = p.y - slope * (p.x - anchorX);
          if (dy < colMinY[ci]) colMinY[ci] = dy;
          if (dy > colMaxY[ci]) colMaxY[ci] = dy;
        }
      }
    }
    const validColMins: number[] = [];
    const validColMaxs: number[] = [];
    const bodyColMins: number[] = [];
    const bodyColMaxs: number[] = [];
    for (let ci = 0; ci < numCols; ci++) {
      if (Number.isFinite(colMinY[ci]) && Number.isFinite(colMaxY[ci])) {
        validColMins.push(colMinY[ci]);
        validColMaxs.push(colMaxY[ci]);
        if (colMaxY[ci] - colMinY[ci] >= Math.max(10, rawSpanH * 0.34)) {
          bodyColMins.push(colMinY[ci]);
          bodyColMaxs.push(colMaxY[ci]);
        }
      }
    }
    validColMins.sort((a, b) => a - b);
    validColMaxs.sort((a, b) => a - b);
    bodyColMins.sort((a, b) => a - b);
    bodyColMaxs.sort((a, b) => a - b);

    const effColMins = bodyColMins.length >= 4 ? bodyColMins : validColMins;
    const effColMaxs = bodyColMaxs.length >= 4 ? bodyColMaxs : validColMaxs;

    let capTopY = capTopYInit;
    const q86Y = allYs.length > 0 ? allYs[Math.floor(allYs.length * 0.86)] : rawBaselineY;
    const colBotBase =
      effColMaxs.length >= 4
        ? effColMaxs[Math.floor(effColMaxs.length * 0.65)]
        : rawBaselineY;
    const baselineY =
      isMainlyCursiveBand || (wideBandCount >= 1 && bandClusters.length <= 2)
        ? Math.min(rawBaselineY, colBotBase + 2)
        : mainClusters.length <= 2
        ? Math.min(rawBaselineY, q86Y + 4)
        : rawBaselineY;

    let lineXHeight = Math.max(16, (baselineY - capTopY) * 0.64);
    if (
      (isMainlyCursiveBand || (wideBandCount >= 1 && bandClusters.length <= 2)) &&
      effColMins.length >= 4
    ) {
      const colTopCap = effColMins[Math.floor(effColMins.length * 0.12)];
      const colTopX = effColMins[Math.floor(effColMins.length * 0.45)];
      if (colTopX - colTopCap >= Math.max(4, (baselineY - colTopX) * 0.18)) {
        capTopY = Math.min(capTopY, colTopCap);
        lineXHeight = Math.max(16, baselineY - colTopX);
      } else {
        // All-x-height cursive word/line (like standalone "on"): expand capTopY upward to true cap height!
        lineXHeight = Math.max(16, baselineY - colTopX);
        capTopY = baselineY - lineXHeight * 1.48;
      }
    }

    const lineCapH = isMainlyCursiveBand
      ? Math.max(medianH * 0.72, baselineY - capTopY, lineXHeight * 1.45)
      : Math.max(medianH * 0.85, baselineY - capTopY);

    const lineMetrics: LineMetrics = {
      medianH,
      capTopY,
      baselineY,
      lineCapH,
      lineXHeight,
      slope,
      anchorX,
      lineSlant,
    };

    // Quick pass: detect if this line is English prose (including single cursive words) vs a math equation
    const preliminary = clusters.map((cl) => classifyCluster(cl.strokes, cl.box, lineMetrics, false));
    let hasClearMathOp = false;
    let digitHits = 0;
    let alphaHits = 0;
    for (const p of preliminary) {
      const top = p.cands[0]?.char || '';
      if (top === '=' || top === '+') hasClearMathOp = true;
      if (/^[0-9]$/.test(top)) digitHits++;
      else if (/^[a-zA-Z]$/.test(top)) alphaHits++;
    }
    const hasWideCursiveWord = clusters.some(
      (c) => c.box.w > Math.max(lineCapH * 1.38, medianH * 1.65) && c.box.h >= medianH * 0.35
    );
    const proseLine =
      (clusters.length >= 4 || hasWideCursiveWord) &&
      !(hasClearMathOp && digitHits >= 1 && digitHits * 2 >= alphaHits);

    // Re-score with prose prior when line is clearly natural text/sentences
    const classifiedClusters: ClusterInfo[] = clusters.map((cl, idx) => {
      const res = proseLine
        ? classifyCluster(cl.strokes, cl.box, lineMetrics, true)
        : preliminary[idx];
      return {
        strokes: cl.strokes,
        box: cl.box,
        cands: res.cands,
        aspect: cl.box.w / cl.box.h,
        isSmallMark: res.isSmallMark,
        isFlatDash: res.isFlatDash,
      };
    });

    // 4. Adaptive bimodal word spacing (ignoring tiny punctuation marks so apostrophes/periods don't skew gaps)
    const bodyClustersForGap = classifiedClusters.filter(
      (c) => !c.isSmallMark && !c.isFlatDash && c.box.h >= medianH * 0.42
    );
    const gapSource = bodyClustersForGap.length >= 4 ? bodyClustersForGap : classifiedClusters;
    const posGaps = gapSource
      .slice(1)
      .map((c, idx) => c.box.minX - gapSource[idx].box.maxX)
      .filter((g) => g > 0)
      .sort((a, b) => a - b);

    const wideClusterCount = classifiedClusters.filter(
      (c) => c.box.w > Math.max(lineCapH * 1.32, medianH * 1.75)
    ).length;
    const isMainlyCursiveLine =
      wideClusterCount >= 2 && wideClusterCount >= classifiedClusters.length * 0.5;
    const floorGap = isMainlyCursiveLine
      ? Math.max(10, typicalH * 0.25)
      : Math.max(16, typicalH * 0.5, lineCapH * 0.44);
    const ceilGap = Math.max(26, lineCapH * 0.72);
    let wordGapThreshold = isMainlyCursiveLine
      ? Math.max(floorGap, typicalH * 0.34)
      : Math.max(floorGap, medianH * 0.58);

    if (posGaps.length >= 3 && !isMainlyCursiveLine) {
      // Find largest valley jump separating letter-gaps from true word-spaces (preferring upper tier if bimodal)
      let bestJump = 0;
      let jumpMid = wordGapThreshold;
      const maxGap = posGaps[posGaps.length - 1];
      const minWordTier = maxGap >= lineCapH * 0.65 ? Math.max(22, lineCapH * 0.58) : Math.max(16, typicalH * 0.5);
      for (let gi = 0; gi < posGaps.length - 1; gi++) {
        const gLo = posGaps[gi];
        const gHi = posGaps[gi + 1];
        const jump = gHi - gLo;
        const mid = (gLo + gHi) / 2;
        if (gHi >= minWordTier && gHi >= gLo * 1.38 && jump > bestJump) {
          bestJump = jump;
          jumpMid = mid;
        }
      }
      if (bestJump >= Math.max(5, medianH * 0.14)) {
        wordGapThreshold = Math.max(minWordTier * 0.85, Math.min(ceilGap, jumpMid));
      } else {
        const smallGap = posGaps[Math.floor(posGaps.length * 0.35)];
        wordGapThreshold = Math.max(floorGap, Math.min(ceilGap, smallGap * 1.9));
      }
    }

    const words: ClusterInfo[][] = [];
    let curWord: ClusterInfo[] = [];
    for (let i = 0; i < classifiedClusters.length; i++) {
      const cl = classifiedClusters[i];
      if (i > 0) {
        const prev = classifiedClusters[i - 1];
        const gap = cl.box.minX - prev.box.maxX;
        const bothWideCursive =
          prev.box.w > Math.max(lineCapH * 1.25, medianH * 1.65) &&
          cl.box.w > Math.max(lineCapH * 1.25, medianH * 1.65);
        const hasNarrow = prev.box.w < medianH * 0.36 || cl.box.w < medianH * 0.36;
        const effThresh = bothWideCursive
          ? Math.max(12, lineXHeight * 0.54, lineCapH * 0.28)
          : hasNarrow
          ? wordGapThreshold + Math.max(medianH * 0.18, lineCapH * 0.20)
          : wordGapThreshold;
        if (gap > effThresh) {
          if (curWord.length > 0) words.push(curWord);
          curWord = [];
        }
      }
      curWord.push(cl);
    }
    if (curWord.length > 0) words.push(curWord);

    // 5. Refine each word (unifying semi-cursive pen-lifts & splitting wide connected clusters)
    const decodeWordClusters = (wordClusters: ClusterInfo[], isSentenceStart = false): string => {
      // If a word consists of semi-cursive pieces separated only by pen lifts (not clean printed letters!),
      // unify their strokes so prefix-trie beam search decodes the whole word seamlessly!
      if (wordClusters.length >= 2 && proseLine) {
        const hasGenuineCursivePiece = wordClusters.some((c) => {
          const topCh = c.cands[0]?.char || '';
          const topSc = c.cands[0]?.score || 0;
          if (/^[WwMm]$/.test(topCh) && topSc >= 0.72 && c.box.w <= lineCapH * 1.45) return false;
          return c.box.w > Math.max(lineCapH * 1.25, medianH * 1.45);
        });
        const hasTightUncertainGap = wordClusters.some(
          (c, ci) =>
            ci > 0 &&
            !c.isSmallMark &&
            !wordClusters[ci - 1].isSmallMark &&
            c.box.minX - wordClusters[ci - 1].box.maxX <= Math.max(6, lineXHeight * 0.25) &&
            ((c.cands[0]?.score ?? 0) < 0.82 || (wordClusters[ci - 1].cands[0]?.score ?? 0) < 0.82)
        );
        const bodyCount = wordClusters.filter((c) => !c.isSmallMark).length;
        if ((hasGenuineCursivePiece || (isMainlyCursiveLine && hasTightUncertainGap)) && bodyCount >= 2) {
          const unifiedGroups: ClusterInfo[] = [];
          let accStrokes = [...wordClusters[0].strokes];
          let accBox = wordClusters[0].box;
          let accCands = wordClusters[0].cands;
          let accIsSmall = wordClusters[0].isSmallMark;
          let accIsFlat = wordClusters[0].isFlatDash;
          for (let ci = 1; ci < wordClusters.length; ci++) {
            const nxt = wordClusters[ci];
            const g = nxt.box.minX - accBox.maxX;
            const mergeIntoWord =
              !accIsSmall &&
              !nxt.isSmallMark &&
              !accIsFlat &&
              !nxt.isFlatDash &&
              g <= Math.max(14, lineXHeight * 0.62, wordGapThreshold * 0.85);
            if (mergeIntoWord) {
              accStrokes = [...accStrokes, ...nxt.strokes];
              accBox = mergeBox(accBox, nxt.box);
              accCands = [{ char: '?', score: 0 }];
            } else {
              unifiedGroups.push({
                strokes: accStrokes,
                box: accBox,
                cands: accCands,
                aspect: accBox.w / accBox.h,
                isSmallMark: accIsSmall,
                isFlatDash: accIsFlat,
              });
              accStrokes = [...nxt.strokes];
              accBox = nxt.box;
              accCands = nxt.cands;
              accIsSmall = nxt.isSmallMark;
              accIsFlat = nxt.isFlatDash;
            }
          }
          unifiedGroups.push({
            strokes: accStrokes,
            box: accBox,
            cands: accCands,
            aspect: accBox.w / accBox.h,
            isSmallMark: accIsSmall,
            isFlatDash: accIsFlat,
          });
          if (unifiedGroups.length < wordClusters.length) {
            const charCands: CharCandidate[][] = [];
            for (const ug of unifiedGroups) {
              const splitCands = trySplitWideCluster(ug.strokes, ug.box, lineMetrics, ug.cands, proseLine);
              if (splitCands) charCands.push(...splitCands);
              else charCands.push(ug.cands);
            }
            const unifiedStr = refineWordWithLexicon(unifiedGroups, charCands, lineMetrics, proseLine, isSentenceStart);
            const cleanUnified = unifiedStr.toLowerCase().replace(/[^a-z]/g, '');
            if (isInLexicon(cleanUnified, getLexicon().set)) {
              return unifiedStr;
            }
          }
        }
      }

      const charCands: CharCandidate[][] = [];
      for (const cl of wordClusters) {
        const splitCands = trySplitWideCluster(cl.strokes, cl.box, lineMetrics, cl.cands, proseLine);
        if (splitCands) {
          charCands.push(...splitCands);
        } else {
          charCands.push(cl.cands);
        }
      }
      return refineWordWithLexicon(wordClusters, charCands, lineMetrics, proseLine, isSentenceStart);
    };

    const { set: lexSet } = getLexicon();
    const mergedWords: ClusterInfo[][] = [];
    let wi = 0;
    while (wi < words.length) {
      let curGroup = words[wi];
      let curDecoded = decodeWordClusters(curGroup, wi === 0);

      // If curGroup or nextGroup is a fragmented piece across a borderline gap, try merging into a valid dictionary word
      while (wi + 1 < words.length && proseLine) {
        const nextGroup = words[wi + 1];
        const prevTail = curGroup[curGroup.length - 1];
        const nextHead = nextGroup[0];
        const gap = nextHead.box.minX - prevTail.box.maxX;
        if (gap > wordGapThreshold * 1.45) break;
        if (
          prevTail.box.w > Math.max(lineCapH * 1.25, medianH * 1.65) &&
          nextHead.box.w > Math.max(lineCapH * 1.25, medianH * 1.65) &&
          gap > Math.max(12, lineXHeight * 0.56, lineCapH * 0.30)
        ) {
          break;
        }

        const nextDecoded = decodeWordClusters(nextGroup, false);
        const curClean = curDecoded.toLowerCase().replace(/[^a-z]/g, '');
        const nextClean = nextDecoded.toLowerCase().replace(/[^a-z]/g, '');
        // Never merge valid standalone single-letter words ('I', 'a') across a real word gap
        if (
          (curClean === 'i' || curClean === 'a' || nextClean === 'i' || nextClean === 'a') &&
          gap > Math.max(8, medianH * 0.34)
        ) {
          break;
        }
        const curStandalone = curClean.length >= 2 && isInLexicon(curClean, lexSet);
        const nextStandalone = nextClean.length >= 2 && isInLexicon(nextClean, lexSet);
        if (curStandalone && nextStandalone && gap > wordGapThreshold * 1.05) break;

        const combined = [...curGroup, ...nextGroup];
        const combinedDecoded = decodeWordClusters(combined, wi === 0);
        const combinedClean = combinedDecoded.toLowerCase().replace(/[^a-z]/g, '');
        if (!combinedDecoded.includes(' ') && combinedClean.length >= 3 && isInLexicon(combinedClean, lexSet)) {
          curGroup = combined;
          curDecoded = combinedDecoded;
          wi++;
        } else {
          break;
        }
      }

      mergedWords.push(curGroup);
      wi++;
    }

    const lineWords: string[] = [];
    for (let mi = 0; mi < mergedWords.length; mi++) {
      const prevWordStr = lineWords[lineWords.length - 1] || '';
      const isSentenceStart = mi === 0 || /[.?!]$/.test(prevWordStr);
      const wordStr = decodeWordClusters(mergedWords[mi], isSentenceStart);
      if (wordStr) lineWords.push(wordStr);
    }

    if (lineWords.length > 0) {
      outputLines.push(lineWords.join(' '));
    }
  }

  return outputLines.join('\n').trim();
}
