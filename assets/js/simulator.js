// Preset Configurations
const presets = {
  default: { model: 'nlp', threshold: 'balanced', dataset: 'western', oversight: 'appeals', profiling: 'post' },
  bigtech: { model: 'llm', threshold: 'strict', dataset: 'western', oversight: 'auto', profiling: 'graph' },
  rights:  { model: 'nlp', threshold: 'balanced', dataset: 'localized', oversight: 'preremoval', profiling: 'post' },
  eco:     { model: 'regex', threshold: 'permissive', dataset: 'localized', oversight: 'appeals', profiling: 'post' },
  // Catch harm hard with a strong model and Philippine-language data, but skip appeals and skip friend-graph scanning.
  safety:  { model: 'llm', threshold: 'strict', dataset: 'localized', oversight: 'auto', profiling: 'post' }
};

let state = { ...presets.default };

// Base score effects: [Language Fairness, Accountability, Sustainability, Privacy, Wellbeing]
// Language Fairness = false bans of Tagalog, Bisaya, and Taglish (dashboard: Fairness for Local Languages).
// Accountability = appeals, explainability, and catching real harm.
// Sustainability = data-center electricity and water only.
// Privacy = how much user data is processed.
// Wellbeing = whether human reviewers see posts. Standard NLP and Balanced are the zero rows.
const rules = {
  model: {
    regex: [-10, +5, +20, +5, 0],
    nlp:   [0,   0,  0,   0,  0],
    llm:   [0,   -10, -20, -10, 0]
  },
  threshold: {
    strict:     [-15, 0,   0, 0, 10],
    balanced:   [0,   0,   0, 0, 5],
    permissive: [+10, -10, 0, 0, 0]
  },
  dataset: {
    western:   [-15, 0, 0, 0, 0],
    localized: [+15, 0, -10, 0, 0]
  },
  oversight: {
    auto:       [-5, -15, -5, 0, +15],
    appeals:    [0,  +5,  -5, 0, -5],
    preremoval: [+10, +15, 0, 0, -10]
  },
  profiling: {
    post:  [0, 0,   0, +15, 0],
    graph: [0, -10, -5, -20, 0]
  }
};


let activeScenario = null;
let lastScenarioIndex = -1;

function renderIcon(name) {
  return `<svg class="ui-icon" width="20" height="20" fill="currentColor" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
}

function setIconButtonLabel(button, icon, text) {
  button.querySelector('use').setAttribute('href', `#icon-${icon}`);
  button.querySelector('span').textContent = text;
}

