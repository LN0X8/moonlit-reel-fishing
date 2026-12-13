/**
 * Non-intrusive DOM HUD & modal controller for Moonlit Reel.
 * Keeps active gameplay chrome in the sky and dock margins, and renders
 * the Catch Card, Day Catch Log, Tackle Shop, Day Summary, Help, and Pause views.
 */

import { RARITY_INFO, getSpeciesById } from './species.js';
import { renderFishPortrait } from './fish-art.js';
import { BAITS, CHARMS, DEPTH_MODES, LINES, RODS, SPOTS, formatClock, getTimePhase } from './world.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function createHud(sim, audio) {
  const $ = (id) => document.getElementById(id);
  const elSpots = $('spot-switcher');
  const elClock = $('clock-pill');
  const elWind = $('wind-pill');
  const elStreak = $('streak-pill');
  const elStats = $('stats-pill');
  const elFight = $('fight-hud');
  const elDock = $('dock-hud');
  const elToast = $('toast-banner');
  const elOverlay = $('overlay-layer');
  const btnMute = $('btn-mute');

  let lastTopKey = '';
  let lastDockKey = '';
  let lastOverlayKey = '';

  const toggleOverlay = (name) => () => {
    audio.unlock();
    if (sim.world.overlay === name) sim.closeOverlay();
    else sim.setOverlay(name);
    sync(true);
  };

  $('btn-log').addEventListener('click', toggleOverlay('ledger'));
  $('btn-shop').addEventListener('click', toggleOverlay('shop'));
  $('btn-help').addEventListener('click', toggleOverlay('help'));
  btnMute.addEventListener('click', () => {
    const muted = audio.setMuted(!audio.isMuted());
    btnMute.classList.toggle('muted', muted);
    btnMute.textContent = muted ? '✕' : '♪';
  });

  elSpots.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-spot]');
    if (!btn) return;
    audio.unlock();
    sim.switchSpot(btn.dataset.spot);
    sync(true);
  });

  elDock.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-depth-idx]');
    if (!btn) return;
    audio.unlock();
    sim.setDepthIndex(Number(btn.dataset.depthIdx));
    sync(true);
  });

  elOverlay.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    audio.unlock();
    const act = el.dataset.action;
    if (act === 'close') sim.closeOverlay();
    else if (act === 'open-shop') sim.setOverlay('shop');
    else if (act === 'open-ledger') sim.setOverlay('ledger');
    else if (act === 'sell-all') sim.sellAllCatches();
    else if (act === 'buy-item') sim.buyOrEquip(el.dataset.cat, el.dataset.id);
    else if (act === 'next-day') sim.startNextDay();
    else if (act === 'restart-day') sim.restartDay();
    sync(true);
  });

  function renderTopBar() {
    const { world } = sim;
    const phase = getTimePhase(world.minutes);
    const phaseName = { afternoon: 'Afternoon', golden: 'Golden Hr', dusk: 'Dusk', moonlit: 'Moonlit' }[phase];
    const wDir = world.windKnots >= 0 ? '→' : '←';
    const wMag = Math.abs(world.windKnots).toFixed(1);
    const count = world.dayCatches.length;
    const worth = sim.getDayTotalValue();
    const clock = formatClock(world.minutes);

    const key = `${world.spotId}|${world.unlockedSpots.size}|${world.day}|${clock}|${phase}|${wDir}${wMag}|${count}|${worth}|${world.purse}|${world.streak}`;
    if (key === lastTopKey) return;
    lastTopKey = key;

    elSpots.innerHTML = SPOTS.map((sp) => {
      const ok = world.unlockedSpots.has(sp.id);
      return `<button class="spot-chip ${world.spotId === sp.id ? 'active' : ''} ${ok ? '' : 'locked'}" data-spot="${sp.id}" type="button" title="${esc(sp.desc)}">${esc(sp.shortName)}${ok ? '' : ' 🔒'}</button>`;
    }).join('');

    elClock.innerHTML = `<span>Day ${world.day} · <strong>${clock}</strong></span><span class="clock-phase ${phase}">${phaseName}</span>`;
    elWind.innerHTML = `<span>Wind</span><span class="wind-val">${wDir} ${wMag} kt</span>`;
    elStreak.classList.toggle('hidden', world.streak < 2);
    if (world.streak >= 2) elStreak.textContent = `★ x${world.streak} Clean`;
    elStats.innerHTML = `<span class="stat-item"><span class="stat-label">Catches</span><span class="stat-val cyan">${count}</span></span><span class="stat-item"><span class="stat-label">Day Worth</span><span class="stat-val gold">${worth}g</span></span><span class="stat-item"><span class="stat-label">Purse</span><span class="stat-val">${world.purse}g</span></span>`;
  }

  function renderDockStrip() {
    const { world } = sim;
    const rod = sim.currentRod();
    const line = sim.currentLine();
    const bait = sim.currentBait();
    const hint = {
      idle: 'Hold Click / Space to Cast',
      waiting: 'Wait for Bite · Right-Click / Backspace to Reel In',
      bite: 'CLICK OR SPACE NOW TO HOOK!',
      fighting: 'Hold to Reel · Release on Surge',
    }[world.phase] ?? 'Casting...';

    const key = `${rod.id}|${line.id}|${bait.id}|${world.depthIndex}|${world.phase}`;
    if (key === lastDockKey) return;
    lastDockKey = key;

    const depths = DEPTH_MODES.map((dm, i) =>
      `<button class="depth-chip ${i === world.depthIndex ? 'active' : ''}" data-depth-idx="${i}" type="button">${dm.label}</button>`
    ).join('');
    elDock.innerHTML = `<span class="dock-gear-item"><strong>${esc(rod.name)}</strong></span><span class="dock-gear-sep">·</span><span class="dock-gear-item">${esc(line.name)}</span><span class="dock-gear-sep">·</span><span class="dock-gear-item">${esc(bait.name)}</span><span class="dock-gear-sep">|</span><span>Depth <kbd>W/S</kbd><span class="depth-chips">${depths}</span></span><span class="dock-gear-sep">|</span><span class="dock-hint">${hint}</span>`;
  }

  function renderFightInstrument() {
    const { world } = sim;
    if (world.phase !== 'fighting' || !world.fight || world.overlay) {
      elFight.classList.add('hidden');
      return;
    }
    const f = world.fight;
    elFight.classList.remove('hidden');

    const ten = Math.round(f.tension * 100);
    const sta = Math.max(0, Math.round((f.stamina / f.maxStamina) * 100));
    const cues = {
      surging: ['surge', 'SURGING! RELEASE TO EASE LINE'],
      telegraph: ['shake', 'BRACING FOR SURGE — WATCH TENSION'],
      headshake: ['shake', 'HEADSHAKE — FEATHER REEL'],
      tired: ['reel', 'TIRED — REEL IN FAST!'],
    }[f.state] ?? ['reel', 'STEADY — HOLD TO REEL'];

    const tColor = f.tension > 0.84
      ? 'linear-gradient(90deg,#ff9955,#ff4f5e)'
      : f.tension > 0.68
        ? 'linear-gradient(90deg,#5be09d,#f6c453)'
        : f.tension < 0.16 ? '#82a7c4' : 'linear-gradient(90deg,#4bc8e8,#5be09d)';

    elFight.innerHTML = `<div class="fight-header"><span class="fight-species">HOOKED · ${esc(f.species.name)}</span><span class="fight-dist">${(f.distance / 32).toFixed(1)}m out</span></div><div class="fight-cue ${cues[0]}"><span>${cues[1]}</span><span>${f.tension > 0.84 ? 'DANGER!' : f.tension < 0.16 ? 'SLACK' : 'HOLD/EASE'}</span></div><div class="meter-row"><div class="meter-labels"><span>LINE TENSION</span><span class="mono">${ten}%</span></div><div class="meter-track"><div class="tension-sweet-zone"></div><div class="tension-danger-zone"></div><div class="meter-fill" style="width:${ten}%;background:${tColor}"></div><div class="tension-marker" style="left:${ten}%"></div></div></div><div class="meter-row"><div class="meter-labels"><span>FISH STAMINA</span><span class="mono">${sta}%</span></div><div class="meter-track"><div class="meter-fill stamina-fill" style="width:${sta}%"></div></div></div>`;
  }

  function buildLedgerHtml(split = false) {
    const { world } = sim;
    const total = sim.getDayTotalValue();
    const unsold = sim.getUnsoldValue();
    const list = [...world.dayCatches].reverse();
    const rows = !list.length
      ? '<div class="ledger-empty">No fish landed yet today. Cast into the water to start your ledger!</div>'
      : list.map((c, i) => {
          const ri = RARITY_INFO[c.rarity] ?? RARITY_INFO.common;
          const latest = i === 0 && world.lastCatch?.id === c.id;
          return `<div class="ledger-row ${latest ? 'latest' : ''}"><span class="ledger-dot" style="background:${ri.color}"></span><div><div class="ledger-name">${esc(c.name)} ${c.isRecord ? '<span class="ledger-pb">★ PB</span>' : ''}</div><div class="ledger-meta">${esc(ri.label)} · ${esc(c.spotName)} · ${c.timeStr}${c.sold ? ' · Sold' : ''}</div></div><span class="ledger-weight">${c.kg.toFixed(2)} kg</span><span class="ledger-value">${c.value}g</span></div>`;
        }).join('');

    return `<div class="modal-card ${split ? '' : 'modal-medium'}"><div class="modal-header"><div><div class="modal-title">Day ${world.day} Catch Log</div><div class="modal-subtitle">${world.dayCatches.length} fish landed · Best streak x${world.bestStreakToday}</div></div>${split ? '' : '<button class="btn btn-ghost" data-action="close" type="button">Close <kbd>Esc</kbd></button>'}</div><div class="ledger-list">${rows}</div><div class="ledger-total-bar"><div><div class="ledger-total-label">TODAY'S TOTAL WORTH</div><div class="ledger-total-sub">Unsold creel: ${unsold}g · Purse: ${world.purse}g</div></div><div class="ledger-total-val">${total}g</div></div>${split ? '' : `<div class="modal-actions">${unsold > 0 ? `<button class="btn btn-primary" data-action="sell-all" type="button">Sell Creel (+${unsold}g)</button>` : ''}<button class="btn" data-action="open-shop" type="button">Tackle Shop</button><button class="btn btn-mint" data-action="close" type="button">Keep Fishing</button></div>`}</div>`;
  }

  function buildCatchHtml(entry) {
    const sp = getSpeciesById(entry.speciesId);
    const ri = RARITY_INFO[entry.rarity] ?? RARITY_INFO.common;
    const sub = entry.cleanHook && entry.streak > 0
      ? `Clean Hook Streak x${entry.streak} (+${Math.min(entry.streak, 5) * 12}%)`
      : `Caught at ${entry.spotName} · ${entry.timeStr}`;

    return `<div class="modal-card gold-rim ${sim.world.showLedgerWithCatch ? '' : 'modal-medium'}"><div class="modal-header"><div><div class="catch-title-row"><span class="modal-title">${esc(sp.name)}</span><span class="rarity-badge rarity-${entry.rarity}">${ri.label}</span></div><div class="modal-subtitle">${esc(sub)}</div></div><span class="catch-stars">${'★'.repeat(ri.stars)}</span></div><div class="catch-portrait-wrap"><canvas id="catch-portrait-canvas" class="catch-portrait-canvas" width="480" height="196"></canvas>${entry.isRecord ? '<div class="record-ribbon">★ NEW RECORD</div>' : ''}</div><div class="catch-metrics"><div class="metric-box"><div class="metric-label">Weight</div><div class="metric-value">${entry.kg.toFixed(2)} kg</div><div class="metric-sub">${(entry.kg * 2.20462).toFixed(2)} lb</div></div><div class="metric-box"><div class="metric-label">Length</div><div class="metric-value">${entry.cm} cm</div><div class="metric-sub">${Math.round(entry.cm / 2.54)} in</div></div><div class="metric-box"><div class="metric-label">Market Value</div><div class="metric-value gold">+${entry.value}g</div><div class="metric-sub">Added to Creel</div></div></div><div class="catch-flavor">${esc(sp.note)}</div><div class="modal-actions"><button class="btn btn-ghost" data-action="open-ledger" type="button">Day Log <kbd>L</kbd></button><button class="btn btn-primary" data-action="open-shop" type="button">Sell &amp; Shop <kbd>B</kbd></button><button class="btn btn-mint" data-action="close" type="button">Cast Again <kbd>Space</kbd></button></div></div>`;
  }

  function buildShopHtml() {
    const { world } = sim;
    const unsoldCount = sim.getUnsoldCatches().length;
    const unsoldVal = sim.getUnsoldValue();
    const dayWorth = sim.getDayTotalValue();

    const cards = (items, cat, ownedSet, eqId) => items.map((it) => {
      const owned = ownedSet.has(it.id);
      const eq = eqId === it.id;
      const ok = world.purse >= it.price;
      const label = eq ? 'Equipped' : owned ? 'Equip' : `Buy ${it.price}g`;
      const cls = eq ? 'btn btn-sm btn-mint' : owned ? 'btn btn-sm' : ok ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-ghost';
      return `<div class="shop-item ${eq ? 'equipped' : ''}"><div class="shop-item-top"><span class="shop-item-name">${esc(it.name)}</span><button class="${cls}" data-action="buy-item" data-cat="${cat}" data-id="${it.id}" type="button" ${eq || (!owned && !ok) ? 'disabled' : ''}>${label}</button></div><div class="shop-item-stat">${esc(it.statLine)}</div><div class="shop-item-desc">${esc(it.desc)}</div></div>`;
    }).join('');

    const charm = CHARMS[0];
    const hasCharm = world.ownedCharms.has(charm.id);
    const reef = SPOTS[2];
    const hasReef = world.unlockedSpots.has(reef.id);

    return `<div class="modal-card gold-rim modal-wide"><div class="modal-header"><div><div class="modal-title">Harbor Tackle &amp; Fish Market</div><div class="modal-subtitle">Sell today's haul and upgrade your rod, line, and lures for deeper, rarer fish.</div></div><button class="btn btn-ghost" data-action="close" type="button">Return to Pier <kbd>Esc</kbd></button></div><div class="shop-sell-banner"><div class="shop-purse-stats"><div><div class="stat-label">Purse Balance</div><div class="shop-stat-big">${world.purse}g</div></div><div><div class="stat-label">Unsold Creel</div><div class="shop-stat-big gold">${unsoldCount} fish · ${unsoldVal}g</div></div><div><div class="stat-label">Day ${world.day} Total Worth</div><div class="shop-stat-big cyan">${dayWorth}g</div></div></div><button class="btn btn-lg btn-primary" data-action="sell-all" type="button" ${unsoldVal <= 0 ? 'disabled' : ''}>Sell All Catches (+${unsoldVal}g)</button></div><div class="shop-grid"><div class="shop-column"><div class="shop-col-title">Rods · Cast Distance &amp; Reel</div>${cards(RODS, 'rod', world.ownedRods, world.rodId)}</div><div class="shop-column"><div class="shop-col-title">Lines · Max Tension &amp; Drag</div>${cards(LINES, 'line', world.ownedLines, world.lineId)}</div><div class="shop-column"><div class="shop-col-title">Baits &amp; Lures · Attract &amp; Rarity</div>${cards(BAITS, 'bait', world.ownedBaits, world.baitId)}</div></div><div class="shop-footer"><div class="shop-spots-row"><div class="shop-item shop-item-row ${hasCharm ? 'equipped' : ''}"><div><div class="shop-item-name">${esc(charm.name)}</div><div class="shop-item-stat">${esc(charm.statLine)}</div></div><button class="btn btn-sm ${hasCharm ? 'btn-mint' : world.purse >= charm.price ? 'btn-primary' : 'btn-ghost'}" data-action="buy-item" data-cat="charm" data-id="${charm.id}" type="button" ${hasCharm || world.purse < charm.price ? 'disabled' : ''}>${hasCharm ? 'Owned' : `Buy ${charm.price}g`}</button></div><div class="shop-item shop-item-row ${hasReef ? 'equipped' : ''}"><div><div class="shop-item-name">${esc(reef.name)} Pass</div><div class="shop-item-stat">Deep 18m · Sturgeon &amp; Moonfin</div></div><button class="btn btn-sm ${hasReef ? '' : world.purse >= reef.price ? 'btn-primary' : 'btn-ghost'}" data-action="buy-item" data-cat="spot" data-id="${reef.id}" type="button" ${!hasReef && world.purse < reef.price ? 'disabled' : ''}>${hasReef ? (world.spotId === reef.id ? 'Here' : 'Travel') : `Unlock ${reef.price}g`}</button></div></div><button class="btn btn-mint" data-action="close" type="button">Back to Water</button></div></div>`;
  }

  function buildSummaryHtml() {
    const { world } = sim;
    const unique = new Set(world.dayCatches.map((c) => c.speciesId)).size;
    const best = world.dayCatches.reduce((b, c) => (!b || c.value > b.value ? c : b), null);
    return `<div class="modal-card gold-rim modal-medium"><div class="modal-header"><div><div class="modal-title">Midnight Bell · Day ${world.day} Complete</div><div class="modal-subtitle">Unsold fish will be cashed in at harbor rates when dawn breaks.</div></div></div><div class="summary-stats"><div class="metric-box"><div class="metric-label">Total Worth</div><div class="metric-value gold">${sim.getDayTotalValue()}g</div></div><div class="metric-box"><div class="metric-label">Catches</div><div class="metric-value">${world.dayCatches.length}</div></div><div class="metric-box"><div class="metric-label">Species</div><div class="metric-value">${unique}/10</div></div><div class="metric-box"><div class="metric-label">Best Streak</div><div class="metric-value">x${world.bestStreakToday}</div></div></div><div class="help-box"><h3>Trophy of the Day</h3>${best ? `<strong>${esc(best.name)}</strong> — ${best.kg.toFixed(2)} kg · ${best.cm} cm · <span class="gold" style="font-weight:800">${best.value}g</span> (${esc(best.spotName)})` : 'No catches landed today — match sink depth to swimming fish!'}</div><div class="modal-actions"><button class="btn btn-ghost" data-action="restart-day" type="button">Replay Day ${world.day}</button><button class="btn btn-primary" data-action="next-day" type="button">Start Day ${world.day + 1} (Rarer Waters)</button></div></div>`;
  }

  function buildHelpHtml() {
    return `<div class="modal-card modal-medium"><div class="modal-header"><div><div class="modal-title">Moonlit Reel · Angler's Guide</div><div class="modal-subtitle">Read the water, match depth &amp; gear, and play the line tension.</div></div><button class="btn btn-ghost" data-action="close" type="button">Close <kbd>Esc</kbd></button></div><div class="help-grid"><div class="help-box"><h3>Mouse &amp; Keyboard Controls</h3><div><strong>Aim Cast:</strong> Mouse or <kbd>A</kbd>/<kbd>D</kbd> (<kbd>←</kbd>/<kbd>→</kbd>)</div><div><strong>Sink Depth:</strong> <kbd>W</kbd>/<kbd>S</kbd> (<kbd>↑</kbd>/<kbd>↓</kbd>) or Shallow/Mid/Deep</div><div><strong>Cast / Hook / Reel:</strong> Hold &amp; release <strong>Click</strong> or <kbd>Space</kbd></div><div><strong>Retrieve Line:</strong> Right Click or <kbd>Backspace</kbd></div><div><strong>Spots:</strong> <kbd>1</kbd> Pier · <kbd>2</kbd> Reeds · <kbd>3</kbd> Reef</div><div><strong>Panels:</strong> <kbd>L</kbd> Log · <kbd>B</kbd>/<kbd>Tab</kbd> Shop · <kbd>P</kbd> Pause · <kbd>M</kbd> Mute · <kbd>R</kbd> Restart</div></div><div class="help-box"><h3>Reading the Fight</h3><div><strong>1. Bite Telegraph:</strong> Wait for nibbles to plunge the bobber (<strong>! BITE</strong>), then strike fast for a Clean Hook streak bonus.</div><div><strong>2. Surges:</strong> When a hooked fish flashes <strong>SURGING</strong>, release reel so drag pays out without snapping your line.</div><div><strong>3. Sweet Spot:</strong> Keep tension in the green/amber zone while reeling tired fish in.</div><div><strong>4. Time &amp; Spots:</strong> Lantern Carp, Eels, Sturgeon, and Astral Moonfin awaken at Dusk &amp; Moonrise.</div></div></div><div class="modal-actions"><button class="btn btn-mint" data-action="close" type="button">Got It — Back to Pier</button></div></div>`;
  }

  function renderOverlay(force = false) {
    const { world } = sim;
    const key = `${world.overlay ?? ''}|${world.showLedgerWithCatch}|${world.lastCatch?.id ?? ''}|${world.dayCatches.length}|${world.purse}|${world.rodId}|${world.lineId}|${world.baitId}|${world.spotId}|${world.ownedCharms.size}|${world.unlockedSpots.size}|${sim.getUnsoldValue()}`;
    if (!force && key === lastOverlayKey) return;
    lastOverlayKey = key;

    if (!world.overlay) {
      elOverlay.classList.add('hidden');
      elOverlay.innerHTML = '';
      return;
    }
    elOverlay.classList.remove('hidden');

    if (world.overlay === 'catch' && world.lastCatch) {
      elOverlay.innerHTML = world.showLedgerWithCatch
        ? `<div class="overlay-split">${buildCatchHtml(world.lastCatch)}${buildLedgerHtml(true)}</div>`
        : buildCatchHtml(world.lastCatch);
      const pc = document.getElementById('catch-portrait-canvas');
      if (pc) renderFishPortrait(pc, getSpeciesById(world.lastCatch.speciesId), world.lastCatch);
    } else if (world.overlay === 'ledger') {
      elOverlay.innerHTML = buildLedgerHtml(false);
    } else if (world.overlay === 'shop') {
      elOverlay.innerHTML = buildShopHtml();
    } else if (world.overlay === 'summary') {
      elOverlay.innerHTML = buildSummaryHtml();
    } else if (world.overlay === 'help') {
      elOverlay.innerHTML = buildHelpHtml();
    } else if (world.overlay === 'pause') {
      elOverlay.innerHTML = `<div class="modal-card modal-medium modal-narrow"><div class="modal-header"><div class="modal-title">Paused</div></div><div class="catch-flavor">The moon waits above the cove. Resume whenever you're ready.</div><div class="modal-actions"><button class="btn btn-ghost" data-action="restart-day" type="button">Restart Day <kbd>R</kbd></button><button class="btn btn-mint" data-action="close" type="button">Resume <kbd>P</kbd></button></div></div>`;
    }
  }

  function sync(forceOverlay = false) {
    renderTopBar();
    renderDockStrip();
    renderFightInstrument();
    const { toast } = sim.world;
    elToast.classList.toggle('hidden', !(toast.timer > 0 && toast.text && !sim.world.overlay));
    if (toast.timer > 0 && toast.text && !sim.world.overlay) elToast.textContent = toast.text;
    renderOverlay(forceOverlay);
  }

  return { sync };
}
