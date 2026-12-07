// 100% Offline Arduino Study AI Tutor & Sketch Analyzer (< 2 MB memory, zero network).
// Helps students inspect sketches for bugs, understand pins/timers, answer C++ questions,
// quiz on chapters from Alan G. Smith's book, and search imported electronics textbooks.

import { validateSketchSyntax } from './arduinoSim.js';
import { BOARDS } from './boards/index.js';
import { dbAll } from '../db/studyDb.ts';

const UNO_PWM_PINS = new Set([3, 5, 6, 9, 10, 11]);

const CONCEPT_KB = [
  {
    id: 'pwm',
    title: 'PWM (analogWrite) & Duty Cycle',
    keywords: ['pwm', 'analogwrite', 'fade', 'brightness', 'duty', 'tilde', '~', 'dim', 'rgb'],
    answer:
      'PWM (Pulse Width Modulation) switches a pin HIGH and LOW hundreds of times per second to fake an analog voltage. On Arduino Uno & Nano, only pins marked with ~ (3, 5, 6, 9, 10, 11) support analogWrite(pin, value) where 0 = 0% ON (off) and 255 = 100% ON (full 5 V). Calling analogWrite on other pins like D2, D4, D7, D8, D12, or D13 snaps sharply between LOW (<128) and HIGH (>=128).',
    snippetTitle: 'Smooth PWM LED Fade (~Pin 9)',
    snippet: `const int ledPin = 9; // Must be a ~ PWM pin\nvoid setup() { pinMode(ledPin, OUTPUT); }\nvoid loop() {\n  for (int b = 0; b <= 255; b += 5) { analogWrite(ledPin, b); delay(20); }\n  for (int b = 255; b >= 0; b -= 5) { analogWrite(ledPin, b); delay(20); }\n}`,
    chapterId: 'ch3',
  },
  {
    id: 'adc',
    title: 'Analog Input (analogRead 0–1023) & Voltage Math',
    keywords: ['analogread', '1023', '1024', 'adc', 'potentiometer', 'pot', 'tmp36', 'voltage', 'a0', 'a5', 'sensor', 'float', 'map'],
    answer:
      'Arduino Uno has a 10-bit ADC on A0–A5 that converts 0–5 V into integers 0–1023. Always use floating-point math (5.0 / 1024.0) instead of (5 / 1024) because C++ integer division evaluates 5 / 1024 to 0! To rescale 0–1023 into 0–255 PWM or 0–180° servo angles, use map(val, 0, 1023, 0, 255) or val / 4.',
    snippetTitle: 'TMP36 Voltage to Celsius Conversion',
    snippet: `void setup() { Serial.begin(9600); }\nvoid loop() {\n  int raw = analogRead(A5);\n  float volts = raw * (5.0 / 1024.0);\n  float tempC = (volts - 0.5) * 100.0;\n  Serial.println(tempC);\n  delay(500);\n}`,
    chapterId: 'ch5',
  },
  {
    id: 'resistor-led',
    title: 'Why LEDs Need a 220–330 Ω Resistor (Ohm’s Law)',
    keywords: ['resistor', 'ohm', 'led', '330', '220', 'burn', 'current', 'cathode', 'anode', 'short'],
    answer:
      'An LED has almost zero internal resistance once turned on (~2.0 V forward drop). Connected straight to 5 V, excessive current can burn out the LED or the Uno pin (max 40 mA per pin, 20 mA recommended). Using Ohm’s Law R = (5 V − 2 V) / 0.01 A = 300 Ω, so a standard 220 Ω or 330 Ω resistor limits current safely to ~9–14 mA. Connect the longer leg (Anode +) through the resistor to the Arduino pin, and the shorter leg (Cathode −, flat rim) to GND.',
    chapterId: 'ch1',
  },
  {
    id: 'button-pullup',
    title: 'Pushbuttons, Floating Pins & INPUT_PULLUP',
    keywords: ['button', 'switch', 'input_pullup', 'pullup', 'floating', 'bounce', 'debounce', 'digitalread', 'pressed', 'active low'],
    answer:
      'A pin set to plain INPUT without a resistor acts like an antenna ("floating") and randomly flips HIGH/LOW. Fix this cleanly by using pinMode(pin, INPUT_PULLUP) and wiring the button between the pin and GND. Because the internal resistor pulls the pin up to 5 V at rest, pressing the button reads LOW (0) and releasing reads HIGH (1) — this is called active-LOW logic.',
    snippetTitle: 'Clean INPUT_PULLUP Button Check',
    snippet: `const int btn = 2, led = 13;\nvoid setup() {\n  pinMode(btn, INPUT_PULLUP);\n  pinMode(led, OUTPUT);\n}\nvoid loop() {\n  bool pressed = (digitalRead(btn) == LOW);\n  digitalWrite(led, pressed ? HIGH : LOW);\n}`,
    chapterId: 'ch3',
  },
  {
    id: 'millis',
    title: 'Non-Blocking Timing: millis() vs delay()',
    keywords: ['millis', 'delay', 'blocking', 'multitask', 'timer', 'interval', 'freeze', 'responsive'],
    answer:
      'delay(1000) pauses the entire CPU for 1 second — buttons and sensors are completely ignored during that pause. Instead, save unsigned long lastTime = millis(); and check if (millis() - lastTime >= interval) inside loop(). Using unsigned long subtraction prevents rollover bugs and keeps buttons instant.',
    snippetTitle: 'Non-Blocking Blink Without delay()',
    snippet: `unsigned long prevMs = 0;\nint state = LOW;\nvoid setup() { pinMode(13, OUTPUT); }\nvoid loop() {\n  if (millis() - prevMs >= 500) {\n    prevMs = millis();\n    state = (state == LOW) ? HIGH : LOW;\n    digitalWrite(13, state);\n  }\n}`,
    chapterId: 'ch2',
  },
  {
    id: 'serial',
    title: 'Debugging with Serial Monitor (Pins D0 & D1 Warning)',
    keywords: ['serial', 'println', 'print', 'baud', '9600', 'debug', 'monitor', 'd0', 'd1', 'tx', 'rx'],
    answer:
      'Call Serial.begin(9600); once in setup(), then print variables with Serial.println(val); in loop(). Avoid connecting LEDs or sensors to pins D0 (RX) and D1 (TX) on Uno/Nano because they share the USB Serial connection and will garble uploads and Serial Monitor output.',
    chapterId: 'ch4',
  },
  {
    id: 'tone-servo',
    title: 'Piezo tone() & Servo Timer Conflicts',
    keywords: ['tone', 'notone', 'buzzer', 'piezo', 'speaker', 'servo', 'timer', 'conflict', 'music', 'pitch', 'angle'],
    answer:
      'tone(pin, freqHz, durationMs) uses Timer2 on Arduino Uno, which temporarily disables analogWrite() PWM on pins D3 and D11. Similarly, attaching a Servo uses Timer1, which disables analogWrite() PWM on pins D9 and D10 (so put your Servo on D9/D10 and LEDs on D3/D5/D6!). Never power a Servo straight from a 3.3 V pin; servos need 5 V and common GND.',
    chapterId: 'ch8',
  },
  {
    id: 'lcd-5110',
    title: 'Nokia 5110 (PCD8544) 84×48 LCD 3.3 V Rule',
    keywords: ['lcd', 'nokia', '5110', 'pcd8544', '3.3v', 'bitmap', 'screen', '84x48', 'cursor'],
    answer:
      'CRITICAL HARDWARE RULE: Always wire Nokia 5110 VCC to 3.3 V (never 5 V, or it permanently damages the controller!). Call lcd.begin(84, 48); in setup(), lcd.setCursor(x, y); before lcd.print(), and check column width (~14 characters per row across 6 rows).',
    chapterId: 'ch5',
  },
  {
    id: 'arrays-loops',
    title: 'for Loops & Arrays for Multi-LED Patterns',
    keywords: ['for', 'while', 'array', 'loop', 'bracket', 'chase', 'kitt', 'pins', 'index'],
    answer:
      'When controlling 4+ LEDs in sequence, put pin numbers in an array: int leds[] = {2, 3, 4, 5}; and iterate with for (int i = 0; i < 4; i++) { ... }. Remember array indexing starts at 0 and ends at length − 1 (so a 4-element array uses indices 0, 1, 2, 3).',
    chapterId: 'ch2',
  },
  {
    id: 'pinmode',
    title: 'pinMode() — OUTPUT vs INPUT vs INPUT_PULLUP',
    keywords: ['pinmode', 'output', 'input', 'dim led', 'faint', 'not lighting', 'why', 'pin'],
    answer:
      'Every digital pin defaults to INPUT at power-on. If you forget pinMode(pin, OUTPUT); before digitalWrite(pin, HIGH);, writing HIGH only enables the weak internal pull-up resistor, making an LED glow extremely faintly or stay dark!',
    chapterId: 'ch1',
  },
  {
    id: 'boards-compare',
    title: 'Comparing Boards (Uno, Nano, Mega, ESP32, Pico, RPi)',
    keywords: ['uno', 'nano', 'mega', 'esp32', 'nodemcu', 'pico', 'bluepill', 'stm32', 'raspberry', 'board', 'voltage', '3.3', 'wifi', 'memory', 'flash'],
    answer:
      'Arduino Uno & Nano use 5 V logic (ATmega328P, 32 KB Flash, 2 KB SRAM, 14 digital / 6 analog). Mega 2560 gives 54 digital & 16 analog pins. ESP32, NodeMCU, Raspberry Pi Pico, and STM32 Blue Pill are much faster 32-bit MCUs with 3.3 V GPIO (never feed 5 V directly into their GPIO pins!) and ESP32/NodeMCU include built-in Wi-Fi.',
    chapterId: 'overview',
  },
];

