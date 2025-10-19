// script.js
let dataset = null;

// JSON laden: erst Import, Fallback fetch
async function loadDataset() {
  if (dataset) return dataset;

  // 1) Versuch: JSON-Module (moderner Weg, braucht Server + richtigen MIME)
  try {
    const mod = await import('./training-data.json', { assert: { type: 'json' } });
    dataset = mod.default;
    return dataset;
  } catch (_) {
    // 2) Fallback: fetch()
    try {
      const res = await fetch('./training-data.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
      dataset = await res.json();
      return dataset;
    } catch (e) {
      const plan = document.getElementById('plan');
      if (plan) {
        plan.innerHTML = `<div class="plan-item">Fehler beim Laden der Trainingsdaten: ${e.message}.<br>Bitte die Seite über einen lokalen Server öffnen (z. B. VS Code „Live Server“).</div>`;
      }
      throw e;
    }
  }
}

function showStrengthFocus() {
  const trainingType = document.getElementById('training-type').value;
  const container = document.getElementById('strength-focus-container');
  container.style.display = (trainingType === 'strength') ? 'block' : 'none';
}

// UI->Daten-Mapping, um Schreibweisen zu vereinheitlichen
function normalizeSelections({ seasonTiming, equipment, ...rest }) {
  const seasonMap = { inseason: 'in-season', offseason: 'off-season' };
  const equipMap  = { 'no equipment': 'no-equipment', gym: 'gym', '': '' };

  return {
    seasonTiming: seasonMap[seasonTiming] ?? seasonTiming,
    equipment: equipMap[equipment] ?? equipment,
    ...rest,
  };
}

async function generatePlan() {
  const raw = {
    type: document.getElementById('training-type').value,
    seasonTiming: document.getElementById('season-timing').value,
    intensity: document.getElementById('intensity').value,
    cyclePhase: document.getElementById('cycle-phase').value,
    equipment: document.getElementById('equipment').value,
    duration: document.getElementById('duration').value,
    strengthFocus: document.getElementById('strength-focus').value,
  };
  const { type, seasonTiming, intensity, cyclePhase, equipment, duration, strengthFocus } =
    normalizeSelections(raw);

  const planElement = document.getElementById('plan');

  if (!type || !raw.seasonTiming || !intensity || !cyclePhase || !raw.equipment || !duration || (type === 'strength' && !strengthFocus)) {
    planElement.innerText = "Bitte alle Felder ausfüllen!";
    return;
  }

  // Daten sicher laden (Import oder Fetch)
  let data;
  try {
    data = await loadDataset();
  } catch {
    // Fehler bereits im Fallback behandelt
    return;
  }

  // passenden Datensatz finden (mit unterschiedlicher Intensitätslogik)
const entry = (data.trainingData || []).find(item => {
  if (item.type !== type) return false;

  const seasonOk   = item.seasonTiming === seasonTiming || item.seasonTiming === 'full-season';
  const durationOk = item.duration === duration;

  // Equipment nur prüfen, wenn vorhanden
  const equipmentOk = ('equipment' in item) ? (item.equipment === equipment) : true;

  if (!(seasonOk && durationOk && equipmentOk)) return false;

  // Typ-spezifische Intensitätslogik:
  if (type === 'strength') {
    // Bei Kraft: Intensität NICHT filtern, nur Strength-Fokus muss passen
    return item.strengthFocus === strengthFocus;
  } else {
    // Bei Endurance/Speed: Intensität MUSS (falls im Datensatz vorhanden) passen
    const intensityOk = ('intensity' in item) ? (item.intensity === intensity) : true;
    return intensityOk;
  }
});


  if (!entry) {
    planElement.innerText = "Entschuldige, zu dieser Kombination ist kein Trainingsplan verfügbar. Versuche es mit anderen Optionen.";
    return;
  }

  let content = `<h3 class="plan-heading">Dein Trainingsplan</h3><ul class="plan-list">`;

  // Zyklus-Hinweis
  if (cyclePhase === "menstruation" || cyclePhase === "prämenstruation") {
  content += `<li class="plan-item warmup">Warm Up: Fokus auf Mobilität.</li>`;
} else if (cyclePhase === "follicular" || cyclePhase === "luteal") {
  content += `<li class="plan-item warmup">Warm Up: Fokus auf Stabilität.</li>`;
}
  // Übungen (auch "exersises" tolerieren)
  const exercises = entry.exercises ?? entry.exersises ?? [];
  exercises.forEach(ex => {
    const repsFactor = intensity === 'high' ? 1.2 : intensity === 'low' ? 0.8 : 1;
    const baseReps = ex.repetitions != null ? Number(ex.repetitions) : null;
    const reps = baseReps != null && !Number.isNaN(baseReps) ? Math.round(baseReps * repsFactor) : null;

    let line = `${ex.name}`;
    if (ex.sets && reps) line += ` (${ex.sets} Sätze à ${reps} Wiederholungen)`;
    else if (ex.sets) line += ` (${ex.sets} Sätze)`;
    else if (reps) line += ` (${reps} Wiederholungen)`;

    content += `<li class="plan-item">${line}</li>`;
  });

  content += '</ul>';
  planElement.innerHTML = content;
}

// Exporte für onClick/Change (optional)
window.generatePlan = generatePlan;
window.showStrengthFocus = showStrengthFocus;

// Event Listener
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('training-type').addEventListener('change', showStrengthFocus);
  document.getElementById('generate-plan').addEventListener('click', generatePlan);
});
