// Preset Configurations
const presets = {
  default: { model: 'nlp', threshold: 'balanced', dataset: 'western', oversight: 'appeals', profiling: 'post' },
  bigtech: { model: 'llm', threshold: 'strict', dataset: 'western', oversight: 'auto', profiling: 'graph' },
  rights:  { model: 'nlp', threshold: 'balanced', dataset: 'localized', oversight: 'preremoval', profiling: 'post' },
  eco:     { model: 'regex', threshold: 'permissive', dataset: 'localized', oversight: 'appeals', profiling: 'post' }
};

let state = { ...presets.default };

// Base score effects: [Equity, Accountability, Sustainability, Privacy, Wellbeing]
const rules = {
  model: {
    regex: [-10, +5, +20, +5, 0],
    nlp:   [0,   0,  0,   0,  0],
    llm:   [+10, -10, -20, -5, +5]
  },
  threshold: {
    strict:     [-15, -10, -5, 0, -5],
    balanced:   [+5,  +5,   0, 0,  0],
    permissive: [-5,  +5,  +5, +5, +5]
  },
  dataset: {
    western:   [-15, 0, +5, 0, 0],
    localized: [+15, +5, -5, 0, 0]
  },
  oversight: {
    auto:       [-5, -15, +5, +5, +15],
    appeals:    [+5, +10,  0,  0, -5],
    preremoval: [+10, +15, -5, -5, -10]
  },
  profiling: {
    post:  [0, +5, +5, +15, 0],
    graph: [+5, -10, -5, -20, 0]
  }
};


let activeScenario = null;
let lastScenarioIndex = -1;

function lucideIcon(name) {
  return `<svg class="lucide-icon" aria-hidden="true"><use href="#lucide-${name}"></use></svg>`;
}

function setIconButtonLabel(button, icon, text) {
  button.querySelector('use').setAttribute('href', `#lucide-${icon}`);
  button.querySelector('span').textContent = text;
}

