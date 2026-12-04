// game.js — Driftlight Survey: the loop, input, camera, autopilot, win/lose,
// and the deterministic ?shot= scenes the screenshots are taken from.
// A surveyor ship charts an unmapped system, then comes home before the
// tanks run dry. Fuel burns only on thrust; coasting is free.
(function () {
  'use strict';

  var W = 1280, H = 800;
  var BEACON_REFUEL_PER_SEC = 6;
  var BEACON_RADIUS = 110;
  var WIN_RADIUS = 110;

  var canvas, ctx;
  var state = null;
  var keys = {};
  var rafId = 0;
  var lastTs = 0;

  function newState() {
    var siteStatus = {};
    for (var i = 0; i < DriftlightMap.SITES.length; i++) siteStatus[DriftlightMap.SITES[i].id] = 'hidden';
    return {
      phase: 'playing',       // playing | won | lost
      time: 0,
      fuel: 100,
      credits: 0,
      ore: 0,
      chartedCount: 0,
      siteStatus: siteStatus,
      ship: DriftlightShip.createShip(),
      scan: DriftlightScan.createScan(),
      log: [],
      banner: null,
      bannerUntil: 0,
      navTarget: null,        // {x, y} autopilot destination, or null
      cam: { x: 0, y: 0 },
      frozen: false,          // shot scenes freeze timers, not the render
      shot: null,
      alarmed: false,
    };
  }

  function addLog(text, tone) {
    state.log.push({ text: text, tone: tone || 'plain', at: state.time });
    if (state.log.length > 40) state.log.shift();
  }

  function showBanner(kicker, title, sub, seconds) {
    state.banner = { kicker: kicker, title: title, sub: sub };
    state.bannerUntil = state.time + (seconds || 4);
  }

  function setNavTarget(x, y) {
    state.navTarget = { x: x, y: y };
    DriftlightAudio.playClick();
  }

  function clearNavTarget() { state.navTarget = null; }

  // Autopilot: steer toward the nav target, brake as we arrive.
  function autopilotInput() {
    var input = { forward: false, back: false, left: false, right: false };
    if (!state.navTarget || state.phase !== 'playing') return input;
    var s = state.ship;
    var dx = state.navTarget.x - s.x, dy = state.navTarget.y - s.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var speed = DriftlightShip.speedOf(s);
    if (dist < 60 && speed < 25) {
      state.navTarget = null;
      return input;
    }
    var want = Math.atan2(dy, dx);
    var diff = want - s.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (diff > 0.12) input.right = true;
    else if (diff < -0.12) input.left = true;
    // Brake when close and fast, otherwise burn.
    if (dist < 220 && speed > 90) input.back = true;
    else if (Math.abs(diff) < 0.5) input.forward = true;
    return input;
  }

  function readKeys() {
    var input = {
      forward: !!(keys['KeyW'] || keys['ArrowUp']),
      back: !!(keys['KeyS'] || keys['ArrowDown']),
      left: !!(keys['KeyA'] || keys['ArrowLeft']),
      right: !!(keys['KeyD'] || keys['ArrowRight']),
    };
    if (input.forward || input.back || input.left || input.right) {
      // Manual thrust takes over from the autopilot.
      state.navTarget = null;
      return input;
    }
    return autopilotInput();
  }

  function update(dt) {
    if (state.phase !== 'playing') return;
    if (state.frozen) {
      // Shot scenes: keep the pulse and flame animating, freeze the sim.
      DriftlightScan.updateScan(state.scan, dt);
      if (!state.scan.pulse && (state.shot === 'cover' || state.shot === 'scan')) {
        state.scan.pulse = { x: state.ship.x, y: state.ship.y, r: 0, max: DriftlightScan.SCAN_RADIUS };
      }
      state.ship.flame = state.ship.thrusting ? 0.7 + Math.random() * 0.3 : 0;
      return;
    }
    state.time += dt;

    var input = readKeys();
    var burned = DriftlightShip.updateShip(state.ship, input, dt);
    state.fuel = Math.max(0, state.fuel - burned);
    DriftlightAudio.setThrust(input.forward && state.fuel > 0);

    DriftlightScan.updateScan(state.scan, dt);

    // Chart anything in reach.
    var charted = DriftlightScan.tryChart(state.scan, state);
    for (var i = 0; i < charted.length; i++) {
      var site = charted[i];
      var bonus = site.fuelBonus ? ' · +' + site.fuelBonus + ' fuel from the cache' : '';
      addLog('CHARTED ' + site.name + ' — +' + site.credits + ' cr, +' + site.ore + ' ore' + bonus, 'gold');
      showBanner('DISCOVERY · ' + site.kind.toUpperCase(), site.name.toUpperCase(),
        site.blurb + '  +' + site.credits + ' cr · +' + site.ore + ' ore' + bonus, 4.5);
      DriftlightAudio.playDiscovery();
    }

    // Refuel at the beacon.
    var dBeacon = DriftlightMap.distanceToBeacon(state.ship.x, state.ship.y);
    if (dBeacon <= BEACON_RADIUS && state.fuel < 100) {
      state.fuel = Math.min(100, state.fuel + BEACON_REFUEL_PER_SEC * dt);
    }

    // Low-fuel alarm, once per crossing.
    if (state.fuel <= 15 && !state.alarmed) {
      state.alarmed = true;
      addLog('WARNING — fuel critical. Reach the beacon.', 'red');
      DriftlightAudio.playAlarm();
    } else if (state.fuel > 25) {
      state.alarmed = false;
    }

    // Win: everything charted and home again.
    if (state.chartedCount >= DriftlightMap.SITES.length && dBeacon <= WIN_RADIUS) {
      state.phase = 'won';
      state.navTarget = null;
      DriftlightAudio.setThrust(false);
      DriftlightAudio.playWin();
      addLog('SURVEY COMPLETE — all 6 sites charted.', 'green');
      return;
    }

    // Lose: tanks dry, adrift away from the beacon.
    if (state.fuel <= 0 && dBeacon > BEACON_RADIUS) {
      state.phase = 'lost';
      state.navTarget = null;
      DriftlightAudio.setThrust(false);
      DriftlightAudio.playLose();
      addLog('Fuel exhausted. The Lantern drifts.', 'red');
    }
  }

  function render(time) {
    var s = state.ship;
    // Camera follows the ship, clamped so the world edge never shows void.
    var camX = s.x - W / 2, camY = s.y - H / 2;
    var half = DriftlightMap.WORLD_HALF;
    camX = Math.max(-half - 200, Math.min(half + 200 - W, camX));
    camY = Math.max(-half - 200, Math.min(half + 200 - H, camY));
    state.cam.x = camX; state.cam.y = camY;

    ctx.fillStyle = '#050914';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(-camX, -camY);
    DriftlightMap.drawStarfield(ctx, state.cam, time);
    DriftlightMap.drawStar(ctx);
    for (var i = 0; i < DriftlightMap.PLANETS.length; i++) {
      DriftlightMap.drawPlanet(ctx, DriftlightMap.PLANETS[i], time);
    }
    DriftlightMap.drawBeacon(ctx, time);
    for (var j = 0; j < DriftlightMap.SITES.length; j++) {
      DriftlightMap.drawSite(ctx, DriftlightMap.SITES[j], state.siteStatus[DriftlightMap.SITES[j].id], time);
    }
    // Nav route line in the world.
    if (state.navTarget) {
      ctx.strokeStyle = 'rgba(127, 212, 255, 0.55)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(state.navTarget.x, state.navTarget.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(127, 212, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(state.navTarget.x, state.navTarget.y, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    DriftlightScan.drawScanPulse(ctx, state.scan);
    DriftlightShip.drawShip(ctx, s);
    ctx.restore();

    // HUD (screen space).
    DriftlightHud.drawTopBar(ctx, state);
    DriftlightHud.drawStarMap(ctx, state);
    DriftlightHud.drawLog(ctx, state);
    DriftlightHud.drawObjective(ctx, state);
    DriftlightHud.drawBanner(ctx, state);
    DriftlightHud.drawHelp(ctx, state);
    DriftlightHud.drawLowFuelWarning(ctx, state);
    if (state.phase !== 'playing') DriftlightHud.drawEndScreen(ctx, state);
  }

  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts;
    update(dt);
    render(ts);
  }

  function doScan() {
    if (state.phase !== 'playing') return;
    var res = DriftlightScan.fireScan(state.scan, state);
    if (!res.ok) {
      addLog('Scan failed — ' + res.reason + '.', 'red');
      return;
    }
    DriftlightAudio.playScan();
    if (res.revealed.length === 0) {
      addLog('SCAN pulse — nothing new in range.', 'plain');
    } else {
      for (var i = 0; i < res.revealed.length; i++) {
        addLog('SCAN contact — unknown ' + res.revealed[i].kind + ' resolved nearby.', 'green');
      }
      DriftlightAudio.playReveal();
    }
  }

  function restart() {
    var keepShot = state.shot;
    state = newState();
    state.shot = keepShot;
    if (keepShot) applyShotScene(keepShot);
    addLog('Lantern away from the Driftlight Beacon. Survey the Reach.', 'plain');
  }

  function onKeyDown(e) {
    if (e.repeat) return;
    keys[e.code] = true;
    if (e.code === 'KeyE' || e.code === 'Space') { doScan(); e.preventDefault(); }
    if (e.code === 'KeyR') restart();
    if (e.code === 'KeyM') {
      var m = DriftlightAudio.toggleMute();
      addLog(m ? 'Audio muted.' : 'Audio on.', 'plain');
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
  }

  function onKeyUp(e) { keys[e.code] = false; }

  function onClick(e) {
    if (state.phase !== 'playing') return;
    var rect = canvas.getBoundingClientRect();
    var mx = (e.clientX - rect.left) * (W / rect.width);
    var my = (e.clientY - rect.top) * (H / rect.height);
    var hud = DriftlightHud;
    // Click on the star map: set a course to that world point.
    if (mx >= hud.MAP_X && mx <= hud.MAP_X + hud.MAP_SIZE &&
        my >= hud.MAP_Y && my <= hud.MAP_Y + hud.MAP_SIZE) {
      var half = DriftlightMap.WORLD_HALF;
      var wx = ((mx - hud.MAP_X - 8) / (hud.MAP_SIZE - 16)) * half * 2 - half;
      var wy = ((my - hud.MAP_Y - 28) / (hud.MAP_SIZE - 16)) * half * 2 - half;
      setNavTarget(wx, wy);
      addLog('Course set — autopilot engaged.', 'plain');
      return;
    }
    // Click in the world: set a course there.
    var wx2 = mx + state.cam.x, wy2 = my + state.cam.y;
    setNavTarget(wx2, wy2);
    addLog('Course set — autopilot engaged.', 'plain');
  }

  // ---- Deterministic ?shot= scenes -------------------------------------
  // Each scene stages a real game state (no fake pixels): the ship, fuel,
  // log and scan pulse are all live state, frozen in time for the shot.
  function applyShotScene(name) {
    state.shot = name;
    state.frozen = true;
    var s = state.ship;
    if (name === 'cover') {
      s.x = -200; s.y = 40; s.vx = 95; s.vy = 42; s.angle = -0.6; s.thrusting = true; s.flame = 0.9;
      state.fuel = 68; state.credits = 1240; state.ore = 7; state.time = 277;
      state.siteStatus.reef = 'charted'; state.siteStatus.choir = 'charted';
      state.siteStatus.garden = 'detected'; state.chartedCount = 2;
      state.scan.pulse = { x: s.x, y: s.y, r: 300, max: DriftlightScan.SCAN_RADIUS };
      state.log = [
        { text: 'Lantern away from the Driftlight Beacon. Survey the Reach.', tone: 'plain', at: 0 },
        { text: 'SCAN contact — unknown Anomaly resolved nearby.', tone: 'green', at: 96 },
        { text: 'CHARTED Glass Reef — +150 cr, +2 ore', tone: 'gold', at: 141 },
        { text: 'CHARTED The Shattered Choir — +260 cr, +4 ore · +15 fuel from the cache', tone: 'gold', at: 233 },
        { text: 'SCAN contact — unknown Biosign resolved nearby.', tone: 'green', at: 261 },
      ];
    } else if (name === 'scan') {
      s.x = 470; s.y = -580; s.vx = 30; s.vy = 12; s.angle = 0.4; s.thrusting = false; s.flame = 0;
      state.fuel = 74; state.credits = 410; state.ore = 6; state.time = 188;
      state.siteStatus.reef = 'detected'; state.siteStatus.choir = 'charted'; state.chartedCount = 1;
      state.scan.pulse = { x: s.x, y: s.y, r: 130, max: DriftlightScan.SCAN_RADIUS };
      state.log = [
        { text: 'Lantern away from the Driftlight Beacon. Survey the Reach.', tone: 'plain', at: 0 },
        { text: 'CHARTED The Shattered Choir — +260 cr, +4 ore · +15 fuel from the cache', tone: 'gold', at: 121 },
        { text: 'SCAN pulse — nothing new in range.', tone: 'plain', at: 160 },
        { text: 'SCAN contact — unknown Anomaly resolved nearby.', tone: 'green', at: 188 },
      ];
    } else if (name === 'discovery') {
      s.x = -1330; s.y = 690; s.vx = 12; s.vy = -8; s.angle = 2.48; s.thrusting = false; s.flame = 0;
      state.fuel = 41; state.credits = 1980; state.ore = 15; state.time = 512;
      state.siteStatus.reef = 'charted'; state.siteStatus.choir = 'charted';
      state.siteStatus.garden = 'charted'; state.siteStatus.crown = 'charted'; state.chartedCount = 4;
      state.banner = { kicker: 'DISCOVERY · RELIC', title: 'THE HOLLOW CROWN',
        sub: 'A crown of black metal. Older than the Reach.  +450 cr · +6 ore' };
      state.bannerUntil = 999999;
      state.log = [
        { text: 'CHARTED Glass Reef — +150 cr, +2 ore', tone: 'gold', at: 141 },
        { text: 'CHARTED The Shattered Choir — +260 cr, +4 ore · +15 fuel from the cache', tone: 'gold', at: 233 },
        { text: 'CHARTED Pale Garden — +320 cr, +5 ore', tone: 'gold', at: 402 },
        { text: 'CHARTED The Hollow Crown — +450 cr, +6 ore', tone: 'gold', at: 512 },
      ];
    } else if (name === 'lowfuel') {
      s.x = 1300; s.y = 1200; s.vx = -60; s.vy = -40; s.angle = 2.2; s.thrusting = true; s.flame = 0.85;
      state.fuel = 9; state.credits = 2310; state.ore = 11; state.time = 662;
      state.siteStatus.reef = 'charted'; state.siteStatus.choir = 'charted';
      state.siteStatus.garden = 'charted'; state.siteStatus.crown = 'charted';
      state.siteStatus.vault = 'charted'; state.chartedCount = 5;
      state.navTarget = { x: DriftlightMap.BEACON.x, y: DriftlightMap.BEACON.y };
      state.log = [
        { text: 'CHARTED Ember Vault — +500 cr, +7 ore', tone: 'gold', at: 588 },
        { text: 'WARNING — fuel critical. Reach the beacon.', tone: 'red', at: 641 },
        { text: 'Course set — autopilot engaged.', tone: 'plain', at: 645 },
        { text: 'One site left: The Long Silence, far spinward.', tone: 'plain', at: 650 },
      ];
    }
  }

  function snapshot() {
    return {
      phase: state.phase,
      time: +state.time.toFixed(2),
      fuel: +state.fuel.toFixed(2),
      credits: state.credits,
      ore: state.ore,
      charted: state.chartedCount,
      sites: Object.assign({}, state.siteStatus),
      ship: { x: Math.round(state.ship.x), y: Math.round(state.ship.y),
        speed: Math.round(DriftlightShip.speedOf(state.ship)) },
      log: state.log.map(function (e) { return e.text; }),
      scanCooldown: +state.scan.cooldown.toFixed(2),
    };
  }

  function boot() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    state = newState();
    var params = new URLSearchParams(window.location.search);
    var shot = params.get('shot');
    if (shot) {
      applyShotScene(shot);
    } else {
      addLog('Lantern away from the Driftlight Beacon. Survey the Reach.', 'plain');
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('click', onClick);
    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  // Test hooks: the play-test drives the real game through these.
  window.__DRIFTLIGHT__ = {
    get state() { return state; },
    snapshot: snapshot,
    key: function (code) {
      onKeyDown({ code: code, repeat: false, preventDefault: function () {} });
      setTimeout(function () { onKeyUp({ code: code }); }, 60);
    },
    keyDown: function (code) { keys[code] = true; },
    keyUp: function (code) { keys[code] = false; },
    click: function (x, y) {
      onClick({ clientX: x, clientY: y,
        target: canvas });
    },
    scan: doScan,
    warp: function (x, y) { state.ship.x = x; state.ship.y = y; state.ship.vx = 0; state.ship.vy = 0; },
    setFuel: function (v) { state.fuel = v; },
    unfreeze: function () { state.frozen = false; },
    restart: restart,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
