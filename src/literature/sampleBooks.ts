import type {
  LitBook,
  LitLine,
  LitParagraph,
  LitText,
  LitUserWord,
  LitVocabEntry,
} from '../types/literature';

export interface SeededLitData {
  books: LitBook[];
  texts: LitText[];
  lines: LitLine[];
  paragraphs: LitParagraph[];
  vocab: LitVocabEntry[];
  userWords: LitUserWord[];
}

export function buildSampleLiteratureData(): SeededLitData {
  const now = Date.now();

  const book1: LitBook = {
    id: 'lit-book-class8-classic',
    userId: 'local-student',
    title: 'Class 8 Treasure Verse & Prose',
    classLevel: 'Class 8',
    subject: 'English',
    board: 'ICSE',
    pageCount: 2,
    sourceType: 'sample',
    addedAt: now - 3600_000,
  };

  const book2: LitBook = {
    id: 'lit-book-class10-reader',
    userId: 'local-student',
    title: 'Class 10 Heritage Reader',
    classLevel: 'Class 10',
    subject: 'English',
    board: 'CBSE',
    pageCount: 3,
    sourceType: 'sample',
    addedAt: now - 1800_000,
  };

  const poemDaffodils: LitText = {
    id: 'lit-text-daffodils',
    bookId: book1.id,
    kind: 'poem',
    title: 'I Wandered Lonely as a Cloud',
    author: 'William Wordsworth',
    poetBio:
      'William Wordsworth (1770–1850) was a major English Romantic poet famous for celebrating ordinary nature and peaceful memory.',
    pageStart: 1,
    pageEnd: 1,
    confidence: 0.96,
    confidenceReasons: ['100% short verse-length lines', 'End-rhyme pattern detected', 'Stanza spacing breaks'],
    status: 'approved',
    language: 'en',
    theme:
      'The quiet healing power of nature: brief moments of natural beauty stay stored in memory and comfort us later in lonely hours.',
    centralIdea:
      'True wealth lies not in money, but in joyful memories of nature ("the bliss of solitude") that lift a tired mind whenever recalled.',
    rhymeScheme: 'ABABCC',
    rawText: `I wandered lonely as a cloud
That floats on high o'er vales and hills,
When all at once I saw a crowd,
A host, of golden daffodils;
Beside the lake, beneath the trees,
Fluttering and dancing in the breeze.

Continuous as the stars that shine
And twinkle on the milky way,
They stretched in never-ending line
Along the margin of a bay:
Ten thousand saw I at a glance,
Tossing their heads in sprightly dance.`,
    quiz: {
      mcqs: [
        {
          question: 'Which figure of speech is used in "I wandered lonely as a cloud"?',
          options: ['Metaphor', 'Simile', 'Oxymoron', 'Onomatopoeia'],
          correctIndex: 1,
          explanation: 'The word "as" explicitly compares the poet’s solitary wandering to a drifting cloud.',
        },
        {
          question: 'What does "Ten thousand saw I at a glance" illustrate?',
          options: ['Hyperbole', 'Irony', 'Pun', 'Euphemism'],
          correctIndex: 0,
          explanation: 'The poet exaggerates the vast number of flowers seen in a single quick glance to convey wonder.',
        },
        {
          question: 'What is the rhyme scheme of each six-line stanza?',
          options: ['AABBCC', 'ABCBDD', 'ABABCC', 'ABCABC'],
          correctIndex: 2,
          explanation: 'Lines 1&3 rhyme, lines 2&4 rhyme, and lines 5&6 form a rhyming couplet (ABABCC).',
        },
      ],
      shortAnswers: [
        {
          question: 'How do the daffodils contrast with the poet’s opening mood?',
          marks: 3,
          modelAnswer:
            'At the start, the poet feels isolated and aimless like a single drifting cloud. Suddenly encountering a cheerful "crowd" of golden daffodils replaces his loneliness with lively delight and motion.',
          keyPoints: ['Lonely opening mood', 'Crowd/host contrast', 'Joyful energy of dancing flowers'],
        },
      ],
      longAnswers: [
        {
          question: 'Explain how Wordsworth blends nature imagery and poetic devices to express lasting joy.',
          marks: 5,
          modelAnswer:
            'Wordsworth opens with a simile ("lonely as a cloud"), then fills the scene with personification ("dancing", "tossing their heads") and visual gold imagery. Comparing the flowers to "stars that shine on the milky way" with hyperbole ("ten thousand") makes the lakeside sight unforgettable and eternal.',
          keyPoints: ['Opening simile', 'Personification of flowers', 'Visual imagery', 'Starlight comparison & hyperbole'],
        },
      ],
    },
    aiStatus: 'ready',
    createdAt: now - 3500_000,
  };

  const daffodilsLines: LitLine[] = [
    {
      id: 'line-daf-1',
      textId: poemDaffodils.id,
      idx: 1,
      stanza: 1,
      text: 'I wandered lonely as a cloud',
      meaning: 'The poet walked aimlessly through the countryside feeling as isolated as a single cloud drifting across the sky.',
      device: 'Simile',
      tone: 'Quiet, contemplative, slightly melancholic',
      examTip: 'Always quote "lonely as a cloud" and point out the connecting word "as" to identify the simile.',
      rhymeGroup: 'A',
    },
    {
      id: 'line-daf-2',
      textId: poemDaffodils.id,
      idx: 2,
      stanza: 1,
      text: "That floats on high o'er vales and hills,",
      meaning: 'Completes the cloud image: drifting effortlessly high above green valleys ("vales") and rolling hills.',
      device: 'Imagery',
      tone: 'Airy and detached',
      examTip: 'Mention that "o\'er" is a poetic contraction of "over" used to keep the meter smooth.',
      rhymeGroup: 'B',
    },
    {
      id: 'line-daf-3',
      textId: poemDaffodils.id,
      idx: 3,
      stanza: 1,
      text: 'When all at once I saw a crowd,',
      meaning: 'Suddenly his solitary walk is interrupted by an enormous bright gathering spread ahead of him.',
      device: 'Personification',
      tone: 'Surprised, awakened',
      examTip: 'Note how "crowd" treats flowers like lively people gathering together.',
      rhymeGroup: 'A',
    },
    {
      id: 'line-daf-4',
      textId: poemDaffodils.id,
      idx: 4,
      stanza: 1,
      text: 'A host, of golden daffodils;',
      meaning: 'Replaces "crowd" with the warmer word "host"—hundreds of bright yellow daffodils welcoming him.',
      device: 'Imagery',
      tone: 'Warm, appreciative',
      examTip: 'Highlight the color contrast: bright "golden" flowers breaking the quiet grey mood.',
      rhymeGroup: 'B',
    },
    {
      id: 'line-daf-5',
      textId: poemDaffodils.id,
      idx: 5,
      stanza: 1,
      text: 'Beside the lake, beneath the trees,',
      meaning: 'Sets the exact peaceful scenery: the flowers grow right along the shoreline shaded by woodland trees.',
      device: 'Alliteration',
      tone: 'Serene and grounded',
      examTip: 'Point out the repeated /b/ sound in "Beside" and "beneath" plus balanced prepositional phrases.',
      rhymeGroup: 'C',
    },
    {
      id: 'line-daf-6',
      textId: poemDaffodils.id,
      idx: 6,
      stanza: 1,
      text: 'Fluttering and dancing in the breeze.',
      meaning: 'The gentle wind sways every yellow blossom back and forth as if the flowers were cheerfully dancing.',
      device: 'Personification',
      tone: 'Joyful and energetic',
      examTip: 'Connect "dancing" directly to personification—flowers expressing human celebration.',
      rhymeGroup: 'C',
    },
    {
      id: 'line-daf-7',
      textId: poemDaffodils.id,
      idx: 7,
      stanza: 2,
      text: 'Continuous as the stars that shine',
      meaning: 'The line of flowers looks unbroken and endless, just like countless stars glowing across the night sky.',
      device: 'Simile',
      tone: 'Awe-struck',
      examTip: 'Compare the two similes: Stanza 1 used a lone cloud; Stanza 2 elevates the flowers to countless stars.',
      rhymeGroup: 'A',
    },
    {
      id: 'line-daf-8',
      textId: poemDaffodils.id,
      idx: 8,
      stanza: 2,
      text: 'And twinkle on the milky way,',
      meaning: 'Extends the cosmic comparison: sparkling golden petals mirror stars glimmering across the Milky Way galaxy.',
      device: 'Imagery',
      tone: 'Luminous, expansive',
      examTip: 'Explain that connecting earthly flowers to stars emphasizes nature’s boundless beauty.',
      rhymeGroup: 'B',
    },
    {
      id: 'line-daf-9',
      textId: poemDaffodils.id,
      idx: 9,
      stanza: 2,
      text: 'They stretched in never-ending line',
      meaning: 'From the poet’s viewpoint, the golden ribbon of flowers appeared to have no visible boundary.',
      device: 'Hyperbole',
      tone: 'Admiring',
      examTip: '"Never-ending" exaggerates distance to show how vast the flowerbed seemed.',
      rhymeGroup: 'A',
    },
    {
      id: 'line-daf-10',
      textId: poemDaffodils.id,
      idx: 10,
      stanza: 2,
      text: 'Along the margin of a bay:',
      meaning: 'They followed the curving edge of the lake’s bay like a bright border.',
      device: 'Imagery',
      tone: 'Observant, calm',
      examTip: 'Remember "margin" here simply means shoreline or border.',
      rhymeGroup: 'B',
    },
    {
      id: 'line-daf-11',
      textId: poemDaffodils.id,
      idx: 11,
      stanza: 2,
      text: 'Ten thousand saw I at a glance,',
      meaning: 'In one sweeping look he seemed to take in ten thousand blooms at once.',
      device: 'Hyperbole',
      tone: 'Astonished',
      examTip: 'Note both devices if needed: Hyperbole ("Ten thousand") and Inversion ("saw I").',
      rhymeGroup: 'C',
    },
    {
      id: 'line-daf-12',
      textId: poemDaffodils.id,
      idx: 12,
      stanza: 2,
      text: 'Tossing their heads in sprightly dance.',
      meaning: 'Their yellow blossoms bobbed up and down energetically in a lively, spirited dance.',
      device: 'Personification',
      tone: 'Cheerful, exuberant',
      examTip: '"Sprightly" means lively and energetic—highlight how this closes the stanza on high spirits.',
      rhymeGroup: 'C',
    },
  ];

  const poemOzymandias: LitText = {
    id: 'lit-text-ozymandias',
    bookId: book2.id,
    kind: 'poem',
    title: 'Ozymandias',
    author: 'Percy Bysshe Shelley',
    poetBio:
      'Percy Bysshe Shelley (1792–1822) was an English Romantic poet renowned for sonnets questioning tyranny and celebrating timeless art.',
    pageStart: 1,
    pageEnd: 1,
    confidence: 0.94,
    confidenceReasons: ['Short metered sonnet lines', 'End-rhyme structure', 'Direct poetic framing'],
    status: 'approved',
    language: 'en',
    theme:
      'Political power and royal pride inevitably crumble before time, while honest art outlives empires.',
    centralIdea:
      'Even the proudest ruler’s monuments decay into desert sand; the sculptor’s truthful craft survives far longer than the king’s boast.',
    rhymeScheme: 'ABABACDC EFEFGG',
    rawText: `I met a traveller from an antique land,
Who said—"Two vast and trunkless legs of stone
Stand in the desert. . . . Near them, on the sand,
Half sunk a shattered visage lies, whose frown,
And wrinkled lip, and sneer of cold command,
Tell that its sculptor well those passions read
Which yet survive, stamped on these lifeless things,
The hand that mocked them, and the heart that fed.`,
    aiStatus: 'ready',
    createdAt: now - 2500_000,
  };

  const ozymandiasLines: LitLine[] = [
    {
      id: 'line-ozy-1',
      textId: poemOzymandias.id,
      idx: 1,
      stanza: 1,
      text: 'I met a traveller from an antique land,',
      meaning: 'The speaker recounts meeting a traveler returning from an ancient civilization (Egypt).',
      device: 'Framing Narrative',
      tone: 'Curious, distant',
      examTip: 'Point out that using a second-hand narrator distances Ozymandias even further in time.',
      rhymeGroup: 'A',
    },
    {
      id: 'line-ozy-2',
      textId: poemOzymandias.id,
      idx: 2,
      stanza: 1,
      text: 'Who said—"Two vast and trunkless legs of stone',
      meaning: 'The traveler describes seeing two enormous stone legs standing upright with the upper torso completely missing.',
      device: 'Imagery',
      tone: 'Solemn, eerie',
      examTip: '"Trunkless" emphasizes ruin—the giant statue has broken apart over centuries.',
      rhymeGroup: 'B',
    },
    {
      id: 'line-ozy-3',
      textId: poemOzymandias.id,
      idx: 3,
      stanza: 1,
      text: 'Stand in the desert. . . . Near them, on the sand,',
      meaning: 'The broken monument stands abandoned in open wasteland, surrounded by empty desert sand.',
      device: 'Caesura',
      tone: 'Desolate',
      examTip: 'Notice the pause mid-line before "Near them"—it mirrors walking across empty sand.',
      rhymeGroup: 'A',
    },
    {
      id: 'line-ozy-4',
      textId: poemOzymandias.id,
      idx: 4,
      stanza: 1,
      text: 'Half sunk a shattered visage lies, whose frown,',
      meaning: 'Half buried in sand lies the cracked stone face ("visage"), still wearing a stern frown.',
      device: 'Alliteration',
      tone: 'Grim, ironic',
      examTip: 'Quote "sunk" and "shattered" for /s/-/sh/ sound effect and note "visage" means face.',
      rhymeGroup: 'B',
    },
    {
      id: 'line-ozy-5',
      textId: poemOzymandias.id,
      idx: 5,
      stanza: 1,
      text: 'And wrinkled lip, and sneer of cold command,',
      meaning: 'The carved mouth shows an arrogant sneer of cruel, unfeeling authority.',
      device: 'Alliteration',
      tone: 'Arrogant, chilling',
      examTip: 'Cite the hard /k/ alliteration in "cold command" to show the ruler’s harsh nature.',
      rhymeGroup: 'A',
    },
    {
      id: 'line-ozy-6',
      textId: poemOzymandias.id,
      idx: 6,
      stanza: 1,
      text: 'Tell that its sculptor well those passions read',
      meaning: 'The realistic expression proves the ancient artist deeply understood and captured the king’s true arrogance.',
      device: 'Inversion',
      tone: 'Respectful toward art',
      examTip: 'Note the inversion "passions read"—stressing the sculptor’s keen psychological insight.',
      rhymeGroup: 'C',
    },
    {
      id: 'line-ozy-7',
      textId: poemOzymandias.id,
      idx: 7,
      stanza: 1,
      text: 'Which yet survive, stamped on these lifeless things,',
      meaning: 'Those carved emotions still endure today pressed onto cold fragments of broken stone.',
      device: 'Alliteration',
      tone: 'Reflective, ironic',
      examTip: 'Contrast "survive" with "lifeless things"—art preserves human emotion after death.',
      rhymeGroup: 'D',
    },
    {
      id: 'line-ozy-8',
      textId: poemOzymandias.id,
      idx: 8,
      stanza: 1,
      text: 'The hand that mocked them, and the heart that fed.',
      meaning: 'Refers to the sculptor’s hand (which imitated/satirized those passions) and the king’s heart (which felt them).',
      device: 'Synecdoche',
      tone: 'Sharp, dual-layered',
      examTip: '"Hand" stands for the sculptor and "heart" for the king; note the pun on "mocked" (imitated & ridiculed).',
      rhymeGroup: 'C',
    },
  ];

  const storyCompass: LitText = {
    id: 'lit-text-brass-compass',
    bookId: book2.id,
    kind: 'story',
    title: 'The Brass Compass of Malgudi Lane',
    author: 'R. Narayanan (Slate Original Reader)',
    pageStart: 2,
    pageEnd: 3,
    confidence: 0.95,
    confidenceReasons: ['Full multi-sentence paragraphs', 'Dialogue quotation marks', 'Narrative sequence'],
    status: 'approved',
    language: 'en',
    readingTimeMin: 3,
    summary:
      'During an unusually dense monsoon fog in a quiet hillside town, young Meera discovers her late grandfather’s tarnished brass compass inside an attic trunk. When the town’s evening bell-tower beacon fails during a sudden blackout, she uses the compass and an old survey map to guide a stranded school bus safely down the winding ghat road. The story highlights calm curiosity, preparation, and quiet courage.',
    centralIdea:
      'Careful observation and reliable tools passed down across generations can turn panic into quiet leadership.',
    settingMood: 'Misty monsoon twilight in a quiet hill town; tense yet hopeful and grounded.',
    characters: [
      {
        name: 'Meera',
        note: 'Observant Class 10 student who values practical instruments and stays composed under pressure.',
      },
      {
        name: 'Master Raghavan',
        note: 'The elderly retired geography teacher whose neat handwritten notes accompany the compass.',
      },
      {
        name: 'Driver Ismail',
        note: 'Steady school bus driver who trusts Meera’s bearings when fog hides every road milestone.',
      },
    ],
    plotTimeline: [
      { stage: '1. Discovery', event: 'Meera cleans the attic before monsoon rains and finds an engraved brass compass.' },
      { stage: '2. Rising Tension', event: 'Thick mist and a power failure trap the evening school bus above the hairpin bend.' },
      { stage: '3. Turning Point', event: 'Meera aligns her grandfather’s survey bearings with the steady compass needle.' },
      { stage: '4. Resolution', event: 'The bus reaches the lower bazaar lights safely, validating patience and preparation.' },
    ],
    keyQuotes: [
      {
        quote: '"A needle does not hurry when the sky grows dark; it simply keeps its promise to the north."',
        speaker: 'Master Raghavan’s margin note',
        explanation: 'Teaches Meera that steady calm outperforms frantic guessing during an emergency.',
      },
    ],
    rawText: `The monsoon mist settled so thick over Malgudi Lane that even the banyan tree beside the gate dissolved into a pale silhouette. Inside the veranda, Meera polished the tarnished brass bezel of a pocket compass she had retrieved from her grandfather’s cedar chest.

"Do not dismiss old instruments just because satellites exist," whispered her grandmother, noticing Meera’s skepticism as the needle quivered and stabilized toward the northern ridge. Beside the compass lay a folded topographical sketch annotated in meticulous ink.

When dusk brought a sudden power outage and the school bus stalled near the upper hairpin bend, panic rippled among the younger pupils. Driver Ismail leaned out into the drizzle, unable to discern the treacherous ditch beside the gravel shoulder.

Stepping forward with calm resolve, Meera opened the linen map, aligned its faint azimuth arrows with the steadfast needle, and called out every gradual turn until the warm amber lanterns of the bazaar emerged through the fog.`,
    quiz: {
      mcqs: [
        {
          question: 'What does "tarnished" mean in the opening paragraph?',
          options: [
            'Freshly painted bright gold',
            'Dulled and discolored from age or exposure',
            'Broken into jagged pieces',
            'Completely invisible in fog',
          ],
          correctIndex: 1,
          explanation: 'Metals like brass lose their shine and darken slightly over time, which is called tarnishing.',
        },
        {
          question: 'Why could Driver Ismail not see the ditch clearly?',
          options: [
            'He forgot his spectacles at home',
            'The headlights were painted blue',
            'Dense monsoon mist and a power outage reduced visibility',
            'The banyan tree blocked the lane',
          ],
          correctIndex: 2,
          explanation: 'A sudden power outage combined with thick monsoon fog obscured road edges near the bend.',
        },
      ],
      shortAnswers: [
        {
          question: 'How did Meera overcome her initial skepticism about the old compass?',
          marks: 3,
          modelAnswer:
            'Although Meera first doubted the value of an analog compass in an era of digital satellites, watching its needle steady itself during the foggy blackout showed her that simple, self-reliant tools never lose signal.',
          keyPoints: ['Initial doubt about old tools', 'Power outage context', 'Compass proved reliable'],
        },
      ],
      longAnswers: [
        {
          question: 'Describe how calmness and preparation turn an ordinary student into a leader in this chapter.',
          marks: 5,
          modelAnswer:
            'While younger students panicked during the stalled bus blackout, Meera remained observant and methodical. By combining her grandfather’s meticulous topographical notes with the compass needle, she transformed quiet study into practical safety for the entire bus.',
          keyPoints: ['Contrast with panic', 'Use of compass + survey map', 'Practical leadership'],
        },
      ],
    },
    aiStatus: 'ready',
    createdAt: now - 1600_000,
  };

  const storyParagraphs: LitParagraph[] = storyCompass.rawText
    .split('\n\n')
    .map((p, idx) => ({
      id: `para-compass-${idx + 1}`,
      textId: storyCompass.id,
      idx: idx + 1,
      text: p.trim(),
    }));

  const storyVocab: LitVocabEntry[] = [
    {
      id: 'voc-silhouette',
      textId: storyCompass.id,
      paragraphId: storyParagraphs[0].id,
      word: 'silhouette',
      lemma: 'silhouette',
      offset: 0,
      pos: 'noun',
      meaning: 'The dark outline or shadow-like shape of something seen against a lighter misty background.',
      example: 'In the heavy rain, the banyan tree looked like a soft grey silhouette.',
      synonyms: ['outline', 'contour', 'profile'],
      antonyms: ['detail', 'clarity'],
      hi: 'छाया-चित्र / धुंधली रूपरेखा',
      kn: 'ಛಾಯಾಚಿತ್ರ / ಮಬ್ಬು ಆಕೃತಿ',
    },
    {
      id: 'voc-tarnished',
      textId: storyCompass.id,
      paragraphId: storyParagraphs[0].id,
      word: 'tarnished',
      lemma: 'tarnish',
      offset: 0,
      pos: 'adjective',
      meaning: 'Dulled or slightly darkened on the surface due to age, air, or moisture.',
      example: 'She rubbed the tarnished brass latch until it began to gleam again.',
      synonyms: ['dulled', 'oxidized', 'stained'],
      antonyms: ['polished', 'gleaming', 'burnished'],
      hi: 'मैला पड़ा हुआ / धुंधला',
      kn: 'ಮಸುಕಾದ / ಕಲೆ ಹಿಡಿದ',
    },
    {
      id: 'voc-skepticism',
      textId: storyCompass.id,
      paragraphId: storyParagraphs[1].id,
      word: 'skepticism',
      lemma: 'skepticism',
      offset: 0,
      pos: 'noun',
      meaning: 'A doubting or questioning attitude toward whether something will really work.',
      example: 'Meera looked at the antique dial with mild skepticism before testing it.',
      synonyms: ['doubt', 'disbelief', 'hesitation'],
      antonyms: ['certainty', 'trust', 'conviction'],
      hi: 'संदेह / अविश्वास',
      kn: 'ಸಂದೇಹ / ಅಪನಂಬಿಕೆ',
    },
    {
      id: 'voc-meticulous',
      textId: storyCompass.id,
      paragraphId: storyParagraphs[1].id,
      word: 'meticulous',
      lemma: 'meticulous',
      offset: 0,
      pos: 'adjective',
      meaning: 'Showing extreme care, neatness, and attention to every tiny detail.',
      example: 'Her grandfather kept meticulous handwritten margins in every notebook.',
      synonyms: ['thorough', 'precise', 'scrupulous'],
      antonyms: ['careless', 'sloppy', 'hasty'],
      hi: 'सूक्ष्म / अति सावधान',
      kn: 'ಅತ್ಯಂತ ನಿಖರ / ಎಚ್ಚರಿಕೆಯ',
    },
    {
      id: 'voc-discern',
      textId: storyCompass.id,
      paragraphId: storyParagraphs[2].id,
      word: 'discern',
      lemma: 'discern',
      offset: 0,
      pos: 'verb',
      meaning: 'To make out or recognize something clearly with difficulty.',
      example: 'Headlights helped the driver discern the painted stones along the cliff.',
      synonyms: ['distinguish', 'perceive', 'detect'],
      antonyms: ['overlook', 'miss', 'confuse'],
      hi: 'पहचान पाना / भेद समझना',
      kn: 'ಗುರುತಿಸು / ಸ್ಪಷ್ಟವಾಗಿ ತಿಳಿ',
    },
    {
      id: 'voc-treacherous',
      textId: storyCompass.id,
      paragraphId: storyParagraphs[2].id,
      word: 'treacherous',
      lemma: 'treacherous',
      offset: 0,
      pos: 'adjective',
      meaning: 'Hiddenly dangerous or unpredictable, especially wet steep ground or turns.',
      example: 'Loose gravel made the foggy mountain bend treacherous after sunset.',
      synonyms: ['hazardous', 'perilous', 'unsafe'],
      antonyms: ['safe', 'secure', 'reliable'],
      hi: 'खतरनाक / जोखिम भरा',
      kn: 'ಅಪಾಯಕಾರಿ / ನಂಬಲಾಗದ',
    },
    {
      id: 'voc-steadfast',
      textId: storyCompass.id,
      paragraphId: storyParagraphs[3].id,
      word: 'steadfast',
      lemma: 'steadfast',
      offset: 0,
      pos: 'adjective',
      meaning: 'Firmly steady, wavering neither to the left nor right; resolute.',
      example: 'The steadfast compass needle held true north even on bumpy gravel.',
      synonyms: ['unwavering', 'resolute', 'constant'],
      antonyms: ['fickle', 'unsteady', 'hesitant'],
      hi: 'अडिग / दृढ़',
      kn: 'ಸ್ಥಿರವಾದ / ದೃಢವಾದ',
    },
  ];

  const userWords: LitUserWord[] = [
    {
      id: 'uw-meticulous',
      userId: 'local-student',
      vocabId: 'voc-meticulous',
      word: 'meticulous',
      lemma: 'meticulous',
      pos: 'adjective',
      meaning: 'Showing extreme care, neatness, and attention to every tiny detail.',
      example: 'Her grandfather kept meticulous handwritten margins in every notebook.',
      synonyms: ['thorough', 'precise', 'scrupulous'],
      antonyms: ['careless', 'sloppy', 'hasty'],
      sourceTextTitle: storyCompass.title,
      classLevel: 'Class 10',
      ease: 2.5,
      box: 1,
      nextReview: now,
      saved: true,
    },
    {
      id: 'uw-steadfast',
      userId: 'local-student',
      vocabId: 'voc-steadfast',
      word: 'steadfast',
      lemma: 'steadfast',
      pos: 'adjective',
      meaning: 'Firmly steady, wavering neither to the left nor right; resolute.',
      example: 'The steadfast compass needle held true north even on bumpy gravel.',
      synonyms: ['unwavering', 'resolute', 'constant'],
      antonyms: ['fickle', 'unsteady', 'hesitant'],
      sourceTextTitle: storyCompass.title,
      classLevel: 'Class 10',
      ease: 2.5,
      box: 2,
      nextReview: now,
      saved: true,
    },
  ];

  return {
    books: [book2, book1],
    texts: [poemDaffodils, poemOzymandias, storyCompass],
    lines: [...daffodilsLines, ...ozymandiasLines],
    paragraphs: storyParagraphs,
    vocab: storyVocab,
    userWords,
  };
}
