// scan.js — the survey scan: a pulse that reveals hidden sites, and charting.
// A scan costs fuel and has a cooldown, so scanning is itself a route decision.
(function () {
  'use strict';

  var SCAN_RADIUS = 560;
  var SCAN_COST = 3;
  var SCAN_COOLDOWN = 2.5;
  var CHART_RADIUS = 78;

  function createScan() {
    return {
      pulse: null,        // {x, y, r, max} expanding ring, or null
      cooldown: 0,
      lastResult: null,   // {revealed: [siteIds], at: time}
    };
  }

  // Fire a scan from the ship. Returns a result object or an error reason.
  function fireScan(scan, state) {
    if (scan.cooldown > 0) return { ok: false, reason: 'Scanner recharging' };
    if (state.fuel < SCAN_COST) return { ok: false, reason: 'Not enough fuel to scan' };
    state.fuel -= SCAN_COST;
    scan.cooldown = SCAN_COOLDOWN;
    scan.pulse = { x: state.ship.x, y: state.ship.y, r: 0, max: SCAN_RADIUS };
    var revealed = [];
    for (var i = 0; i < DriftlightMap.SITES.length; i++) {
      var site = DriftlightMap.SITES[i];
      if (state.siteStatus[site.id] !== 'hidden') continue;
      var dx = site.x - state.ship.x, dy = site.y - state.ship.y;
      if (Math.sqrt(dx * dx + dy * dy) <= SCAN_RADIUS) {
        state.siteStatus[site.id] = 'detected';
        revealed.push(site);
      }
    }
    scan.lastResult = { revealed: revealed, at: state.time };
    return { ok: true, revealed: revealed };
  }

  function updateScan(scan, dt) {
    if (scan.cooldown > 0) scan.cooldown -= dt;
    if (scan.pulse) {
      scan.pulse.r += 420 * dt;
      if (scan.pulse.r >= scan.pulse.max) scan.pulse = null;
    }
  }

  function drawScanPulse(ctx, scan) {
    if (!scan.pulse) return;
    var p = scan.pulse;
    var frac = p.r / p.max;
    ctx.strokeStyle = 'rgba(127, 212, 255, ' + (0.25 + 0.65 * (1 - frac)) + ')';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(127, 212, 255, ' + (0.15 + 0.3 * (1 - frac)) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    // Range ring at full reach, faint.
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.22)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.max, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Chart any detected site the ship is close enough to. Returns charted sites.
  function tryChart(scan, state) {
    var charted = [];
    for (var i = 0; i < DriftlightMap.SITES.length; i++) {
      var site = DriftlightMap.SITES[i];
      if (state.siteStatus[site.id] !== 'detected') continue;
      var dx = site.x - state.ship.x, dy = site.y - state.ship.y;
      if (Math.sqrt(dx * dx + dy * dy) <= CHART_RADIUS) {
        state.siteStatus[site.id] = 'charted';
        state.credits += site.credits;
        state.ore += site.ore;
        if (site.fuelBonus) state.fuel = Math.min(100, state.fuel + site.fuelBonus);
        state.chartedCount++;
        charted.push(site);
      }
    }
    return charted;
  }

  window.DriftlightScan = {
    SCAN_RADIUS: SCAN_RADIUS,
    SCAN_COST: SCAN_COST,
    SCAN_COOLDOWN: SCAN_COOLDOWN,
    CHART_RADIUS: CHART_RADIUS,
    createScan: createScan,
    fireScan: fireScan,
    updateScan: updateScan,
    drawScanPulse: drawScanPulse,
    tryChart: tryChart,
  };
})();
