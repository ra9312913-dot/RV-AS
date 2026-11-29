// Simple 100% Offline Kid-Friendly Python Tutor AI for Slate Python Lab

export interface PythonAiReply {
  title: string;
  answer: string;
  codeExample?: string;
  tips?: string[];
}

export interface PythonTutorInput {
  question: string;
  code: string;
  error: string | null;
  output: string;
}

function detectCodeFeatures(code: string): string[] {
  const features: string[] = [];
  if (/\bimport\s+numpy|\bfrom\s+numpy\b/.test(code)) features.push('NumPy arrays for fast math');
  if (/\bimport\s+pandas|\bfrom\s+pandas\b/.test(code)) features.push('Pandas tables (DataFrames)');
  if (/matplotlib|plt\./.test(code)) features.push('Matplotlib charts');
  if (/sklearn/.test(code)) features.push('Machine Learning models (scikit-learn)');
  if (/\bstatistics\b/.test(code)) features.push('the statistics module');
  if (/\bdef\s+[a-zA-Z_]/.test(code)) features.push('custom functions with def');
  if (/\bfor\s+.+\bin\b/.test(code)) features.push('a for loop to repeat steps');
  if (/\bwhile\s+/.test(code)) features.push('a while loop');
  if (/\bif\s+/.test(code)) features.push('if/else decisions');
  if (/\binput\s*\(/.test(code)) features.push('asking the user for input()');
  if (/\bprint\s*\(/.test(code)) features.push('printing answers with print()');
  return features;
}

function explainErrorForKids(error: string, code: string): PythonAiReply {
  const lineMatch = error.match(/Line\s+(\d+)/i);
  const lineNum = lineMatch ? Number(lineMatch[1]) : null;
  const lines = code.split('\n');
  const offendingLine = lineNum && lines[lineNum - 1] !== undefined ? lines[lineNum - 1].trim() : '';
  const where = lineNum ? `on line ${lineNum}${offendingLine ? ` (\`${offendingLine}\`)` : ''}` : 'in your script';

  if (/IndentationError/i.test(error)) {
    return {
      title: 'Spacing Mix-Up (IndentationError)',
      answer:
        `Python uses spaces at the start of a line to know what belongs inside an if, for, or def block. Something ${where} has too many or too few spaces.`,
      tips: [
        'Press the Tab quick key (or 4 spaces) inside loops, if statements, and def functions.',
        'Make sure lines at the same level line up straight underneath each other.',
      ],
      codeExample: `for i in range(3):\n    print("Step", i)\nprint("All done!")`,
    };
  }

  if (/SyntaxError/i.test(error)) {
    return {
      title: 'Grammar Slip (SyntaxError)',
      answer:
        `Python could not read the grammar ${where}. Think of it like a missing period or bracket in an English sentence!`,
      tips: [
        'Check for a missing colon ":" at the end of if, elif, else, for, while, or def lines.',
        'Check that every "(" has a matching ")" and every quote "" has a closing quote.',
        'For comparing two values in an if check, use == instead of =.',
      ],
      codeExample: `score = 90\nif score == 90:\n    print("Great job!")`,
    };
  }

  if (/NameError/i.test(error)) {
    const missing = error.match(/'([^']+)'/)?.[1] || 'that name';
    return {
      title: `Unknown Word "${missing}" (NameError)`,
      answer:
        `Python saw "${missing}" ${where}, but does not know what it means yet. Usually this means a typo in a variable name, or you tried to use a word before creating it!`,
      tips: [
        `Check spelling and BIG/small letters — Python treats "score" and "Score" as different names.`,
        `If you meant text (a word), put quotes around it like "${missing}".`,
        'If it comes from a library (like np, pd, plt, math), make sure the import line is at the top.',
      ],
      codeExample: `name = "Maya"\nprint("Hello", name)`,
    };
  }

  if (/TypeError/i.test(error)) {
    return {
      title: 'Wrong Data Type (TypeError)',
      answer:
        `You tried to mix two different types of things ${where} — like trying to add a word ("5") to a number (2) or calling something that is not a function.`,
      tips: [
        'Use int(...) or float(...) if you need to turn text into a number before doing math.',
        'Use str(...) or an f-string f"{number}" to join a number with text.',
      ],
      codeExample: `age = 12\nprint(f"Next year I will be {age + 1}")`,
    };
  }

  if (/IndexError/i.test(error)) {
    return {
      title: 'List Position Too Far (IndexError)',
      answer:
        `You asked for an item position ${where} that goes past the end of your list. Remember: Python starts counting list items at 0, not 1!`,
      tips: [
        'In a list of 3 items, valid indexes are 0, 1, and 2.',
        'Use len(my_list) to check how many items are in your list.',
      ],
      codeExample: `fruits = ["apple", "banana", "mango"]\nprint("First:", fruits[0], "Last:", fruits[-1])`,
    };
  }

  if (/KeyError/i.test(error)) {
    return {
      title: 'Missing Label (KeyError)',
      answer:
        `Python looked for a key or column name ${where}, and could not find it in your dictionary or Pandas table.`,
      tips: [
        'Double-check spelling and uppercase/lowercase letters in your key or column name.',
        'Use .get("key", "default") on dictionaries if a key might be missing.',
      ],
      codeExample: `pet = {"name": "Coco", "age": 3}\nprint(pet.get("name"))`,
    };
  }

  if (/ZeroDivisionError/i.test(error)) {
    return {
      title: 'Divide by Zero (ZeroDivisionError)',
      answer:
        `Math rule alert! Python tried to divide a number by 0 ${where}, which is impossible.`,
      tips: ['Use an if check like "if count > 0:" before dividing.'],
      codeExample: `total = 20\ncount = 0\nif count > 0:\n    print(total / count)\nelse:\n    print("Cannot divide by zero!")`,
    };
  }

  if (/AttributeError/i.test(error)) {
    return {
      title: 'Command Not Found on Object (AttributeError)',
      answer:
        `The object ${where} does not have that method or property. For example, lists have .append() while strings have .upper().`,
      tips: [
        'Check spelling of the method after the dot ".".',
        'Make sure your ML model was trained with .fit(X, y) before inspecting learned values.',
      ],
    };
  }

  return {
    title: 'Let Us Fix That Error',
    answer: `Python reported: ${error}. Look carefully at ${where} to check spelling, values, and types.`,
    tips: ['Try adding print(...) right before that line to see what values your variables hold!'],
  };
}

interface KnowledgeEntry {
  keywords: RegExp;
  reply: PythonAiReply;
}

const KID_TOPICS: KnowledgeEntry[] = [
  {
    keywords: /\b(machine learning|ml|ai model|sklearn|scikit|train|predict|fit)\b/i,
    reply: {
      title: 'How Machine Learning Works in Python',
      answer:
        'Machine Learning teaches a computer from examples instead of hard-coded rules! Almost every scikit-learn model uses 2 simple steps: model.fit(X, y) to study past examples, and model.predict(new_X) to make guesses.',
      tips: [
        'X holds your clues (features) as rows of numbers, like [[height, weight], ...].',
        'y holds the right answers (labels or target numbers).',
        'Use LinearRegression for predicting numbers (like marks or price) and DecisionTreeClassifier or KNeighborsClassifier for predicting categories!',
      ],
      codeExample: `from sklearn.linear_model import LinearRegression\n\n# Study hours -> Exam score\nhours = [[1], [2], [3], [4], [5]]\nscores = [52, 61, 70, 81, 89]\n\nmodel = LinearRegression()\nmodel.fit(hours, scores)\nprint("Predicted score for 6 hours:", model.predict([[6]]))`,
    },
  },
  {
    keywords: /\b(linear regression|line of best fit|regression)\b/i,
    reply: {
      title: 'Linear Regression (Predicting Numbers)',
      answer:
        'LinearRegression draws the best straight line through your points so you can predict future numbers—like guessing plant height from days or test score from study hours.',
      codeExample: `from sklearn.linear_model import LinearRegression\nimport matplotlib.pyplot as plt\n\nX = [[1], [2], [3], [4], [5]]\ny = [12, 18, 25, 31, 39]\nmodel = LinearRegression()\nmodel.fit(X, y)\npred = model.predict(X)\n\nplt.scatter([1, 2, 3, 4, 5], y, label="Real Data")\nplt.plot([1, 2, 3, 4, 5], pred, label="Best Line")\nplt.title("Linear Regression")\nplt.legend()\nplt.show()`,
    },
  },
  {
    keywords: /\b(decision tree|knn|nearest|classifier|classify|logistic|kmeans|cluster)\b/i,
    reply: {
      title: 'Classifying & Clustering Data',
      answer:
        'Classifiers sort items into groups using labeled examples (like DecisionTreeClassifier or KNeighborsClassifier). KMeans finds natural groups by itself without needing labels!',
      codeExample: `from sklearn.tree import DecisionTreeClassifier\n\n# [sweetness, crunchiness] -> 0 = Lemon, 1 = Apple\nX = [[2, 1], [3, 2], [8, 8], [9, 7]]\ny = [0, 0, 1, 1]\n\ntree = DecisionTreeClassifier()\ntree.fit(X, y)\nprint("Fruit guess for [8, 7]:", tree.predict([[8, 7]]))`,
    },
  },
  {
    keywords: /\b(pandas|dataframes?|df|tables?|groupby|series)\b/i,
    reply: {
      title: 'Pandas DataFrames (Smart Tables)',
      answer:
        'Pandas works like a super-powered spreadsheet inside Python! A DataFrame stores rows and named columns so you can filter rows, sort, or get quick summaries like .describe() and .mean().',
      codeExample: `import pandas as pd\n\ndf = pd.DataFrame({\n    "student": ["Aarav", "Maya", "Leo", "Zara"],\n    "score": [88, 95, 76, 92]\n})\n\nprint(df)\nprint("\\nTop scorers (90+):")\nprint(df[df["score"] >= 90])\nprint("\\nAverage score:", df["score"].mean())`,
    },
  },
  {
    keywords: /\b(numpy|np|arrays?|matrix|matrices|reshape|arange|linspace)\b/i,
    reply: {
      title: 'NumPy Arrays (Fast Math Lists)',
      answer:
        'A NumPy array looks like a Python list, except you can do math on every number all at once! For example, prices * 2 doubles every number without needing a for loop.',
      codeExample: `import numpy as np\n\ntemps_c = np.array([20, 25, 30, 35])\ntemps_f = temps_c * 9 / 5 + 32\nprint("Celsius:", temps_c)\nprint("Fahrenheit:", temps_f)\nprint("Average C:", np.mean(temps_c))`,
    },
  },
  {
    keywords: /\b(matplotlib|plt|plots?|charts?|graphs?|bars?|scatter|histograms?|hist)\b/i,
    reply: {
      title: 'Drawing Charts with Matplotlib',
      answer:
        'Use matplotlib.pyplot (usually named plt) to turn numbers into visual charts! Call plt.plot() for lines, plt.bar() for bar charts, plt.scatter() for dots, and plt.hist() for distributions.',
      codeExample: `import matplotlib.pyplot as plt\n\ndays = ["Mon", "Tue", "Wed", "Thu", "Fri"]\npages = [12, 18, 15, 22, 26]\n\nplt.bar(days, pages, label="Pages Read")\nplt.title("Weekly Reading Progress")\nplt.xlabel("Day")\nplt.ylabel("Pages")\nplt.legend()\nplt.show()`,
    },
  },
  {
    keywords: /\b(statistics|stats|mean|median|mode|stdev|variance|averages?)\b/i,
    reply: {
      title: 'Statistics in Python',
      answer:
        'Python has a built-in statistics module! mean() gives the average, median() gives the middle value, mode() finds the most common value, and stdev() shows how spread out numbers are.',
      codeExample: `import statistics as stats\n\nmarks = [82, 90, 85, 90, 98]\nprint("Mean (average):", stats.mean(marks))\nprint("Median (middle):", stats.median(marks))\nprint("Mode (most common):", stats.mode(marks))\nprint("Spread (stdev):", round(stats.stdev(marks), 2))`,
    },
  },
  {
    keywords: /\b(for|while|loops?|repeat|range)\b/i,
    reply: {
      title: 'Loops (for & while)',
      answer:
        'A loop lets you repeat code automatically without copy-pasting! Use a "for" loop when you know how many times to repeat (like range(1, 6)), and a "while" loop to keep going while a condition stays True.',
      codeExample: `for count in range(1, 6):\n    print("Rocket check:", count)\nprint("Liftoff!")`,
    },
  },
  {
    keywords: /\b(if|elif|else|conditions?|compare)\b/i,
    reply: {
      title: 'Making Decisions with if / elif / else',
      answer:
        'Python uses "if" to check a rule. If the rule is True, the indented code runs! Use "elif" for another option and "else" for everything else.',
      codeExample: `temp = 28\nif temp >= 30:\n    print("Very hot! Drink water.")\nelif temp >= 20:\n    print("Nice weather!")\nelse:\n    print("Bring a jacket.")`,
    },
  },
  {
    keywords: /\b(lists?|append|index|slic(?:e|ing)|dictionaries|dictionary|dicts?)\b/i,
    reply: {
      title: 'Lists & Dictionaries',
      answer:
        'A list stores items in order inside square brackets [], and counting starts at 0. A dictionary stores named pairs inside curly braces {} like {"hero": "Nova", "level": 5}.',
      codeExample: `snacks = ["apple", "cookie", "banana"]\nsnacks.append("orange")\nprint("First snack:", snacks[0])\nprint("All snacks:", snacks)`,
    },
  },
  {
    keywords: /\b(def|functions?|return|parameters?)\b/i,
    reply: {
      title: 'Writing Your Own Function (def)',
      answer:
        'A function is like a mini-machine you build once and reuse anytime! Start with "def name(input):", indent your recipe, and use "return" to send back the answer.',
      codeExample: `def double_plus_one(num):\n    return num * 2 + 1\n\nprint(double_plus_one(5))\nprint(double_plus_one(10))`,
    },
  },
  {
    keywords: /\b(strings?|text|split|join|upper|lower|replace|strip|len)\b/i,
    reply: {
      title: 'Strings & Text Tricks',
      answer:
        'Strings hold text inside quotes. Use len(text) to count characters, .upper() or .lower() to change case, .split() to break a sentence into words, and text[0:4] to slice characters!',
      codeExample: `msg = "Hello Slate"\nprint("Length:", len(msg))\nprint("Loud:", msg.upper())\nprint("Words:", msg.split())\nprint("First 5 letters:", msg[:5])`,
    },
  },
  {
    keywords: /\b(sort|sorted|reverse|min|max|sum|comprehension)\b/i,
    reply: {
      title: 'Sorting, Min, Max & Sum',
      answer:
        'Python has built-in helpers for lists of numbers: sum(nums) adds everything, min(nums) finds the smallest, max(nums) finds the largest, and sorted(nums) returns a clean sorted copy!',
      codeExample: `scores = [72, 95, 81, 64, 88]\nprint("Lowest:", min(scores), "Highest:", max(scores))\nprint("Total:", sum(scores))\nprint("Sorted:", sorted(scores))`,
    },
  },
  {
    keywords: /\b(math|random|sqrt|power|modulo|remainder|operators?|even|odd)\b/i,
    reply: {
      title: 'Math, Powers & Even/Odd (%)',
      answer:
        'In Python: ** means power (2 ** 3 = 8), // gives whole-number division (7 // 2 = 3), and % gives the remainder (number % 2 == 0 checks if a number is even). Import math for math.sqrt() and pi!',
      codeExample: `import math\n\nfor n in range(1, 6):\n    kind = "even" if n % 2 == 0 else "odd"\n    print(f"{n} is {kind}, sqrt = {round(math.sqrt(n), 2)}")`,
    },
  },
  {
    keywords: /\b(try|except|catch|safe)\b/i,
    reply: {
      title: 'Safe Code with try / except',
      answer:
        'Put code that might fail (like turning user text into an int) inside a "try:" block, and handle mistakes gracefully inside "except:" so your program never crashes.',
      codeExample: `text = "abc"\ntry:\n    num = int(text)\n    print("Double:", num * 2)\nexcept ValueError:\n    print("Oops! Please enter a whole number.")`,
    },
  },
  {
    keywords: /\b(print|f-strings?|fstrings?|variables?|input|hello|start|begin)\b/i,
    reply: {
      title: 'Variables, print(), and f-strings',
      answer:
        'A variable is like a labeled box where Python remembers a value (for example, age = 11). Put print(f"...") with an "f" in front to mix words and {variables} cleanly!',
      codeExample: `hero = "Novi"\nstars = 12\nprint(f"{hero} collected {stars} stars today!")`,
    },
  },
];

