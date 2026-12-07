// Complete Interactive Curriculum for "Introduction to Arduino: A piece of cake!" by Alan G. Smith
// Covers Overview, Chapters 1-10, Appendices A-C, and includes a live Arduino C++ Coding Studio.
import { ArduinoRunner, validateSketchSyntax } from './arduinoSim.js';
import {
  analyzeArduinoSketch,
  answerArduinoQuestion,
  buildChapterQuizQuestion,
} from './arduinoTutor.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const STUDIO_PRESETS = [
  {
    id: 'ch1_blink',
    title: 'Ch 1 · Listing 1.2 — Blinking Pin 13 LED',
    focus: 'led13',
    src: `// Chapter 1: Better Blink Sketch (Pin 13 + 330 Ohm Resistor)
const int kPinLed = 13;

void setup() {
  pinMode(kPinLed, OUTPUT);
}

void loop() {
  digitalWrite(kPinLed, HIGH);
  delay(450);
  digitalWrite(kPinLed, LOW);
  delay(450);
}`,
  },
  {
    id: 'ch2_cylon',
    title: 'Ch 2 · Arrays & Loops — 4-LED Cylon Scanner',
    focus: 'leds4',
    src: `// Chapter 2: Zero-indexed array + for loop scanner (Pins 2..5)
const int kNumLeds = 4;
const int kPinLeds[4] = {2, 3, 4, 5};

void setup() {
  for (int i = 0; i < kNumLeds; i++) {
    pinMode(kPinLeds[i], OUTPUT);
  }
}

void loop() {
  for (int i = 0; i < kNumLeds; i++) {
    digitalWrite(kPinLeds[i], HIGH);
    delay(140);
    digitalWrite(kPinLeds[i], LOW);
  }
  for (int i = kNumLeds - 2; i > 0; i--) {
    digitalWrite(kPinLeds[i], HIGH);
    delay(140);
    digitalWrite(kPinLeds[i], LOW);
  }
}`,
  },
  {
    id: 'ch3_button',
    title: 'Ch 3 · Listing 3.1 — Pushbutton + Internal Pull-Up',
    focus: 'btn',
    src: `// Chapter 3: Pushbutton on Pin 2 using internal 20k pull-up resistor
const int kPinButton = 2;
const int kPinLed = 9;

void setup() {
  pinMode(kPinButton, INPUT);
  digitalWrite(kPinButton, HIGH); // Enable internal pull-up!
  pinMode(kPinLed, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  if (digitalRead(kPinButton) == LOW) {
    digitalWrite(kPinLed, HIGH);
    Serial.println("Button PRESSED -> Pin 2 reads LOW");
  } else {
    digitalWrite(kPinLed, LOW);
  }
  delay(120);
}`,
  },
  {
    id: 'ch3_pwm_buttons',
    title: 'Ch 3 · Listing 3.3 — Two-Button PWM Dimmer',
    focus: 'pwm',
    src: `// Chapter 3: Hold Btn A (Pin 2) to dim down, Btn B (Pin 3) to brighten
const int kPinBtnDown = 2;
const int kPinBtnUp = 3;
const int kPinLed = 9;
int brightness = 128;

void setup() {
  pinMode(kPinBtnDown, INPUT_PULLUP);
  pinMode(kPinBtnUp, INPUT_PULLUP);
  pinMode(kPinLed, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  if (digitalRead(kPinBtnDown) == LOW) brightness -= 15;
  if (digitalRead(kPinBtnUp) == LOW)   brightness += 15;
  brightness = constrain(brightness, 0, 255);
  analogWrite(kPinLed, brightness);
  Serial.print("PWM duty = ");
  Serial.println(brightness);
  delay(120);
}`,
  },
  {
    id: 'ch3_pot_rgb',
    title: 'Ch 3 · Listing 3.7 — Potentiometers & RGB Color Mixer',
    focus: 'rgb',
    src: `// Chapter 3: Map analog pots A0, A1, A2 to PWM pins 6 (R), 10 (G), 11 (B)
const int kPinRed = 6;
const int kPinGreen = 10;
const int kPinBlue = 11;

void setup() {
  pinMode(kPinRed, OUTPUT);
  pinMode(kPinGreen, OUTPUT);
  pinMode(kPinBlue, OUTPUT);
}

void loop() {
  int r = map(analogRead(A0), 0, 1023, 0, 255);
  int g = map(analogRead(A1), 0, 1023, 0, 255);
  int b = map(analogRead(A2), 0, 1023, 0, 255);
  analogWrite(kPinRed, r);
  analogWrite(kPinGreen, g);
  analogWrite(kPinBlue, b);
  delay(60);
}`,
  },
  {
    id: 'ch4_twinkle',
    title: 'Ch 4 · Listing 4.4 — Twinkle Twinkle (Parallel Arrays)',
    focus: 'tone',
    src: `// Chapter 4: Parallel song arrays on Speaker Pin 9
const int kPinSpeaker = 9;
const int notes[14] = {
  NOTE_C4, NOTE_C4, NOTE_G4, NOTE_G4, NOTE_A4, NOTE_A4, NOTE_G4,
  NOTE_F4, NOTE_F4, NOTE_E4, NOTE_E4, NOTE_D4, NOTE_D4, NOTE_C4
};
const int beats[14] = {1,1,1,1,1,1,2, 1,1,1,1,1,1,2};
const int tempo = 240;

void setup() {
  pinMode(kPinSpeaker, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  for (int i = 0; i < 14; i++) {
    int dur = beats[i] * tempo;
    if (notes[i] == 0) {
      delay(dur);
    } else {
      tone(kPinSpeaker, notes[i], dur - 30);
      delay(dur);
    }
  }
  noTone(kPinSpeaker);
  delay(800);
}`,
  },
  {
    id: 'ch5_thermometer_lcd',
    title: 'Ch 5 · Listing 5.4 — TMP36 Thermometer + 84x48 LCD',
    focus: 'lcd',
    src: `// Chapter 5: TMP36 on A5 -> C/F conversion -> Serial & PCD8544 LCD
const int kPinTemp = A5;
PCD8544 lcd(5, 6, 7, 8);

float getTemperatureC() {
  int reading = analogRead(kPinTemp);
  float voltage = (reading * 5.0) / 1024.0;
  return (voltage - 0.5) * 100.0;
}

void setup() {
  Serial.begin(9600);
  lcd.begin(84, 48);
}

void loop() {
  float tempC = getTemperatureC();
  float tempF = (tempC * 9.0 / 5.0) + 32.0;

  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("Temp Monitor");
  lcd.setCursor(0, 2);
  lcd.print("C: ");
  lcd.print(tempC, 1);
  lcd.setCursor(0, 3);
  lcd.print("F: ");
  lcd.print(tempF, 1);

  Serial.print("TMP36 = ");
  Serial.print(tempC, 1);
  Serial.println(" C");
  delay(500);
}`,
  },
  {
    id: 'ch6_lcd_chart',
    title: 'Ch 6 · Listing 6.2 — Scrolling Binary LCD Temperature Chart',
    focus: 'lcd',
    src: `// Chapter 6: Column-major bitmap + scrolling A5 sensor chart
const int kPinTemp = A5;
PCD8544 lcd(5, 6, 7, 8);
const byte degreeBmp[5] = {0x00, 0x06, 0x09, 0x09, 0x06};
int xPos = 0;

void setup() {
  lcd.begin(84, 48);
  lcd.setCursor(0, 0);
  lcd.print("Live Plot C");
  lcd.setCursor(74, 0);
  lcd.drawBitmap(degreeBmp, 5, 8);
}

void loop() {
  int level = map(analogRead(kPinTemp), 0, 1023, 0, 7);
  byte colByte = 1 << (7 - level);
  lcd.setCursor(xPos, 3);
  lcd.drawColumn(colByte);
  xPos++;
  if (xPos >= 84) xPos = 0;
  delay(120);
}`,
  },
  {
    id: 'ch7_sensors',
    title: 'Ch 7 · Listings 7.1–7.4 — Photo Cell & Knock Sensor',
    focus: 'sensor',
    src: `// Chapter 7: Light level divider (A0) + Piezo Knock detector (A5)
const int kPinLight = A0;
const int kPinKnock = A5;
const int kPinLed = 13;

void setup() {
  pinMode(kPinLed, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int light = analogRead(kPinLight);
  int knock = analogRead(kPinKnock);

  if (knock > 400) {
    digitalWrite(kPinLed, HIGH);
    Serial.println("KNOCK DETECTED on Piezo!");
    delay(180);
  } else {
    digitalWrite(kPinLed, LOW);
  }

  Serial.print("Light = ");
  if (light < 200) Serial.print("Dark");
  else if (light < 500) Serial.print("Dim");
  else if (light < 800) Serial.print("Bright");
  else Serial.print("Very Bright");
  Serial.print(" ("); Serial.print(light); Serial.println(")");
  delay(250);
}`,
  },
  {
    id: 'ch8_servo_aim',
    title: 'Ch 8 · Listings 8.1–8.4 — Joystick Servo Aim & Trigger',
    focus: 'servo',
    src: `// Chapter 8: Analog Pot/Joystick A0 controls Servo on Pin 9; Button 2 fires
Servo aimServo;
const int kPinJoyX = A0;
const int kPinFireBtn = 2;
const int kPinLed = 13;

void setup() {
  aimServo.attach(9);
  pinMode(kPinFireBtn, INPUT_PULLUP);
  pinMode(kPinLed, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int angle = map(analogRead(kPinJoyX), 0, 1023, 0, 180);
  aimServo.write(angle);

  if (digitalRead(kPinFireBtn) == LOW) {
    digitalWrite(kPinLed, HIGH);
    Serial.print("FIRE! Trigger pulse at angle ");
    Serial.println(angle);
    aimServo.write(180);
    delay(280);
    aimServo.write(angle);
    digitalWrite(kPinLed, LOW);
  }
  delay(80);
}`,
  },
];