function stripLineComments(line) {
  let out = '';
  let inStr = false;
  let quote = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inStr) {
      out += ch;
      if (ch === '\\') {
        i++;
        if (i < line.length) out += line[i];
      } else if (ch === quote) {
        inStr = false;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = true;
      quote = ch;
      out += ch;
      continue;
    }
    if (ch === '/' && line[i + 1] === '/') break;
    out += ch;
  }
  return out;
}

function resolvePinConstant(expr, constMap) {
  const clean = expr.trim();
  if (/^\d+$/.test(clean)) return Number(clean);
  if (/^A[0-5]$/i.test(clean)) return 14 + Number(clean.slice(1));
  if (clean === 'LED_BUILTIN') return 13;
  if (constMap.has(clean)) return constMap.get(clean);
  return null;
}

export function analyzeArduinoSketch(src = '') {
  const syntax = validateSketchSyntax(src);
  const lines = String(src || '').split('\n');
  const constMap = new Map();
  const initializedOutputs = new Set();
  const initializedInputs = new Set();
  const pullupPins = new Set();
  const writtenPins = [];
  const pwmWrites = [];
  const readPins = [];
  let hasSerialPrint = false;
  let hasSerialBegin = false;
  let hasTone = false;
  let hasServo = false;
  let hasLcd = false;
  let hasDelayOver300 = false;
  let hasMillis = false;
  let intDivisionMatch = null;
  let assignmentInIfLine = null;

  for (let idx = 0; idx < lines.length; idx++) {
    const lineNum = idx + 1;
    const raw = stripLineComments(lines[idx]);
    if (!raw.trim()) continue;

    // Collect simple #define or const int pin = N; declarations
    const defMatch = raw.match(/^\s*#define\s+([A-Za-z_]\w*)\s+([A-Za-z0-9_]+)/);
    if (defMatch) {
      const p = resolvePinConstant(defMatch[2], constMap);
      if (p !== null) constMap.set(defMatch[1], p);
    }
    const varMatch = raw.match(/\b(?:const\s+)?(?:int|byte|uint8_t)\s+([A-Za-z_]\w*)\s*=\s*([A-Za-z0-9_]+)\s*;/);
    if (varMatch) {
      const p = resolvePinConstant(varMatch[2], constMap);
      if (p !== null) constMap.set(varMatch[1], p);
    }

    // pinMode
    const pmRegex = /\bpinMode\s*\(\s*([^,]+)\s*,\s*(OUTPUT|INPUT_PULLUP|INPUT)\s*\)/g;
    let m;
    while ((m = pmRegex.exec(raw))) {
      const p = resolvePinConstant(m[1], constMap);
      if (m[2] === 'OUTPUT') {
        if (p !== null) initializedOutputs.add(p);
      } else {
        if (p !== null) initializedInputs.add(p);
        if (m[2] === 'INPUT_PULLUP' && p !== null) pullupPins.add(p);
      }
    }

    // digitalWrite
    const dwRegex = /\bdigitalWrite\s*\(\s*([^,]+)\s*,/g;
    while ((m = dwRegex.exec(raw))) {
      const p = resolvePinConstant(m[1], constMap);
      writtenPins.push({ pin: p, expr: m[1].trim(), line: lineNum });
    }

    // analogWrite
    const awRegex = /\banalogWrite\s*\(\s*([^,]+)\s*,\s*([^)]+)\)/g;
    while ((m = awRegex.exec(raw))) {
      const p = resolvePinConstant(m[1], constMap);
      pwmWrites.push({ pin: p, expr: m[1].trim(), val: m[2].trim(), line: lineNum });
    }

    // digitalRead
    const drRegex = /\bdigitalRead\s*\(\s*([^)]+)\)/g;
    while ((m = drRegex.exec(raw))) {
      const p = resolvePinConstant(m[1], constMap);
      readPins.push({ pin: p, expr: m[1].trim(), line: lineNum });
    }

    if (/\bSerial\.begin\s*\(/.test(raw)) hasSerialBegin = true;
    if (/\bSerial\.(print|println|write)\s*\(/.test(raw)) hasSerialPrint = true;
    if (/\btone\s*\(/.test(raw)) hasTone = true;
    if (/\bServo\b|\b\.attach\s*\(/.test(raw)) hasServo = true;
    if (/\bPCD8544\b|\blcd\.(begin|print|drawBitmap)\s*\(/.test(raw)) hasLcd = true;
    if (/\bmillis\s*\(/.test(raw)) hasMillis = true;

    const dl = raw.match(/\bdelay\s*\(\s*(\d+)\s*\)/);
    if (dl && Number(dl[1]) >= 300) hasDelayOver300 = true;

    if (!intDivisionMatch && /\b5\s*\/\s*1024\b|\b5\s*\/\s*1023\b/.test(raw)) {
      intDivisionMatch = { line: lineNum, expr: raw.trim() };
    }
    if (!assignmentInIfLine && /\bif\s*\(\s*[A-Za-z_]\w*\s*=\s*[^=]/.test(raw)) {
      assignmentInIfLine = { line: lineNum, expr: raw.trim() };
    }
  }

  const findings = [];
  if (!syntax.ok) {
    findings.push({
      severity: 'error',
      title: 'Syntax / Structure Error',
      detail: syntax.error,
    });
  }

  // Missing pinMode for static output pins
  const missingPmSeen = new Set();
  for (const w of writtenPins) {
    if (w.pin !== null && w.pin >= 0 && w.pin <= 13 && !initializedOutputs.has(w.pin) && !missingPmSeen.has(w.pin)) {
      missingPmSeen.add(w.pin);
      findings.push({
        severity: 'warn',
        title: `Line ${w.line}: Missing pinMode(${w.expr}, OUTPUT)`,
        detail: `You called digitalWrite on D${w.pin}, but never set pinMode(${w.expr}, OUTPUT) in setup(). Without OUTPUT mode, an LED glows very dimly via the weak internal pull-up.`,
      });
    }
  }

  // Non-PWM Uno pins in analogWrite
  const nonPwmSeen = new Set();
  for (const pw of pwmWrites) {
    if (pw.pin !== null && !UNO_PWM_PINS.has(pw.pin) && !nonPwmSeen.has(pw.pin)) {
      nonPwmSeen.add(pw.pin);
      findings.push({
        severity: 'warn',
        title: `Line ${pw.line}: D${pw.pin} is not a Uno PWM (~) pin`,
        detail: `analogWrite(${pw.expr}, ...) was used on pin D${pw.pin}, which only supports digital ON/OFF on Uno/Nano. Move PWM fading/RGB to pins ~3, ~5, ~6, ~9, ~10, or ~11.`,
      });
    }
    const numVal = Number(pw.val);
    if (!Number.isNaN(numVal) && (numVal < 0 || numVal > 255)) {
      findings.push({
        severity: 'warn',
        title: `Line ${pw.line}: analogWrite value ${numVal} out of 0–255 range`,
        detail: `analogWrite only accepts 0..255 (8-bit). Values above 255 wrap around (modulo 256). Wrap dynamic math with constrain(val, 0, 255).`,
      });
    }
  }

  if (hasSerialPrint && !hasSerialBegin) {
    findings.push({
      severity: 'error',
      title: 'Missing Serial.begin(9600) in setup()',
      detail: 'Your sketch prints with Serial.print/println, so add Serial.begin(9600); inside setup() or the Serial Monitor stays silent.',
    });
  }

  if (intDivisionMatch) {
    findings.push({
      severity: 'warn',
      title: `Line ${intDivisionMatch.line}: Integer division evaluates to 0`,
      detail: 'In C++, 5 / 1024 equals 0 because both numbers are integers! Use 5.0 / 1024.0 for accurate voltage or temperature math.',
    });
  }

  if (assignmentInIfLine) {
    findings.push({
      severity: 'error',
      title: `Line ${assignmentInIfLine.line}: Single "=" inside if(...) condition`,
      detail: 'Use "==" to compare values inside an if() statement. A single "=" overwrites the variable instead of checking it.',
    });
  }

  for (const rd of readPins) {
    if (rd.pin !== null && !pullupPins.has(rd.pin) && !initializedInputs.has(rd.pin)) {
      findings.push({
        severity: 'tip',
        title: `Line ${rd.line}: Consider pinMode(${rd.expr}, INPUT_PULLUP)`,
        detail: `Reading D${rd.pin} without a physical pull-down/pull-up resistor can float noisily. Using INPUT_PULLUP wires the button to GND cleanly (pressed == LOW).`,
      });
      break;
    }
  }

  if (hasTone && pwmWrites.some((p) => p.pin === 3 || p.pin === 11)) {
    findings.push({
      severity: 'tip',
      title: 'Timer2 Notice: tone() disables PWM on D3 & D11',
      detail: 'Using tone() for piezo sound on Uno stops analogWrite() PWM on pins D3 and D11. Keep LEDs on D5, D6, D9, or D10 when playing melodies.',
    });
  }

  if (hasServo && pwmWrites.some((p) => p.pin === 9 || p.pin === 10)) {
    findings.push({
      severity: 'tip',
      title: 'Timer1 Notice: Servo library disables PWM on D9 & D10',
      detail: 'Attaching a Servo uses Timer1, disabling analogWrite() on pins D9 and D10. Move fading LEDs to D3, D5, or D6.',
    });
  }

  if (readPins.length > 0 && hasDelayOver300 && !hasMillis) {
    findings.push({
      severity: 'tip',
      title: 'Responsiveness Tip: Long delay() can miss button taps',
      detail: 'Your loop uses digitalRead() alongside a delay(>=300 ms). Switching to non-blocking millis() keeps buttons instant while blinking LEDs.',
    });
  }

  // Build plain-English summary of what the current sketch does
  const capabilities = [];
  if (initializedOutputs.size > 0) capabilities.push(`Drives output pins: ${[...initializedOutputs].map((p) => `D${p}`).join(', ')}`);
  if (pwmWrites.length > 0) capabilities.push(`Uses PWM analogWrite() on ${[...new Set(pwmWrites.map((p) => (p.pin !== null ? `D${p.pin}` : p.expr)))].join(', ')}`);
  if (readPins.length > 0) capabilities.push(`Reads digital button/sensor on ${[...new Set(readPins.map((r) => (r.pin !== null ? `D${r.pin}` : r.expr)))].join(', ')}`);
  if (/\banalogRead\s*\(/.test(src)) capabilities.push('Samples 10-bit analog sensor/potentiometer voltage (0–1023)');
  if (hasSerialPrint) capabilities.push('Logs telemetry to Serial Monitor');
  if (hasLcd) capabilities.push('Draws text/graphics to Nokia 5110 (84×48) LCD');
  if (hasServo) capabilities.push('Drives Servo motor angle (0–180°)');
  if (hasTone) capabilities.push('Synthesizes square-wave audio via tone()');

  return {
    syntaxOk: syntax.ok,
    findings,
    summaryLines: capabilities.length ? capabilities : ['Minimal sketch structure (setup + loop). Add pinMode() and digitalWrite()/analogRead() to drive pins.'],
  };
}

// Quiz bank mapped cleanly to COURSE_CHAPTERS ids
const CHAPTER_QUIZ_BANK = {
  overview: [
    {
      q: 'What is the maximum safe current you should draw from a single Arduino Uno digital I/O pin?',
      options: ['5 mA max', '20 mA recommended (40 mA absolute ceiling)', '500 mA direct motor drive'],
      correct: 1,
      why: 'Uno pins can source/sink ~20 mA comfortably (40 mA hard limit). Always use a resistor for LEDs and a transistor/driver for motors.',
    },
    {
      q: 'Which two functions must every valid Arduino C++ sketch define?',
      options: ['init() and update()', 'setup() and loop()', 'main() and draw()'],
      correct: 1,
      why: 'setup() runs once at power-on/reset to configure pins and Serial; loop() repeats forever while the board stays powered.',
    },
  ],
  ch1: [
    {
      q: 'If you connect a 5 mm Red LED (2 V drop) to a 5 V Uno pin with a 330 Ω resistor, roughly how much current flows?',
      options: ['~9 mA (safe & bright)', '~150 mA (burns out)', '~0.1 mA (invisible)'],
      correct: 0,
      why: 'By Ohm’s Law: I = (5 V − 2 V) / 330 Ω ≈ 0.0091 A = 9.1 mA — safe for both the LED and Arduino.',
    },
    {
      q: 'Why must breadboard power rails be bridged across the center ravine or tied together?',
      options: ['Breadboard tie-strips do not cross the center valley', 'Resistors invert voltage across the gap', 'GND only works on the top row'],
      correct: 0,
      why: '5-hole vertical strips break across the center valley (sized for DIP chips), while blue/red outer rails run horizontally.',
    },
  ],
  ch2: [
    {
      q: 'Why is millis() preferred over delay(2000) when checking a pushbutton simultaneously?',
      options: ['millis() increases pin voltage to 12 V', 'delay() freezes the CPU so button presses are missed', 'millis() works without setup()'],
      correct: 1,
      why: 'delay() is blocking: nothing else executes until it finishes. millis() tracks elapsed time while letting loop() poll buttons continuously.',
    },
  ],
  ch3: [
    {
      q: 'Which pins on Arduino Uno support true hardware PWM with analogWrite()?',
      options: ['Pins 3, 5, 6, 9, 10, 11 (~)', 'Only pins A0 through A5', 'Pins 0, 1, 2, 4, 7, 8'],
      correct: 0,
      why: 'Only the 6 pins marked with ~ (3, 5, 6, 9, 10, 11) have hardware Timer PWM channels.',
    },
    {
      q: 'With pinMode(2, INPUT_PULLUP) wired to GND through a button, what does digitalRead(2) return when pressed?',
      options: ['HIGH (1)', 'LOW (0)', '512'],
      correct: 1,
      why: 'The internal pull-up holds D2 HIGH when released; closing the switch pulls it straight to GND (LOW).',
    },
  ],
  ch4: [
    {
      q: 'Which two pins on Uno & Nano should stay unconnected when using Serial Monitor debugging?',
      options: ['D12 and D13', 'D0 (RX) and D1 (TX)', 'A4 and A5'],
      correct: 1,
      why: 'D0 and D1 carry the hardware UART USB-Serial signals used by Serial.begin() and sketch uploading.',
    },
  ],
  ch5: [
    {
      q: 'What VCC voltage MUST you use to power a Nokia 5110 (PCD8544) LCD?',
      options: ['5 V rail only', '3.3 V ONLY (5 V can damage the controller)', '9 V Vin'],
      correct: 1,
      why: 'PCD8544 is a 3.3 V logic device; connecting VCC to 5 V permanently overheats the display.',
    },
    {
      q: 'In TMP36 math, why should you write (raw * (5.0 / 1024.0) - 0.5) * 100 instead of 5 / 1024?',
      options: ['5 / 1024 causes C++ integer division equal to 0', '5.0 doubles the voltage', '1024.0 disables ADC'],
      correct: 0,
      why: 'Integer divided by integer discards the decimal part in C++, making 5 / 1024 evaluate to 0!',
    },
  ],
  ch6: [
    {
      q: 'How many pixels wide and tall is the Nokia 5110 (PCD8544) LCD screen?',
      options: ['128 × 64 pixels', '84 × 48 pixels (14 × 6 text grid)', '16 × 2 pixels'],
      correct: 1,
      why: '84 horizontal columns by 48 vertical rows — fitting 6 text rows of 14 standard characters or custom 1-bit bitmaps.',
    },
  ],
  ch7: [
    {
      q: 'What is a voltage divider used for with a Photo Cell (LDR)?',
      options: ['Converting resistance changes into a readable 0–5 V analog voltage on A0', 'Boosting current from 20 mA to 2 A', 'Storing music notes in EEPROM'],
      correct: 0,
      why: 'Arduino analog pins read voltage, not resistance. Pairing the LDR with a fixed 10 kΩ resistor creates a varying voltage midpoint.',
    },
  ],
  ch8: [
    {
      q: 'Why does attaching a Servo disable PWM fading on pins 9 and 10 on Arduino Uno?',
      options: ['Servos short pins 9 and 10 to ground', 'The Servo library takes over Timer1 which drives PWM on D9 and D10', 'D9 and D10 are analog input pins'],
      correct: 1,
      why: 'Timer1 controls both Servo timing pulses and PWM output on D9/D10; move fading LEDs to D3, D5, or D6.',
    },
  ],
};

export function buildChapterQuizQuestion(chapterId = 'overview', prevIndex = -1) {
  const bank = CHAPTER_QUIZ_BANK[chapterId] || CHAPTER_QUIZ_BANK.overview;
  const idx = (prevIndex + 1) % bank.length;
  return { ...bank[idx], index: idx };
}

let cachedBookChunks = null;
async function loadElectronicsBookSnippets() {
  if (cachedBookChunks) return cachedBookChunks;
  try {
    const books = await dbAll('books');
    const chunks = [];
    for (const b of books) {
      if (b.kind !== 'textbook') continue;
      const titleLower = `${b.title || ''} ${b.author || ''}`.toLowerCase();
      const pages = Array.isArray(b.pageTexts) && b.pageTexts.length
        ? b.pageTexts
        : (b.extractedText ? [b.extractedText] : []);
      const isArduinoBook = /arduino|robot|electron|circuit|microcontroller|embedded|uno|physics|c\+\+/.test(titleLower);
      if (!isArduinoBook && pages.length === 0) continue;
      pages.forEach((txt, pIdx) => {
        if (!txt) return;
        const clean = String(txt).replace(/\s+/g, ' ').trim();
        if (clean.length < 30) return;
        chunks.push({
          bookTitle: b.title,
          page: pIdx + 1,
          text: clean.slice(0, 360),
          boost: isArduinoBook ? 2.0 : 0.8,
        });
      });
    }
    cachedBookChunks = chunks.slice(0, 220);
    return cachedBookChunks;
  } catch {
    return [];
  }
}

export function invalidateTutorBookCache() {
  cachedBookChunks = null;
}

function tokenizeQuery(q) {
  return String(q || '')
    .toLowerCase()
    .replace(/[^a-z0-9_+~]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !['the', 'and', 'for', 'how', 'why', 'what', 'with', 'does', 'can', 'my', 'use', 'arduino'].includes(w));
}

export async function answerArduinoQuestion(question, { activeChapter, code, chapters = [], presets = [] } = {}) {
  const q = String(question || '').trim();
  const qLower = q.toLowerCase();
  const qTerms = tokenizeQuery(q);

  // 1. Check if student is asking to debug/explain their current sketch directly
  if (/(debug|fix|bug|mistake|error|wrong|explain my|check my|why.*not working|review code)/i.test(qLower)) {
    const report = analyzeArduinoSketch(code || '');
    return {
      heading: report.findings.length ? 'Live Sketch Inspection' : 'Sketch Looks Clean!',
      answer: report.findings.length
        ? report.findings.map((f) => `• ${f.title}: ${f.detail}`).join('\n')
        : `No common bugs spotted! ${report.summaryLines.join(' · ')}`,
      bullets: report.summaryLines,
      chapterId: activeChapter?.id || null,
    };
  }

  // 2. Score curated Knowledge Base concepts
  let bestConcept = null;
  let bestConceptScore = 0;
  for (const item of CONCEPT_KB) {
    let score = 0;
    for (const kw of item.keywords) {
      if (qLower.includes(kw)) score += kw.length >= 4 ? 3.5 : 2.0;
    }
    for (const t of qTerms) {
      if (item.title.toLowerCase().includes(t)) score += 2.5;
      if (item.answer.toLowerCase().includes(t)) score += 1.0;
    }
    if (score > bestConceptScore) {
      bestConceptScore = score;
      bestConcept = item;
    }
  }

  // 3. Score matching Board specs from BOARDS
  let bestBoard = null;
  let bestBoardScore = 0;
  for (const b of BOARDS) {
    let sc = 0;
    const hay = `${b.name} ${b.short} ${b.mcu} ${b.summary}`.toLowerCase();
    for (const t of qTerms) {
      if (hay.includes(t)) sc += 2;
    }
    if (qLower.includes(b.short.toLowerCase()) || qLower.includes(b.id)) sc += 6;
    if (sc > bestBoardScore) {
      bestBoardScore = sc;
      bestBoard = b;
    }
  }

  // 4. Score COURSE_CHAPTERS
  let bestChapter = null;
  let bestChapterScore = 0;
  for (const ch of chapters) {
    let sc = 0;
    const chBlob = `${ch.title} ${ch.summary} ${(ch.objectives || []).join(' ')} ${(ch.concepts || []).map((c) => `${c.heading} ${c.body}`).join(' ')}`.toLowerCase();
    for (const t of qTerms) {
      if (ch.title.toLowerCase().includes(t)) sc += 3;
      if (chBlob.includes(t)) sc += 1;
    }
    if (activeChapter && ch.id === activeChapter.id) sc += 0.5;
    if (sc > bestChapterScore) {
      bestChapterScore = sc;
      bestChapter = ch;
    }
  }

  // 5. Score imported electronics/Arduino PDF textbook pages
  const chunks = await loadElectronicsBookSnippets();
  let bestBookHit = null;
  let bestBookScore = 0;
  if (qTerms.length > 0 && chunks.length > 0) {
    for (const ck of chunks) {
      const low = ck.text.toLowerCase();
      let hits = 0;
      for (const t of qTerms) {
        if (low.includes(t)) hits++;
      }
      const sc = hits * ck.boost;
      if (sc > bestBookScore && hits >= Math.min(2, qTerms.length)) {
        bestBookScore = sc;
        bestBookHit = ck;
      }
    }
  }

  // Build authoritative answer prioritizing highest confidence match
  if (bestBoardScore >= 6 && bestBoard) {
    const specs = (bestBoard.specs || []).slice(0, 4).map(([k, v]) => `${k}: ${v}`).join(' · ');
    const warn = bestBoard.donts?.[0] ? ` Warning: ${bestBoard.donts[0]}` : '';
    return {
      heading: `${bestBoard.name} (${bestBoard.mcu})`,
      answer: `${bestBoard.summary} ${specs}.${warn}`,
      bullets: (bestBoard.dos || []).slice(0, 3),
      chapterId: 'overview',
    };
  }

  if (bestConceptScore >= 2.5 && bestConcept) {
    const matchedPreset = presets.find((p) =>
      qTerms.some((t) => p.title.toLowerCase().includes(t))
    );
    return {
      heading: bestConcept.title,
      answer: bestConcept.answer,
      snippetTitle: bestConcept.snippetTitle || (matchedPreset ? matchedPreset.title : undefined),
      snippet: bestConcept.snippet || (matchedPreset ? matchedPreset.src : undefined),
      chapterId: bestConcept.chapterId,
      bookCitation: bestBookHit
        ? `${bestBookHit.bookTitle} (p. ${bestBookHit.page}): "${bestBookHit.text.slice(0, 175)}..."`
        : undefined,
    };
  }

  if (bestBookHit && bestBookScore >= 2.5) {
    return {
      heading: `From Your Textbook: ${bestBookHit.bookTitle} (Page ${bestBookHit.page})`,
      answer: bestBookHit.text.slice(0, 340) + (bestBookHit.text.length > 340 ? '...' : ''),
      chapterId: bestChapter?.id || activeChapter?.id || 'overview',
    };
  }

  if (bestChapter && bestChapterScore >= 1.5) {
    const plainBody = String(bestChapter.concepts?.[0]?.body || bestChapter.summary).replace(/<[^>]+>/g, '');
    return {
      heading: `${bestChapter.num} · ${bestChapter.title}`,
      answer: `${bestChapter.summary} ${plainBody.slice(0, 260)}${plainBody.length > 260 ? '...' : ''}`,
      bullets: (bestChapter.objectives || []).slice(0, 3),
      chapterId: bestChapter.id,
      presetId: bestChapter.presetId,
    };
  }

  return {
    heading: activeChapter ? `Arduino Study Guide (${activeChapter.num})` : 'Arduino Study AI',
    answer:
      'Ask me about PWM pins (~3,5,6,9,10,11), analogRead (0–1023), Ohm’s Law resistors (330 Ω), INPUT_PULLUP buttons, millis() timing, Nokia 5110 LCD 3.3 V wiring, Servo Timer1 conflicts, or tap "Debug My Code" to scan your sketch!',
    chapterId: activeChapter?.id || 'overview',
  };
}