export function askPythonTutorOffline(input: PythonTutorInput): PythonAiReply {
  const q = input.question.trim();
  const lower = q.toLowerCase();

  // Priority 1: Child specifically asks about their current error
  if (
    input.error &&
    /\b(error|bug|wrong|fix|why|fail|broken|help|mistake|crash)\b/i.test(lower)
  ) {
    return explainErrorForKids(input.error, input.code);
  }

  // Priority 2: Child asks to review or explain their current editor code
  if (/\b(my code|explain code|review|this script|what does|my program)\b/i.test(lower)) {
    if (input.error) {
      return explainErrorForKids(input.error, input.code);
    }
    const features = detectCodeFeatures(input.code);
    const lines = input.code.split('\n').filter((l) => l.trim() && !l.trim().startsWith('#')).length;
    if (features.length > 0) {
      return {
        title: 'What Your Code Is Doing',
        answer: `Your script (${lines} active lines) uses ${features.join(', ')}. Everything ran cleanly${
          input.output ? ' and printed output in the console' : ''
        }!`,
        tips: [
          'Try changing one number or adding a print(...) line to see how the result changes.',
          'Ask me about any line or library like "how does pandas work?" or "explain linear regression".',
        ],
      };
    }
    return {
      title: 'Ready to Code!',
      answer: 'Write a few Python lines on the left and tap Run Code. Ask me anytime if you get stuck!',
      codeExample: `for n in range(1, 5):\n    print("Square of", n, "is", n * n)`,
    };
  }

  // Priority 3: Match kid-friendly topic knowledge base
  for (const entry of KID_TOPICS) {
    if (entry.keywords.test(q)) {
      return entry.reply;
    }
  }

  // Priority 4: If there's currently an error and they asked anything vague, help fix it
  if (input.error && (!q || q.length < 18)) {
    return explainErrorForKids(input.error, input.code);
  }

  // Default welcoming guidance
  return {
    title: 'Python Buddy Tip',
    answer:
      'I can help you learn Python step by step—completely offline! Ask me about loops, lists, functions, errors, NumPy arrays, Pandas tables, Matplotlib charts, or Machine Learning models.',
    tips: [
      'Tap "Explain my error" whenever red text appears in the Output.',
      'Try asking: "How do loops work?", "What is a DataFrame?", or "How does LinearRegression work?"',
    ],
    codeExample: `import numpy as np\nimport matplotlib.pyplot as plt\n\nx = np.array([1, 2, 3, 4, 5])\nplt.plot(x, x * x, label="x squared")\nplt.title("My First Offline Chart")\nplt.legend()\nplt.show()`,
  };
}
