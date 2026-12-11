import type { LitBoard, LitClassLevel } from '../types/literature';

export interface LiteraryDeviceTerm {
  name: string;
  category: 'Sound' | 'Comparison' | 'Structure' | 'Contrast' | 'Imagery';
  definition: string;
  example: string;
  examTip: string;
}

export const LITERARY_DEVICES_GLOSSARY: LiteraryDeviceTerm[] = [
  {
    name: 'Simile',
    category: 'Comparison',
    definition: 'An explicit comparison between two unlike things using "like" or "as".',
    example: '"Her face ashen like that of a corpse."',
    examTip: 'Quote both compared objects and name the connecting word ("like" or "as").',
  },
  {
    name: 'Metaphor',
    category: 'Comparison',
    definition: 'An implied comparison stating that one thing IS another, without "like" or "as".',
    example: '"All the world is a stage."',
    examTip: 'Explain what shared quality connects the vehicle and the subject.',
  },
  {
    name: 'Personification',
    category: 'Imagery',
    definition: 'Giving human feelings, speech, or intentional actions to animals, objects, or ideas.',
    example: '"The trees sprinting, the merry children spilling out."',
    examTip: 'Identify the non-human noun and the human verb attached to it.',
  },
  {
    name: 'Alliteration',
    category: 'Sound',
    definition: 'Repetition of the same initial consonant sound in nearby stressed words.',
    example: '"Saved some part", "Favour fire", "Stand still".',
    examTip: 'Underline the repeated starting consonant letters (e.g., /s/ sound).',
  },
  {
    name: 'Assonance',
    category: 'Sound',
    definition: 'Repetition of vowel sounds within nearby words in a line of verse.',
    example: '"Shook down on me" / "Hold with those who favour fire".',
    examTip: 'Highlight the echoed vowel sound even when consonants differ.',
  },
  {
    name: 'Consonance',
    category: 'Sound',
    definition: 'Repetition of middle or final consonant sounds across closely placed words.',
    example: '"The crow shook down dust of snow."',
    examTip: 'Distinguish from alliteration by noting sounds inside or at word endings.',
  },
  {
    name: 'Anaphora',
    category: 'Structure',
    definition: 'Repetition of the exact same word or phrase at the start of successive lines or clauses.',
    example: '"Some say the world will end in fire, Some say in ice."',
    examTip: 'Note how repeated opening words build emphasis or contrasting arguments.',
  },
  {
    name: 'Enjambment',
    category: 'Structure',
    definition: 'A sentence running smoothly from one line to the next without terminal punctuation.',
    example: '"The way a crow / Shook down on me / The dust of snow."',
    examTip: 'Explain how lack of punctuation speeds up rhythm and mirrors continuous action.',
  },
  {
    name: 'Imagery',
    category: 'Imagery',
    definition: 'Descriptive language appealing to sight, sound, touch, smell, or taste.',
    example: '"From a hemlock tree" — cold white snow against dark winter foliage.',
    examTip: 'Specify the sense appealed to (visual, auditory, tactile, olfactory, gustatory).',
  },
  {
    name: 'Symbolism',
    category: 'Imagery',
    definition: 'Using an everyday object or creature to represent an abstract moral or emotional truth.',
    example: '"Crow" and "hemlock tree" symbolizing sorrow turned into hope.',
    examTip: 'Always state both the literal object and the abstract idea it stands for.',
  },
  {
    name: 'Irony',
    category: 'Contrast',
    definition: 'A sharp contrast between what is expected or said and what actually occurs or is meant.',
    example: 'A bitter hemlock tree bringing unexpected spiritual healing.',
    examTip: 'State clearly: expected outcome vs actual outcome.',
  },
  {
    name: 'Oxymoron',
    category: 'Contrast',
    definition: 'Two directly contradictory terms placed side by side for dramatic nuance.',
    example: '"Deafening silence", "bitter-sweet", "wise fool".',
    examTip: 'Point out both opposite words and what mixed emotion they capture.',
  },
  {
    name: 'Hyperbole',
    category: 'Imagery',
    definition: 'Deliberate exaggeration used for strong emphasis or emotional force, not literal fact.',
    example: '"Ten thousand saw I at a glance."',
    examTip: 'Show why exaggeration heightens the speaker’s awe or urgency.',
  },
  {
    name: 'Onomatopoeia',
    category: 'Sound',
    definition: 'Words whose pronunciation imitates the real natural sound they describe.',
    example: '"Buzz", "rustle", "hiss", "clang", "splash".',
    examTip: 'Connect the sound-word directly to the atmosphere of the scene.',
  },
  {
    name: 'Repetition',
    category: 'Structure',
    definition: 'Repeating a key word or phrase within a stanza to intensify mood or urgency.',
    example: '"Smiled and smiled and smiled..."',
    examTip: 'Never just say "for rhythm" — state the specific emotion reinforced.',
  },
  {
    name: 'Paradox',
    category: 'Contrast',
    definition: 'A seemingly self-contradictory statement that reveals a deeper truth on reflection.',
    example: '"Child is father of the Man" / "Destruction by fire suffices twice."',
    examTip: 'Unpack the surface contradiction first, then state its hidden philosophical truth.',
  },
  {
    name: 'Refrain',
    category: 'Structure',
    definition: 'A full line or phrase repeated regularly at the end of stanzas like a chorus.',
    example: '"And miles to go before I sleep."',
    examTip: 'Show how returning to the refrain anchors the poem’s core resolution.',
  },
  {
    name: 'Antithesis',
    category: 'Contrast',
    definition: 'Placing balanced contrasting ideas side by side inside a grammatical parallel structure.',
    example: '"To err is human, to forgive divine" / "Fire and Ice".',
    examTip: 'Identify the two balanced poles (e.g., desire/fire vs hatred/ice).',
  },
  {
    name: 'Transferred Epithet',
    category: 'Imagery',
    definition: 'An adjective grammatically attached to a noun that logically belongs to a person.',
    example: '"Weary road", "sleepless pillow", "selfish cars".',
    examTip: 'Name who actually holds the feeling (e.g., selfish drivers, not cars).',
  },
  {
    name: 'Allusion',
    category: 'Comparison',
    definition: 'An indirect passing reference to a famous historical event, myth, scripture, or text.',
    example: 'Allusions to biblical Eden, Greek gods, or heroic legends.',
    examTip: 'Name the external story referenced and why it deepens the stanza.',
  },
  {
    name: 'Apostrophe',
    category: 'Structure',
    definition: 'Directly addressing an absent person, an abstract concept, or an inanimate object.',
    example: '"O Wind, if Winter comes, can Spring be far behind?"',
    examTip: 'Identify who or what the poet addresses directly as if it could listen.',
  },
  {
    name: 'Synecdoche',
    category: 'Comparison',
    definition: 'Using a part of something to stand for the whole, or the whole for a part.',
    example: '"All hands on deck" (hands standing for sailors); "Has given my heart".',
    examTip: 'Clarify the "part representing the whole" relationship.',
  },
  {
    name: 'Metonymy',
    category: 'Comparison',
    definition: 'Replacing the name of a thing with a closely associated attribute or emblem.',
    example: '"The pen is mightier than the sword" (writing vs military force).',
    examTip: 'Explain the cultural or physical link between the substitute word and its idea.',
  },
  {
    name: 'Euphemism',
    category: 'Contrast',
    definition: 'A mild, gentle expression substituted for one felt to be harsh or painful.',
    example: '"Passed away" instead of died; "resting in eternal sleep".',
    examTip: 'Show how softened diction reveals tenderness or social sensitivity.',
  },
  {
    name: 'Caesura',
    category: 'Structure',
    definition: 'A deliberate pause inside the middle of a verse line marked by punctuation.',
    example: '"To be, or not to be: that is the question."',
    examTip: 'Point out the punctuation break and how it mimics hesitation or reflection.',
  },
  {
    name: 'Inversion (Anastrophe)',
    category: 'Structure',
    definition: 'Reversing normal prose word order to preserve rhyme or spotlight a keyword.',
    example: '"Has given my heart / A change of mood" / "Deep in grief sank he".',
    examTip: 'Rewrite the normal prose order alongside the poet’s inverted line.',
  },
  {
    name: 'Poetic Licence',
    category: 'Structure',
    definition: 'Intentional bending of standard spelling, grammar, or syntax for rhyme or meter.',
    example: '"Realio, trulio" in humorous verse to keep rhythmic bounce.',
    examTip: 'Identify the playful or rhythmic distortion created deliberately by the poet.',
  },
  {
    name: 'Rhyme Scheme',
    category: 'Sound',
    definition: 'The ordered pattern of matching end sounds across lines within each stanza.',
    example: 'ABAB CDCD in Frost’s "Dust of Snow".',
    examTip: 'Assign letters starting at A for each distinct end sound within the stanza.',
  },
  {
    name: 'Pun',
    category: 'Contrast',
    definition: 'A witty play on a word with two meanings or two similar-sounding words.',
    example: '"A solemn stillness", or playful double-meaning dialogue.',
    examTip: 'State BOTH meanings triggered by the word simultaneously.',
  },
  {
    name: 'Tone & Mood',
    category: 'Imagery',
    definition: 'Tone is the speaker’s attitude toward the subject; mood is the feeling evoked in the reader.',
    example: 'Wistful, reflective, ironic, hopeful, or melancholic tone.',
    examTip: 'Cite 2-3 specific word choices (diction) that prove the stated tone.',
  },
  {
    name: 'Rhetorical Question',
    category: 'Structure',
    definition: 'A question asked not to receive a spoken answer, but to persuade or provoke thought.',
    example: '"If Winter comes, can Spring be far behind?"',
    examTip: 'Explain the implied emphatic answer the poet expects the reader to accept.',
  },
  {
    name: 'Allegory',
    category: 'Comparison',
    definition: 'An entire narrative or poem whose characters and events symbolize a moral or political lesson.',
    example: 'Fables and extended symbolic journeys.',
    examTip: 'Map each major character or journey stage to its symbolic message.',
  },
  {
    name: 'Satire',
    category: 'Contrast',
    definition: 'Exposing human folly, hypocrisy, or social flaws through wit, irony, or ridicule.',
    example: 'Exaggerating shallow pride in satirical prose chapters.',
    examTip: 'Specify what human weakness is criticized and how humor softens or sharpens it.',
  },
  {
    name: 'Pathetic Fallacy',
    category: 'Imagery',
    definition: 'Assigning human emotions specifically to weather, sky, or landscape elements.',
    example: 'Storm clouds mirroring anger or a snowy morning matching gloom.',
    examTip: 'Show how nature mirrors or shifts the protagonist’s inner emotion.',
  },
  {
    name: 'Chiasmus',
    category: 'Structure',
    definition: 'Criss-cross reversal of grammatical structures across two paired clauses (A-B / B-A).',
    example: '"Ask not what your country can do for you — ask what you can do for your country."',
    examTip: 'Highlight the mirrored AB -> BA symmetry creating memorable punch.',
  },
  {
    name: 'Juxtaposition',
    category: 'Contrast',
    definition: 'Placing two contrasting scenes, ideas, or images side by side for sharp comparison.',
    example: 'Youthful sprinting children placed right next to an ageing mother.',
    examTip: 'Name both contrasted images and the emotional tension between them.',
  },
];