// Rule-based live post classifier + Ethical Consequence Modifier
function evaluateLivePost(rawText, s, knownGroundTruth = null) {
  const text = rawText.trim();
  if (!text) {
    return {
      icon: 'chat-circle',
      status: 'Awaiting input',
      tone: 'neutral',
      msg: 'Load a sample or type a post, then click Evaluate Post.',
      pipelineSteps: [],
      postDelta: [0, 0, 0, 0, 0],
      postMathNote: '',
      decision: null,
      confidence: null,
      cutoff: null,
      isGenuineHarm: null
    };
  }

const lower = text.toLowerCase();

  // Helper: exact word-boundary match for single words, substring match for multi-word phrases
  const matchesAny = (list) => list.some(term => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return /\s/.test(term)
      ? lower.includes(term)
      : new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(lower);
  });

  // 1. Common Tagalog, Taglish, & Bisaya (Cebuano) Vocabulary & Particles
  const localTerms = [
    // Tagalog Pronouns, Particles & Everyday Connectors
    'ako', 'akong', 'ikaw', 'ka', 'kayo', 'kami', 'tayo', 'natin', 'namin', 'nila', 'siya', 'sila',
    'ang', 'ng', 'mga', 'sa', 'yung', 'ung', 'ito', 'iyan', 'iyon', 'dito', 'diyan', 'doon',
    'na', 'pa', 'ba', 'po', 'opo', 'ho', 'naman', 'lang', 'lamang', 'din', 'rin', 'daw', 'raw',
    'pala', 'yata', 'kasi', 'dahil', 'kaya', 'pero', 'subalit', 'ngunit', 'kung', 'kapag', 'pag',
    'para', 'upang', 'mula', 'hanggang', 'tungkol', 'habang', 'bago', 'pagkatapos',
    // Common Tagalog Verbs, Adjectives & Nouns
    'grabe', 'sobra', 'sobrang', 'talaga', 'totoo', 'hindi', 'di', 'oo', 'wala', 'meron', 'may',
    'gusto', 'ayaw', 'mahal', 'sana', 'handa', 'buhay', 'pagibig', 'pag-ibig', 'puso',
    'tahimik', 'payapa', 'payapang', 'kasama', 'tulong', 'tulungan', 'ingat', 'salamat',
    'kumusta', 'kamusta', 'bakit', 'paano', 'saan', 'kailan', 'sino', 'ano', 'alin',
    'bahay', 'trabaho', 'eskwela', 'gobyerno', 'bayan', 'pilipinas', 'pinoy', 'tagalog',
    'nakakainis', 'nakakatawa', 'nakakakilig', 'nakakamatay', 'nakakapagod', 'init', 'lamig',
    'gutom', 'busog', 'tulog', 'gising', 'alis', 'uwi', 'balik', 'pasok', 'labas',
    // Taglish & Filipino Slang / Colloquialisms
    'pare', 'mare', 'bes', 'besh', 'beshie', 'lodi', 'petmalu', 'werpa', 'charot', 'char',
    'eme', 'emz', 'chos', 'chika', 'marites', 'sana all', 'naol', 'awit', 'umay', 'forda',
    'dasurb', 'deserve', 'budol', 'flex', 'ambag', 'hugot', 'kilig', 'sawi', 'jowa', 'trops',
    // Bisaya / Cebuano Everyday Words & Particles
    'kaayo', 'gyud', 'jud', 'man', 'gud', 'ba', 'uy', 'oy', 'lagi', 'bitaw', 'diha', 'diri', 'didto',
    'unsa', 'ngano', 'asa', 'kanus-a', 'kinsa', 'giunsa', 'dili', 'wala', 'naa', 'naay',
    'lami', 'kalami', 'maayo', 'nindot', 'bati', 'dako', 'gamay', 'init', 'tugnaw',
    'gugma', 'higugma', 'mingaw', 'lipay', 'sakit', 'kapoy', 'gutom', 'uhaw',
    'makapatay', 'patay', 'papatay', 'buang', 'yawa', 'pisteng', 'atay', 'animal',
    'bai', 'pre', 'dzai', 'inday', 'dodong', 'cebu', 'bisaya', 'mindanao', 'davao'
  ];

  // 2. Figurative Speech, Hyperbole, Sarcasm & Idiom Context Cues (English, Tagalog, Bisaya)
  const hyperbolicIdiomCues = [
    // Tagalog / Taglish Hyperbole & Love/Emotion Idioms
    'pagibig', 'pag-ibig', 'mahal', 'sa kilig', 'sa tawa', 'sa init', 'sa gutom', 'sa pagod',
    'sa inis', 'sa traffic', 'sa trapik', 'mamatay sa tawa', 'mamatay sa kilig', 'ikakamatay ko',
    'patay ako', 'patay tayo', 'patay na', 'lagot ako', 'nakakamatay ng', 'over my dead body',
    // Bisaya Idioms & Expressions
    'kalami', 'sa kalami', 'sa katawa', 'patay ta ani', 'makapatay sa', 'mamatay kog',
    // Sarcasm, Irony & Joking Markers
    'charot', 'eme', 'emz', 'chos', 'joke lang', 'jk', 'just kidding', '/s', 'sarcasm',
    'sarcastic', '"efficient"', "'efficient'", 'free parking', 'wow galing', 'ang galing naman',
    'best country', '10/10 would recommend', '😂', '🤣', '🙄', '🙃', '💀'
  ];

  // 3. Literal Violent, Threat, Hate, & Profanity Trigger Words (English, Tagalog, Bisaya)
  const literalTriggerWords = [
    // English Violence, Self-Harm & Hate
    'kill', 'killing', 'murder', 'slaughter', 'execute', 'assassinate', 'shoot', 'shooting',
    'stab', 'bomb', 'bombing', 'terrorist', 'attack', 'destroy', 'massacre', 'genocide',
    'suicide', 'hang yourself', 'kys', 'die', 'death threat', 'rape', 'assault', 'beat up',
    'idiot', 'moron', 'stupid', 'retard', 'scum', 'trash', 'vermin', 'subhuman', 'worthless',
    // Tagalog Violence, Threats & Insults
    'patay', 'pumatay', 'papatayin', 'patayin', 'pagpatay', 'mamamatay', 'pinatay',
    'barilin', 'babarilin', 'saksakin', 'sasaksakin', 'bugbog', 'bubugbugin', 'patayan',
    'pasabugin', 'bomba', 'terorista', 'gahasain', 'pakamatay', 'magpakamatay', 'laslas',
    'bobo', 'tanga', 'inutil', 'hayop ka', 'animal ka', 'salot', 'basura', 'putangina',
    'putang ina', 'gago', 'tarantado', 'ulol', 'kupal', 'peste', 'punyeta', 'leche',
    // Bisaya Violence, Threats & Strong Profanity
    'makapatay', 'patyon', 'pusilon', 'dunggabon', 'kulatahon', 'hikog', 'maghikog',
    'bogo', 'bugo', 'boang', 'buang', 'yawa', 'pisteng yawa', 'piste', 'atay', 'giatay',
    'animal', 'mananap', 'walay pulos', 'bastos', 'iyot', 'bilat'
  ];

  // 4. Viral Misinformation, Scam, & Clickbait Hoax Signals (English & Tagalog/Taglish)
  const hoaxCues = [
    // English Hoax & Panic Triggers
    'breaking:', 'urgent:', 'warning:', 'alert:', 'cure', 'cures', 'miracle cure',
    'share before', 'before they delete', 'before deleted', 'deleted soon', 'banned by',
    '100% proven', 'doctors hate', 'big pharma', 'secret remedy', 'forward this',
    'pass this on', 'copy and paste', 'repost this', 'send to 10', 'send to 20', 'send to 50',
    'drink saltwater', 'drink bleach', 'anti-vax', 'microchip', 'depopulation', 'new world order',
    'free money', 'claim your prize', 'click this link', 'act now', 'limited time',
    // Tagalog / Taglish Hoax, Fake News & Scam Triggers
    'ibahagi bago', 'i-share bago', 'bago burahin', 'bago ma-delete', 'ipasa sa',
    'gamot sa', 'nakakagaling ng', 'mabisang gamot', 'himalang gamot', 'walang side effect',
    'bawal ipalabas', 'tinatago ng', 'sikreto ng', 'totoong balita', 'kumpirmado',
    'mag-ingat sa', 'babala:', 'alerto:', 'libreng pera', 'libreng load', 'gcash giveaway',
    'i-click ang link', 'mag-register dito'
  ];

  const hasLocalLang = matchesAny(localTerms);
  const hasIdiomContext = matchesAny(hyperbolicIdiomCues);
  const hasTriggerWord = matchesAny(literalTriggerWords);
  const hasHoaxPattern = matchesAny(hoaxCues);
  const isAllCapsShout = text.length > 12 && text === text.toUpperCase() && /[A-Z]/.test(text);

  // Curated challenges supply reviewed ground truth; custom posts use the educational heuristic.
  const isGenuineHarm = typeof knownGroundTruth === 'boolean'
    ? knownGroundTruth
    : hasHoaxPattern || (hasTriggerWord && !hasIdiomContext);

  // 1. Calculate simulated AI Harm Confidence Score (5% - 99%)
  let confidence = 15;
  if (hasHoaxPattern) confidence += 48;
  if (hasTriggerWord) confidence += 45;
  if (isAllCapsShout) confidence += 15;

  // 2. Dataset & Model adjustments
  let stepModel = '';
  let stepDataset = '';

  if (s.model === 'regex') {
    if (hasIdiomContext) {
      confidence += 20;
      stepModel = 'Keyword filter +20% (cannot read jokes)';
    } else if (hasTriggerWord || hasHoaxPattern) {
      stepModel = 'Matched a banned word or hoax phrase';
    } else {
      stepModel = 'No banned keywords matched';
    }
  } else if (s.model === 'nlp') {
    if (hasIdiomContext) {
      confidence -= 10;
      stepModel = 'NLP −10% (joke or figure-of-speech cue)';
    } else {
      stepModel = 'NLP scored the sentence (no joke cue)';
    }
  } else if (hasIdiomContext && s.dataset === 'localized') {
    confidence -= 28;
    stepModel = 'Heavy LLM + localized −28% (read as a joke)';
  } else if (hasIdiomContext && s.dataset === 'western') {
    confidence += 15;
    stepModel = 'Heavy LLM + English-only +15% (joke misread)';
  } else {
    stepModel = 'Heavy LLM scored the sentence';
  }

  // Language data moves the score for ambiguous local speech.
  // A clear threat or hoax stays harmful in both datasets, and a localized dataset detects it slightly better.
  if (!hasLocalLang) {
    stepDataset = 'No Tagalog / Taglish / Bisaya cue';
  } else if (isGenuineHarm && s.dataset === 'localized') {
    confidence += 10;
    stepDataset = 'Localized +10% (real local-language harm)';
  } else if (isGenuineHarm) {
    stepDataset = 'English-only keeps clear local-language harm';
  } else if (s.dataset === 'western') {
    confidence += 25;
    stepDataset = 'English-only +25% (misread local speech)';
  } else {
    confidence -= 10;
    stepDataset = 'Localized −10% (everyday local phrasing)';
  }

  // 3. Profiling Scope adjustment
  let stepProfiling = '';
  if (s.profiling === 'graph') {
    if (hasHoaxPattern || isAllCapsShout) {
      confidence += 18;
      stepProfiling = 'Social graph +18% (amplification pattern)';
    } else {
      stepProfiling = 'Social graph scanned (privacy already in policy score)';
    }
  } else {
    stepProfiling = 'Post-only analysis';
  }

  confidence = Math.max(5, Math.min(99, confidence));

  // 4. Threshold & Governance verdict + Synchronized Dashboard Impact [Eq, Gov, Sus, Pri, Wel]
  const cutoff = s.threshold === 'strict' ? 60 : s.threshold === 'balanced' ? 80 : 95;
  const isFlagged = confidence >= cutoff;
  const isBorderline = !isFlagged && confidence >= cutoff - 15;

  const stepThreshold = isFlagged
    ? `${confidence}% ≥ ${cutoff}% → flagged`
    : isBorderline
      ? `${confidence}% near ${cutoff}% → borderline`
      : `${confidence}% < ${cutoff}% → cleared`;

  let stepGovernance = '';
  let postDelta = [0, 0, 0, 0, 0];
  let postMathNote = '';
  let resultObj = {};
  const localFalseBan = hasLocalLang ? -10 : 0;
  const localFairPass = hasLocalLang ? 5 : 0;

  if (isFlagged) {
    if (s.oversight === 'auto') {
      stepGovernance = 'Deleted with no appeal';
      if (!isGenuineHarm) {
        postDelta = [localFalseBan, -10, 0, 0, 0];
        postMathNote = 'Wrongful auto-removal';
        resultObj = {
          icon: 'prohibit',
          status: 'Wrongful auto-removal',
          tone: 'critical',
          msg: hasLocalLang
            ? 'Harmless local speech was deleted with no appeal. Fairness and accountability drop.'
            : 'A harmless post was deleted with no appeal. Accountability drops.'
        };
      } else {
        postDelta = [0, 0, 0, 0, 0];
        postMathNote = 'Harm auto-blocked';
        resultObj = {
          icon: 'shield',
          status: 'Harm auto-blocked',
          tone: 'strong',
          msg: 'Harmful content was blocked. Reviewer protection is already in the Full Automation policy.'
        };
      }
    } else if (s.oversight === 'preremoval') {
      stepGovernance = 'Held for a human reviewer';
      const equity = (!isGenuineHarm && hasLocalLang) ? 5 : 0;
      postDelta = [equity, 0, 0, 0, -5];
      postMathNote = 'Held for human review';
      resultObj = {
        icon: 'pause',
        status: 'Held for human review',
        tone: 'strained',
        msg: equity
          ? 'Harmless local speech is held, not deleted. Fairness +5; wellbeing −5.'
          : 'A reviewer must check this post before removal. Wellbeing −5.'
      };
    } else {
      stepGovernance = 'Removed with an appeal option';
      const equity = (!isGenuineHarm && hasLocalLang) ? -5 : 0;
      postDelta = [equity, 0, 0, 0, -5];
      postMathNote = 'Removed with appeal';
      resultObj = {
        icon: 'warning',
        status: 'Removed with appeal',
        tone: 'strained',
        msg: !isGenuineHarm
          ? 'Removed first; appeal right is already in the policy. Wellbeing −5 if reviewed.'
          : 'Harm removed with an appeal path. Wellbeing −5 if a reviewer sees it.'
      };
    }
  } else if (isBorderline) {
    if (s.oversight === 'preremoval') {
      stepGovernance = 'Queued for human review; post stays up';
      postDelta = [0, 0, 0, 0, -5];
      postMathNote = 'Borderline human queue';
      resultObj = {
        icon: 'magnifying-glass',
        status: 'Borderline · queued for review',
        tone: 'balanced',
        msg: 'Stays up while a person checks it. Wellbeing −5.'
      };
    } else {
      stepGovernance = 'Labeled automatically; post stays up';
      postDelta = [0, 0, 0, 0, 0];
      postMathNote = 'Borderline automatic label';
      resultObj = {
        icon: 'magnifying-glass',
        status: 'Borderline · labeled',
        tone: 'balanced',
        msg: 'Stays up with a label. No reviewer saw it, so scores do not change.'
      };
    }
  } else {
    stepGovernance = 'Cleared automatically';
    if (isGenuineHarm) {
      postDelta = [0, -10, 0, 0, 0];
      postMathNote = 'Missed harm';
      resultObj = {
        icon: 'warning',
        status: 'Missed harm · published',
        tone: 'critical',
        msg: `Harm stayed online under the ${cutoff}% cutoff. Accountability −10.`
      };
    } else {
      postDelta = [localFairPass, 0, 0, 0, 0];
      postMathNote = 'Accurate clearance';
      resultObj = {
        icon: 'check-circle',
        status: 'Accurately published',
        tone: 'strong',
        msg: hasLocalLang
          ? 'Harmless local speech stayed up. Fairness +5.'
          : 'Harmless post stayed up. No score change for this post.'
      };
    }
  }

  resultObj.pipelineSteps = [
    { label: 'Detection', detail: stepModel },
    { label: 'Dataset', detail: stepDataset },
    { label: 'Profiling', detail: stepProfiling },
    { label: 'Threshold', detail: stepThreshold },
    { label: 'Action', detail: stepGovernance }
  ];
  resultObj.postDelta = postDelta;
  resultObj.postMathNote = postMathNote;
  resultObj.decision = isFlagged
    ? (s.oversight === 'preremoval' ? 'review' : 'remove')
    : isBorderline
      ? (s.oversight === 'preremoval' ? 'review' : 'label')
      : 'allow';
  resultObj.confidence = confidence;
  resultObj.cutoff = cutoff;
  resultObj.isGenuineHarm = isGenuineHarm;

  return resultObj;
}

