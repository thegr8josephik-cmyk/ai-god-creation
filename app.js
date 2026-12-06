"use strict";

(() => {
  const SAVE_KEY = "everennia.save.v1";
  const TUTORIAL_KEY = "everennia.tutorial.v1";
  const SCHEMA = "everennia.save/1";
  const ROOT = "qwen_assets_packs/";
  const MAX_VFX = 50;
  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => [...(root || document).querySelectorAll(selector)];
  const canvas = $("#game-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const panel = $("#panel");
  const content = $("#panel-content");
  const tutorialGuide = $("#tutorial-guide");
  const items = {
    "cinder-shard": ["Cinder Shard", 47, "Fire", "material", "common"],
    "stone-guard": ["Stone Guard", 134, "Stone", "material", "common"],
    "moon-crystal": ["Moon Crystal", 89, "Arcane", "material", "rare"],
    "ember-charm": ["Ember Charm", 102, "Fire", "trait", "rare"],
    "ember-sigil": ["Ember Sigil", 89, "Fire", "crafted", "epic"],
    "prism-core": ["Prism Core", 89, "Arcane", "crafted", "epic"],
    "warden-crest": ["Warden Crest", 134, "Stone", "crafted", "epic"],
    "field-sword": ["Field Sword", 47, "Steel", "weapon", "common"],
    "field-axe": ["Field Axe", 52, "Steel", "weapon", "common"],
    "ranger-bow": ["Ranger Bow", 68, "Wild", "weapon", "rare"],
    "arcane-staff": ["Arcane Staff", 89, "Arcane", "weapon", "rare"],
    "quick-dagger": ["Quick Dagger", 102, "Steel", "weapon", "rare"],
    "aegis-shield": ["Aegis Shield", 134, "Stone", "trait", "rare"]
  };
  const mutations = [
    { id: "strength-speed", name: "Weight of the World", rarity: "rare", gains: ["+100 Strength"], costs: ["−100 Speed"], details: "Double base damage; movement speed is halved." },
    { id: "critical-vitality", name: "Glass Comet", rarity: "epic", gains: ["+50% Crit Damage"], costs: ["−30% Max HP"], details: "Critical hits strike harder, but maximum vitality shrinks." },
    { id: "projectile-tempo", name: "Many-Fanged Star", rarity: "epic", gains: ["+2 Projectile Count"], costs: ["−40% Attack Speed"], details: "Release two additional projectiles at a slower cadence." },
    { id: "experience-healing", name: "Hungry Archive", rarity: "mythic", gains: ["+100% XP Gain"], costs: ["−50% Healing Received"], details: "Evolution comes twice as quickly; healing is less effective." }
  ];
  const biomeMutationRows = [
    ["Gravity Flux","gravity"],["Echo Chamber","echo"],["Blood Bloom","bloom"],["Static Storm","storm"],["Mirror Rot","mirror"],
    ["Gale Current","gravity"],["Hollow Resonance","echo"],["Verdant Surge","bloom"],["Charged Canopy","storm"],["Reversed Reflection","mirror"],
    ["Low Orbit","gravity"],["Whispering Basin","echo"],["Thornwake","bloom"],["Blue Lightning","storm"],["Fractured Twin","mirror"],
    ["Driftfall","gravity"],["Stone Choir","echo"],["Seedwake","bloom"],["Cloudspark","storm"],["Glass Doppel","mirror"],
    ["Updraft Season","gravity"],["Long Echo","echo"],["Blooming Ruin","bloom"],["Stormglass","storm"],["False Horizon","mirror"],
    ["Weightless Hour","gravity"],["Resonant Hollow","echo"],["Pollen Tide","bloom"],["Static Veil","storm"],["Looking-Glass Rot","mirror"],
    ["Falling Sky","gravity"],["Singing Stone","echo"],["Bloodroot","bloom"],["Forked Current","storm"],["Borrowed Shape","mirror"],
    ["Feathered Gravity","gravity"],["Echoing Road","echo"],["Wildheart Bloom","bloom"],["Storm Seed","storm"],["Inverted Hunt","mirror"],
    ["Airborne Dust","gravity"],["Resonance Field","echo"],["Briar Bloom","bloom"],["Lightning Choir","storm"],["Mirrored Maw","mirror"],
    ["Drifting Vale","gravity"],["Deep Reverb","echo"],["Red Harvest","bloom"],["Thunder Vein","storm"],["Split Reflection","mirror"],
    ["Lunar Lift","gravity"],["Quiet Thunder","storm"],["Rootbound Echo","echo"],["Soft Reversal","mirror"],["Second Spring","bloom"]
  ];
  const biomeMutations = biomeMutationRows.map(([name, mechanic]) => ({ name, mechanic }));
  const effectNames = [
    "ui/card-reveal-flash","ui/interact-prompt-pulse","ui/loot-beam","ui/star-burst-pickup","ui/respawn-shimmer",
    "crafting/craft-complete","crafting/craft-fail-puff","impacts/death-poof","shadow/soul-harvest","shadow/crimson-mist",
    "status/slowed","status/bleeding","status/power-up-aura","holy/purify","emotes/lightbulb-idea","ambient/magic-motes","ambient/portal-idle",
    "water/ripple","nature/bloom-heal","lightning/storm-field",
    "ambient/portal-idle/variants/ember","ambient/portal-idle/variants/spirit","ambient/portal-idle/variants/venom","ambient/portal-idle/variants/void"
  ];
  const images = new Map();
  const ready = new Map();
  const vfx = new Map();
  const effects = [];
  let save = defaultSave();
  let tutorial = loadTutorial();
  let tutorialSlots = tutorial.craftSlots.slice();
  let craftSlots = [null, null, null];
  let craftSelection = null;
  let game = freshGame();
  let previousTime = 0;
  let lastAttack = 0;
  let attackHeld = false;
  let dashCooldown = 0;
  let lastDamage = 0;
  let ambience = 0;
  let settings = { sound: false, reducedMotion: false };
  let audioContext = null;

  function defaultSave() {
    return {
      schema: SCHEMA, version: 1,
      temporaryEntropy: { deaths: 0, biomesSinceDecay: 0 },
      permanentMutations: [], karmaShards: 0,
      archive: { discoveries: 0, mutationsSeen: [], traitsUnlocked: [], biomesCleared: 0 },
      currentBiomeSeed: null, unlockedTraitPool: ["ember-charm", "aegis-shield"],
      hubVisualTier: 0, inventory: [], attunement: [null, null, null, null],
      equippedWeapon: "field-sword", seenBiomeCombinations: [], tutorialComplete: false
    };
  }

  function freshGame() {
    return {
      mode: "tutorial", width: 0, height: 0,
      player: { x: 0, y: 0, hp: 100, facing: 1, moving: false, anim: 0, dashTime: 0, attackTime: 0, deathTime: 0, moveTarget: null },
      enemies: [], drops: [], projectiles: pool(96), particles: pool(180), keys: new Set(),
      run: null, nodes: [], dummy: null, shrine: null, kills: 0, xp: 0, level: 1,
      nextXp: 60, spawnTimer: 1, stormTimer: 0, stormZone: null, finishing: false,
      pendingMutation: false, checkpoint: { x: 0, y: 0 }
    };
  }

  function pool(size) {
    return Array.from({ length: size }, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, damage: 0, type: "" }));
  }

  function path(value) { return encodeURI(ROOT + value); }
  function icon(id) { return path("Free - Raven Fantasy Icons/Separated Files/32x32/fb" + items[id][1] + ".png"); }
  function itemName(id) { return items[id] ? items[id][0] : "Unknown item"; }
  function itemRarity(id) { return items[id] ? items[id][4] : "common"; }
  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  }
  function newItem(id) { return { uid: "i-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8), id }; }
  function safeRead(key) {
    try { const text = localStorage.getItem(key); return text ? JSON.parse(text) : null; }
    catch (error) { setStatus("Browser storage could not be read; progress is session-only until storage is available."); return null; }
  }
  function safeWrite(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (error) { setStatus("Browser storage could not save. Export your archive before closing this page."); return false; }
  }
  function setStatus(message) {
    const node = $("#status-message");
    node.textContent = message;
    node.classList.remove("toast"); void node.offsetWidth; node.classList.add("toast");
  }
  function loadTutorial() {
    const record = safeRead(TUTORIAL_KEY);
    if (!record || record.version !== 1 || typeof record.completed !== "boolean") {
      return { version: 1, completed: false, step: "intro", picked: 0, crafted: false, attuned: false, dummyAttacked: false, ledgerViewed: false, craftSlots: [null, null, null] };
    }
    return {
      version: 1, completed: record.completed,
      step: ["intro","pickup","craft","attune","dummy","ledger","complete"].includes(record.step) ? record.step : "intro",
      picked: Number.isInteger(record.picked) ? Math.min(3, Math.max(0, record.picked)) : 0,
      crafted: record.crafted === true, attuned: record.attuned === true,
      dummyAttacked: record.dummyAttacked === true, ledgerViewed: record.ledgerViewed === true,
      craftSlots: Array.isArray(record.craftSlots) ? Array.from({ length: 3 }, (_, i) => Number.isInteger(record.craftSlots[i]) && record.craftSlots[i] >= 0 && record.craftSlots[i] < 3 ? record.craftSlots[i] : null) : [null, null, null]
    };
  }
  function persistTutorial() {
    tutorial.craftSlots = tutorialSlots.slice();
    safeWrite(TUTORIAL_KEY, tutorial);
  }
  function validateSave(raw) {
    if (!raw || typeof raw !== "object" || raw.schema !== SCHEMA || raw.version !== 1) throw new Error("Unsupported save schema. Expected everennia.save/1.");
    const validMutations = new Set(mutations.map((entry) => entry.id));
    const validItems = new Set(Object.keys(items));
    if (!Array.isArray(raw.permanentMutations) || !Array.isArray(raw.inventory) || !Array.isArray(raw.attunement) ||
      !raw.temporaryEntropy || !raw.archive || !Array.isArray(raw.unlockedTraitPool) ||
      !Array.isArray(raw.archive.mutationsSeen) || !Array.isArray(raw.archive.traitsUnlocked) ||
      !Array.isArray(raw.seenBiomeCombinations) ||
      ![raw.karmaShards, raw.temporaryEntropy.deaths, raw.temporaryEntropy.biomesSinceDecay,
        raw.archive.discoveries, raw.archive.biomesCleared].every(Number.isFinite)) {
      throw new Error("Save is missing required fields or has invalid numeric values.");
    }
    const bounded = (value, min, max) => Math.max(min, Math.min(max, value));
    const inventory = raw.inventory.slice(0, 300).filter((entry) => entry && validItems.has(entry.id)).map((entry, i) => ({
      uid: typeof entry.uid === "string" && entry.uid.length < 80 ? entry.uid : "import-" + i + "-" + entry.id, id: entry.id
    }));
    return {
      ...defaultSave(),
      temporaryEntropy: { deaths: Math.floor(bounded(raw.temporaryEntropy.deaths, 0, 100000)), biomesSinceDecay: Math.floor(bounded(raw.temporaryEntropy.biomesSinceDecay, 0, 2)) },
      permanentMutations: [...new Set(raw.permanentMutations.filter((id) => validMutations.has(id)))],
      karmaShards: Math.floor(bounded(raw.karmaShards, 0, 1000000)),
      archive: {
        discoveries: Math.floor(bounded(raw.archive.discoveries, 0, 1000000)),
        mutationsSeen: [...new Set(raw.archive.mutationsSeen.filter((value) => typeof value === "string" && value.length < 150))].slice(0, 500),
        traitsUnlocked: [...new Set(raw.archive.traitsUnlocked.filter((id) => validItems.has(id)))].slice(0, 100),
        biomesCleared: Math.floor(bounded(raw.archive.biomesCleared, 0, 1000000))
      },
      currentBiomeSeed: typeof raw.currentBiomeSeed === "string" && raw.currentBiomeSeed.length < 80 ? raw.currentBiomeSeed : null,
      unlockedTraitPool: [...new Set(raw.unlockedTraitPool.filter((id) => validItems.has(id)))].slice(0, 100),
      hubVisualTier: Math.floor(bounded(Number.isFinite(raw.hubVisualTier) ? raw.hubVisualTier : 0, 0, 1000)),
      inventory,
      attunement: Array.from({ length: 4 }, (_, i) => {
        const uid = raw.attunement[i];
        return typeof uid === "string" && inventory.some((item) => item.uid === uid) ? uid : null;
      }),
      equippedWeapon: validItems.has(raw.equippedWeapon) ? raw.equippedWeapon : "field-sword",
      seenBiomeCombinations: [...new Set(raw.seenBiomeCombinations.filter((value) => typeof value === "string" && value.length < 500))].slice(-150),
      tutorialComplete: false
    };
  }
  function loadSave() {
    const raw = safeRead(SAVE_KEY);
    if (!raw) return defaultSave();
    try { return validateSave(raw); }
    catch (error) { setStatus("Saved archive failed validation. Import a valid backup or start a fresh archive."); return defaultSave(); }
  }
  function saveGame() {
    save.tutorialComplete = tutorial.completed;
    if (safeWrite(SAVE_KEY, save)) $("#save-indicator").textContent = "ARCHIVE SAVED";
  }
  function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
      value += 0x6D2B79F5;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeSeed() {
    if (window.crypto && window.crypto.getRandomValues) { const result = new Uint32Array(1); window.crypto.getRandomValues(result); return result[0] >>> 0; }
    return Math.floor(Math.random() * 0xffffffff) >>> 0;
  }
  function generateBiome(seed, resumeCurrent) {
    const random = seededRandom(seed);
    let selected = [];
    let signature = "";
    for (let attempt = 0; attempt < 120; attempt += 1) {
      const poolCopy = biomeMutations.slice();
      selected = [];
      while (selected.length < 3) selected.push(poolCopy.splice(Math.floor(random() * poolCopy.length), 1)[0]);
      signature = selected.map((entry) => entry.name).sort().join("|");
      if (!save.seenBiomeCombinations.includes(signature) || (resumeCurrent && save.currentBiomeSeed === String(seed))) break;
    }
    if (!save.seenBiomeCombinations.includes(signature)) {
      save.seenBiomeCombinations.push(signature);
      if (save.seenBiomeCombinations.length > 150) save.seenBiomeCombinations.shift();
    }
    return { selected, signature };
  }
  function mechanic(name) { return Boolean(game.run && game.run.mutations.some((entry) => entry.mechanic === name)); }
  function loadImage(key, relative) {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => ready.set(key, true);
    image.onerror = () => { ready.set(key, false); setStatus("Asset failed to load: " + relative); };
    image.src = path(relative);
    images.set(key, image);
    return image;
  }
  function initializeImages() {
    const sources = {
      background: "background/Tiled/Tilemaps/Beginning Fields.png",
      soldierIdle: "h1/Characters(100x100 split)/Soldier/Soldier with shadows/Soldier_Idle.png",
      soldierWalk: "h1/Characters(100x100 split)/Soldier/Soldier with shadows/Soldier_Walk.png",
      soldierAttack: "h1/Characters(100x100 split)/Soldier/Soldier with shadows/Soldier_Attack01.png",
      soldierDeath: "h1/Characters(100x100 split)/Soldier/Soldier with shadows/Soldier_Death.png",
      soldierHurt: "h1/Characters(100x100 split)/Soldier/Soldier with shadows/Soldier_Hurt.png",
      bloodIdle: "h2/h/Characters(100x100 split)/Blood Monster_A/Blood Monster_A with shadows/Blood Monster_A_Idle.png",
      bloodWalk: "h2/h/Characters(100x100 split)/Blood Monster_A/Blood Monster_A with shadows/Blood Monster_A_Walk.png",
      demonIdle: "h2/h/Characters(100x100 split)/Demon_A/Demon_A with shadows/Demon_A_Idle.png",
      demonWalk: "h2/h/Characters(100x100 split)/Demon_A/Demon_A with shadows/Demon_A_Walk.png",
      idea: "pvfx/effects/emotes/lightbulb-idea/lit/grid/sprite-sheet.png",
      interact: "pvfx/effects/ui/interact-prompt-pulse/lit/grid/sprite-sheet.png"
    };
    Object.entries(sources).forEach(([key, source]) => loadImage(key, source));
    Object.entries(items).forEach(([id, item]) => loadImage("icon-" + id, "Free - Raven Fantasy Icons/Separated Files/32x32/fb" + item[1] + ".png"));
  }
  function setPanel(title, html, kicker) {
    $("#panel-title").textContent = title;
    $("#panel-kicker").textContent = kicker || "EVERENNIA";
    content.innerHTML = html;
    panel.hidden = false;
    $("#panel-close").hidden = false;
  }
  function closePanel() {
    if (!tutorial.completed && !["intro", "pickup"].includes(tutorial.step)) return;
    panel.hidden = true;
  }
  function checklistHtml() {
    return [
      ["Pick up three field materials", tutorial.picked >= 3],
      ["Place materials and perform a craft", tutorial.crafted],
      ["Equip the crafted result at the shrine", tutorial.attuned],
      ["Attack the dummy and trigger resonance", tutorial.dummyAttacked],
      ["Inspect the Entropy Ledger", tutorial.ledgerViewed]
    ].map(([label, done], i) => `<div class="tutorial-step-card ${done ? "done" : ""}"><span class="step-mark">${done ? "✓" : i + 1}</span><span>${label}</span></div>`).join("");
  }
  function tutorialIntro() {
    $("#panel-close").hidden = true;
    setPanel("Before the first run", `
      <p class="panel-intro">This is a live sandbox, not a skippable card sequence. Gather three marked materials, perform a real craft, attune the result, test its resonance, then inspect the Entropy Ledger. The archive opens only after every action is complete.</p>
      <div class="tutorial-tip"><img src="${path("pvfx/effects/emotes/lightbulb-idea/lit/grid/sprite-sheet.png")}" alt=""><span>Move with WASD or tap a destination. Pick up nearby materials with E or PICKUP. Follow the glowing field markers.</span></div>
      <div class="tutorial-progress">${checklistHtml()}</div>
      <div class="panel-actions"><button class="ui-button" data-action="tutorial-start">ENTER TRAINING GROUNDS</button></div>
      <div class="status-callout">Training progress is stored separately from your save file. Importing an archive cannot unlock or reset the tutorial.</div>
    `, "MANDATORY SANDBOX");
    $("#panel-close").hidden = true;
  }
  function setModeLabel() {
    $("#mode-label").textContent = game.mode === "run" ? "SURVIVAL EXPEDITION" : game.mode === "tutorial" ? "TRAINING GROUNDS" : "ARCHIVE SANCTUARY";
    $("#biome-label").textContent = game.run ? game.run.biome : "The Beginning Fields";
    $("#game-frame").classList.toggle("tutorial-mode", game.mode === "tutorial");
    updateHud();
  }
  function beginTutorial() {
    game.mode = "tutorial";
    game.player.x = game.width / 2;
    game.player.y = game.height * .56;
    game.player.hp = 100;
    game.checkpoint = { x: game.player.x, y: game.player.y };
    game.nodes = [0, 1, 2].map((id) => ({ id, x: game.width * (.3 + id * .2), y: game.height * (.48 + id % 2 * .17), collected: id < tutorial.picked }));
    game.dummy = { x: game.width * .72, y: game.height * .53, hp: 100, anim: 0 };
    tutorial.step = tutorial.picked >= 3 ? (tutorial.crafted ? (tutorial.attuned ? (tutorial.dummyAttacked ? "ledger" : "dummy") : "attune") : "craft") : tutorial.step === "intro" ? "intro" : "pickup";
    setModeLabel();
    updateTutorialGuide();
    if (tutorial.completed) return;
    if (tutorial.step === "intro") tutorialIntro();
    else if (tutorial.step === "craft") renderCrafting(true);
    else if (tutorial.step === "attune") tutorialAttunement();
    else if (tutorial.step === "ledger") openLedger(true);
  }
  function updateTutorialGuide() {
    const copy = {
      pickup: ["Gather the marked materials", "Move within reach, then press E or PICKUP. Tap an item marker to approach it."],
      craft: ["Three materials secured", "Place each gathered shard into a slot at the training bench."],
      attune: ["The sigil is ready", "Equip the Ember Sigil beside the Ember Charm to match Fire tags."],
      dummy: ["Resonance test", "Press and hold ATTACK or Space to strike the dummy."],
      ledger: ["Final archive check", "Open and inspect the sample Entropy Ledger."],
      complete: ["Training complete", "The archive and infinite evolution are now open."]
    }[tutorial.step];
    if (game.mode === "tutorial" && !tutorial.completed && copy) {
      tutorialGuide.hidden = false;
      tutorialGuide.innerHTML = `<strong>${copy[0]}</strong><span>${copy[1]}</span>`;
    } else tutorialGuide.hidden = true;
    if (game.mode === "tutorial" && tutorial.step === "pickup") $("#canvas-hint").textContent = Math.max(0, 3 - tutorial.picked) + " FIELD MATERIALS REMAIN";
    if (game.mode === "tutorial" && tutorial.step === "dummy") $("#canvas-hint").textContent = "TEST DUMMY · FIRE RESONANCE ACTIVE";
    if (game.mode === "hub") $("#canvas-hint").textContent = "THE ARCHIVE GROWS WITH EVERY RETURN";
    if (game.mode === "run") $("#canvas-hint").textContent = "PURIFY SHRINE · MOVE CLOSE, THEN PRESS E";
  }
  function stats() {
    const result = { strength: 0, speed: 200, crit: 1.5, maxHp: 100, healing: 1, projectiles: 1, attackSpeed: 1, xpGain: 1, damage: 1, aggro: 1 };
    save.permanentMutations.forEach((id) => {
      if (id === "strength-speed") { result.strength += 100; result.speed -= 100; }
      if (id === "critical-vitality") { result.crit += .5; result.maxHp *= .7; }
      if (id === "projectile-tempo") { result.projectiles += 2; result.attackSpeed *= .6; }
      if (id === "experience-healing") { result.xpGain *= 2; result.healing *= .5; }
    });
    if (save.inventory.some((entry) => entry.id === "ember-charm")) result.damage *= 1.05;
    if (save.inventory.some((entry) => entry.id === "aegis-shield")) result.maxHp *= 1.1;
    const deaths = save.temporaryEntropy.deaths;
    if (deaths >= 6) { result.maxHp *= .75; result.healing *= .7; }
    if (deaths >= 9) { result.damage *= .8; result.aggro *= 1.4; }
    return result;
  }
  function entropyText() {
    const deaths = save.temporaryEntropy.deaths;
    return deaths >= 9 ? "Entropy III · damage / aggro" : deaths >= 6 ? "Entropy II · vitality / healing" : deaths >= 3 ? "Entropy I · movement / dash" : "Entropy stable";
  }
  function updateHud() {
    const s = stats();
    const hp = game.player.hp || s.maxHp;
    $("#health-value").textContent = Math.ceil(Math.min(hp, s.maxHp)) + " / " + Math.ceil(s.maxHp);
    $("#health-fill").style.width = 100 * Math.max(0, Math.min(1, hp / Math.max(1, s.maxHp))) + "%";
    $("#entropy-label").textContent = entropyText();
    $("#level-label").textContent = "LV " + String(game.level).padStart(2, "0");
    $("#archive-count").textContent = save.archive.discoveries;
    $("#shard-count").textContent = save.karmaShards;
    $("#run-progress").textContent = game.run ? game.kills + " / 16 threats cleared" : game.mode === "tutorial" ? "Guided sandbox · no danger" : save.archive.biomesCleared + " biomes cleared";
    $("#modifier-label").textContent = game.run ? game.run.mutations.map((m) => m.name).join(" · ") : game.mode === "tutorial" ? "Training · Safe" : "Calm · Unwritten";
    const weapon = game.mode === "tutorial" ? "ember-charm" : save.equippedWeapon;
    $("#equipped-item").innerHTML = `<img src="${icon(weapon)}" alt=""><span>${escapeHtml(itemName(weapon))}</span>`;
    $("#level-up-indicator").hidden = !game.pendingMutation;
  }
  function hubPanel() {
    if (!tutorial.completed) return tutorialIntro();
    game.mode = "hub";
    setModeLabel();
    const tier = Math.min(5, save.hubVisualTier);
    setPanel("The Archive Sanctuary", `
      <p class="panel-intro">A calm checkpoint between expeditions. Your ledger, crafting bench, and attunement shrine remain available here. The sanctuary's motes deepen as discoveries accumulate.</p>
      <div class="tutorial-tip"><img src="${path("pvfx/effects/ambient/portal-idle/lit/grid/sprite-sheet.png")}" alt=""><span>Sanctuary resonance tier ${tier} · ${save.archive.biomesCleared} biomes cleared · ${save.archive.discoveries} discoveries archived.</span></div>
      <div class="panel-actions"><button class="ui-button" data-action="start-run">ENTER MUTATING BIOME</button><button class="ui-button secondary" data-action="ledger">ENTROPY LEDGER</button><button class="ui-button secondary" data-action="craft">CRAFTING BENCH</button><button class="ui-button secondary" data-action="attunement">ATTUNEMENT SHRINE</button></div>
      <div class="status-callout">Archive seed: ${escapeHtml(String(save.currentBiomeSeed || "not yet generated"))}. Each expedition selects 3 unique modifiers from ${biomeMutations.length} possibilities.</div>
    `, "HUB CHECKPOINT");
  }
  function openLedger(sample) {
    const entries = sample ? [mutations[0]] : save.permanentMutations.map((id) => mutations.find((entry) => entry.id === id)).filter(Boolean);
    const cost = Math.max(1, 2 + Math.floor((save.permanentMutations.length - 1) / 2));
    const list = entries.length ? entries.map((entry) => {
      const chips = entry.gains.map((text) => `<span class="effect-chip">${escapeHtml(text)}</span>`).concat(entry.costs.map((text) => `<span class="effect-chip cost">${escapeHtml(text)}</span>`)).join("");
      return `<article class="ledger-entry"><div class="ledger-name">${escapeHtml(entry.name)}${sample ? " <span class='eyebrow'>SAMPLE</span>" : ""}</div><div class="ledger-effects">${chips}</div>${sample ? "" : `<button class="ui-button secondary" data-action="respec" data-id="${entry.id}" data-cost="${cost}" ${save.karmaShards < cost ? "disabled" : ""}>RESPEC · ${cost} ✦</button>`}</article>`;
    }).join("") : `<div class="empty-state">No permanent mutations recorded.<br>Choose a trade-off during an expedition to begin the ledger.</div>`;
    setPanel("Entropy Ledger", `
      <p class="panel-intro">${sample ? "Each entry records its exact gain and cost. This sample is for inspection only." : "Permanent trade-offs can be individually reforged with Karma Shards. Respec costs scale with the number of active mutations."}</p>
      <div class="status-callout">Karma Shards: <strong>${save.karmaShards}</strong> · ${sample ? "Sample entry; no respec action." : "Current respec cost per mutation: " + cost}</div>
      <div class="entry-list" style="margin-top:14px">${list}</div>
      ${sample ? '<div class="panel-actions"><button class="ui-button" data-action="tutorial-ledger-seen">I HAVE READ THE LEDGER</button></div>' : ""}
    `, "PERMANENT TRADE-OFFS");
    if (sample) $("#panel-close").hidden = true;
  }
  function askRespec(id, cost) {
    const entry = mutations.find((mutation) => mutation.id === id);
    if (!entry || !save.permanentMutations.includes(id) || save.karmaShards < cost) return openLedger(false);
    setPanel("Confirm respec", `
      <p class="panel-intro">Remove <strong>${escapeHtml(entry.name)}</strong> and restore its trade-off? This action is permanent and cannot be undone.</p>
      <div class="ledger-effects">${entry.gains.map((text) => `<span class="effect-chip">${escapeHtml(text)}</span>`).concat(entry.costs.map((text) => `<span class="effect-chip cost">${escapeHtml(text)}</span>`)).join("")}</div>
      <div class="status-callout">Cost: ${cost} Karma Shards. This confirmation is required before any ledger change.</div>
      <div class="panel-actions"><button class="ui-button secondary" data-action="confirm-respec" data-id="${id}" data-cost="${cost}">CONFIRM RESPEC</button><button class="ui-button quiet" data-action="ledger">KEEP MUTATION</button></div>
    `, "EXPLICIT CONFIRMATION");
  }
  function respec(id, cost) {
    const index = save.permanentMutations.indexOf(id);
    if (index < 0 || save.karmaShards < cost) return openLedger(false);
    save.permanentMutations.splice(index, 1);
    save.karmaShards -= cost;
    game.player.hp = Math.min(game.player.hp, stats().maxHp);
    saveGame(); updateHud(); setStatus("Mutation reforged. Its gains and costs have been removed."); openLedger(false);
  }
  function showMutationChoice(reason) {
    const poolCopy = mutations.filter((entry) => !save.permanentMutations.includes(entry.id));
    if (!poolCopy.length) {
      game.pendingMutation = false;
      game.player.hp = Math.min(stats().maxHp, game.player.hp + 25);
      setStatus("All mutation paths are recorded. Stable evolution restores 25 vitality.");
      return;
    }
    const random = game.run ? game.run.random : Math.random;
    const offered = [];
    while (offered.length < Math.min(3, poolCopy.length)) offered.push(poolCopy.splice(Math.floor(random() * poolCopy.length), 1)[0]);
    game.pendingMutation = true;
    const cards = offered.map((entry) => `<article class="mutation-card rarity-${entry.rarity}"><span class="rarity-label">${entry.rarity.toUpperCase()} MUTATION</span><h2>${escapeHtml(entry.name)}</h2><p>${escapeHtml(entry.details)}</p><div class="ledger-effects" style="margin:10px 0">${entry.gains.map((text) => `<span class="effect-chip">${escapeHtml(text)}</span>`).concat(entry.costs.map((text) => `<span class="effect-chip cost">${escapeHtml(text)}</span>`)).join("")}</div><button class="ui-button" data-action="choose-mutation" data-id="${entry.id}">ACCEPT TRADE-OFF</button></article>`).join("");
    setPanel(reason, `<p class="panel-intro">Power always has a price. Select one permanent trade-off; exact values are saved in your Entropy Ledger.</p><div class="mutation-grid">${cards}</div>`, "PERMANENT ENTROPY");
    $("#panel-close").hidden = true;
  }
  function acceptMutation(id) {
    if (!mutations.some((entry) => entry.id === id) || save.permanentMutations.includes(id)) return;
    save.permanentMutations.push(id);
    save.archive.mutationsSeen.push(id);
    save.archive.discoveries += 1;
    game.pendingMutation = false;
    game.player.hp = Math.min(stats().maxHp, game.player.hp + 20);
    saveGame(); updateHud(); emitVfx("ui/card-reveal-flash", game.width / 2, game.height / 2, 1.5);
    setStatus(mutations.find((entry) => entry.id === id).name + " added to your permanent ledger.");
    panel.hidden = true; $("#panel-close").hidden = false;
    if (game.run && game.kills >= 16) finishBiome();
  }
  function recipeFor(ids) {
    const key = ids.slice().sort().join("|");
    return {
      "cinder-shard|cinder-shard|cinder-shard": "ember-sigil",
      "moon-crystal|moon-crystal|moon-crystal": "prism-core",
      "cinder-shard|cinder-shard|stone-guard": "warden-crest"
    }[key] || null;
  }
  function openCrafting(isTutorial) {
    if (!tutorial.completed && !isTutorial) return setStatus("Complete mandatory training before using the archive bench.");
    if (!isTutorial && game.mode !== "hub") return setStatus("Crafting is only available at the sanctuary bench.");
    craftSlots = [null, null, null]; craftSelection = null;
    renderCrafting(isTutorial);
  }
  function renderCrafting(isTutorial) {
    const inv = isTutorial ? Array.from({ length: tutorial.picked }, (_, index) => ({ uid: "tutorial-" + index, id: "cinder-shard" })) : save.inventory.filter((item) => items[item.id] && items[item.id][3] !== "weapon");
    const slotsNow = isTutorial ? tutorialSlots : craftSlots;
    const slotHtml = slotsNow.map((value, index) => {
      const chosen = isTutorial ? (Number.isInteger(value) ? { id: "cinder-shard" } : null) : save.inventory.find((entry) => entry.uid === value);
      return `<div class="craft-slot ${chosen ? "filled" : ""}" data-slot="${index}">${chosen ? `<img src="${icon(chosen.id)}" alt=""><span>${itemName(chosen.id)}</span>` : "DROP OR TAP AN ITEM"}</div>`;
    }).join("");
    const invHtml = inv.map((entry, index) => {
      const key = isTutorial ? "tutorial-" + index : entry.uid;
      const used = isTutorial ? slotsNow.includes(index) : slotsNow.includes(key);
      return `<button type="button" class="craft-item rarity-${itemRarity(entry.id)} ${craftSelection === key ? "selected" : ""}" draggable="true" data-craft-item="${key}" data-item-id="${entry.id}" ${used ? "disabled" : ""}><img src="${icon(entry.id)}" alt=""><span>${itemName(entry.id)}</span></button>`;
    }).join("") || '<div class="empty-state">No eligible materials are in the archive.</div>';
    setPanel(isTutorial ? "Training craft bench" : "Crafting bench", `
      <p class="panel-intro">${isTutorial ? "Place each gathered Cinder Shard in a slot. The three Fire tags reveal a known recipe. No item is combined until you confirm." : "Drag or tap three materials into the slots. Known recipes: 3 Cinder Shards → Ember Sigil · 3 Moon Crystals → Prism Core · 2 Cinder Shards + Stone Guard → Warden Crest. Failed experiments preserve their materials."}</p>
      <div class="craft-board">${slotHtml}</div><span class="eyebrow">MATERIALS · ${inv.length}</span>
      <div class="craft-inventory" style="margin-top:9px">${invHtml}</div>
      <div class="panel-actions"><button class="ui-button" data-action="craft-attempt" ${slotsNow.filter((value) => value !== null).length !== 3 ? "disabled" : ""}>CRAFT ONCE</button>${isTutorial ? "" : '<button class="ui-button quiet" data-action="hub">RETURN TO SANCTUARY</button>'}</div>
      <div id="craft-message" class="status-callout" hidden></div>
    `, isTutorial ? "GUIDED EXPERIMENT" : "DELIBERATE · ONE AT A TIME");
    content.dataset.tutorialCraft = isTutorial ? "true" : "false";
    if (isTutorial) $("#panel-close").hidden = true;
  }
  function selectCraftItem(key, isTutorial) {
    if (isTutorial) {
      const index = Number(key.replace("tutorial-", ""));
      if (tutorialSlots.includes(index)) return;
    } else if (!save.inventory.some((entry) => entry.uid === key) || craftSlots.includes(key)) return;
    craftSelection = key;
    renderCrafting(isTutorial);
  }
  function placeCraftItem(slot, key, itemId, isTutorial) {
    if (slot < 0 || slot > 2 || (isTutorial ? itemId !== "cinder-shard" : !save.inventory.some((entry) => entry.uid === key))) return;
    if (isTutorial) {
      const index = Number(key.replace("tutorial-", ""));
      if (!Number.isInteger(index) || tutorialSlots.includes(index) || tutorialSlots[slot] !== null) return;
      tutorialSlots[slot] = index; tutorial.craftSlots = tutorialSlots.slice(); persistTutorial(); renderCrafting(true);
    } else {
      if (craftSlots.includes(key) || craftSlots[slot]) return;
      craftSlots[slot] = key; craftSelection = null; renderCrafting(false);
    }
  }
  function craft(isTutorial) {
    const ids = isTutorial ? tutorialSlots.map((index) => index === null ? null : "cinder-shard") : craftSlots.map((uid) => save.inventory.find((entry) => entry.uid === uid)?.id || null);
    if (ids.length !== 3 || ids.some((id) => !id)) return;
    const result = recipeFor(ids);
    if (!result) {
      emitVfx("crafting/craft-fail-puff", game.width / 2, game.height / 2, 1.2);
      setStatus("No discovered recipe matches. Materials remain in your pouch.");
      return;
    }
    if (isTutorial) {
      tutorialSlots = [null, null, null]; tutorial.crafted = true; tutorial.step = "attune"; persistTutorial();
      emitVfx("crafting/craft-complete", game.width / 2, game.height / 2, 1.4); tutorialAttunement();
    } else {
      const remove = new Set(craftSlots);
      save.inventory = save.inventory.filter((entry) => !remove.has(entry.uid));
      save.inventory.push(newItem(result));
      save.archive.discoveries += 1;
      save.archive.traitsUnlocked = [...new Set(save.archive.traitsUnlocked.concat(result))];
      saveGame(); emitVfx("crafting/craft-complete", game.width / 2, game.height / 2, 1.4);
      setStatus(itemName(result) + " crafted and added to your inventory.");
      openCrafting(false);
    }
  }
  function tutorialAttunement() {
    tutorial.step = "attune"; updateTutorialGuide();
    setPanel("Training attunement shrine", `
      <p class="panel-intro">The Ember Charm is already attuned. Select the crafted Ember Sigil for another slot; two matching Fire tags activate +20% Burn Duration.</p>
      <div class="attunement-grid">
        <div class="attune-slot"><span class="eyebrow">SLOT 01</span><img src="${icon("ember-charm")}" alt=""><strong>Ember Charm</strong><small>FIRE</small></div>
        <button class="attune-slot" data-action="tutorial-equip"><span class="eyebrow">SLOT 02</span>${tutorial.attuned ? `<img src="${icon("ember-sigil")}" alt=""><strong>Ember Sigil</strong><small>FIRE · ATTUNED</small>` : "<strong>Choose crafted result</strong><small>PRESS TO ATTUNE</small>"}</button>
        <div class="attune-slot"><span class="eyebrow">SLOT 03</span><strong>EMPTY</strong><small>AVAILABLE</small></div>
        <div class="attune-slot"><span class="eyebrow">SLOT 04</span><strong>EMPTY</strong><small>AVAILABLE</small></div>
      </div>
      <div class="synergy-box"><strong>ACTIVE RESONANCE · FIRE + FIRE</strong><p>+20% Burn Duration. The dummy attack demonstrates the matched tags.</p></div>
      <div class="panel-actions"><button class="ui-button" data-action="tutorial-attune-confirm" ${tutorial.attuned ? "" : "disabled"}>CONFIRM AT SHRINE</button></div>
    `, "FOUR ATTUNEMENT SLOTS");
    $("#panel-close").hidden = true;
  }
  function finishTutorial() {
    tutorial.ledgerViewed = true; tutorial.completed = true; tutorial.step = "complete";
    const charm = newItem("ember-charm"); const sigil = newItem("ember-sigil");
    save.inventory.push(charm, sigil); save.attunement[0] = charm.uid; save.attunement[1] = sigil.uid;
    save.archive.traitsUnlocked = [...new Set(save.archive.traitsUnlocked.concat(["ember-charm", "ember-sigil"]))];
    save.archive.discoveries += 3; save.hubVisualTier = Math.floor(save.archive.discoveries / 5);
    persistTutorial(); saveGame(); game.dummy = null; game.nodes = [];
    hubPanel(); setStatus("Training complete. Your archive is open; progression persists across every return.");
  }
  function attunedItems() { return save.attunement.map((uid) => save.inventory.find((entry) => entry.uid === uid)).filter(Boolean); }
  function synergies(itemsList) {
    const counts = new Map();
    itemsList.forEach((entry) => { const tag = items[entry.id][2]; counts.set(tag, (counts.get(tag) || 0) + 1); });
    return [...counts].flatMap(([tag, count]) => count < 2 ? [] : [
      tag === "Fire" ? { title: "Fire + Fire", effect: "+20% Burn Duration" } :
      tag === "Arcane" ? { title: "Arcane + Arcane", effect: "+10% projectile speed" } :
      tag === "Stone" ? { title: "Stone + Stone", effect: "+10% max vitality" } :
      tag === "Steel" && count >= 3 ? { title: "Steel ×3", effect: "+15% attack strength" } : null
    ].filter(Boolean));
  }
  function openAttunement() {
    if (!tutorial.completed) return setStatus("Complete the guided training first.");
    if (game.mode !== "hub") return setStatus("Attunement can only be changed at the sanctuary shrine.");
    const slots = save.attunement.map((uid, index) => {
      const entry = save.inventory.find((item) => item.uid === uid);
      const options = save.inventory.map((item) => `<option value="${item.uid}" ${item.uid === uid ? "selected" : ""}>${escapeHtml(itemName(item.id))} · ${items[item.id][2]}</option>`).join("");
      return `<div class="attune-slot"><span class="eyebrow">SLOT 0${index + 1}</span>${entry ? `<img src="${icon(entry.id)}" alt=""><strong>${itemName(entry.id)}</strong><small>${items[entry.id][2].toUpperCase()}</small>` : "<strong>EMPTY</strong>"}<select class="attune-select" data-slot="${index}" aria-label="Attunement slot ${index + 1}"><option value="">Empty</option>${options}</select></div>`;
    }).join("");
    const matches = synergies(attunedItems());
    setPanel("Attunement shrine", `
      <p class="panel-intro">Tag matches grant bonuses. Loadouts can only be changed at this sanctuary; attunement locks for the duration of a run.</p>
      <div class="attunement-grid">${slots}</div>
      <div class="synergy-box"><strong>TAG MATCHES</strong>${matches.length ? matches.map((entry) => `<p><strong>${entry.title}</strong> · ${entry.effect}</p>`).join("") : "<p>No matching tags yet. Equip two items with the same tag to awaken a resonance.</p>"}</div>
      <div class="panel-actions"><button class="ui-button" data-action="save-attunement">SAVE SHRINE LOADOUT</button></div>
    `, "FOUR ATTUNEMENT SLOTS");
  }
  function saveAttunement() {
    const values = $$(".attune-select", content).map((select) => select.value || null);
    if (values.filter(Boolean).some((uid, index, list) => list.indexOf(uid) !== index)) return setStatus("An item can only occupy one attunement slot.");
    save.attunement = values; saveGame();
    setStatus("Shrine loadout saved. " + (synergies(attunedItems())[0]?.effect || "No tag resonance yet."));
    openAttunement();
  }
  function openHelp() {
    setPanel("Field guide & test checklist", `
      <p class="panel-intro">Four primary commands keep combat direct: ATTACK, DASH, MENU, and PICKUP. Move with WASD or click/tap a destination.</p>
      <ul class="checklist">
        <li>Death / respawn: take damage until vitality is depleted; respawn at the checkpoint with entropy based on deaths.</li>
        <li>Temporary entropy: check movement/dash after 3 deaths, max HP/healing after 6, damage/aggro after 9; clear three biomes or visit the shrine.</li>
        <li>Permanent mutation: gain XP or clear a biome, accept a trade-off, inspect exact values, then explicitly confirm shard-priced respec.</li>
        <li>Crafting: known recipe succeeds; unknown combination shows fail puff and preserves materials.</li>
        <li>Attunement: match two Fire tags at the hub shrine for +20% Burn Duration; no mid-run changes.</li>
        <li>Tutorial gate: gather, craft, attune, attack dummy, inspect ledger. Reload resumes; imports cannot bypass.</li>
        <li>Biome engine: each run has a seed and three unique modifiers; exact combinations are not repeated.</li>
        <li>Icons / saves: inspect Raven weapon icons, export JSON, validate and confirm an import overwrite.</li>
        <li>Mobile: test tap movement and PICKUP, DASH, ATTACK, and MENU at a narrow viewport.</li>
        <li>VFX: localhost parses manifests/recipes and clips frames; file:// uses its documented safe fallback.</li>
      </ul>
      <div class="status-callout">For full VFX manifest fetch and animation, serve this folder from localhost. Browsers block local JSON fetch on file://; the game and PNG assets still work in direct-file preview.</div>
    `, "RUNNABLE ACCEPTANCE CHECKLIST");
  }
  function openSettings() {
    setPanel("Settings", `<p class="panel-intro">Preferences are local to this browser. Sound is opt-in; reduced motion slows decorative effects.</p><div class="tutorial-step-card"><span class="step-mark">♪</span><span>Sound effects</span><button class="ui-button quiet" data-action="toggle-sound">${settings.sound ? "ON" : "OFF"}</button></div><div class="tutorial-step-card"><span class="step-mark">◌</span><span>Reduced motion</span><button class="ui-button quiet" data-action="toggle-motion">${settings.reducedMotion ? "ON" : "OFF"}</button></div><div class="status-callout">Tutorial completion is isolated from imported saves.</div>`, "LOCAL PREFERENCES");
  }
  function playTone(freq, duration) {
    if (!settings.sound) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!audioContext) audioContext = new Audio();
      const oscillator = audioContext.createOscillator(); const gain = audioContext.createGain();
      oscillator.type = "sine"; oscillator.frequency.value = freq;
      gain.gain.setValueAtTime(.035, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
      oscillator.connect(gain); gain.connect(audioContext.destination);
      oscillator.start(); oscillator.stop(audioContext.currentTime + duration);
    } catch (error) { setStatus("Audio could not start; gameplay remains available."); }
  }
  function openMenu() {
    if (!tutorial.completed) return setStatus("Complete all training actions before opening the archive menu.");
    $("#menu-drawer").classList.add("is-open");
    $("#menu-drawer").setAttribute("aria-hidden", "false");
    $("#menu-button").setAttribute("aria-expanded", "true");
    $("#drawer-scrim").hidden = false;
  }
  function closeMenu() {
    $("#menu-drawer").classList.remove("is-open");
    $("#menu-drawer").setAttribute("aria-hidden", "true");
    $("#menu-button").setAttribute("aria-expanded", "false");
    $("#drawer-scrim").hidden = true;
  }
  function exportSave() {
    saveGame();
    const blob = new Blob([JSON.stringify({ ...save, tutorialComplete: tutorial.completed, exportedAt: new Date().toISOString() }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const link = document.createElement("a");
    link.href = url; link.download = "everennia-save.json"; document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setPanel("Save exported", '<p class="panel-intro">Uploading save file to device</p><div class="status-callout">Your archive is prepared as a local JSON file. The browser may ask where you want to save it.</div>', "LOCAL ARCHIVE EXPORT");
  }
  async function importSave(file) {
    if (!file) return;
    try {
      const normalized = validateSave(JSON.parse(await file.text()));
      setPanel("Confirm archive overwrite", `<p class="panel-intro">This valid archive contains ${normalized.archive.discoveries} discoveries, ${normalized.permanentMutations.length} permanent mutations, and ${normalized.karmaShards} Karma Shards.</p><div class="status-callout">Your current archive will be replaced. The separate tutorial completion record is not changed by import.</div><div class="panel-actions"><button class="ui-button secondary" data-action="confirm-import">CONFIRM OVERWRITE</button><button class="ui-button quiet" data-action="cancel-import">CANCEL</button></div>`, "VALIDATED JSON · CONFIRM");
      content.dataset.pendingImport = JSON.stringify(normalized);
    } catch (error) {
      setStatus(error instanceof SyntaxError ? "Import failed: invalid JSON." : "Import failed: " + error.message);
      setPanel("Import rejected", `<p class="panel-intro">${escapeHtml(error.message)}</p><div class="panel-actions"><button class="ui-button" data-action="hub">RETURN TO SANCTUARY</button></div>`, "SAVE VALIDATION");
    }
  }
  function confirmImport() {
    if (!content.dataset.pendingImport) return;
    try {
      save = validateSave(JSON.parse(content.dataset.pendingImport));
      save.tutorialComplete = tutorial.completed; game.run = null; game.mode = "hub"; game.enemies = []; game.drops = [];
      game.player.hp = stats().maxHp; saveGame(); updateHud(); setStatus("Archive imported. Mandatory training status remains independently protected."); hubPanel();
    } catch (error) { setStatus("Import could not be applied: " + error.message); }
  }
  function openMenuAction(action) {
    closeMenu();
    if (action === "resume") { closePanel(); return; }
    if (action === "hub") {
      if (game.mode === "run") return setStatus("Finish this expedition before returning to the sanctuary. Your run seed is still active.");
      return hubPanel();
    }
    if (action === "ledger") return openLedger(false);
    if (action === "craft") return openCrafting(false);
    if (action === "attunement") return openAttunement();
    if (action === "settings") return openSettings();
    if (action === "help") return openHelp();
    if (action === "export") return exportSave();
    if (action === "import") return $("#import-file").click();
  }
  function startRun() {
    if (!tutorial.completed) return tutorialIntro();
    const storedSeed = Number(save.currentBiomeSeed);
    const resumeCurrent = Boolean(save.currentBiomeSeed && Number.isFinite(storedSeed));
    const seed = resumeCurrent ? storedSeed : makeSeed();
    const biomeData = generateBiome(seed, resumeCurrent);
    const biomes = ["The Beginning Fields", "The Silver Verge", "The Quiet Reach", "The Hollow March"];
    game.mode = "run";
    game.run = {
      seed, biome: biomes[save.archive.biomesCleared % biomes.length], mutations: biomeData.selected,
      signature: biomeData.signature, random: seededRandom(seed ^ 0xA341316C), elapsed: 0
    };
    save.currentBiomeSeed = String(seed);
    game.kills = 0; game.xp = 0; game.level = 1; game.nextXp = 60; game.enemies = []; game.drops = [];
    game.player.x = game.width / 2; game.player.y = game.height / 2; game.player.hp = stats().maxHp;
    game.checkpoint = { x: game.width / 2, y: game.height / 2 }; game.shrine = { x: game.width * .82, y: game.height * .2 };
    game.spawnTimer = .7; game.stormTimer = 0; game.finishing = false; game.pendingMutation = false;
    setModeLabel(); emitVfx("ambient/portal-idle", game.width / 2, game.height / 2, 1.5); saveGame();
    panel.hidden = true; setStatus("Seed " + seed + " fixed. Three biome mutations shape this run; exact combinations never repeat.");
  }
  function moveVector() {
    let x = (game.keys.has("d") || game.keys.has("arrowright") ? 1 : 0) - (game.keys.has("a") || game.keys.has("arrowleft") ? 1 : 0);
    let y = (game.keys.has("s") || game.keys.has("arrowdown") ? 1 : 0) - (game.keys.has("w") || game.keys.has("arrowup") ? 1 : 0);
    if ((!x && !y) && game.player.moveTarget) {
      x = game.player.moveTarget.x - game.player.x; y = game.player.moveTarget.y - game.player.y;
      if (Math.hypot(x, y) < 8) { x = 0; y = 0; game.player.moveTarget = null; }
    }
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    return { x, y };
  }
  function dash() {
    if (game.mode !== "run" && game.mode !== "tutorial") return;
    if (dashCooldown > 0) return setStatus("Dash is recharging.");
    let { x, y } = moveVector();
    if (!x && !y) x = game.player.facing;
    const length = Math.hypot(x, y) || 1;
    game.player.dashTime = mechanic("gravity") ? .38 : .25;
    dashCooldown = 1.35 * (save.temporaryEntropy.deaths >= 3 ? 1.2 : 1);
    game.player.x = clamp(game.player.x + x / length * 85, 28, game.width - 28);
    game.player.y = clamp(game.player.y + y / length * 85, 28, game.height - 28);
    particlesAt(game.player.x, game.player.y, 10, "dash");
    emitVfx("status/slowed", game.player.x, game.player.y, .9);
  }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function startAttack() {
    if (!panel.hidden && game.mode !== "tutorial") return;
    if (game.mode === "hub") return setStatus("Enter a biome from the sanctuary to practice combat.");
    attackHeld = true; $("#attack-button").classList.add("is-active"); fireAttack();
  }
  function stopAttack() { attackHeld = false; $("#attack-button").classList.remove("is-active"); }
  function fireAttack() {
    const now = performance.now();
    if (now - lastAttack < Math.max(.18, .56 / stats().attackSpeed) * 1000) return;
    lastAttack = now; game.player.anim = 0; game.player.attackTime = .3; playTone(260, .045);
    if (game.mode === "tutorial" && tutorial.step === "dummy" && game.dummy && !tutorial.dummyAttacked) {
      game.dummy.hp -= 34;
      emitVfx("water/ripple", game.dummy.x, game.dummy.y, 1);
      tutorial.dummyAttacked = true; tutorial.step = "ledger"; persistTutorial(); updateTutorialGuide();
      setStatus("Resonance test complete: matching Fire tags extend Burn Duration by 20%.");
      window.setTimeout(() => { if (!tutorial.completed) openLedger(true); }, 500); return;
    }
    if (game.mode !== "run" || !game.run) return;
    let target = null; let best = Infinity;
    game.enemies.forEach((enemy) => {
      const distance = Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y);
      if (distance < best && distance < 390 * stats().aggro) { best = distance; target = enemy; }
    });
    if (!target) return setStatus("No threat is in range. Move toward the next arrival.");
    const weapon = items[save.equippedWeapon] || items["field-sword"];
    const count = Math.min(4, stats().projectiles);
    const angle = Math.atan2(target.y - game.player.y, target.x - game.player.x);
    for (let i = 0; i < count; i += 1) {
      const projectile = game.projectiles.find((entry) => !entry.active);
      if (!projectile) break;
      const shotAngle = angle + (i - (count - 1) / 2) * .12;
      Object.assign(projectile, { active: true, x: game.player.x, y: game.player.y - 12, vx: Math.cos(shotAngle) * 350, vy: Math.sin(shotAngle) * 350, life: 1.5, maxLife: 1.5, damage: (17 + stats().strength * .22) * stats().damage * (weapon[3] === "weapon" ? 1.1 : 1), type: mechanic("gravity") ? "arc" : "bolt" });
    }
    if (mechanic("echo")) emitVfx("water/ripple", game.player.x, game.player.y, .9);
  }
  function pickup() {
    if (game.mode === "tutorial" && tutorial.step === "pickup") {
      const node = game.nodes.find((entry) => !entry.collected && Math.hypot(entry.x - game.player.x, entry.y - game.player.y) < 100);
      if (!node) return setStatus("Move within reach of a marked material, then press PICKUP.");
      node.collected = true; tutorial.picked += 1;
      emitVfx("ui/star-burst-pickup", node.x, node.y, 1); emitVfx("ui/loot-beam", node.x, node.y, .8);
      if (tutorial.picked >= 3) {
        tutorial.step = "craft"; persistTutorial(); updateTutorialGuide();
        setStatus("Three Cinder Shards gathered. Place them at the training craft bench.");
        window.setTimeout(() => { if (!tutorial.completed && tutorial.step === "craft") renderCrafting(true); }, 400);
      } else {
        persistTutorial(); updateTutorialGuide(); setStatus("Cinder Shard collected · " + (3 - tutorial.picked) + " remaining.");
      }
      return;
    }
    if (game.mode !== "run") return;
    if (game.shrine && Math.hypot(game.shrine.x - game.player.x, game.shrine.y - game.player.y) < 92) {
      if (save.temporaryEntropy.deaths === 0) return setStatus("The purify shrine is quiet; you have no temporary entropy to cleanse.");
      save.temporaryEntropy.deaths = 0; save.temporaryEntropy.biomesSinceDecay = 0;
      game.player.hp = Math.min(stats().maxHp, game.player.hp + stats().maxHp * .25);
      emitVfx("holy/purify", game.player.x, game.player.y, 1.3); saveGame(); updateHud(); setStatus("Temporary entropy purified.");
      return;
    }
    const nearest = game.drops.map((drop) => ({ drop, distance: Math.hypot(drop.x - game.player.x, drop.y - game.player.y) })).filter((entry) => entry.distance < 90).sort((a, b) => a.distance - b.distance)[0];
    if (!nearest) return setStatus("No item is close enough to pick up.");
    const drop = nearest.drop; game.drops.splice(game.drops.indexOf(drop), 1);
    if (drop.type === "karma") { save.karmaShards += drop.amount || 1; setStatus("Karma Shard collected."); }
    else if (drop.type === "xp") { gainXp(drop.amount || 12); setStatus("Archive fragment absorbed."); }
    else {
      const entry = newItem(drop.itemId); save.inventory.push(entry);
      if (items[entry.id][3] === "weapon") save.equippedWeapon = entry.id;
      if (items[entry.id][3] === "trait" && !save.unlockedTraitPool.includes(entry.id)) {
        save.unlockedTraitPool.push(entry.id); save.archive.traitsUnlocked.push(entry.id);
      }
      if (items[entry.id][3] === "trait") emitVfx("status/power-up-aura", game.player.x, game.player.y, 1);
      if (itemRarity(entry.id) !== "common") emitVfx("ui/card-reveal-flash", drop.x, drop.y, 1);
      save.archive.discoveries += 1;
      if (mechanic("bloom")) game.player.hp = Math.min(stats().maxHp, game.player.hp + 8 * stats().healing);
      setStatus(itemName(entry.id) + " auto-equipped to the primary loadout.");
    }
    emitVfx("ui/star-burst-pickup", drop.x, drop.y, .9); saveGame(); updateHud();
  }
  function gainXp(amount) {
    game.xp += Math.floor(amount * stats().xpGain);
    if (game.xp >= game.nextXp) {
      game.xp -= game.nextXp; game.level += 1; game.nextXp = Math.floor(game.nextXp * 1.28);
      showMutationChoice("Level " + game.level + " evolution");
    }
    updateHud();
  }
  function spawnEnemy() {
    if (game.enemies.length >= 24) return;
    const random = game.run.random; const edge = Math.floor(random() * 4); const margin = 30;
    const x = edge === 0 ? margin : edge === 1 ? game.width - margin : random() * game.width;
    const y = edge === 2 ? margin : edge === 3 ? game.height - margin : random() * game.height;
    const elite = (game.kills + game.enemies.length) > 0 && (game.kills + game.enemies.length) % 8 === 7;
    game.enemies.push({ x, y, hp: elite ? 90 : 34, maxHp: elite ? 90 : 34, speed: 25 + random() * 12, elite, inverted: mechanic("mirror") && elite, demon: random() > .58, anim: 0, hit: 0 });
  }
  function killed(enemy, index) {
    game.enemies.splice(index, 1); game.kills += 1;
    gainXp(enemy.elite ? 18 : 10); emitVfx("impacts/death-poof", enemy.x, enemy.y, enemy.elite ? 1.3 : 1);
    if (mechanic("bloom")) { game.drops.push({ type: "heal", x: enemy.x, y: enemy.y, amount: 10 }); emitVfx("nature/bloom-heal", enemy.x, enemy.y, .8); }
    if (enemy.elite) {
      game.drops.push({ type: "karma", x: enemy.x + 10, y: enemy.y - 10, amount: 1 });
      emitVfx("shadow/soul-harvest", enemy.x, enemy.y, 1);
      if (mechanic("mirror") && game.enemies.length < 22) game.enemies.push({ ...enemy, x: game.width - enemy.x, y: game.height - enemy.y, hp: 44, maxHp: 44, elite: false, inverted: true });
    }
    if (game.kills % 3 === 0) {
      const materials = ["cinder-shard", "stone-guard", "moon-crystal"];
      const materialId = materials[Math.floor(game.run.random() * materials.length)];
      game.drops.push({ type: "item", itemId: materialId, x: enemy.x + 10, y: enemy.y + 8 });
      emitVfx("ui/loot-beam", enemy.x + 10, enemy.y + 8, .8);
    }
    if (game.kills % 5 === 0) {
      const weapons = ["field-axe", "ranger-bow", "arcane-staff", "quick-dagger", "aegis-shield"];
      game.drops.push({ type: "item", itemId: weapons[Math.floor(game.run.random() * weapons.length)], x: enemy.x, y: enemy.y });
      emitVfx("ui/loot-beam", enemy.x, enemy.y, .9);
    }
    if (game.kills % 3 === 0) game.drops.push({ type: "xp", x: enemy.x + 12, y: enemy.y + 4, amount: 12 });
    save.archive.discoveries = Math.max(save.archive.discoveries, game.kills + save.archive.biomesCleared);
    updateHud();
    if (game.kills >= 16) finishBiome();
  }
  function finishBiome() {
    if (!game.run || game.finishing) return;
    game.finishing = true; game.mode = "hub"; game.shrine = null; game.enemies = []; game.drops = [];
    save.archive.biomesCleared += 1; save.archive.discoveries += 1; save.karmaShards += 2;
    save.temporaryEntropy.biomesSinceDecay += 1;
    if (save.temporaryEntropy.biomesSinceDecay >= 3) { save.temporaryEntropy.deaths = 0; save.temporaryEntropy.biomesSinceDecay = 0; }
    save.hubVisualTier = Math.floor(save.archive.discoveries / 5);
    save.inventory.push(newItem("prism-core"));
    save.archive.traitsUnlocked = [...new Set(save.archive.traitsUnlocked.concat("prism-core"))];
    save.currentBiomeSeed = null;
    if (!save.archive.mutationsSeen.includes(game.run.signature)) save.archive.mutationsSeen.push(game.run.signature);
    game.run = null; saveGame(); setModeLabel();
    setStatus("Biome archived. +2 Karma Shards, one major artifact, and entropy decay progress.");
    window.setTimeout(() => showMutationChoice("Major artifact — choose your trade-off"), 350);
  }
  function respawn() {
    save.temporaryEntropy.deaths += 1; game.player.x = game.checkpoint.x; game.player.y = game.checkpoint.y; game.player.hp = stats().maxHp; game.player.deathTime = .35; dashCooldown = 0;
    emitVfx("impacts/death-poof", game.player.x, game.player.y, 1.2);
    emitVfx("shadow/soul-harvest", game.player.x, game.player.y, 1.1);
    emitVfx("ui/respawn-shimmer", game.player.x, game.player.y, 1.2);
    if (save.temporaryEntropy.deaths >= 3 && save.temporaryEntropy.deaths < 6) emitVfx("status/slowed", game.player.x, game.player.y, 1);
    if (save.temporaryEntropy.deaths >= 6 && save.temporaryEntropy.deaths < 9) emitVfx("status/bleeding", game.player.x, game.player.y, 1);
    if (save.temporaryEntropy.deaths >= 9) emitVfx("shadow/crimson-mist", game.player.x, game.player.y, 1.3);
    saveGame(); updateHud(); setStatus("Respawn " + save.temporaryEntropy.deaths + " · " + entropyText() + ". Your run continues from the checkpoint.");
  }
  function damagePlayer(amount) {
    if (game.mode !== "run" || performance.now() - lastDamage < 400) return;
    lastDamage = performance.now(); game.player.hp -= amount;
    emitVfx(save.temporaryEntropy.deaths >= 6 ? "status/bleeding" : "status/slowed", game.player.x, game.player.y, .8);
    if (game.player.hp <= 0) respawn();
    updateHud();
  }
  function particlesAt(x, y, count, type) {
    for (let i = 0; i < count; i += 1) {
      const particle = game.particles.find((entry) => !entry.active); if (!particle) break;
      const angle = Math.random() * Math.PI * 2; const speed = 28 + Math.random() * 90;
      Object.assign(particle, { active: true, x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: .3 + Math.random() * .5, maxLife: .8, type: type || "spark" });
    }
  }
  function emitVfx(name, x, y, scale) {
    if (effects.length >= MAX_VFX) return;
    const definition = vfx.get(name) || null;
    effects.push({ name, x, y, scale: scale || 1, age: 0, duration: definition ? definition.duration : 650, definition });
  }
  async function loadVfx(name) {
    if (window.location.protocol === "file:" || vfx.has(name)) return null;
    const base = path("pvfx/effects/" + name + "/lit/grid/");
    try {
      const responses = await Promise.all([fetch(base + "manifest.json"), fetch(base + "recipe.json")]);
      if (responses.some((response) => !response.ok)) throw new Error("HTTP " + responses.find((response) => !response.ok).status);
      const [manifest, recipe] = await Promise.all(responses.map((response) => response.json()));
      if (!Array.isArray(manifest.frames) || !recipe.profile?.sprite_sheet) throw new Error("Unexpected manifest or recipe shape.");
      const sheet = new Image(); sheet.src = base + (manifest.frames[0]?.sheet?.image || "sprite-sheet.png");
      await new Promise((resolve, reject) => { sheet.onload = resolve; sheet.onerror = () => reject(new Error("Sprite sheet failed to load.")); });
      const durations = manifest.frames.map((frame) => (frame.duration?.numerator_ms || 80) / Math.max(1, frame.duration?.denominator || 1));
      const definition = { manifest, recipe, sheet, durations, duration: durations.reduce((sum, value) => sum + value, 0) || 500 };
      vfx.set(name, definition); return definition;
    } catch (error) {
      vfx.set(name, null);
      setStatus("VFX manifest could not be parsed for " + name + ": " + error.message);
      return null;
    }
  }
  function preloadVfx() {
    if (window.location.protocol === "file:") {
      setStatus("Direct-file preview is ready. Serve this folder locally for full VFX manifest fetch and sheet clipping.");
      return;
    }
    Promise.all(effectNames.map(loadVfx)).then((definitions) => {
      const missing = definitions.filter((value) => !value).length;
      if (missing) setStatus(missing + " VFX manifest(s) unavailable; safe arena effects remain active.");
    });
  }
  function update(dt) {
    if (!panel.hidden) return;
    if (game.mode === "tutorial") {
      updatePlayer(dt);
      if (game.dummy) game.dummy.anim = (game.dummy.anim || 0) + dt;
      updateParticles(dt); updateEffects(dt); return;
    }
    if (game.mode !== "run" || !game.run) {
      ambience += dt;
      if (ambience > .9) { ambience = 0; for (let i = 0; i < 1 + Math.min(save.hubVisualTier, 4); i += 1) particlesAt(Math.random() * game.width, Math.random() * game.height, 1, "mote"); }
      updateParticles(dt); updateEffects(dt); return;
    }
    game.run.elapsed += dt; updatePlayer(dt);
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) { spawnEnemy(); game.spawnTimer = mechanic("bloom") ? .9 : 1.7; }
    if (mechanic("storm")) { game.stormTimer += dt; if (game.stormTimer >= 10) { game.stormTimer = 0; stormPulse(); } }
    updateEnemies(dt); updateProjectiles(dt); updateDrops();
    updateParticles(dt); updateEffects(dt);
    if (attackHeld) fireAttack();
    if (Math.floor(game.run.elapsed) > 0 && Math.floor(game.run.elapsed) % 30 === 0 && Math.floor(game.run.elapsed) !== game.run.lastSaveAt) { game.run.lastSaveAt = Math.floor(game.run.elapsed); saveGame(); }
    updateHud();
  }
  function updatePlayer(dt) {
    const direction = moveVector();
    const speed = Math.max(48, stats().speed * (save.temporaryEntropy.deaths >= 3 ? .85 : 1));
    if (direction.x || direction.y) {
      game.player.x = clamp(game.player.x + direction.x * speed * dt, 28, game.width - 28);
      game.player.y = clamp(game.player.y + direction.y * speed * dt, 28, game.height - 28);
      game.player.facing = direction.x < 0 ? -1 : direction.x > 0 ? 1 : game.player.facing;
      game.player.moving = true; game.player.anim += dt;
    } else { game.player.moving = false; game.player.anim += dt; }
    game.player.dashTime = Math.max(0, game.player.dashTime - dt);
    game.player.attackTime = Math.max(0, game.player.attackTime - dt);
    game.player.deathTime = Math.max(0, game.player.deathTime - dt);
    dashCooldown = Math.max(0, dashCooldown - dt);
    if (game.shrine && Math.hypot(game.shrine.x - game.player.x, game.shrine.y - game.player.y) < 95) $("#canvas-hint").textContent = "PURIFY SHRINE · PRESS E TO CLEANSE ENTROPY";
  }
  function updateEnemies(dt) {
    for (let index = game.enemies.length - 1; index >= 0; index -= 1) {
      const enemy = game.enemies[index]; enemy.anim += dt;
      const dx = game.player.x - enemy.x; const dy = game.player.y - enemy.y; const distance = Math.hypot(dx, dy) || 1;
      if (distance < 250 * stats().aggro) {
        const direction = enemy.inverted ? -1 : 1;
        enemy.x += dx / distance * enemy.speed * direction * dt;
        enemy.y += dy / distance * enemy.speed * direction * dt;
      }
      if (enemy.burnTime > 0) {
        enemy.burnTime -= dt;
        enemy.burnTick = (enemy.burnTick || .35) - dt;
        if (enemy.burnTick <= 0) {
          enemy.burnTick = .35;
          enemy.hp -= 2;
          if (enemy.hp <= 0) { killed(enemy, index); continue; }
        }
      }
      if (!enemy.inverted && distance < 39) {
        enemy.hit = (enemy.hit || 0) + dt;
        if (enemy.hit > 1.05) { enemy.hit = 0; damagePlayer(enemy.elite ? 14 : 8); }
      }
    }
  }
  function updateProjectiles(dt) {
    game.projectiles.forEach((shot) => {
      if (!shot.active) return;
      shot.x += shot.vx * dt; shot.y += shot.vy * dt; shot.life -= dt;
      for (let i = game.enemies.length - 1; i >= 0; i -= 1) {
        const enemy = game.enemies[i];
        if (Math.hypot(shot.x - enemy.x, shot.y - enemy.y) < 27) {
          enemy.hp -= Math.random() < .08 ? shot.damage * stats().crit : shot.damage;
          if (save.inventory.some((entry) => entry.id === "ember-charm")) {
            const fireBonus = synergies(attunedItems()).some((entry) => entry.title === "Fire + Fire");
            enemy.burnTime = Math.max(enemy.burnTime || 0, fireBonus ? 1.44 : 1.2);
            enemy.burnTick = .35;
          }
          shot.active = false; particlesAt(shot.x, shot.y, 4, "hit");
          if (enemy.hp <= 0) killed(enemy, i);
          break;
        }
      }
      if (shot.life <= 0 || shot.x < 0 || shot.x > game.width || shot.y < 0 || shot.y > game.height) shot.active = false;
    });
  }
  function updateDrops() {
    game.drops = game.drops.filter((drop) => {
      drop.anim = (drop.anim || 0) + 1 / 60;
      if (drop.type === "heal" && Math.hypot(drop.x - game.player.x, drop.y - game.player.y) < 45) {
        game.player.hp = Math.min(stats().maxHp, game.player.hp + drop.amount * stats().healing);
        emitVfx("nature/bloom-heal", drop.x, drop.y, .8); return false;
      }
      return true;
    });
  }
  function updateParticles(dt) {
    game.particles.forEach((particle) => {
      if (!particle.active) return;
      particle.x += particle.vx * dt; particle.y += particle.vy * dt;
      particle.vx *= .96; particle.vy *= .96; particle.life -= dt;
      if (particle.life <= 0) particle.active = false;
    });
  }
  function updateEffects(dt) {
    for (let i = effects.length - 1; i >= 0; i -= 1) {
      effects[i].age += dt * (settings.reducedMotion ? .6 : 1);
      if (effects[i].age * 1000 >= effects[i].duration) effects.splice(i, 1);
      else if (!effects[i].definition && vfx.get(effects[i].name)) { effects[i].definition = vfx.get(effects[i].name); effects[i].duration = effects[i].definition.duration; }
    }
  }
  function stormPulse() {
    const x = game.width * (.15 + Math.random() * .7); const y = game.height * (.15 + Math.random() * .7);
    game.stormZone = { x, y, age: 0 };
    emitVfx("lightning/storm-field", x, y, 1.8);
    for (let i = game.enemies.length - 1; i >= 0; i -= 1) {
      if (Math.hypot(game.enemies[i].x - x, game.enemies[i].y - y) < 105) {
        game.enemies[i].hp -= 32;
        if (game.enemies[i].hp <= 0) killed(game.enemies[i], i);
      }
    }
    if (Math.hypot(game.player.x - x, game.player.y - y) > 80) damagePlayer(10);
    else setStatus("Static Storm: the strike left a safe zone.");
  }
  function resize() {
    const bounds = canvas.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(bounds.width)); const height = Math.max(1, Math.floor(bounds.height));
    canvas.width = width * dpr; canvas.height = height * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    game.width = width; game.height = height;
    game.player.x = game.player.x || width / 2; game.player.y = game.player.y || height / 2;
    game.checkpoint = { x: width / 2, y: height / 2 };
    if (game.mode === "tutorial") {
      game.nodes = [0, 1, 2].map((id) => ({ id, x: width * (.3 + id * .2), y: height * (.48 + id % 2 * .17), collected: id < tutorial.picked }));
      if (!game.dummy) game.dummy = { x: width * .72, y: height * .53, hp: 100 };
    }
    if (game.shrine) { game.shrine.x = width * .82; game.shrine.y = height * .2; }
  }
  function drawActor(key, x, y, size, rate, facing, anim) {
    const image = images.get(key);
    if (!image?.complete || !image.naturalWidth) {
      ctx.fillStyle = "#D3D3D3"; ctx.beginPath(); ctx.arc(x, y - size * .1, size * .22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#7B5EA7"; ctx.fillRect(x - size * .18, y - size * .05, size * .36, size * .42); return;
    }
    const count = Math.max(1, Math.floor(image.naturalWidth / 100)); const frame = Math.floor(anim / rate) % count;
    ctx.save(); ctx.translate(x, y); if (facing < 0) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(image, frame * 100, 0, 100, 100, -size / 2, -size / 2, size, size);
    ctx.imageSmoothingEnabled = true; ctx.restore();
  }
  function drawIcon(id, x, y, size) {
    const image = images.get("icon-" + id);
    if (image?.complete && image.naturalWidth) { ctx.imageSmoothingEnabled = false; ctx.drawImage(image, x, y, size, size); ctx.imageSmoothingEnabled = true; }
    else { ctx.fillStyle = "#D3D3D3"; ctx.fillRect(x + size * .25, y + size * .25, size * .5, size * .5); }
  }
  function drawStrip(key, x, y, size, elapsed, frameSize, rate) {
    const image = images.get(key); if (!image?.complete || !image.naturalWidth) return;
    const count = Math.max(1, Math.floor(image.naturalWidth / frameSize));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, Math.floor(elapsed / rate) % count * frameSize, 0, frameSize, frameSize, x, y, size, size);
    ctx.imageSmoothingEnabled = true;
  }
  function drawBackground() {
    const w = game.width; const h = game.height; const bg = images.get("background");
    if (bg?.complete && bg.naturalWidth) { ctx.drawImage(bg, 0, 0, w, h); ctx.fillStyle = "rgba(23,34,53,.24)"; ctx.fillRect(0, 0, w, h); }
    else {
      ctx.fillStyle = "#4A6FA5"; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(123,94,167,.26)";
      for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) if (((y / 32) * 17 + (x / 32) * 13) % 5 === 0) ctx.fillRect(x + 3, y + 4, 2, 2);
    }
    if (game.mode === "hub") drawHub();
    if (game.mode === "tutorial") drawTutorialObjects();
    if (game.mode === "run") drawShrine();
  }
  function drawHub() {
    const x = game.width / 2; const y = game.height * .48; const scale = 1 + Math.sin(performance.now() * .0014) * .07;
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.strokeStyle = "#7B5EA7"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, 0, 46, 67, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(211,211,211,.55)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, 34, 57, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(74,111,165,.32)"; ctx.beginPath(); ctx.ellipse(0, 0, 29, 48, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    for (let i = 0; i < Math.min(save.hubVisualTier + 2, 14); i += 1) {
      const angle = performance.now() * .00025 + i * Math.PI * 2 / Math.max(save.hubVisualTier + 2, 1);
      ctx.fillStyle = "#D3D3D3"; ctx.beginPath(); ctx.arc(x + Math.cos(angle) * 69, y + Math.sin(angle) * 87, 2, 0, Math.PI * 2); ctx.fill();
    }
    const portalVariant = save.hubVisualTier >= 5 ? "ambient/portal-idle/variants/void" :
      save.hubVisualTier >= 3 ? "ambient/portal-idle/variants/spirit" :
      save.hubVisualTier >= 1 ? "ambient/portal-idle/variants/ember" : "ambient/portal-idle";
    const portalEffect = vfx.get(portalVariant);
    if (portalEffect) drawManifestFrame(portalEffect, performance.now() % portalEffect.duration, x, y, 1.8);
    drawStrip("idea", x + 61, y - 85, 25, performance.now(), 32, 120);
  }
  function drawTutorialObjects() {
    game.nodes.forEach((node, i) => {
      if (node.collected) return;
      const pulse = 1 + Math.sin(performance.now() * .006 + i) * .12;
      ctx.save(); ctx.translate(node.x, node.y); ctx.scale(pulse, pulse);
      ctx.fillStyle = "rgba(123,94,167,.3)"; ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#D3D3D3"; ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      drawIcon("cinder-shard", node.x - 16, node.y - 16, 32);
      drawStrip("interact", node.x - 13, node.y - 48, 26, performance.now(), 32, 90);
    });
  }
  function drawShrine() {
    if (!game.shrine) return;
    const { x, y } = game.shrine;
    ctx.fillStyle = "rgba(74,111,165,.18)"; ctx.beginPath(); ctx.arc(x, y, 35, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#D3D3D3"; ctx.strokeRect(x - 13, y - 13, 26, 26);
    ctx.fillStyle = "#D3D3D3"; ctx.font = "8px Cascadia Mono, monospace"; ctx.textAlign = "center"; ctx.fillText("PURIFY", x, y + 42);
    if (game.stormZone) {
      game.stormZone.age += 1 / 60; ctx.strokeStyle = "rgba(211,211,211,.45)";
      ctx.beginPath(); ctx.arc(game.stormZone.x, game.stormZone.y, 92, 0, Math.PI * 2); ctx.stroke();
      if (game.stormZone.age > 1) game.stormZone = null;
    }
  }
  function drawManifestFrame(def, elapsed, x, y, scale) {
    if (!def?.manifest?.frames) return;
    let remaining = elapsed; let index = 0;
    while (index < def.durations.length - 1 && remaining >= def.durations[index]) { remaining -= def.durations[index]; index += 1; }
    const frame = def.manifest.frames[index]; if (!frame?.sheet || !frame.visible_bounds) return;
    const [bx, by, bw, bh] = frame.visible_bounds;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(def.sheet, frame.sheet.x + bx, frame.sheet.y + by, bw, bh, x - bw * scale / 2, y - bh * scale / 2, bw * scale, bh * scale);
    ctx.imageSmoothingEnabled = true;
  }
  function drawEffects() {
    effects.forEach((effect) => {
      const def = effect.definition;
      if (!def?.manifest?.frames) {
        const t = effect.age * 1000 / effect.duration; const radius = (14 + t * 45) * effect.scale;
        ctx.strokeStyle = (effect.name.includes("purify") ? "rgba(211,211,211," : "rgba(123,94,167,") + (1 - t) + ")";
        ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(effect.x, effect.y, radius, 0, Math.PI * 2); ctx.stroke(); return;
      }
      drawManifestFrame(def, effect.age * 1000, effect.x, effect.y, effect.scale);
    });
  }
  function render() {
    if (!game.width || !game.height) return;
    drawBackground();
    if (game.mode === "tutorial" && game.dummy && tutorial.step === "dummy") {
      ctx.fillStyle = "#7B5EA7"; ctx.fillRect(game.dummy.x - 14, game.dummy.y - 32, 28, 57);
      ctx.fillStyle = "#D3D3D3"; ctx.fillRect(game.dummy.x - 7, game.dummy.y - 24, 14, 12);
      ctx.fillStyle = "#D3D3D3"; ctx.font = "9px Cascadia Mono, monospace"; ctx.textAlign = "center"; ctx.fillText("TEST DUMMY", game.dummy.x, game.dummy.y + 44);
    }
    game.enemies.forEach((enemy) => {
      const walking = Math.hypot(game.player.x - enemy.x, game.player.y - enemy.y) > 45;
      drawActor(enemy.demon ? (walking ? "demonWalk" : "demonIdle") : (walking ? "bloodWalk" : "bloodIdle"), enemy.x, enemy.y, enemy.elite ? 72 : 60, .12, enemy.x < game.player.x ? 1 : -1, enemy.anim * 10);
      if (enemy.elite) { ctx.strokeStyle = "#7B5EA7"; ctx.beginPath(); ctx.arc(enemy.x, enemy.y - 8, 29, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = "rgba(16,24,39,.85)"; ctx.fillRect(enemy.x - 18, enemy.y - 40, 36, 4);
      ctx.fillStyle = "#4A6FA5"; ctx.fillRect(enemy.x - 18, enemy.y - 40, 36 * clamp(enemy.hp / enemy.maxHp, 0, 1), 4);
    });
    game.drops.forEach((drop) => {
      const bob = Math.sin((drop.anim || 0) * 5) * 3;
      if (drop.type === "item") {
        ctx.fillStyle = "rgba(123,94,167,.36)"; ctx.beginPath(); ctx.arc(drop.x, drop.y + bob, 20, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = itemRarity(drop.itemId) === "common" ? "#D3D3D3" : itemRarity(drop.itemId) === "rare" ? "#4A6FA5" : "#7B5EA7";
        ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(drop.x, drop.y + bob, 20, 0, Math.PI * 2); ctx.stroke();
        drawIcon(drop.itemId, drop.x - 14, drop.y - 14 + bob, 28);
      } else { ctx.fillStyle = drop.type === "karma" ? "#D3D3D3" : "#4A6FA5"; ctx.beginPath(); ctx.arc(drop.x, drop.y + bob, drop.type === "karma" ? 7 : 6, 0, Math.PI * 2); ctx.fill(); }
    });
    game.projectiles.forEach((shot) => {
      if (!shot.active) return;
      const arc = shot.type === "arc" ? Math.sin((1 - shot.life / shot.maxLife) * Math.PI) * 18 : 0;
      ctx.fillStyle = shot.type === "arc" ? "#D3D3D3" : "#7B5EA7";
      ctx.beginPath(); ctx.arc(shot.x, shot.y - arc, 4, 0, Math.PI * 2); ctx.fill();
    });
    if (game.mode !== "hub") {
      const playerKey = game.player.deathTime > 0 ? "soldierDeath" : game.player.dashTime > 0 ? "soldierHurt" : game.player.attackTime > 0 ? "soldierAttack" : game.player.moving ? "soldierWalk" : "soldierIdle";
      drawActor(playerKey, game.player.x, game.player.y, 72, game.player.moving ? .09 : .16, game.player.facing, game.player.anim * 10);
    }
    game.particles.forEach((particle) => {
      if (!particle.active) return;
      ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.fillStyle = particle.type === "mote" || particle.type === "hit" ? "#D3D3D3" : "#7B5EA7";
      ctx.fillRect(particle.x, particle.y, particle.type === "mote" ? 2 : 3, particle.type === "mote" ? 2 : 3); ctx.globalAlpha = 1;
    });
    drawEffects();
  }
  function frame(time) {
    const dt = Math.min(.05, previousTime ? (time - previousTime) / 1000 : 0);
    previousTime = time; update(dt); render(); requestAnimationFrame(frame);
  }
  function pointer(event) {
    if (event.button !== undefined && event.button !== 0) return;
    const rect = canvas.getBoundingClientRect(); const x = event.clientX - rect.left; const y = event.clientY - rect.top;
    if (game.mode === "tutorial" && tutorial.step === "pickup") {
      const node = game.nodes.find((entry) => !entry.collected && Math.hypot(entry.x - x, entry.y - y) < 38);
      if (node) { game.player.moveTarget = { x: node.x, y: node.y }; if (Math.hypot(node.x - game.player.x, node.y - game.player.y) < 100) pickup(); return; }
    }
    if (game.mode === "run" && game.shrine && Math.hypot(game.shrine.x - x, game.shrine.y - y) < 45) {
      game.player.moveTarget = { x: game.shrine.x, y: game.shrine.y };
      if (Math.hypot(game.shrine.x - game.player.x, game.shrine.y - game.player.y) < 92) pickup();
      return;
    }
    game.player.moveTarget = { x, y };
  }
  function bind() {
    window.addEventListener("resize", resize);
    canvas.addEventListener("pointerdown", pointer);
    $("#pickup-button").addEventListener("click", pickup);
    $("#dash-button").addEventListener("click", dash);
    $("#attack-button").addEventListener("pointerdown", (event) => { event.preventDefault(); startAttack(); });
    ["pointerup","pointerleave","pointercancel"].forEach((name) => $("#attack-button").addEventListener(name, stopAttack));
    $("#menu-button").addEventListener("click", () => $("#menu-drawer").classList.contains("is-open") ? closeMenu() : openMenu());
    $("#close-menu").addEventListener("click", closeMenu); $("#drawer-scrim").addEventListener("click", closeMenu);
    $("#menu-drawer").addEventListener("click", (event) => { const button = event.target.closest("[data-action]"); if (button) openMenuAction(button.dataset.action); });
    $("#panel-close").addEventListener("click", closePanel);
    panel.addEventListener("click", (event) => { if (event.target === panel && (tutorial.completed || ["intro","pickup"].includes(tutorial.step))) closePanel(); });
    content.addEventListener("click", (event) => {
      const button = event.target.closest("[data-action]");
      if (button) {
        const action = button.dataset.action;
        if (action === "tutorial-start") { tutorial.step = "pickup"; persistTutorial(); closePanel(); updateTutorialGuide(); setStatus("Training begins. Gather three Cinder Shards from the glowing field markers."); }
        if (action === "start-run") startRun();
        if (action === "hub") hubPanel();
        if (action === "ledger") openLedger(false);
        if (action === "craft") openCrafting(false);
        if (action === "attunement") openAttunement();
        if (action === "tutorial-equip") { tutorial.attuned = true; persistTutorial(); tutorialAttunement(); }
        if (action === "tutorial-attune-confirm" && tutorial.attuned) { tutorial.step = "dummy"; persistTutorial(); panel.hidden = true; updateTutorialGuide(); setStatus("Fire resonance active. Attack the training dummy."); }
        if (action === "tutorial-ledger-seen") finishTutorial();
        if (action === "craft-attempt") craft(content.dataset.tutorialCraft === "true");
        if (action === "choose-mutation") acceptMutation(button.dataset.id);
        if (action === "respec") askRespec(button.dataset.id, Number(button.dataset.cost));
        if (action === "confirm-respec") respec(button.dataset.id, Number(button.dataset.cost));
        if (action === "confirm-import") confirmImport();
        if (action === "cancel-import") hubPanel();
        if (action === "save-attunement") saveAttunement();
        if (action === "toggle-sound") { settings.sound = !settings.sound; if (settings.sound) playTone(440, .04); openSettings(); }
        if (action === "toggle-motion") { settings.reducedMotion = !settings.reducedMotion; openSettings(); }
      }
      const item = event.target.closest("[data-craft-item]");
      if (item) selectCraftItem(item.dataset.craftItem, content.dataset.tutorialCraft === "true");
      const slot = event.target.closest(".craft-slot");
      if (slot && craftSelection) {
        const selected = $$("[data-craft-item]", content).find((entry) => entry.dataset.craftItem === craftSelection);
        if (selected) placeCraftItem(Number(slot.dataset.slot), selected.dataset.craftItem, selected.dataset.itemId, content.dataset.tutorialCraft === "true");
      }
    });
    content.addEventListener("dragstart", (event) => {
      const item = event.target.closest("[data-craft-item]");
      if (item) event.dataTransfer.setData("text/plain", JSON.stringify({ key: item.dataset.craftItem, id: item.dataset.itemId, tutorial: content.dataset.tutorialCraft === "true" }));
    });
    content.addEventListener("dragover", (event) => { if (event.target.closest(".craft-slot")) event.preventDefault(); });
    content.addEventListener("drop", (event) => {
      const slot = event.target.closest(".craft-slot"); if (!slot) return; event.preventDefault();
      try { const data = JSON.parse(event.dataTransfer.getData("text/plain")); placeCraftItem(Number(slot.dataset.slot), data.key, data.id, content.dataset.tutorialCraft === "true"); }
      catch (error) { setStatus("Craft input was invalid. Select a material again."); }
    });
    content.addEventListener("change", (event) => {
      if (!event.target.matches(".attune-select")) return;
      const matches = synergies(
        $$(".attune-select", content).map((select) => save.inventory.find((entry) => entry.uid === select.value)).filter(Boolean)
      );
      const box = $(".synergy-box", content);
        if (box) box.innerHTML = "<strong>TAG MATCHES</strong>" + (matches.length ? matches.map((entry) => `<p><strong>${entry.title}</strong> · ${entry.effect}</p>`).join("") : "<p>No matching tags yet.</p>");
    });
    $("#import-file").addEventListener("change", (event) => { importSave(event.target.files && event.target.files[0]); event.target.value = ""; });
    window.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if ([" ","arrowup","arrowdown","arrowleft","arrowright"].includes(key)) event.preventDefault();
      if (key === "escape") { closeMenu(); if (panel.hidden === false && (tutorial.completed || ["intro","pickup"].includes(tutorial.step))) closePanel(); }
      if (key === " " && !event.repeat) startAttack();
      if (key === "shift" && !event.repeat) dash();
      if (key === "e" && !event.repeat) pickup();
      if (key === "m" && !event.repeat) $("#menu-button").click();
      if (["w","a","s","d","arrowup","arrowleft","arrowright","arrowdown"].includes(key)) game.keys.add(key);
    });
    window.addEventListener("keyup", (event) => { const key = event.key.toLowerCase(); game.keys.delete(key); if (key === " ") stopAttack(); });
    window.addEventListener("blur", () => { game.keys.clear(); stopAttack(); });
  }
  function initialize() {
    initializeImages(); save = loadSave(); game = freshGame(); bind(); resize();
    if (tutorial.completed) { game.mode = "hub"; game.player.hp = stats().maxHp; setModeLabel(); hubPanel(); }
    else beginTutorial();
    preloadVfx(); requestAnimationFrame(frame);
  }
  initialize();
})();