export interface IdiomPhraseItem {
  phrase: string;
  meaning: string;
  example: string;
  wordFamily?: string[];
}

export const IDIOMS_AND_FAMILIES: IdiomPhraseItem[] = [
  {
    phrase: 'Break the ice',
    meaning: 'To make people feel relaxed and begin friendly conversation in a tense or shy setting.',
    example: 'The new teacher told a quick story to break the ice on the first day.',
    wordFamily: ['ice', 'icy', 'icily', 'glacial'],
  },
  {
    phrase: 'In high spirits',
    meaning: 'Cheerful, energetic, and optimistic.',
    example: 'After solving the riddle, the class was in high spirits.',
    wordFamily: ['spirit', 'spirited', 'spiritual', 'dispirited'],
  },
  {
    phrase: 'Once in a blue moon',
    meaning: 'Happening very rarely.',
    example: 'The quiet village receives visitors only once in a blue moon.',
    wordFamily: ['rare', 'rarely', 'rarity', 'uncommon'],
  },
  {
    phrase: 'A blessing in disguise',
    meaning: 'An apparent misfortune or annoyance that turns out to bring good results.',
    example: 'Missing the early train became a blessing in disguise when he met his mentor.',
    wordFamily: ['bless', 'blessing', 'blessed', 'disguise'],
  },
  {
    phrase: 'Read between the lines',
    meaning: 'To understand an implied meaning that is not directly written or spoken.',
    example: 'Examining the tone helps you read between the lines of a poem.',
    wordFamily: ['imply', 'implication', 'implicit', 'implicitly'],
  },
  {
    phrase: 'Turn over a new leaf',
    meaning: 'To change one’s habits or attitude for the better.',
    example: 'Moved by the crow’s simple act, the poet turned over a new leaf for the day.',
    wordFamily: ['renew', 'renewal', 'renewed', 'reform'],
  },
  {
    phrase: 'Heart in the right place',
    meaning: 'Well-intentioned and kind despite outward faults.',
    example: 'The stern old schoolmaster had his heart in the right place.',
    wordFamily: ['compassion', 'compassionate', 'kindness', 'benevolent'],
  },
  {
    phrase: 'Face the music',
    meaning: 'To accept unpleasant consequences honestly and bravely.',
    example: 'Franz expected to face the music for skipping his grammar lesson.',
    wordFamily: ['confront', 'confrontation', 'accountable', 'resolute'],
  },
];