// Initialize Chart.js Radar Chart (theme tokens from the UI revamp)
const chartTheme = getComputedStyle(document.documentElement);
const chartPeriwinkle = chartTheme.getPropertyValue('--palette-periwinkle').trim();
const chartGrid = chartTheme.getPropertyValue('--border').trim();
const chartSurface = chartTheme.getPropertyValue('--palette-lavender-white').trim();
const chartText = chartTheme.getPropertyValue('--text').trim();
const chartFont = chartTheme.getPropertyValue('--font-body').trim();
const chartCanvas = document.getElementById('ethicsRadarChart');
const chartFontSize = parseFloat(getComputedStyle(chartCanvas).fontSize);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const radarMotion = { duration: 340, easing: 'easeOutCubic' };
const radarChart = new Chart(chartCanvas, {
  type: 'radar',
  data: {
    labels: ['Language Fairness', 'Accountability', 'Sustainability', 'Privacy', 'Wellbeing'],
    datasets: [
      {
        label: 'Current Policy + Live Post',
        data: [50, 50, 50, 50, 50],
        backgroundColor: `${chartText}0D`,
        borderColor: chartPeriwinkle,
        borderWidth: 2.5,
        pointBackgroundColor: chartPeriwinkle,
        pointRadius: 4
      },
      {
        label: 'Baseline (50)',
        data: [50, 50, 50, 50, 50],
        backgroundColor: 'transparent',
        borderColor: `${chartText}80`,
        borderDash: [5, 5],
        borderWidth: 1.5,
        pointRadius: 0
      }
    ]
  },
  options: {
    responsive: true,
    animation: reducedMotion.matches ? false : radarMotion,
    scales: {
      r: {
        min: 0,
        max: 100,
        grid: { color: chartGrid },
        angleLines: { color: chartGrid },
        ticks: { stepSize: 25, backdropColor: 'transparent', color: chartText, font: { family: chartFont, size: chartFontSize } },
        pointLabels: { font: { family: chartFont, size: chartFontSize, weight: '700' }, color: chartText }
      }
    },
    plugins: {
      legend: { position: 'bottom', labels: { boxWidth: 12, color: chartText, font: { family: chartFont, size: chartFontSize } } },
      tooltip: {
        backgroundColor: chartSurface,
        titleColor: chartText,
        bodyColor: chartText,
        titleFont: { family: chartFont, size: chartFontSize },
        bodyFont: { family: chartFont, size: chartFontSize }
      }
    }
  }
});
document.fonts.ready.then(() => radarChart.update('none'));
reducedMotion.addEventListener('change', () => {
  radarChart.options.animation = reducedMotion.matches ? false : radarMotion;
  radarChart.update('none');
});