export const COURSE_CHAPTERS = [
  {
    id: 'overview',
    num: '00',
    title: 'Book Overview & Hardware Foundations',
    pages: 'Preface – Intro',
    summary: 'Complete companion to Alan G. Smith’s "Introduction to Arduino: A piece of cake!" — build circuits on the solderless breadboard, master C++ syntax, drive LEDs, audio, graphical LCDs, sensors, and servos.',
    objectives: [
      'Understand what an Arduino Uno microcontroller does vs. a desktop PC',
      'Trace hidden internal metal bus bars inside a solderless breadboard',
      'Read 4-band resistor color codes (330 Ω, 10 kΩ, 1 MΩ) using the cheat table',
      'Jump straight into the interactive C++ Code Studio or 3D Circuit Workbench',
    ],
    concepts: [
      {
        heading: 'Arduino Uno & Solderless Breadboard Anatomy',
        body: `An Arduino Uno is powered by the <strong>ATmega328P</strong> microcontroller — a tiny single-chip computer with <strong>14 Digital I/O pins (0–13)</strong>, <strong>6 Analog Inputs (A0–A5)</strong>, <strong>32 KB Flash</strong> memory for sketches, and <strong>5 V logic</strong>. Six digital pins marked <code>~</code> (<code>3, 5, 6, 9, 10, 11</code>) support PWM simulated analog output.`,
      },
      {
        heading: 'How Breadboard Connections Work Underneath',
        body: `Two outer long columns marked <strong>+ (red)</strong> and <strong>− (blue)</strong> run vertically for power rails. Inside the central bay, columns <code>a–e</code> and <code>f–j</code> are connected horizontally in groups of <strong>5 holes per row</strong>, electrically separated by the center plastic ravine where DIP chips straddle.`,
      },
    ],
    tables: [
      {
        title: 'Essential Kit Resistor Color Code Guide',
        headers: ['Value', 'Bands (Left → Right)', 'Used In Book'],
        rows: [
          ['330 Ω', 'Orange · Orange · Brown (+ Gold)', 'Ch 1–3 LED current limiting; Ch 4 speaker'],
          ['10 kΩ', 'Brown · Black · Orange (+ Gold)', 'Ch 7 Photo Cell voltage divider; Button pull-down'],
          ['1 MΩ', 'Brown · Black · Green / Brown-Brown-Green', 'Ch 7 Piezo knock sensor bleed resistor'],
        ],
      },
    ],
    circuit: [
      'Always unplug USB or double-check +5 V and GND wires before powering up.',
      'Never connect an LED directly from 5 V to GND without a 220–330 Ω current-limiting resistor.',
      'Note long leg = Anode (+) toward resistor/pin; short leg & flat edge = Cathode (−) toward GND.',
    ],
    presetId: 'ch1_blink',
    exercises: [
      { q: 'Which two rows on a breadboard have holes connected side-to-side, vs top-to-bottom?', a: 'Rows 1–30 (a–e and f–j) connect horizontally in 5-hole strips broken by the center gap. The long red (+) and blue (−) outer rails connect vertically along the length of the board.' },
    ],
  },
  {
    id: 'ch1',
    num: '01',
    title: 'Getting Started: IDE, First Circuit & Blink',
    pages: 'Ch 1 · pp. 1–20',
    summary: 'Install and navigate the Arduino IDE, wire your very first 330 Ω resistor + LED circuit on Pin 13, master setup() and loop(), and avoid classic beginner syntax mistakes.',
    objectives: [
      'Distinguish Verify (compile check) vs. Upload in the Arduino IDE',
      'Build the Pin 13 → 330 Ω resistor → LED → GND series loop',
      'Use const int variables, pinMode(), digitalWrite(), and delay()',
      'Write single-line (//) and block (/* */) code comments cleanly',
    ],
    concepts: [
      {
        heading: '1.2–1.4 IDE Workflow & First Circuit',
        body: `Arduino programs are called <strong>sketches</strong>. Clicking <strong>Verify</strong> runs the C++ compiler to catch syntax typos; clicking <strong>Upload</strong> compiles and flashes machine code over USB TX/RX into the Uno. Your Pin 13 circuit places the Uno Pin 13 jumper into row 1, a <strong>330 Ω (Orange-Orange-Brown)</strong> resistor across to LED Anode (+), and LED Cathode (−) back to <strong>GND</strong>.`,
      },
      {
        heading: '1.5–1.8 Sketch Anatomy & Syntax Rules',
        body: `Every sketch requires two functions: <code>void setup()</code> runs <strong>once</strong> at power-on/reset to configure pin directions with <code>pinMode(pin, OUTPUT)</code>; <code>void loop()</code> repeats forever. C++ is <strong>case-sensitive</strong> (<code>digitalWrite</code> ≠ <code>digitalwrite</code>), ignores extra blank spaces/indentation, pairs every <code>{</code> with <code>}</code>, and ends every statement with a semicolon <code>;</code>.`,
      },
    ],
    listings: [
      {
        label: 'Listing 1.1 & 1.2 · BetterBlink.ino',
        src: `/* Listing 1.2 & 1.3 — Better Blink with const int & Block Comments */
const int kPinLed = 13; // Using 'k' prefix marks a constant

void setup() {
  pinMode(kPinLed, OUTPUT);
}

void loop() {
  digitalWrite(kPinLed, HIGH); // 5V turns LED ON
  delay(500);                  // Wait 500 milliseconds (0.5 s)
  digitalWrite(kPinLed, LOW);  // 0V turns LED OFF
  delay(500);
}`,
      },
    ],
    circuit: [
      'Pin 13 → Breadboard Row 2a',
      '330 Ω Resistor: Row 2b → Row 6b',
      'LED: Anode (long leg) in Row 6e, Cathode (short/flat leg) in GND rail',
      'Black Jumper: GND rail → Arduino Uno GND pin',
    ],
    presetId: 'ch1_blink',
    exercises: [
      { q: 'Ex 1.1: Modify the blink delay to flash twice as fast (quarter second on, quarter second off).', a: 'Change both delay(500); calls to delay(250);. Try editing it live in the Coding Studio above!' },
      { q: 'Ex 1.2: Make an asymmetric heartbeat blink: quick 100 ms flash ON, then stay OFF for 900 ms.', a: 'Set digitalWrite(kPinLed, HIGH); delay(100); digitalWrite(kPinLed, LOW); delay(900);' },
      { q: 'Ex 1.3: Why declare const int kPinLed = 13; instead of typing 13 everywhere?', a: 'const int protects the pin number from accidental modification and lets you rewire the LED to Pin 9 later by changing only ONE line at the top.' },
    ],
  },
  {
    id: 'ch2',
    num: '02',
    title: 'Making Light Patterns: Conditions, Loops & Arrays',
    pages: 'Ch 2 · pp. 21–42',
    summary: 'Control program flow using if/else decisions, understand local vs. global scope and integer division, automate repetition with while and for loops, and animate 4 LEDs with arrays.',
    objectives: [
      'Compare global scope vs. local block scope ({ })',
      'Avoid the integer division trap (5 / 2 == 2) and (= vs ==) assignment bug',
      'Iterate pins cleanly with while loops, for loops, and ++/-- counters',
      'Wire 4 breadboard LEDs on Pins 2–5 and index zero-based arrays safely',
    ],
    concepts: [
      {
        heading: '2.2–2.6 Decisions, Operators & Truthiness',
        body: `<code>if (condition) { ... } else { ... }</code> executes branches selectively. Operators include arithmetic (<code>+ - * / %</code>), comparisons (<code>== != &lt; &gt; &lt;= &gt;=</code>), and boolean logic (<code>&&</code> AND, <code>||</code> OR, <code>!</code> NOT). In C++, <strong>0 is false</strong> and <strong>any non-zero number is true</strong> — never accidentally write <code>if (x = 5)</code> when you mean <code>if (x == 5)</code>!`,
      },
      {
        heading: '2.7–2.9 Loops, 4-LED Circuit & Arrays',
        body: `Instead of repeating four <code>pinMode()</code> lines, store all LED pins in an array: <code>const int kPinLeds[4] = {2, 3, 4, 5};</code>. Array indices always start at <strong>0</strong> (so valid slots are <code>0, 1, 2, 3</code>). A <code>for (int i = 0; i &lt; 4; i++)</code> loop steps through every LED automatically.`,
      },
    ],
    tables: [
      {
        title: 'Arduino C++ Arithmetic, Comparison & Logic Quick Reference',
        headers: ['Symbol', 'Meaning', 'Example & Gotcha'],
        rows: [
          ['/ vs %', 'Quotient vs Remainder', '7 / 2 == 3 (int truncates!); 7 % 2 == 1'],
          ['= vs ==', 'Assign vs Compare Equal', 'x = 5 stores 5; if (x == 5) tests equality'],
          ['&&, ||, !', 'AND, OR, NOT', '!HIGH toggles LOW; (a > 0 && a < 10)'],
          ['i++ / i--', 'Increment / Decrement', 'Same as i = i + 1; / i = i - 1;'],
        ],
      },
    ],
    listings: [
      {
        label: 'Listing 2.3 · While loop accelerating & decelerating blink',
        src: `int delayTime = 500;
while (delayTime > 50) {
  digitalWrite(13, HIGH);
  delay(delayTime);
  digitalWrite(13, LOW);
  delay(delayTime);
  delayTime = delayTime - 50;
}`,
      },
      {
        label: 'Listing 2.6 · 4-LED Chaser Using Array & For Loop',
        src: `const int kNumLeds = 4;
const int kPinLeds[kNumLeds] = {2, 3, 4, 5};

void setup() {
  for (int i = 0; i < kNumLeds; i++) {
    pinMode(kPinLeds[i], OUTPUT);
  }
}

void loop() {
  for (int i = 0; i < kNumLeds; i++) {
    digitalWrite(kPinLeds[i], HIGH);
    delay(150);
    digitalWrite(kPinLeds[i], LOW);
  }
}`,
      },
    ],
    circuit: [
      'Pins 2, 3, 4, 5 → four separate breadboard rows',
      'Each row goes through its own 330 Ω resistor → LED Anode (+)',
      'All four LED Cathodes (−) connect to the common blue GND rail → Arduino GND',
    ],
    presetId: 'ch2_cylon',
    exercises: [
      { q: 'Ex 2.1: Write a sketch that blinks LEDs on and off from left to right, then sweeps right back to left (Cylon / Larson scanner).', a: 'Add a second descending for loop after the first: for (int i = kNumLeds - 2; i > 0; i--) { digitalWrite(kPinLeds[i], HIGH); delay(140); digitalWrite(kPinLeds[i], LOW); }' },
      { q: 'Ex 2.2: Light LEDs 1 & 3 together, then swap to LEDs 2 & 4 together.', a: 'Set kPinLeds[0] and kPinLeds[2] HIGH while [1] and [3] are LOW, delay(300), then invert both pairs.' },
    ],
  },
  {
    id: 'ch3',
    num: '03',
    title: 'Input: Pushbuttons, PWM, Pots & RGB LED',
    pages: 'Ch 3 · pp. 43–72',
    summary: 'Read physical pushbuttons reliably using internal 20 kΩ pull-up resistors, fade LEDs via PWM analogWrite(), sample dials with analogRead() & map(), use millis() instead of blocking delay(), and mix colors on an RGB LED.',
    objectives: [
      'Prevent floating inputs with pinMode(pin, INPUT_PULLUP) (pressed = LOW)',
      'Generate 500 Hz PWM signals (0–255) on tilde ~ pins and bound with constrain()',
      'Read 0–1023 analog voltages from a potentiometer on A0 and scale with map()',
      'Replace blocking delay() with millis() timers and drive a 4-pin RGB LED',
    ],
    concepts: [
      {
        heading: '3.1 Pushbuttons & Internal Pull-Up Resistors',
        body: `An unconnected input pin floats randomly from static noise! Writing <code>pinMode(pin, INPUT); digitalWrite(pin, HIGH);</code> (or <code>INPUT_PULLUP</code>) enables a built-in <strong>20 kΩ resistor</strong> to +5 V. Wire the button between the pin and <strong>GND</strong>: unpressed reads <code>HIGH</code>, pressed pulls straight to <code>LOW</code>.`,
      },
      {
        heading: '3.2 PWM Dimming, Pots, Variable Types & Non-Blocking millis()',
        body: `Digital pins cannot output true 2.5 V; instead, <code>analogWrite(pin, 0..255)</code> pulses 5 V on and off ~500 times/sec on pins <code>3, 5, 6, 9, 10, 11</code>. Meanwhile, <code>analogRead(A0)</code> measures 0–5 V as an integer <code>0..1023</code>, which <code>map(val, 0, 1023, 0, 255)</code> rescales cleanly. Using <code>millis()</code> tracks elapsed time without freezing button checks!`,
      },
      {
        heading: '3.3 Common-Cathode RGB LED Color Mixing',
        body: `A 4-leg RGB LED shares one longest ground leg (Cathode → GND) plus Red, Green, and Blue anodes (each through a 330 Ω resistor to PWM pins <code>6, 10, 11</code>). Three potentiometers on <code>A0, A1, A2</code> mix any 24-bit color.`,
      },
    ],
    tables: [
      {
        title: 'Arduino Data Types Memory & Range Table (Ch 3)',
        headers: ['Type', 'Size', 'Value Range'],
        rows: [
          ['boolean', '1 byte', 'true (1) or false (0)'],
          ['byte', '1 byte', '0 to 255 (great for PWM!)'],
          ['int', '2 bytes (Uno)', '-32,768 to 32,767'],
          ['unsigned long', '4 bytes', '0 to 4,294,967,295 (used with millis())'],
          ['float', '4 bytes', '-3.4e38 to +3.4e38 (decimals like 24.6)'],
        ],
      },
    ],
    listings: [
      {
        label: 'Listing 3.1 & 3.3 · Internal Pull-Up + PWM Brightness',
        src: `const int kPinBtn = 2;
const int kPinLed = 9;
int brightness = 128;

void setup() {
  pinMode(kPinBtn, INPUT);
  digitalWrite(kPinBtn, HIGH); // 20k internal pull-up -> LOW when pressed
  pinMode(kPinLed, OUTPUT);
}

void loop() {
  if (digitalRead(kPinBtn) == LOW) {
    brightness = constrain(brightness + 15, 0, 255);
    analogWrite(kPinLed, brightness);
    delay(100);
  }
}`,
      },
    ],
    presetId: 'ch3_pot_rgb',
    exercises: [
      { q: 'Ex 3.1: Why does pressing a button wired to GND read LOW in code?', a: 'Because the internal pull-up gently pulls the pin to +5V (HIGH) while open; closing the switch creates a zero-resistance path directly to GND (0V = LOW).' },
      { q: 'Ex 3.2: Load "Two-Button PWM Dimmer" in Coding Studio and verify that constrain() prevents wrap-around past 255.', a: 'constrain(brightness, 0, 255) clamps values at 0 and 255 so byte overflow never flickers the LED.' },
    ],
  },
  {
    id: 'ch4',
    num: '04',
    title: 'Sound & Music: Frequencies, tone() & Song Arrays',
    pages: 'Ch 4 · pp. 73–92',
    summary: 'Drive a speaker or piezo element from digital Pin 9, calculate square-wave half-periods in microseconds, use tone()/noTone() without PWM pin conflicts, and compose multi-bar songs with parallel arrays.',
    objectives: [
      'Derive square wave period: 440 Hz (Middle A) = 1 / (2 × 440) = 1136 µs half-cycle',
      'Use tone(pin, frequency, duration) & noTone(pin) cleanly',
      'Understand Timer2 interrupt disabling analogWrite() on pins 3 and 11 during tone()',
      'Store melodies cleanly using parallel notes[] and beats[] arrays with 0 for rests',
    ],
    concepts: [
      {
        heading: '4.1–4.3 Creating Sound Waves & Using tone()',
        body: `Sound is vibrating air pressure. Toggling Pin 9 HIGH for <code>1136 µs</code> and LOW for <code>1136 µs</code> via <code>delayMicroseconds()</code> makes a 440 Hz A4 square wave. Better yet, <code>tone(pin, freq, dur)</code> plays notes in the background using hardware Timer2 — though remember <strong>tone() temporarily blocks PWM analogWrite() on pins 3 and 11</strong>!`,
      },
      {
        heading: '4.4 Parallel Song Arrays & #include "pitches.h"',
        body: `Instead of writing 30 separate <code>tone()</code> calls, define note constants (<code>#define NOTE_C4 262</code>) and pair two equal-length arrays: <code>notes[]</code> (putting <code>0</code> for musical rests) and <code>beats[]</code>.`,
      },
    ],
    listings: [
      {
        label: 'Listing 4.1 & 4.4 · Manual Square Wave & Song Array',
        src: `// Listing 4.1: Manual 440 Hz wave via delayMicroseconds()
for (int i = 0; i < 220; i++) {
  digitalWrite(9, HIGH);
  delayMicroseconds(1136);
  digitalWrite(9, LOW);
  delayMicroseconds(1136);
}`,
      },
    ],
    circuit: [
      'Pin 9 → 330 Ω resistor → Speaker / Piezo (+) wire',
      'Speaker (−) wire → Arduino GND',
    ],
    presetId: 'ch4_twinkle',
    exercises: [
      { q: 'Ex 4.1: Compose "Happy Birthday" using NOTE_C4, NOTE_D4, NOTE_E4, NOTE_F4, NOTE_G4, NOTE_A4, NOTE_C5.', a: 'notes[] = {NOTE_C4, NOTE_C4, NOTE_D4, NOTE_C4, NOTE_F4, NOTE_E4, 0, NOTE_C4, NOTE_C4, NOTE_D4, NOTE_C4, NOTE_G4, NOTE_F4}; beats[] = {1,1,2,2,2,4,1, 1,1,2,2,2,4};' },
    ],
  },
  {
    id: 'ch5',
    num: '05',
    title: 'Digital Thermometer: Serial Monitor, TMP36 & 84×48 LCD',
    pages: 'Ch 5 · pp. 93–118',
    summary: 'Stream telemetry to your computer over Serial Monitor, convert TMP36 millivolt readings into °C and °F using float math, and drive the Nokia 5110 (PCD8544) 84×48 Graphical LCD safely at 3.3 V.',
    objectives: [
      'Initialize USB Serial telemetry with Serial.begin(9600) (keep Pins 0/1 free!)',
      'Apply TMP36 formula: Voltage = raw × (5.0 / 1024.0); TempC = (Voltage - 0.5) × 100.0',
      'Observe the strict 3.3 V power rule on the PCD8544 LCD VCC pin',
      'Render structured rows with lcd.begin(84, 48), lcd.setCursor(col, row), lcd.print()',
    ],
    concepts: [
      {
        heading: '5.1–5.2 Serial Debugging & TMP36 Physics',
        body: `<code>Serial.begin(9600)</code> opens USB communication over digital pins 0 (RX) and 1 (TX) — never connect circuits to pins 0/1 while using Serial! The 3-pin <strong>TMP36</strong> (flat side facing you: Left = +5 V, Middle = A5, Right = GND) outputs <code>500 mV</code> at <code>0°C</code> and climbs <code>10 mV</code> per degree Celsius.`,
      },
      {
        heading: '5.3–5.5 Nokia 5110 (PCD8544) 84×48 LCD',
        body: `<strong>CRITICAL WARNING:</strong> Wire LCD <code>VCC</code> strictly to Arduino <strong>3.3 V</strong> (never 5 V, or it burns out!). Standard signal wiring: <code>CLK → 5</code>, <code>DIN → 6</code>, <code>D/C → 7</code>, <code>RST → 8</code>, <code>CS → GND</code>, and Backlight <code>LED → +5 V</code> (or PWM pin).`,
      },
    ],
    presetId: 'ch5_thermometer_lcd',
    exercises: [
      { q: 'Ex 5.1: What temperature corresponds to an analogRead() value of 153 on a 5 V Uno?', a: 'Voltage = 153 × 5.0 / 1024 = 0.747 V. TempC = (0.747 − 0.5) × 100 = 24.7 °C (~76.5 °F).' },
    ],
  },
  {
    id: 'ch6',
    num: '06',
    title: 'Graphics on the LCD: Binary, Hex Bitmaps & Scrolling Charts',
    pages: 'Ch 6 · pp. 119–134',
    summary: 'Master binary (0b) and hexadecimal (0x) byte notation, craft column-major 8-pixel custom icons (degree symbols & thermometers), center images mathematically, and animate live scrolling data charts.',
    objectives: [
      'Convert 4-bit binary nibbles into hexadecimal digits 0–9 and A–F',
      'Encode vertical 8-pixel columns into byte arrays for lcd.drawBitmap()',
      'Center glyphs cleanly using (84 - iconWidth) / 2 column coordinates',
      'Plot live sensor streams via bit-shifted drawColumn(1 << bit) columns',
    ],
    concepts: [
      {
        heading: '6.1–6.2 Binary, Hexadecimal & Column-Major Bitmaps',
        body: `Each PCD8544 LCD text row is <strong>8 pixels tall</strong>. A bitmap stores vertical columns from top bit (LSB <code>0x01</code>) to bottom bit (MSB <code>0x80</code>) or inverted bit masks depending on row shift. Writing hex like <code>0x06, 0x09, 0x09, 0x06</code> renders a crisp tiny degree <code>°</code> circle!`,
      },
      {
        heading: '6.3 Scrolling Live Temperature Graph',
        body: `By maintaining an 84-byte history array <code>dataBitmap[]</code> (or advancing <code>xPos</code> from <code>0..83</code>) and setting <code>drawColumn(1 &lt;&lt; level)</code>, your Arduino transforms into a handheld digital oscilloscope / data chart recorder.`,
      },
    ],
    presetId: 'ch6_lcd_chart',
    exercises: [
      { q: 'Ex 6.1: Convert binary 0b10101111 into hexadecimal.', a: 'Split into two 4-bit nibbles: 1010 = 10 (A) and 1111 = 15 (F) -> 0xAF.' },
    ],
  },
  {
    id: 'ch7',
    num: '07',
    title: 'Sensors Galore: Light, Tilt, Magnetic Reed & Piezo Knock',
    pages: 'Ch 7 · pp. 135–148',
    summary: 'Build voltage dividers for analog sensors and debounce digital switches: measure ambient brightness with a Photo Cell (LDR), sense orientation with a Tilt Switch, detect magnets via Reed Switch, and build a Piezo Knock Detector.',
    objectives: [
      'Wire a Photo Cell + 10 kΩ (Brown-Black-Orange) resistor divider on A0',
      'Classify light bands (Dark, Dim, Light, Bright, Very Bright) using if / else if ladders',
      'Read ball Tilt switches (Pin 3) and magnetic Reed switches (Pin 2) with internal pull-ups',
      'Wire a 1 MΩ resistor across a Piezo disc to A5 and filter impacts above threshold with debounce',
    ],
    tables: [
      {
        title: 'Chapter 7 Sensor Wiring & Resistor Pairing',
        headers: ['Sensor', 'Type', 'Arduino Pin', 'Required Resistor & Logic'],
        rows: [
          ['Photo Cell (LDR)', 'Analog Divider', 'A0', '10 kΩ to GND; reads 0 (Dark) → 1023 (Bright)'],
          ['Ball Tilt Switch', 'Digital Switch', 'Pin 3', 'Internal 20 kΩ pull-up; LOW when upright/closed'],
          ['Magnetic Reed Switch', 'Digital Switch', 'Pin 2', 'Internal pull-up; LOW when magnet nearby'],
          ['Piezo Knock Disc', 'Analog Pulse', 'A5', '1 MΩ parallel bleed resistor; threshold > 100 + delay(20)'],
        ],
      },
    ],
    presetId: 'ch7_sensors',
    exercises: [
      { q: 'Ex 7.1: Why does the Piezo knock sensor require a 1 MΩ resistor wired in parallel across its legs?', a: 'A piezo crystal builds up high static voltage when tapped; the 1 MΩ bleed resistor safely drains charge back to 0 V between knocks without loading down short impact spikes.' },
    ],
  },
  {
    id: 'ch8',
    num: '08',
    title: 'Robotics: Servo Turret, Joystick & Automated Trigger',
    pages: 'Ch 8 · pp. 149–160',
    summary: 'Include <Servo.h> to command hobby servo shafts from 0° to 180°, read dual-axis analog Thumb Joysticks with center dead zones, drive pan-tilt brackets cleanly, and manage trigger torque with attach/detach.',
    objectives: [
      'Identify hobby servo wires: Red (+5 V), Black/Brown (GND), White/Orange (Signal)',
      'Read X/Y potentiometer axes on Thumb Joystick (300–700 neutral dead zone)',
      'Constrain pan and tilt angles strictly between 0° and 180°',
      'Use fireServo.attach() -> fire -> delay -> detach() to save battery current',
    ],
    concepts: [
      {
        heading: '8.1–8.4 Servos, Thumb Joystick Dead Zones & Trigger Logic',
        body: `Unlike spinning DC motors, a <strong>hobby servo</strong> uses internal closed-loop feedback to hold any angle from <code>0°</code> to <code>180°</code> sent via <code>myServo.write(angle)</code>. Analog thumb joysticks rarely rest at exact <code>512</code>, so ignore slight spring drift inside a <strong>300–700 dead zone</strong> before panning/tilting.`,
      },
    ],
    presetId: 'ch8_servo_aim',
    exercises: [
      { q: 'Ex 8.1: Why call triggerServo.detach() right after firing?', a: 'Detaching stops PWM control pulses when idle so the trigger servo does not hum, jitter, or waste battery holding torque.' },
    ],
  },
  {
    id: 'ch9',
    num: '09',
    title: 'Ch 9 & 10 · 14 Build Projects & Next Steps',
    pages: 'Ch 9–10 · pp. 161–168',
    summary: 'Combine LEDs, buttons, sensors, speakers, LCD graphics, and servos into 14 complete capstone builds, then scale up with external shields, hardware interrupts, and Arduino community libraries.',
    objectives: [
      'Architect multi-module Arduino builds combining inputs, processing, and outputs',
      'Design state machines for timers, alarms, data loggers, and games',
      'Explore I2C, SPI, motor driver shields, and interrupt-driven timing',
    ],
    concepts: [
      {
        heading: 'Chapter 9 · 14 Capstone Project Blueprints',
        body: `<ol class="learn-ol">
          <li><strong>Precision Stopwatch:</strong> Start/Stop button on Pin 2 + Lap LCD display using <code>millis()</code>.</li>
          <li><strong>Kitchen Countdown Timer:</strong> Pot sets minutes, RGB pulses green→red, piezo plays chime.</li>
          <li><strong>Light-Activated Morning Alarm:</strong> Photo Cell wakes buzzer melody at sunrise.</li>
          <li><strong>Analog Servo Dial Thermometer:</strong> TMP36 maps 0–40 °C directly onto a 0–180° servo pointer!</li>
          <li><strong>Secret Knock Detector & Repeater:</strong> Record millisecond intervals between A5 knocks and echo them back.</li>
          <li><strong>24-Hour Temperature Logger:</strong> Sample TMP36 every 15 min onto scrolling PCD8544 plot.</li>
          <li><strong>Morse Code Trainer:</strong> Button dots/dashes decoded on Serial & echoed by Pin 9 buzzer.</li>
          <li><strong>Traffic Intersection Controller:</strong> Timed Red-Yellow-Green loops + pedestrian crosswalk button.</li>
          <li><strong>Digital Metronome:</strong> Pot sets 40–200 BPM; Pin 13 flashes & piezo clicks beat 1 accent.</li>
          <li><strong>Ambient RGB Mood Lamp:</strong> Automatic dark-room night light fading slowly through HSV colors.</li>
        </ol>`,
      },
    ],
    presetId: 'ch8_servo_aim',
    exercises: [
      { q: 'Try building Project #4 (Servo Dial Thermometer) in Coding Studio right now!', a: 'Attach Servo on Pin 9, read analogRead(A5), convert voltage to TempC, and call aimServo.write(map(tempC, 0, 50, 0, 180));.' },
    ],
  },
  {
    id: 'ref',
    num: 'A–C',
    title: 'Appendices A, B & C · Arduino C++ Reference, Parts BOM & Solutions',
    pages: 'Appendices · pp. 169–170+',
    summary: 'Complete desk reference covering every C++ structure, operator, Arduino standard API call, PCD8544 / Servo method, full chapter-by-chapter parts inventory, and exercise verification answers.',
    objectives: [
      'Look up any Digital I/O, Analog I/O, Time, Math, Random, Bits, Serial, or LCD call fast',
      'Verify kit parts needed before starting each chapter on a breadboard',
      'Check tricky C++ syntax rules and solved exercises across Chapters 1–8',
    ],
    tables: [
      {
        title: 'Appendix A · Essential Arduino C++ API Reference',
        headers: ['Category', 'Functions / Syntax', 'Key Notes'],
        rows: [
          ['Digital I/O', 'pinMode(pin, mode) · digitalWrite(pin, val) · digitalRead(pin)', 'Modes: INPUT, OUTPUT, INPUT_PULLUP'],
          ['Analog I/O', 'analogRead(pin) · analogWrite(pin, 0..255)', 'analogRead returns 0..1023 on A0..A5; PWM on ~ pins'],
          ['Time', 'millis() · micros() · delay(ms) · delayMicroseconds(us)', 'Use unsigned long for millis() timers'],
          ['Math & Scaling', 'map(x, a, b, c, d) · constrain(x, lo, hi) · min/max · abs()', 'map uses integer math (truncates fractions)'],
          ['Sound & Serial', 'tone(pin, hz, ms) · noTone(pin) · Serial.begin(9600) · Serial.println()', 'Avoid pins 0/1 with Serial; pins 3/11 with tone()'],
          ['LCD & Servo', 'lcd.begin(84,48) · lcd.setCursor(x,y) · lcd.drawBitmap() · servo.attach/write', 'Nokia 5110 VCC = 3.3 V ONLY! Servo 0..180°'],
        ],
      },
      {
        title: 'Appendix B · Kit Parts Bill of Materials',
        headers: ['Chapters', 'Parts Required'],
        rows: [
          ['Ch 1–2', 'Arduino Uno, USB A-B Cable, Breadboard, Jumper wires, 4× LEDs, 4× 330 Ω resistors'],
          ['Ch 3', '2× Tactile pushbuttons, 3× 10 kΩ Potentiometers, 1× Common-Cathode RGB LED'],
          ['Ch 4', '1× 8 Ω Speaker or Piezo buzzer (+ 330 Ω resistor)'],
          ['Ch 5–6', '1× TMP36 Temperature sensor, 1× Nokia 5110 (PCD8544) 84×48 LCD'],
          ['Ch 7', '1× Photo Cell (LDR) + 10 kΩ resistor, Tilt switch, Reed switch + magnet, Piezo + 1 MΩ'],
          ['Ch 8', '2× Standard Servos, 1× Analog Thumb Joystick + Pan-Tilt bracket'],
        ],
      },
    ],
    presetId: 'ch5_thermometer_lcd',
    exercises: [
      { q: 'Appendix C Quick Check: What happens if you run analogWrite(pin, 300) without constrain()?', a: 'Because analogWrite masks values modulo 256 (300 & 0xFF = 44), your LED suddenly drops from full brightness back down to dim!' },
    ],
  },
];