export interface SyllabusTextEntry {
  title: string;
  author: string;
  kind: 'poem' | 'story';
  classLevel: LitClassLevel;
  board: LitBoard;
  bookName: string;
}

export const INDIAN_SYLLABUS_REFERENCE: SyllabusTextEntry[] = [
  { title: 'Dust of Snow', author: 'Robert Frost', kind: 'poem', classLevel: 'Class 10', board: 'CBSE', bookName: 'First Flight' },
  { title: 'Fire and Ice', author: 'Robert Frost', kind: 'poem', classLevel: 'Class 10', board: 'CBSE', bookName: 'First Flight' },
  { title: 'A Tiger in the Zoo', author: 'Leslie Norris', kind: 'poem', classLevel: 'Class 10', board: 'CBSE', bookName: 'First Flight' },
  { title: 'A Letter to God', author: 'G.L. Fuentes', kind: 'story', classLevel: 'Class 10', board: 'CBSE', bookName: 'First Flight' },
  { title: 'Nelson Mandela: Long Walk to Freedom', author: 'Nelson Mandela', kind: 'story', classLevel: 'Class 10', board: 'CBSE', bookName: 'First Flight' },
  { title: 'The Road Not Taken', author: 'Robert Frost', kind: 'poem', classLevel: 'Class 9', board: 'CBSE', bookName: 'Beehive' },
  { title: 'Wind', author: 'Subramania Bharati', kind: 'poem', classLevel: 'Class 9', board: 'CBSE', bookName: 'Beehive' },
  { title: 'The Fun They Had', author: 'Isaac Asimov', kind: 'story', classLevel: 'Class 9', board: 'CBSE', bookName: 'Beehive' },
  { title: 'My Mother at Sixty-Six', author: 'Kamala Das', kind: 'poem', classLevel: 'Class 12', board: 'CBSE', bookName: 'Flamingo' },
  { title: 'Keeping Quiet', author: 'Pablo Neruda', kind: 'poem', classLevel: 'Class 12', board: 'CBSE', bookName: 'Flamingo' },
  { title: 'The Last Lesson', author: 'Alphonse Daudet', kind: 'story', classLevel: 'Class 12', board: 'CBSE', bookName: 'Flamingo' },
  { title: 'A Photograph', author: 'Shirley Toulson', kind: 'poem', classLevel: 'Class 11', board: 'CBSE', bookName: 'Hornbill' },
  { title: 'The Portrait of a Lady', author: 'Khushwant Singh', kind: 'story', classLevel: 'Class 11', board: 'CBSE', bookName: 'Hornbill' },
  { title: 'Daffodils (I Wandered Lonely as a Cloud)', author: 'William Wordsworth', kind: 'poem', classLevel: 'Class 8', board: 'ICSE', bookName: 'Treasure Chest' },
  { title: 'Kabuliwala', author: 'Rabindranath Tagore', kind: 'story', classLevel: 'Class 8', board: 'ICSE', bookName: 'Treasure Chest' },
];