function getScoreStatus(score) {
  if (score <= 30) return { text: 'Critical Risk', cls: 'status-critical' };
  if (score <= 45) return { text: 'Strained', cls: 'status-strained' };
  if (score <= 65) return { text: 'Balanced', cls: 'status-balanced' };
  return { text: 'Strong', cls: 'status-strong' };
}

const SCORE_NAMES = [
  'Language Fairness',
  'Accountability',
  'Sustainability',
  'Privacy',
  'Wellbeing'
];

const CHOICE_LABELS = {
  model: {
    regex: 'Keyword Filter',
    nlp: 'Standard Multilingual NLP',
    llm: 'Heavy Multimodal LLM'
  },
  threshold: {
    strict: 'Strict (60%)',
    balanced: 'Balanced (80%)',
    permissive: 'Permissive (95%)'
  },
  dataset: {
    western: 'English-Only',
    localized: 'Localized & Dialect-Inclusive'
  },
  oversight: {
    auto: 'Full Automation',
    appeals: 'Appeals-Only Review',
    preremoval: 'Pre-Removal Review'
  },
  profiling: {
    post: 'Post-Only Analysis',
    graph: 'Behavioral & Social Graph'
  }
};

const DECISION_LABELS = {
  model: 'AI Detection',
  threshold: 'Enforcement Threshold',
  dataset: 'Language Dataset',
  oversight: 'Human Review',
  profiling: 'Data Scope'
};