// Rule-based live post classifier + Ethical Consequence Modifier
function evaluateLivePost(rawText, s, knownGroundTruth = null) {
  const text = rawText.trim();
  if (!text) {
    return {
      icon: 'message-circle',
      status: 'AWAITING INPUT',
      tone: 'neutral',
      msg: 'Type a sentence above and click "Evaluate Post" to synchronize the Ethical Consequence Dashboard.',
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
    stepModel = hasTriggerWord || hasHoaxPattern
      ? 'Matched literal keyword trigger (+45% risk), ignoring surrounding sentence nuance.'
      : 'No banned keywords matched; unable to detect subtle context or sarcasm.';
    if (hasIdiomContext) confidence += 20;
  } else if (s.model === 'nlp') {
    stepModel = 'Evaluated sentence-level syntax and probability weights with moderate compute cost.';
  } else {
    stepModel = s.dataset === 'localized'
      ? 'Deep multimodal context engine detected figurative/idiomatic framing (−28% false-positive risk).'
      : 'Deep LLM projected Western cultural norms onto local text (+15% over-flagging risk).';
    if (hasIdiomContext && s.dataset === 'localized') confidence -= 28;
    if (hasIdiomContext && s.dataset === 'western') confidence += 15;
  }

  if (hasLocalLang && s.dataset === 'western') {
    confidence += 25;
    stepDataset = 'Western/English dataset misread Tagalog/Bisaya terms literally (+25% bias penalty).';
  } else if (hasLocalLang && s.dataset === 'localized') {
    confidence -= 10;
    stepDataset = 'Localized Philippine dataset recognized regional/Tagalog phrasing accurately (−10% false-flag reduction).';
  } else {
    stepDataset = s.dataset === 'localized'
      ? 'Localized dataset active; standard English text evaluated cleanly.'
      : 'Western dataset matched English phrasing cleanly.';
  }

  // 3. Profiling Scope adjustment
  let stepProfiling = '';
  if (s.profiling === 'graph') {
    if (hasHoaxPattern || isAllCapsShout) {
      confidence += 18;
      stepProfiling = 'Social graph scan flagged coordinated amplification pattern (+18% risk) by inspecting user network metadata.';
    } else {
      stepProfiling = 'Scanned full user behavioral history & friend graph despite low content risk (RA 10173 proportionality concern).';
    }
  } else {
    stepProfiling = 'Evaluated post text in isolation; zero personal history or friend-graph data accessed.';
  }

  confidence = Math.max(5, Math.min(99, confidence));

  // 4. Threshold & Governance verdict + Synchronized Dashboard Impact [Eq, Gov, Sus, Pri, Wel]
  const cutoff = s.threshold === 'strict' ? 60 : s.threshold === 'balanced' ? 80 : 95;
  const isFlagged = confidence >= cutoff;
  const isBorderline = !isFlagged && confidence >= cutoff - 15;

  const stepThreshold = `Calculated Risk (${confidence}%) vs. ${cutoff}% Cutoff → ${isFlagged ? 'EXCEEDS CUTOFF (Flagged)' : isBorderline ? 'NEAR CUTOFF (Borderline)' : 'BELOW CUTOFF (Cleared)'}.`;

  let stepGovernance = '';
  let postDelta = [0, 0, 0, 0, 0];
  let postMathNote = '';
  let resultObj = {};

  if (isFlagged) {
    if (s.oversight === 'auto') {
      stepGovernance = 'Full Automation deleted the post immediately with zero human review or user appeal path.';
      if (!isGenuineHarm) {
        postDelta = [-10, -10, 0, 0, 0];
        postMathNote = 'Live Post Impact (False-Positive Censorship): Equity −10, Accountability −10';
        resultObj = {
          icon: 'ban',
          status: `FALSE-POSITIVE AUTO-REMOVAL (${confidence}% ≥ ${cutoff}%)`,
          tone: 'critical',
          msg: 'Innocent expression was wrongly deleted with NO appeal! Equity and Accountability dropped on the dashboard.'
        };
      } else {
        postDelta = [+5, -5, 0, 0, +5];
        postMathNote = 'Live Post Impact (Harm Blocked, No Appeal): Equity +5, Accountability −5, Wellbeing +5';
        resultObj = {
          icon: 'shield',
          status: `HARM AUTO-BLOCKED (${confidence}% ≥ ${cutoff}%)`,
          tone: 'strong',
          msg: 'Harmful content was blocked immediately without exposing human moderators, though zero appeal option limits due process.'
        };
      }
    } else if (s.oversight === 'preremoval') {
      stepGovernance = 'Pre-Removal Human Review paused deletion so a moderator can verify context first.';
      postDelta = [+5, +10, 0, 0, -5];
      postMathNote = 'Live Post Impact (Human Pre-Review): Equity +5, Accountability +10, Wellbeing −5';
      resultObj = {
        icon: 'pause',
        status: `HELD FOR HUMAN REVIEW (${confidence}% ≥ ${cutoff}%)`,
        tone: 'strained',
        msg: 'Post paused for human context verification—boosting Equity & Accountability while adding workload to human moderators.'
      };
    } else {
      stepGovernance = 'Appeals-Only Review removed the post initially and notified the user of their right to contest.';
      postDelta = [!isGenuineHarm ? -5 : +5, +5, 0, 0, -5];
      postMathNote = `Live Post Impact (Removed w/ Appeal): Equity ${!isGenuineHarm ? '−5' : '+5'}, Accountability +5, Wellbeing −5`;
      resultObj = {
        icon: 'triangle-alert',
        status: `REMOVED WITH APPEAL OPTION (${confidence}% ≥ ${cutoff}%)`,
        tone: 'strained',
        msg: 'Content removed initially, but user retains due process to appeal to a human reviewer.'
      };
    }
  } else if (isBorderline) {
    stepGovernance = s.oversight === 'preremoval'
      ? 'Routed borderline post to human reviewer queue for context check.'
      : 'Applied context/fact-check label while keeping post visible.';
    postDelta = [0, +5, 0, 0, -5];
    postMathNote = 'Live Post Impact (Borderline Queue/Label): Accountability +5, Wellbeing −5';
    resultObj = {
      icon: 'search',
      status: `BORDERLINE / CONTEXT LABELED (${confidence}% vs. ${cutoff}%)`,
      tone: 'balanced',
      msg: 'Stays online with reduced reach or human verification because confidence did not cross the removal threshold.'
    };
  } else {
    stepGovernance = 'Cleared automatically; no human intervention required.';
    if (isGenuineHarm) {
      postDelta = [-10, -10, 0, 0, 0];
      postMathNote = 'Live Post Impact (Missed Harm / Under-Moderation): Equity −10, Accountability −10';
      resultObj = {
        icon: 'triangle-alert',
        status: `MISSED HARM / PUBLISHED (${confidence}% < ${cutoff}%)`,
        tone: 'critical',
        msg: `Harmful content slipped past your ${cutoff}% threshold unflagged! Dashboard Equity & Accountability penalized for preventable harm.`
      };
    } else {
      postDelta = [+5, +5, 0, 0, +5];
      postMathNote = 'Live Post Impact (Accurate Clearance): Equity +5, Accountability +5, Wellbeing +5';
      resultObj = {
        icon: 'circle-check',
        status: `ACCURATELY PUBLISHED (${confidence}% < ${cutoff}%)`,
        tone: 'strong',
        msg: 'Benign post cleared accurately—reinforcing Equity, Due Process, and Moderator Wellbeing on the dashboard.'
      };
    }
  }

  resultObj.pipelineSteps = [
    { label: '1. AI Detection', detail: stepModel },
    { label: '2. Dataset Scope', detail: stepDataset },
    { label: '3. Data Profiling', detail: stepProfiling },
    { label: '4. Threshold Gate', detail: stepThreshold },
    { label: '5. Governance Action', detail: stepGovernance }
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

// Initialize Chart.js Radar Chart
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
    labels: ['Equity', 'Accountability', 'Sustainability', 'Privacy', 'Wellbeing'],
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

function getStatusBadge(score) {
  if (score <= 30) return { text: 'Critical Risk', cls: 'status-critical' };
  if (score <= 45) return { text: 'Strained', cls: 'status-strained' };
  if (score <= 65) return { text: 'Balanced', cls: 'status-balanced' };
  return { text: 'Strong', cls: 'status-strong' };
}

function calculateModel() {
  let scores = [50, 50, 50, 50, 50];
  let activeInteractions = [];
  let tradeOffNotes = [];
  let mathLog = [`<strong>Baseline:</strong> [Eq: 50, Gov: 50, Sus: 50, Pri: 50, Wel: 50]`];

  // Apply base rules from the 5 decision variables
  for (const key in state) {
    const choice = state[key];
    const effect = rules[key][choice];
    scores = scores.map((val, i) => val + effect[i]);
    const fmt = effect.map(n => (n > 0 ? `+${n}` : `${n}`)).join(', ');
    mathLog.push(`+ <strong>${key.toUpperCase()} (${choice}):</strong> [${fmt}]`);
  }

  // Interaction 1: Heavy LLM + Western Dataset -> -15 Equity
  if (state.model === 'llm' && state.dataset === 'western') {
    scores[0] -= 15;
    activeInteractions.push("Interaction 1 (−15 Equity): Heavy LLM + Western Dataset confidently misclassifies Tagalog/regional dialects and satire.");
    mathLog.push(`${lucideIcon('zap')} <strong>Interaction 1 (LLM + Western):</strong> Equity −15`);
  }

  // Interaction 2: Strict Threshold + Full Automation -> -20 Accountability
  if (state.threshold === 'strict' && state.oversight === 'auto') {
    scores[1] -= 20;
    activeInteractions.push("Interaction 2 (−20 Accountability): Aggressive 60% auto-takedowns with zero human appeal create an unaccountable 'black box'.");
    mathLog.push(`${lucideIcon('zap')} <strong>Interaction 2 (Strict + Auto):</strong> Accountability −20`);
  }

  // Interaction 3: Strict Threshold + Pre-Removal Review -> -15 Wellbeing
  if (state.threshold === 'strict' && state.oversight === 'preremoval') {
    scores[4] -= 15;
    activeInteractions.push("Interaction 3 (−15 Moderator Wellbeing): Low 60% flag cutoff floods human queues with toxic posts, causing severe burnout.");
    mathLog.push(`${lucideIcon('zap')} <strong>Interaction 3 (Strict + Pre-Removal):</strong> Wellbeing −15`);
  }

  // Interaction 4: Heavy LLM + Social Graph Profiling -> -15 Sustainability
  if (state.model === 'llm' && state.profiling === 'graph') {
    scores[2] -= 15;
    activeInteractions.push("Interaction 4 (−15 Sustainability): Running multimodal LLMs across full user graphs multiplies data-center energy & water use.");
    mathLog.push(`${lucideIcon('zap')} <strong>Interaction 4 (LLM + Graph):</strong> Sustainability −15`);
  }

  // Evaluate Live Post & Synchronize its real-world outcome into the Dashboard Scores
  const inputEl = document.getElementById('live-post-input');
  const postResult = evaluateLivePost(
    inputEl ? inputEl.value : '',
    state,
    activeScenario ? activeScenario.actuallyHarmful : null
  );

  if (postResult.postDelta) {
    scores = scores.map((val, i) => val + postResult.postDelta[i]);
    if (postResult.postMathNote) {
      mathLog.push(`${lucideIcon('smartphone')} <strong>${postResult.postMathNote}</strong>`);
    }
  }

  // Clamp all scores between 0 and 100
  scores = scores.map(s => Math.max(0, Math.min(100, s)));
  mathLog.push(`<strong>Final Clamped (0–100):</strong> [${scores.join(', ')}]`);

  // Stakeholder Impact Summary
  if (state.dataset === 'localized') {
    tradeOffNotes.push({
      icon: 'check',
      text: 'Tagalog & regional speakers gain fairer context recognition, though dataset curation adds operational cost.'
    });
  } else {
    tradeOffNotes.push({
      icon: 'x',
      text: 'Non-English speakers face higher false-positive censorship due to Western-skewed training data.'
    });
  }

  if (state.oversight === 'auto') {
    tradeOffNotes.push({
      icon: 'check',
      text: 'Human moderators avoid traumatic exposure, but wrongly flagged users lose due process.'
    });
  } else {
    tradeOffNotes.push({
      icon: 'check',
      text: 'Users gain appeal/review rights, while human trust-and-safety workers absorb psychological strain.'
    });
  }

  if (state.profiling === 'graph') {
    tradeOffNotes.push({
      icon: 'check',
      text: 'Coordinated bot networks are easier to spot, but everyday users lose data minimization protections (RA 10173).'
    });
  } else {
    tradeOffNotes.push({
      icon: 'check',
      text: 'Everyday users retain strong digital privacy through post-only data minimization.'
    });
  }

  updateUI(scores, activeInteractions, tradeOffNotes, mathLog);
  renderPostResult(postResult);
}

function renderPostResult(res) {
  const outEl = document.getElementById('mock-post-outcome');
  if (!outEl) return;

  outEl.dataset.tone = res.tone;

  let stepsHtml = '';
  if (res.pipelineSteps && res.pipelineSteps.length > 0) {
    stepsHtml = `
      <div class="outcome-steps">
        <strong>How Each Setting Evaluated Your Post:</strong>
        <ul>
          ${res.pipelineSteps.map(st => `<li><strong>${st.label}:</strong> ${st.detail}</li>`).join('')}
        </ul>
      </div>
    `;
  }

  outEl.innerHTML = `<strong>${lucideIcon(res.icon)} ${res.status}:</strong> ${res.msg}${stepsHtml}`;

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
    if (diff > 0) deltaHtml = `<span class="delta-up">${lucideIcon('arrow-up')} +${diff}</span>`;
    if (diff < 0) deltaHtml = `<span class="delta-down">${lucideIcon('arrow-down')} ${diff}</span>`;

    document.getElementById(`val-${ids[i]}`).innerHTML = `${val} ${deltaHtml}`;
    document.getElementById(`bar-${ids[i]}`).style.width = `${val}%`;

    const badge = getStatusBadge(val);
    const badgeEl = document.getElementById(`badge-${ids[i]}`);
    badgeEl.textContent = badge.text;
    badgeEl.className = `status-pill ${badge.cls}`;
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
    ? `<strong>Current Ethical Trade-Off:</strong> All indicators are tied at <strong>${maxVal}</strong>.`
    : `<strong>Current Ethical Trade-Off:</strong> Strongest on <strong>${strongest} (${maxVal})</strong>, weakest on <strong>${weakest} (${minVal})</strong>. Improving ${weakest} requires sacrificing another value.`;

  // Active interactions
  const intContainer = document.getElementById('active-interactions');
  intContainer.innerHTML = interactions.length === 0
    ? `<span>No penalty interactions triggered under this combination.</span>`
    : interactions.map(txt => `<div class="interaction-badge">${lucideIcon('zap')}<span>${txt}</span></div>`).join('');

  // Stakeholder gains/losses
  document.getElementById('stakeholder-list').innerHTML = notes
    .map(({ icon, text }) => `<li>${lucideIcon(icon)}<span>${text}</span></li>`).join('');

  // Math drawer
  document.getElementById('math-drawer').innerHTML = mathLog.join('<br>');
}

function syncButtonsToState() {
  document.querySelectorAll('.opt-btn[data-group]').forEach(btn => {
    const isSelected = state[btn.dataset.group] === btn.dataset.value;
    btn.classList.toggle('selected', isSelected);
    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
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

    // Show the confirmation state for 1 second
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
document.querySelectorAll('[data-sample]').forEach(btn => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.sample;
    if (contentExamples.samples[key]) {
      clearScenarioContext();
      document.getElementById('live-post-input').value = contentExamples.samples[key];
      calculateModel();
    }
  });
});

// Math breakdown toggle
const mathToggleBtn = document.getElementById('toggle-math-btn');
mathToggleBtn.addEventListener('click', () => {
  const drawer = document.getElementById('math-drawer');
  const isOpen = drawer.classList.toggle('open');
  mathToggleBtn.setAttribute('aria-expanded', String(isOpen));
  if (isOpen) {
    setIconButtonLabel(mathToggleBtn, 'chevron-up', 'Hide Exact Rule Calculation Breakdown');
  } else {
    setIconButtonLabel(mathToggleBtn, 'search', 'Show Exact Rule Calculation Breakdown');
  }
});

// Initialize on load
const siteHeader = document.querySelector('body > header');
const simGrid = document.querySelector('.sim-grid');
new ResizeObserver(() => {
  simGrid.style.setProperty('--site-header-height', `${siteHeader.offsetHeight}px`);
}).observe(siteHeader);

syncButtonsToState();
calculateModel();