// Core high-frequency English stop/common words excluded from candidate hard words
const BASE_COMMON_WORDS = new Set([
  'the', 'and', 'that', 'have', 'for', 'not', 'with', 'you', 'this', 'but', 'his', 'from', 'they',
  'say', 'her', 'she', 'will', 'one', 'all', 'would', 'there', 'their', 'what', 'out', 'about',
  'who', 'get', 'which', 'when', 'make', 'can', 'like', 'time', 'just', 'him', 'know', 'take',
  'people', 'into', 'year', 'your', 'good', 'some', 'could', 'them', 'see', 'other', 'than',
  'then', 'now', 'look', 'only', 'come', 'its', 'over', 'think', 'also', 'back', 'after', 'use',
  'two', 'how', 'our', 'work', 'first', 'well', 'way', 'even', 'new', 'want', 'because', 'any',
  'these', 'give', 'day', 'most', 'very', 'much', 'before', 'great', 'where', 'through', 'down',
  'should', 'while', 'little', 'house', 'world', 'school', 'water', 'mother', 'father', 'friend',
  'teacher', 'student', 'children', 'brother', 'sister', 'morning', 'evening', 'night', 'winter',
  'summer', 'always', 'never', 'often', 'really', 'around', 'every', 'still', 'again', 'might',
  'found', 'asked', 'told', 'said', 'went', 'came', 'made', 'took', 'seen', 'looked', 'called',
  'heard', 'opened', 'closed', 'walked', 'started', 'thought', 'began', 'something', 'nothing',
  'another', 'being', 'having', 'going', 'doing', 'coming', 'under', 'between', 'during', 'without',
  'almost', 'better', 'enough', 'toward', 'towards', 'small', 'large', 'young', 'right', 'place',
  'right', 'thing', 'things', 'years', 'three', 'four', 'five', 'hundred', 'thousand', 'chapter',
  'story', 'poem', 'page', 'question', 'answer',
]);