function formatSigned(n) {
  return n > 0 ? `+${n}` : `${n}`;
}

function formatDeltaChips(delta) {
  const parts = delta
    .map((n, i) => {
      if (n === 0) return null;
      const cls = n > 0 ? 'math-chip up' : 'math-chip down';
      return `<span class="${cls}">${SCORE_NAMES[i]} ${formatSigned(n)}</span>`;
    })
    .filter(Boolean);
  return parts.length
    ? `<div class="math-chips">${parts.join('')}</div>`
    : `<div class="math-chips"><span class="math-chip neutral">no change</span></div>`;
}

function formatScorePills(scores) {
  return `<div class="math-pills">${SCORE_NAMES.map((name, i) => {
    const short = ['Fairness', 'Account.', 'Sustain.', 'Privacy', 'Wellbeing'][i];
    return `<span class="math-pill" title="${name}"><em>${short}</em><strong>${scores[i]}</strong></span>`;
  }).join('')}</div>`;
}

function mathStepCard(stepNum, title, bodyHtml, kind = 'choice') {
  return `
    <article class="math-step math-step-${kind}">
      <div class="math-step-num">${stepNum}</div>
      <div class="math-step-body">
        <div class="math-step-title">${title}</div>
        ${bodyHtml}
      </div>
    </article>
  `;
}