function drawLcdCanvas(canvas, lcd) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const scale = 2;
  const W = 84 * scale, H = 48 * scale;
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  // Classic Nokia 5110 greenish-silver LCD background
  ctx.fillStyle = lcd.ready ? '#9eb88c' : '#8da380';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(12, 24, 14, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);

  if (!lcd.ready) {
    ctx.fillStyle = 'rgba(18, 32, 20, 0.55)';
    ctx.font = 'bold 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PCD8544 84x48 IDLE', W / 2, H / 2 - 4);
    ctx.font = '9px ui-monospace, monospace';
    ctx.fillText('Run Ch 5 or Ch 6 sketch', W / 2, H / 2 + 10);
    return;
  }

  // Draw 1-bit pixel matrix (for bitmaps & charts)
  ctx.fillStyle = '#18261a';
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 84; x++) {
      if (lcd.pixels[y * 84 + x]) {
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
  }

  // Draw character text rows
  ctx.fillStyle = '#142216';
  ctx.font = 'bold 12px ui-monospace, Consolas, monospace';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  for (let r = 0; r < 6; r++) {
    const line = (lcd.grid[r] || '').trimEnd();
    if (line) ctx.fillText(line, 4, 2 + r * 15.5);
  }
}

export function initLearnArduino(rootEl, { onOpenWorkbench } = {}) {
  if (!rootEl) return { setPaused() {}, dispose() {} };

  let activeChapterId = 'overview';
  let activePresetId = 'ch1_blink';
  let runner = null;
  let running = false;
  let soundOn = false;
  let ac = null, osc = null, gain = null;
  let rafId = 0, lastNow = 0, uiTimer = 0;
  let paused = false, disposed = false;

  // Hardware input state preserved across reruns
  const hwIn = {
    btnA: false,
    btnB: false,
    pot0: 512,
    pot1: 280,
    pot2: 740,
    sensorA5: 153,
  };

  rootEl.innerHTML = `
  <div class="learn-shell">
    <header class="sec-head learn-head">
      <div>
        <p class="kicker"><span class="kicker__n">Curriculum</span>Introduction to Arduino: A Piece of Cake!</p>
        <h2>Complete Arduino Book &amp; Live Coding Studio</h2>
        <p class="lead">Study every chapter from Alan G. Smith’s book alongside a live Arduino C++ sketch runner with virtual LEDs, buttons, pots, RGB mixer, buzzer, servo dial, Nokia 84×48 LCD, and Serial Monitor.</p>
      </div>
      <div class="learn-head-actions">
        <button type="button" class="btn btn--sm btn--accent" data-learn="open-workbench">Try Hardware in 3D Workbench</button>
      </div>
    </header>

    <div class="learn-layout">
      <aside class="learn-toc" aria-label="Book Chapters">
        <p class="learn-toc__title">Chapters &amp; Appendices</p>
        <div class="learn-toc__list" id="learn-toc-list"></div>
      </aside>

      <div class="learn-main">
        <article class="learn-reader" id="learn-reader"></article>

        <section class="learn-studio" id="learn-studio" aria-label="Arduino C++ Coding Studio">
          <div class="studio-bar">
            <div class="studio-bar__left">
              <span class="kicker">Arduino C++ Studio</span>
              <select class="studio-select" id="studio-preset" aria-label="Choose book sketch"></select>
            </div>
            <div class="studio-bar__right">
              <button type="button" class="btn btn--sm btn--ghost" id="studio-verify">Verify</button>
              <button type="button" class="btn btn--sm btn--accent" id="studio-run">Run Sketch</button>
              <button type="button" class="btn btn--sm btn--ghost" id="studio-reset">Reset</button>
              <button type="button" class="btn btn--sm btn--ghost" id="studio-sound" aria-pressed="false">Tone Audio: Off</button>
              <button type="button" class="btn btn--sm btn--ghost" id="studio-ask-ai">Ask Study AI</button>
            </div>
          </div>

          <div class="studio-status" id="studio-status">Ready — edit any sketch below or press Run Sketch.</div>

          <div class="studio-grid">
            <div class="studio-editor-wrap">
              <div class="studio-gutter" id="studio-gutter" aria-hidden="true"></div>
              <textarea class="studio-code" id="studio-code" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Arduino C++ code editor"></textarea>
            </div>

            <div class="studio-hw">
              <div class="hw-card">
                <div class="hw-card__h">Virtual Breadboard LEDs &amp; RGB</div>
                <div class="hw-leds" id="hw-leds">
                  <div class="hw-led" data-pin="13"><i class="bulb"></i><span>L · D13</span></div>
                  <div class="hw-led" data-pin="2"><i class="bulb"></i><span>D2</span></div>
                  <div class="hw-led" data-pin="3"><i class="bulb"></i><span>D3</span></div>
                  <div class="hw-led" data-pin="4"><i class="bulb"></i><span>D4</span></div>
                  <div class="hw-led" data-pin="5"><i class="bulb"></i><span>D5</span></div>
                  <div class="hw-led" data-pin="9"><i class="bulb"></i><span>~D9</span></div>
                  <div class="hw-rgb" id="hw-rgb"><i class="rgb-bulb"></i><span>RGB (6,10,11)</span></div>
                </div>
              </div>

              <div class="hw-card">
                <div class="hw-card__h">Interactive Inputs &amp; Sensors</div>
                <div class="hw-inputs">
                  <div class="hw-btns">
                    <button type="button" class="btn btn--sm hw-push" id="hw-btna">Hold Btn A (D2)</button>
                    <button type="button" class="btn btn--sm hw-push" id="hw-btnb">Hold Btn B (D3)</button>
                    <button type="button" class="btn btn--sm btn--ghost" id="hw-knock">Tap Knock (A5)</button>
                  </div>
                  <label class="hw-slider"><span>Potentiometer A0 <em id="val-pot0">512</em></span><input type="range" id="in-pot0" min="0" max="1023" value="512"></label>
                  <label class="hw-slider"><span>Pot A1 (RGB G) <em id="val-pot1">280</em></span><input type="range" id="in-pot1" min="0" max="1023" value="280"></label>
                  <label class="hw-slider"><span>Pot A2 (RGB B) <em id="val-pot2">740</em></span><input type="range" id="in-pot2" min="0" max="1023" value="740"></label>
                  <label class="hw-slider"><span>TMP36 Temp / A5 <em id="val-a5">24.7 °C (153)</em></span><input type="range" id="in-a5" min="100" max="320" value="153"></label>
                </div>
              </div>

              <div class="hw-row2">
                <div class="hw-card">
                  <div class="hw-card__h">Nokia 84×48 LCD</div>
                  <canvas class="hw-lcd" id="hw-lcd" width="168" height="96"></canvas>
                </div>
                <div class="hw-card">
                  <div class="hw-card__h">Servo (D9) &amp; Piezo</div>
                  <div class="hw-actuators">
                    <div class="hw-servo">
                      <div class="servo-dial"><i class="servo-arm" id="hw-servo-arm"></i></div>
                      <span id="hw-servo-deg">Angle: 90°</span>
                    </div>
                    <div class="hw-tone" id="hw-tone">Speaker: Quiet</div>
                  </div>
                </div>
              </div>

              <div class="hw-card">
                <div class="hw-card__h">
                  <span>Serial Monitor (9600 baud)</span>
                  <button type="button" class="hw-clear-serial" id="hw-clear-serial">Clear</button>
                </div>
                <div class="hw-serial" id="hw-serial"><span class="hw-serial__muted">Run a sketch using Serial.println() to inspect live output...</span></div>
              </div>
            </div>
          </div>
        </section>

        <section class="ai-tutor" id="learn-ai-tutor" aria-label="Arduino Study AI Assistant">
          <div class="ai-tutor__head">
            <div>
              <p class="kicker"><span class="kicker__n">Study AI</span>Offline Arduino Mentor</p>
              <h3>Arduino Code Debugger, Concept Tutor &amp; Chapter Quizzer</h3>
            </div>
            <div class="ai-tutor__quick">
              <button type="button" class="btn btn--sm btn--accent" id="ai-btn-debug">Debug My Code</button>
              <button type="button" class="btn btn--sm btn--ghost" id="ai-btn-explain">Explain Sketch</button>
              <button type="button" class="btn btn--sm btn--ghost" id="ai-btn-quiz">Quiz Chapter</button>
              <button type="button" class="btn btn--sm btn--ghost" id="ai-btn-pins">PWM &amp; Pins</button>
            </div>
          </div>

          <form class="ai-tutor__form" id="ai-tutor-form">
            <input type="search" id="ai-tutor-input" class="ai-tutor__input" placeholder="Ask about analogWrite PWM, INPUT_PULLUP, millis(), 330Ω LEDs, Servo, Nokia LCD, or your code..." autocomplete="off">
            <button type="submit" class="btn btn--sm btn--accent">Ask AI</button>
          </form>

          <div class="ai-tutor__body" id="ai-tutor-output">
            <p class="ai-tutor__lead">Tap <b>Debug My Code</b> to inspect pins and C++ mistakes live, ask any electronics question, or test yourself on the active chapter.</p>
          </div>
        </section>
      </div>
    </div>
  </div>`;

  const $ = (s) => rootEl.querySelector(s);
  const el = {
    toc: $('#learn-toc-list'),
    reader: $('#learn-reader'),
    preset: $('#studio-preset'),
    code: $('#studio-code'),
    gutter: $('#studio-gutter'),
    verify: $('#studio-verify'),
    run: $('#studio-run'),
    reset: $('#studio-reset'),
    sound: $('#studio-sound'),
    askAiBtn: $('#studio-ask-ai'),
    status: $('#studio-status'),
    lcd: $('#hw-lcd'),
    serial: $('#hw-serial'),
    clearSerial: $('#hw-clear-serial'),
    servoArm: $('#hw-servo-arm'),
    servoDeg: $('#hw-servo-deg'),
    tone: $('#hw-tone'),
    rgb: $('#hw-rgb .rgb-bulb'),
    aiRoot: $('#learn-ai-tutor'),
    aiForm: $('#ai-tutor-form'),
    aiInput: $('#ai-tutor-input'),
    aiOut: $('#ai-tutor-output'),
  };

  function updateGutter() {
    const lines = (el.code.value || '').split('\n').length;
    el.gutter.innerHTML = Array.from({ length: Math.max(1, lines) }, (_, i) => `<span>${i + 1}</span>`).join('');
  }

  function setStatus(msg, tone = 'info') {
    el.status.textContent = msg;
    el.status.className = `studio-status is-${tone}`;
  }

  function stopAudio() {
    if (gain && ac) {
      try { gain.gain.setTargetAtTime(0, ac.currentTime, 0.01); } catch {}
    }
  }

  function updateToneAudio(freq) {
    if (!soundOn || !running || !freq || paused || disposed) { stopAudio(); return; }
    try {
      ac ||= new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      if (!osc) {
        osc = ac.createOscillator();
        gain = ac.createGain();
        osc.type = 'square';
        gain.gain.value = 0;
        osc.connect(gain).connect(ac.destination);
        osc.start();
      }
      osc.frequency.setTargetAtTime(freq, ac.currentTime, 0.005);
      gain.gain.setTargetAtTime(0.03, ac.currentTime, 0.01);
    } catch {}
  }

  function syncHwInputsToRunner() {
    if (!runner) return;
    runner.digitalIn[2] = hwIn.btnA ? 0 : 1;
    runner.digitalIn[3] = hwIn.btnB ? 0 : 1;
    runner.analogIn[0] = hwIn.pot0;
    runner.analogIn[1] = hwIn.pot1;
    runner.analogIn[2] = hwIn.pot2;
    runner.analogIn[5] = hwIn.sensorA5;
  }

  function renderHardwareUI() {
    const r = runner;
    const pwmPins = [13, 2, 3, 4, 5, 9];
    for (const p of pwmPins) {
      const node = rootEl.querySelector(`.hw-led[data-pin="${p}"] .bulb`);
      if (!node) continue;
      const lvl = r ? (r.pwmOut[p] / 255) : 0;
      node.style.opacity = String(0.18 + lvl * 0.82);
      node.classList.toggle('is-lit', lvl > 0.05);
      node.style.boxShadow = lvl > 0.05 ? `0 0 ${Math.round(8 + lvl * 14)}px rgba(255, 107, 26, ${0.4 + lvl * 0.55})` : 'none';
    }
    if (el.rgb) {
      const rr = r ? r.pwmOut[6] : 0;
      const gg = r ? r.pwmOut[10] : 0;
      const bb = r ? r.pwmOut[11] : 0;
      const lit = rr + gg + bb > 10;
      el.rgb.style.background = lit ? `rgb(${rr},${gg},${bb})` : '';
      el.rgb.style.boxShadow = lit ? `0 0 14px rgba(${rr},${gg},${bb},0.75)` : 'none';
    }
    if (el.servoArm && el.servoDeg) {
      const deg = r && r.servoPins.size ? [...r.servoPins.values()][0] : 90;
      el.servoArm.style.transform = `rotate(${deg - 90}deg)`;
      el.servoDeg.textContent = `Angle: ${deg}°`;
    }
    if (el.tone) {
      const hz = r && running ? r.toneState.freq : 0;
      el.tone.textContent = hz > 0 ? `Speaker: ${hz} Hz square wave` : 'Speaker: Quiet';
      el.tone.classList.toggle('is-active', hz > 0);
      updateToneAudio(hz);
    }
    drawLcdCanvas(el.lcd, r ? r.lcd : { ready: false, pixels: new Uint8Array(84 * 48), grid: [] });

    if (r && r.serial.length) {
      el.serial.innerHTML = r.serial.map((l) => `<div><i>${l.t.toFixed(1)}s</i><span>${esc(l.text)}</span></div>`).join('');
      el.serial.scrollTop = el.serial.scrollHeight;
    }
  }

  function stopSketch() {
    running = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    stopAudio();
    el.run.textContent = 'Run Sketch';
    el.run.classList.remove('is-stop');
    setStatus('Stopped.', 'info');
    renderHardwareUI();
  }

  function runSketch() {
    stopSketch();
    const sim = new ArduinoRunner(el.code.value);
    if (sim.error) {
      setStatus(`Syntax / Parse Error — ${sim.error}`, 'err');
      return;
    }
    runner = sim;
    syncHwInputsToRunner();
    if (!runner.start()) {
      setStatus(`Runtime Error — ${runner.error}`, 'err');
      return;
    }
    running = true;
    el.run.textContent = 'Stop Sketch';
    el.run.classList.add('is-stop');
    setStatus('Running live Arduino simulation...', 'ok');
    el.serial.innerHTML = '';
    lastNow = performance.now();

    const stepFrame = (now) => {
      if (!running || disposed) return;
      if (paused) { rafId = requestAnimationFrame(stepFrame); lastNow = now; return; }
      const dt = Math.min(60, Math.max(0, now - lastNow));
      lastNow = now;
      syncHwInputsToRunner();
      runner.tick(dt);
      if (runner.error) {
        setStatus(`Runtime Error — ${runner.error}`, 'err');
        stopSketch();
        return;
      }
      renderHardwareUI();
      rafId = requestAnimationFrame(stepFrame);
    };
    rafId = requestAnimationFrame(stepFrame);
  }

  function renderPresets() {
    el.preset.innerHTML = STUDIO_PRESETS.map((p) => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('');
    el.preset.value = activePresetId;
  }

  function loadPreset(id, { autoRun = false } = {}) {
    const p = STUDIO_PRESETS.find((x) => x.id === id) || STUDIO_PRESETS[0];
    if (!p) return;
    activePresetId = p.id;
    el.preset.value = p.id;
    el.code.value = p.src;
    updateGutter();
    if (autoRun) runSketch();
    else {
      stopSketch();
      setStatus(`Loaded "${p.title}" — press Run Sketch to execute.`, 'info');
    }
  }

  function renderToc() {
    el.toc.innerHTML = COURSE_CHAPTERS.map((c) => `
      <button type="button" class="toc-btn${c.id === activeChapterId ? ' is-active' : ''}" data-chapter="${esc(c.id)}">
        <span class="toc-btn__num">${esc(c.num)}</span>
        <span class="toc-btn__meta">
          <b>${esc(c.title)}</b>
          <small>${esc(c.pages)}</small>
        </span>
      </button>`).join('');
  }

  function renderChapter() {
    const c = COURSE_CHAPTERS.find((x) => x.id === activeChapterId) || COURSE_CHAPTERS[0];
    const idx = COURSE_CHAPTERS.indexOf(c);
    const prev = idx > 0 ? COURSE_CHAPTERS[idx - 1] : null;
    const next = idx < COURSE_CHAPTERS.length - 1 ? COURSE_CHAPTERS[idx + 1] : null;

    el.reader.innerHTML = `
      <div class="reader-top">
        <div>
          <p class="kicker"><span class="kicker__n">${esc(c.num)}</span>${esc(c.pages)}</p>
          <h3>${esc(c.title)}</h3>
        </div>
        ${c.presetId ? `<button type="button" class="btn btn--sm btn--accent" data-run-preset="${esc(c.presetId)}">Run Chapter Sketch in Studio ↓</button>` : ''}
      </div>
      <p class="reader-summary">${esc(c.summary)}</p>

      <div class="reader-box">
        <h4>What You Will Master</h4>
        <ul class="reader-list">${c.objectives.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
      </div>

      ${(c.concepts || []).map((k) => `
        <div class="reader-concept">
          <h4>${esc(k.heading)}</h4>
          <p>${k.body}</p>
        </div>`).join('')}

      ${(c.circuit || []).length ? `
        <div class="reader-box reader-wiring">
          <h4>Breadboard Wiring Checklist</h4>
          <ol class="reader-list">${c.circuit.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
        </div>` : ''}

      ${(c.tables || []).map((tb) => `
        <div class="reader-table-wrap">
          <h4>${esc(tb.title)}</h4>
          <table class="reader-table">
            <thead><tr>${tb.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
            <tbody>${tb.rows.map((r) => `<tr>${r.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
          </table>
        </div>`).join('')}

      ${(c.listings || []).map((ls, li) => `
        <div class="reader-code-block">
          <div class="reader-code-bar">
            <span>${esc(ls.label)}</span>
            <button type="button" class="btn btn--sm btn--ghost" data-load-code="${li}">Load into Code Studio</button>
          </div>
          <pre><code>${esc(ls.src)}</code></pre>
        </div>`).join('')}

      ${(c.exercises || []).length ? `
        <div class="reader-exercises">
          <h4>Exercises &amp; Appendix C Solutions</h4>
          ${c.exercises.map((ex, ei) => `
            <details class="ex-item">
              <summary>${esc(ex.q)}</summary>
              <p>${esc(ex.a)}</p>
            </details>`).join('')}
        </div>` : ''}

      <div class="reader-pager">
        ${prev ? `<button type="button" class="btn btn--sm btn--ghost" data-chapter="${esc(prev.id)}">← ${esc(prev.num)} · ${esc(prev.title)}</button>` : '<span></span>'}
        ${next ? `<button type="button" class="btn btn--sm btn--accent" data-chapter="${esc(next.id)}">Next: ${esc(next.num)} · ${esc(next.title)} →</button>` : '<span></span>'}
      </div>`;
  }

  // Event bindings
  rootEl.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    const chBtn = t.closest('[data-chapter]');
    if (chBtn) {
      activeChapterId = chBtn.dataset.chapter;
      renderToc();
      renderChapter();
      const ch = COURSE_CHAPTERS.find((x) => x.id === activeChapterId);
      if (ch && ch.presetId) loadPreset(ch.presetId);
      el.reader.scrollTop = 0;
      return;
    }
    const runPre = t.closest('[data-run-preset]');
    if (runPre) {
      loadPreset(runPre.dataset.runPreset, { autoRun: true });
      $('#learn-studio').scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const loadLs = t.closest('[data-load-code]');
    if (loadLs) {
      const ch = COURSE_CHAPTERS.find((x) => x.id === activeChapterId);
      const ls = ch && ch.listings && ch.listings[Number(loadLs.dataset.loadCode)];
      if (ls) {
        stopSketch();
        el.code.value = ls.src;
        updateGutter();
        setStatus(`Loaded "${ls.label}" into editor — ensure void setup() & void loop() exist to run.`, 'info');
        $('#learn-studio').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }
    if (t.closest('[data-learn="open-workbench"]')) {
      onOpenWorkbench?.();
    }
  });

  el.preset.addEventListener('change', () => loadPreset(el.preset.value));
  el.code.addEventListener('input', updateGutter);
  el.code.addEventListener('scroll', () => { el.gutter.scrollTop = el.code.scrollTop; });
  el.verify.addEventListener('click', () => {
    const v = validateSketchSyntax(el.code.value);
    if (v.ok) setStatus('Verify succeeded — syntax, braces, setup() & loop() look good!', 'ok');
    else setStatus(`Compile Check Failed — ${v.error}`, 'err');
  });
  el.run.addEventListener('click', () => (running ? stopSketch() : runSketch()));
  el.reset.addEventListener('click', () => loadPreset(activePresetId));
  el.sound.addEventListener('click', () => {
    soundOn = !soundOn;
    el.sound.setAttribute('aria-pressed', String(soundOn));
    el.sound.textContent = soundOn ? 'Tone Audio: On' : 'Tone Audio: Off';
    if (!soundOn) stopAudio();
  });
  el.clearSerial.addEventListener('click', () => {
    if (runner) runner.serial = [];
    el.serial.innerHTML = '<span class="hw-serial__muted">Serial Monitor cleared.</span>';
  });

  const btnA = $('#hw-btna'), btnB = $('#hw-btnb'), btnKnock = $('#hw-knock');
  const bindHold = (btn, key) => {
    btn.addEventListener('pointerdown', () => { hwIn[key] = true; btn.classList.add('is-down'); syncHwInputsToRunner(); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) {
      btn.addEventListener(ev, () => { hwIn[key] = false; btn.classList.remove('is-down'); syncHwInputsToRunner(); });
    }
  };
  bindHold(btnA, 'btnA');
  bindHold(btnB, 'btnB');
  btnKnock.addEventListener('click', () => {
    hwIn.sensorA5 = 920;
    syncHwInputsToRunner();
    $('#val-a5').textContent = 'KNOCK! (920)';
    clearTimeout(uiTimer);
    uiTimer = setTimeout(() => {
      if (disposed) return;
      const sl = $('#in-a5');
      hwIn.sensorA5 = Number(sl.value || 153);
      syncHwInputsToRunner();
      const cTemp = (((hwIn.sensorA5 * 5) / 1024) - 0.5) * 100;
      $('#val-a5').textContent = `${cTemp.toFixed(1)} °C (${hwIn.sensorA5})`;
    }, 320);
  });

  const bindRange = (id, key, labelId, fmt) => {
    const sl = $(id), lbl = $(labelId);
    sl.addEventListener('input', () => {
      hwIn[key] = Number(sl.value);
      lbl.textContent = fmt ? fmt(hwIn[key]) : String(hwIn[key]);
      syncHwInputsToRunner();
    });
  };
  bindRange('#in-pot0', 'pot0', '#val-pot0');
  bindRange('#in-pot1', 'pot1', '#val-pot1');
  bindRange('#in-pot2', 'pot2', '#val-pot2');
  bindRange('#in-a5', 'sensorA5', '#val-a5', (v) => `${((((v * 5) / 1024) - 0.5) * 100).toFixed(1)} °C (${v})`);

  let quizIdx = -1;
  let lastAiSnippet = '';

  function renderSketchAnalysis(mode = 'debug') {
    const rep = analyzeArduinoSketch(el.code.value);
    const findingsHtml = rep.findings.length
      ? rep.findings
          .map(
            (f) => `
        <div class="ai-finding is-${esc(f.severity)}">
          <b>${esc(f.title)}</b>
          <p>${esc(f.detail)}</p>
        </div>`
          )
          .join('')
      : `<div class="ai-finding is-ok"><b>All Checks Passed!</b><p>Your braces, pinModes, analog/Serial setup, and Uno pin allocations look solid.</p></div>`;

    const summaryHtml = `
      <div class="ai-summary">
        <b>What Your Current Sketch Does</b>
        <ul>${rep.summaryLines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
      </div>`;

    el.aiOut.innerHTML = mode === 'explain' ? summaryHtml + findingsHtml : findingsHtml + summaryHtml;
  }

  function renderQuizQuestion() {
    const ch = COURSE_CHAPTERS.find((x) => x.id === activeChapterId) || COURSE_CHAPTERS[0];
    const q = buildChapterQuizQuestion(ch.id, quizIdx);
    quizIdx = q.index;
    el.aiOut.innerHTML = `
      <div class="ai-quiz" data-correct="${q.correct}">
        <p class="ai-quiz__tag">Quick Check · ${esc(ch.num)}</p>
        <h4>${esc(q.q)}</h4>
        <div class="ai-quiz__opts">
          ${q.options
            .map(
              (opt, idx) =>
                `<button type="button" class="btn btn--sm btn--ghost ai-quiz__opt" data-quiz-opt="${idx}">${esc(opt)}</button>`
            )
            .join('')}
        </div>
        <p class="ai-quiz__why" id="ai-quiz-why" hidden>${esc(q.why)}</p>
      </div>`;
  }

  async function askAiQuestion(questionText) {
    const q = String(questionText || '').trim();
    if (!q) return;
    const ch = COURSE_CHAPTERS.find((x) => x.id === activeChapterId) || COURSE_CHAPTERS[0];
    const res = await answerArduinoQuestion(q, {
      activeChapter: ch,
      code: el.code.value,
      chapters: COURSE_CHAPTERS,
      presets: STUDIO_PRESETS,
    });
    lastAiSnippet = res.snippet || '';
    const bulletsHtml = (res.bullets && res.bullets.length)
      ? `<ul class="ai-bullets">${res.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`
      : '';
    const bookCiteHtml = res.bookCitation
      ? `<p class="ai-cite">${esc(res.bookCitation)}</p>`
      : '';
    const codeHtml = res.snippet
      ? `<div class="ai-code-card">
          <div class="ai-code-bar">
            <span>${esc(res.snippetTitle || 'Suggested Example')}</span>
            <button type="button" class="btn btn--sm btn--accent" data-ai-apply="1">Load into Studio</button>
          </div>
          <pre><code>${esc(res.snippet)}</code></pre>
        </div>`
      : '';
    const actionRow = (res.chapterId || res.presetId)
      ? `<div class="ai-actions">
          ${res.chapterId ? `<button type="button" class="btn btn--sm btn--ghost" data-chapter="${esc(res.chapterId)}">Open Related Chapter</button>` : ''}
          ${res.presetId ? `<button type="button" class="btn btn--sm btn--accent" data-run-preset="${esc(res.presetId)}">Run Chapter Sketch</button>` : ''}
        </div>`
      : '';

    el.aiOut.innerHTML = `
      <div class="ai-answer">
        <h4>${esc(res.heading)}</h4>
        <p>${esc(res.answer).replace(/\n/g, '<br>')}</p>
        ${bulletsHtml}
        ${bookCiteHtml}
        ${codeHtml}
        ${actionRow}
      </div>`;
  }

  el.askAiBtn.addEventListener('click', () => {
    renderSketchAnalysis('debug');
    el.aiRoot.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  $('#ai-btn-debug').addEventListener('click', () => renderSketchAnalysis('debug'));
  $('#ai-btn-explain').addEventListener('click', () => renderSketchAnalysis('explain'));
  $('#ai-btn-quiz').addEventListener('click', () => renderQuizQuestion());
  $('#ai-btn-pins').addEventListener('click', () => askAiQuestion('Which Uno pins support analogWrite PWM, Serial RX/TX, tone, and Servo timer rules?'));
  el.aiForm.addEventListener('submit', (e) => {
    e.preventDefault();
    askAiQuestion(el.aiInput.value);
  });
  el.aiOut.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    if (t.closest('[data-ai-apply]') && lastAiSnippet) {
      stopSketch();
      el.code.value = lastAiSnippet;
      updateGutter();
      setStatus('Loaded Study AI example into Coding Studio — press Run Sketch.', 'info');
      return;
    }
    const optBtn = t.closest('[data-quiz-opt]');
    if (optBtn) {
      const wrap = optBtn.closest('.ai-quiz');
      const correctIdx = Number(wrap?.dataset.correct ?? -1);
      const picked = Number(optBtn.dataset.quizOpt ?? -2);
      wrap?.querySelectorAll('.ai-quiz__opt').forEach((b, i) => {
        b.classList.remove('is-right', 'is-wrong');
        if (i === correctIdx) b.classList.add('is-right');
        else if (i === picked && picked !== correctIdx) b.classList.add('is-wrong');
      });
      const whyEl = wrap?.querySelector('#ai-quiz-why');
      if (whyEl) whyEl.hidden = false;
    }
  });

  renderToc();
  renderChapter();
  renderPresets();
  loadPreset('ch1_blink');
  renderHardwareUI();

  return {
    setPaused(v) {
      paused = !!v;
      if (paused) stopAudio();
    },
    dispose() {
      disposed = true;
      stopSketch();
      clearTimeout(uiTimer);
      try { ac?.close?.(); } catch {}
    },
  };
}