const MIDDLE_GRADE_KNOWN = new Set([
  'happy', 'sad', 'bright', 'quiet', 'strong', 'brave', 'clean', 'fresh', 'garden', 'village',
  'window', 'door', 'table', 'chair', 'letter', 'paper', 'voice', 'smile', 'laugh', 'crying',
  'travel', 'journey', 'story', 'forest', 'mountain', 'river', 'storm', 'clouds', 'suddenly',
  'carefully', 'slowly', 'quickly', 'finally', 'happily', 'usually', 'everyone', 'someone',
  'anything', 'everything', 'different', 'important', 'beautiful', 'wonderful', 'remember',
]);

const SENIOR_GRADE_KNOWN = new Set([
  'suddenly', 'situation', 'experience', 'government', 'community', 'freedom', 'courage',
  'respect', 'tradition', 'memory', 'attention', 'emotion', 'character', 'decision', 'pressure',
  'strength', 'promise', 'protect', 'control', 'discover', 'explain', 'describe', 'surprise',
  'problem', 'believe', 'natural', 'possible', 'personal', 'continue', 'complete', 'special',
]);

export function getCommonWordSetForClass(classLevel: LitClassLevel): Set<string> {
  const num = parseInt(classLevel.replace(/\D+/g, ''), 10) || 10;
  const out = new Set(BASE_COMMON_WORDS);
  if (num >= 8) {
    MIDDLE_GRADE_KNOWN.forEach((w) => out.add(w));
  }
  if (num >= 10) {
    SENIOR_GRADE_KNOWN.forEach((w) => out.add(w));
  }
  return out;
}