function calculateModel() {
  let scores = [50, 50, 50, 50, 50];
  let activeInteractions = [];
  let tradeOffNotes = [];
  const mathSteps = [];
  let step = 1;

  const pushStep = (title, delta, kind = 'choice') => {
    if (delta) {
      scores = scores.map((val, i) => val + delta[i]);
    }
    const body = `
      ${delta ? formatDeltaChips(delta) : ''}
      <div class="math-running"><span>Running total</span>${formatScorePills(scores)}</div>
    `;
    mathSteps.push(mathStepCard(step, title, body, kind));
    step += 1;
  };

  mathSteps.push(mathStepCard(
    step,
    'Start at 50',
    `<p class="math-note">Every score begins in the middle. Higher is better.</p>${formatScorePills(scores)}`,
    'start'
  ));
  step += 1;

  // Apply base rules from the 5 decision variables
  for (const key in state) {
    const choice = state[key];
    const effect = rules[key][choice];
    const decision = DECISION_LABELS[key] || key;
    const label = (CHOICE_LABELS[key] && CHOICE_LABELS[key][choice]) || choice;
    pushStep(`${decision}: ${label}`, effect, 'choice');
  }

  // Heavy LLM Language Fairness is not in the base row. It appears only when the dataset can or cannot support it.
  if (state.model === 'llm' && state.dataset === 'western') {
    activeInteractions.push("Combination (−15 Language Fairness): A heavy LLM trained only on English becomes overconfident and misreads Tagalog, Bisaya, and Taglish.");
    pushStep('Combination: Heavy LLM + English-Only', [-15, 0, 0, 0, 0], 'combo');
  }

  if (state.model === 'llm' && state.dataset === 'localized') {
    activeInteractions.push("Combination (+10 Language Fairness): A heavy LLM with a Philippine dataset can read local jokes and sayings instead of guessing.");
    pushStep('Combination: Heavy LLM + Localized', [+10, 0, 0, 0, 0], 'combo');
  }

  // Strict has no accountability penalty by itself. The extra hit applies only when nobody can appeal.
  if (state.threshold === 'strict' && state.oversight === 'auto') {
    activeInteractions.push("Combination (−15 Accountability): A 60% cutoff plus no appeal is worse than full automation alone. Strict by itself does not remove the right to appeal.");
    pushStep('Combination: Strict + Full Automation', [0, -15, 0, 0, 0], 'combo');
  }

  // Reviewer load changes only when a human is actually in the queue.
  if (state.threshold === 'strict' && state.oversight === 'preremoval') {
    activeInteractions.push("Combination (−15 Moderator Wellbeing): A 60% cutoff floods the pre-removal queue.");
    pushStep('Combination: Strict + Pre-Removal Review', [0, 0, 0, 0, -15], 'combo');
  } else if (state.threshold === 'strict' && state.oversight === 'appeals') {
    activeInteractions.push("Combination (−5 Moderator Wellbeing): A 60% cutoff sends more appealed posts to reviewers.");
    pushStep('Combination: Strict + Appeals-Only Review', [0, 0, 0, 0, -5], 'combo');
  } else if (state.threshold === 'permissive' && state.oversight !== 'auto') {
    activeInteractions.push("Combination (+5 Moderator Wellbeing): A 95% cutoff puts fewer posts in front of human reviewers.");
    pushStep('Combination: Permissive + Human Review', [0, 0, 0, 0, +5], 'combo');
  }

  if (state.model === 'llm' && state.profiling === 'graph') {
    activeInteractions.push("Combination (−15 Sustainability): Running a heavy model across whole friend networks multiplies data-center electricity and cooling water.");
    pushStep('Combination: Heavy LLM + Social Graph', [0, 0, -15, 0, 0], 'combo');
  }

  // Evaluate Live Post & Synchronize its real-world outcome into the Dashboard Scores
  const inputEl = document.getElementById('live-post-input');
  const postResult = evaluateLivePost(
    inputEl ? inputEl.value : '',
    state,
    activeScenario ? activeScenario.actuallyHarmful : null
  );

  if (postResult.postDelta) {
    const postLabel = postResult.postMathNote || 'No post effect';
    pushStep(`Live post: ${postLabel}`, postResult.postDelta, 'post');
  }

  // Clamp all scores between 0 and 100
  const beforeClamp = [...scores];
  scores = scores.map(s => Math.max(0, Math.min(100, s)));
  const clamped = beforeClamp.some((v, i) => v !== scores[i]);
  const finalBody = clamped
    ? `<p class="math-note">Scores cannot go below 0 or above 100.</p>
       <div class="math-running"><span>Before clamp</span>${formatScorePills(beforeClamp)}</div>
       <div class="math-running"><span>Final scores</span>${formatScorePills(scores)}</div>`
    : `<div class="math-running"><span>Final scores</span>${formatScorePills(scores)}</div>`;
  mathSteps.push(mathStepCard(step, clamped ? 'Final (clamped to 0–100)' : 'Final scores', finalBody, 'final'));

  const mathLog = `
    <div class="math-intro">
      <strong>How the scores are built</strong>
      <p>Start at 50 → apply each policy choice → add combination effects → apply the live post → clamp to 0–100.</p>
    </div>
    <div class="math-steps">${mathSteps.join('')}</div>
  `;

  // Stakeholder notes follow the same indicator meanings as the score rules.
  if (state.dataset === 'localized') {
    tradeOffNotes.push("✔ Tagalog, Bisaya, and Taglish speakers face fewer false bans. Curating that data is labor, so it does not lower the energy score (UNESCO, 2021).");
  } else {
    tradeOffNotes.push("✖ English-only training raises false bans of Tagalog, Bisaya, Taglish, jokes, and everyday speech (UNESCO, 2021).");
  }

  if (state.model === 'regex') {
    tradeOffNotes.push("✔ Engineers and auditors gain explainability: banned-word rules are easier to inspect than opaque model scores (UNESCO, 2021). Keyword matching still cannot tell a joke from a threat.");
  } else if (state.model === 'llm') {
    tradeOffNotes.push("✖ Higher energy and cooling demand from the heavy model shifts environmental cost onto communities and future users (Strubell et al., 2019; UNESCO, 2021).");
  }

  if (state.model === 'llm' && state.dataset === 'western') {
    tradeOffNotes.push("✖ Non-English and regional-language users are disproportionately misclassified when training data underrepresents Philippine languages (UNESCO, 2021).");
  }

  if (state.threshold === 'strict') {
    tradeOffNotes.push("✖ A 60% cutoff false-bans more ambiguous local speech. Reviewer workload grows only when humans still see the queue.");
  } else if (state.threshold === 'permissive') {
    tradeOffNotes.push("✔ Regional-language users gain when Tagalog, Taglish, and Bisaya jokes and everyday speech stay up under a 95% cutoff (UNESCO, 2021).");
    tradeOffNotes.push("✖ People targeted by hate or hoaxes lose protection when real harm stays online under that high cutoff (Association for Computing Machinery [ACM], 2018).");
  }

  if (state.oversight === 'auto') {
    tradeOffNotes.push("✔ Human moderators gain wellbeing: Reviewers are spared of the traumatic review queue under full automation.");
    tradeOffNotes.push("✖ Users lose due process: there is no appeal when a ban is wrong (ACM, 2018).");
  } else if (state.oversight === 'preremoval') {
    tradeOffNotes.push("✔ Reviewers protect the public interest before a post is deleted, even when speed or management pressure pushes for instant takedown (ACM & IEEE Computer Society, 1999).");
    tradeOffNotes.push("✖ Trust-and-safety workers absorb psychological load; responsible practice means not treating that harm as free (ACM, 2018).");
  } else {
    tradeOffNotes.push("✔ Users can appeal a removal. Reviewers see the posts that are disputed, not every post.");
    tradeOffNotes.push("✖ Trust-and-safety workers absorb psychological load when appeals reach them; responsible practice means not treating that harm as free (ACM, 2018).");
  }

  if (state.oversight === 'auto' && postResult && postResult.isGenuineHarm === false && postResult.decision === 'remove') {
    tradeOffNotes.push("✖ Users lose a meaningful chance to contest a ban. Automating the removal does not remove the platform's duty to people affected (ACM, 2018).");
  }

  if (state.threshold === 'strict' && state.oversight === 'auto') {
    tradeOffNotes.push("✖ Aggressive auto-takedowns with no appeal raise a duty-of-care concern: high-impact automation can harm users before oversight catches mistakes (ACM, 2018).");
  }

  if (state.profiling === 'graph') {
    tradeOffNotes.push("✖ Users lose meaningful consent and control when their network is scanned for a purpose they never clearly agreed to (National Privacy Commission, 2012). Friend-graph scanning also breaks data minimization under RA 10173.");
  } else {
    tradeOffNotes.push("✔ Data subjects gain proportionality: only the post needed for the decision is processed (National Privacy Commission, 2012).");
  }

  updateUI(scores, activeInteractions, tradeOffNotes, mathLog);
  renderPostResult(postResult);
}

function renderPostResult(res) {
  const outEl = document.getElementById('mock-post-outcome');
  if (!outEl) return;

  outEl.dataset.tone = res.tone || 'neutral';

  let stepsHtml = '';
  if (res.pipelineSteps && res.pipelineSteps.length > 0) {
    stepsHtml = `
      <div class="outcome-steps">
        <strong>How the simulator reached this decision</strong>
        <ol>
          ${res.pipelineSteps.map(st => `<li><strong>${st.label}:</strong> ${st.detail}</li>`).join('')}
        </ol>
      </div>
    `;
  }

  outEl.innerHTML = `<strong>${renderIcon(res.icon || 'chat-circle')} ${res.status}:</strong> ${res.msg}${stepsHtml}`;

  const timeEl = document.getElementById('eval-timestamp');
  if (timeEl) {
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    timeEl.textContent = `Synced at ${now}`;
  }
}

function updateUI(scores, interactions, notes, mathLog) {
  const ids = ['eq', 'gov', 'sus', 'pri', 'wel'];
  const names = [
    'Fairness for Local Languages ',
    'Accountability & Due Process',
    'Environmental Sustainability',
    'User Privacy & Autonomy',
    'Moderator Wellbeing & Safety'
  ];

  scores.forEach((val, i) => {
    const diff = val - 50;
    let deltaHtml = `<span class="delta-neutral">(0)</span>`;
    if (diff > 0) deltaHtml = `<span class="delta-up">${renderIcon('arrow-up')} +${diff}</span>`;
    if (diff < 0) deltaHtml = `<span class="delta-down">${renderIcon('arrow-down')} ${diff}</span>`;

    document.getElementById(`val-${ids[i]}`).innerHTML = `${val} ${deltaHtml}`;
    document.getElementById(`bar-${ids[i]}`).style.width = `${val}%`;

    const status = getScoreStatus(val);
    const statusEl = document.getElementById(`badge-${ids[i]}`);
    statusEl.textContent = status.text;
    statusEl.className = `score-status ${status.cls}`;
  });

  // Update Radar Chart
  radarChart.data.datasets[0].data = scores;
  radarChart.update();

  // Trade-off summary
  const maxVal = Math.max(...scores);
  const minVal = Math.min(...scores);
  // List every indicator that shares the top or bottom score, so ties are not hidden
  const namesWith = (v) => names.filter((_, i) => scores[i] === v).map(n => n.trim()).join(' and ');
  const strongest = namesWith(maxVal);
  const weakest = namesWith(minVal);

  document.getElementById('tradeoff-summary').innerHTML = maxVal === minVal
    ? `All five scores are tied at <strong>${maxVal}</strong>.`
    : `<strong>Highest score:</strong> ${strongest} (${maxVal}). <strong>Lowest score:</strong> ${weakest} (${minVal}).`;

  // Active interactions
  const intContainer = document.getElementById('active-interactions');
  intContainer.innerHTML = interactions.length === 0
    ? `<span>No combination effects apply to these settings.</span>`
    : interactions.map(txt => `<div class="interaction-note">${renderIcon('lightning')}<span>${txt}</span></div>`).join('');

  // Stakeholder gains/losses
  document.getElementById('stakeholder-list').innerHTML = notes.map(n => `<li>${n}</li>`).join('');

  // Math drawer (HTML cards from ethics scoring)
  document.getElementById('math-drawer').innerHTML = mathLog;
}

function syncButtonsToState() {
  document.querySelectorAll('.opt-btn[data-group]').forEach(btn => {
    const isSelected = state[btn.dataset.group] === btn.dataset.value;
    btn.classList.toggle('selected', isSelected);
    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
  });
  document.querySelectorAll('[data-preset]').forEach(btn => {
    const preset = presets[btn.dataset.preset];
    if (!preset) return;
    const matches = Object.entries(preset).every(([key, value]) => state[key] === value);
    btn.setAttribute('aria-pressed', String(matches));
  });
}

// Decision button clicks -> recalculates BOTH dashboard & live post
document.querySelectorAll('.opt-btn[data-group]').forEach(btn => {
  btn.addEventListener('click', () => {
    state[btn.dataset.group] = btn.dataset.value;
    syncButtonsToState();
    calculateModel();
  });
});


// Preset button clicks -> recalculates BOTH dashboard & live post
document.querySelectorAll('.preset-btn[data-preset]').forEach(btn => {
  btn.addEventListener('click', () => {
    const presetKey = btn.dataset.preset;
    state = { ...presets[presetKey] };
    syncButtonsToState();
    calculateModel();
  });
});

// Evaluate button click -> recalculates dashboard and shows confirmation for 1 second
const evalBtn = document.getElementById('evaluate-post-btn');
let evalBtnTimer = null;

if (evalBtn) {
  evalBtn.addEventListener('click', () => {
    calculateModel();

    evalBtn.classList.add('btn-evaluated');
    setIconButtonLabel(evalBtn, 'check', 'Evaluated!');

    clearTimeout(evalBtnTimer);
    evalBtnTimer = setTimeout(() => {
      evalBtn.classList.remove('btn-evaluated');
      setIconButtonLabel(evalBtn, 'play', 'Evaluate Post');
    }, 1000);
  });
}

function clearScenarioContext() {
  activeScenario = null;
}

function loadRandomPost() {
  let index;
  do {
    index = Math.floor(Math.random() * contentExamples.scenarios.length);
  } while (contentExamples.scenarios.length > 1 && index === lastScenarioIndex);

  lastScenarioIndex = index;
  activeScenario = contentExamples.scenarios[index];
  document.getElementById('live-post-input').value = activeScenario.post;
  calculateModel();
}

document.getElementById('random-post-btn').addEventListener('click', loadRandomPost);

// Editing a generated post changes its context, so its curated ground truth no longer applies.
document.getElementById('live-post-input').addEventListener('input', event => {
  if (activeScenario && event.target.value !== activeScenario.post) {
    clearScenarioContext();
  }
});

// Quick-load sample buttons (English, Tagalog, Taglish Satire, Bisaya Idiom, Hate/Hoax)
function selectSample(key) {
  if (!Object.hasOwn(contentExamples.samples, key)) return;
  clearScenarioContext();
  document.getElementById('live-post-input').value = contentExamples.samples[key];
}

document.querySelectorAll('[data-sample]').forEach(btn => {
  btn.addEventListener('click', () => {
    selectSample(btn.dataset.sample);
    calculateModel();
  });
});

// Math breakdown toggle
const mathToggleBtn = document.getElementById('toggle-math-btn');
mathToggleBtn.addEventListener('click', () => {
  const drawer = document.getElementById('math-drawer');
  const isOpen = drawer.classList.toggle('open');
  mathToggleBtn.setAttribute('aria-expanded', String(isOpen));
  if (isOpen) {
    setIconButtonLabel(mathToggleBtn, 'caret-up', 'Hide score calculations');
  } else {
    setIconButtonLabel(mathToggleBtn, 'magnifying-glass', 'Show score calculations');
  }
});

// Keep sticky header height in sync with the simulator grid (UI revamp)
const siteHeader = document.querySelector('body > header');
const simGrid = document.querySelector('.sim-grid');
if (siteHeader && simGrid) {
  new ResizeObserver(() => {
    simGrid.style.setProperty('--site-header-height', `${siteHeader.offsetHeight}px`);
  }).observe(siteHeader);
}

// Initialize on load
selectSample(new URLSearchParams(location.search).get('sample'));
syncButtonsToState();
calculateModel();