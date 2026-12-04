// hud.js — the surveyor's interface: fuel gauge, credits and ore, the star
// map, the discovery log, banners, and the win / lose screens. All drawn on
// the canvas so every screenshot carries the whole game at a glance.
(function () {
  'use strict';

  var W = 1280, H = 800;
  var MAP_X = 950, MAP_Y = 56, MAP_SIZE = 274;
  var LOG_X = 16, LOG_Y = 560, LOG_W = 330, LOG_H = 224;

  function fmtClock(seconds) {
    var m = Math.floor(seconds / 60);
    var s = Math.floor(seconds % 60);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function panel(ctx, x, y, w, h, alpha) {
    ctx.fillStyle = 'rgba(8, 14, 30, ' + (alpha || 0.72) + ')';
    ctx.strokeStyle = 'rgba(140, 170, 220, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
  }

  function drawTopBar(ctx, state) {
    panel(ctx, 0, 0, W, 44, 0.8);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Title.
    ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('DRIFTLIGHT SURVEY', 16, 28);
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(180, 195, 225, 0.85)';
    ctx.fillText('VEYL REACH · chart all 6 sites, return to the beacon', 196, 28);

    // Fuel gauge.
    var fx = 560, fw = 190;
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = state.fuel <= 15 ? '#ff6b5e' : '#cfe0ff';
    ctx.fillText('FUEL', fx, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(fx, 24, fw, 10);
    var fuelFrac = Math.max(0, state.fuel / 100);
    var fuelColor = state.fuel <= 15 ? '#ff5347' : state.fuel <= 35 ? '#ffb347' : '#5ed68a';
    ctx.fillStyle = fuelColor;
    ctx.fillRect(fx, 24, fw * fuelFrac, 10);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.strokeRect(fx + 0.5, 24.5, fw, 10);
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(Math.ceil(state.fuel) + '', fx + fw + 8, 34);

    // Credits + ore.
    ctx.fillStyle = '#ffd66e';
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('◈ ' + state.credits.toLocaleString('en-US') + ' cr', 800, 29);
    ctx.fillStyle = '#c9a2ff';
    ctx.fillText('⬢ ' + state.ore + ' ore', 940, 29);

    // Sites + clock.
    ctx.fillStyle = '#9fd8ff';
    ctx.fillText('SITES ' + state.chartedCount + '/6', 1060, 29);
    ctx.fillStyle = '#dfe9f5';
    ctx.fillText('⏱ ' + fmtClock(state.time), 1160, 29);
  }

  function drawStarMap(ctx, state) {
    panel(ctx, MAP_X, MAP_Y, MAP_SIZE, MAP_SIZE + 26, 0.72);
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#cfe0ff';
    ctx.textAlign = 'left';
    ctx.fillText('STAR MAP — VEYL REACH', MAP_X + 10, MAP_Y + 18);
    var half = DriftlightMap.WORLD_HALF;
    function toMap(x, y) {
      return {
        x: MAP_X + 8 + ((x + half) / (half * 2)) * (MAP_SIZE - 16),
        y: MAP_Y + 28 + ((y + half) / (half * 2)) * (MAP_SIZE - 16),
      };
    }
    // Star.
    var s = toMap(DriftlightMap.STAR.x, DriftlightMap.STAR.y);
    ctx.fillStyle = '#ffc861';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
    ctx.fill();
    // Planets, named.
    ctx.font = '10px "Segoe UI", system-ui, sans-serif';
    for (var i = 0; i < DriftlightMap.PLANETS.length; i++) {
      var p = DriftlightMap.PLANETS[i];
      var pp = toMap(p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(210, 222, 245, 0.9)';
      ctx.fillText(p.name, pp.x + 6, pp.y + 3);
    }
    // Beacon.
    var b = toMap(DriftlightMap.BEACON.x, DriftlightMap.BEACON.y);
    ctx.strokeStyle = '#7fe6b4';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#bff5d7';
    ctx.fillText('Beacon', b.x + 7, b.y + 3);
    // Sites: detected as diamonds, charted as gold stars, hidden as nothing.
    for (var j = 0; j < DriftlightMap.SITES.length; j++) {
      var site = DriftlightMap.SITES[j];
      var st = state.siteStatus[site.id];
      if (st === 'hidden') continue;
      var sp = toMap(site.x, site.y);
      if (st === 'detected') {
        ctx.fillStyle = '#ffd66e';
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y - 5); ctx.lineTo(sp.x + 4, sp.y);
        ctx.lineTo(sp.x, sp.y + 5); ctx.lineTo(sp.x - 4, sp.y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 224, 150, 0.95)';
        ctx.fillText('?', sp.x + 6, sp.y + 3);
      } else {
        ctx.fillStyle = '#ffd66e';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 230, 170, 0.95)';
        ctx.fillText(site.name, sp.x + 6, sp.y + 3);
      }
    }
    // Ship.
    var sh = toMap(state.ship.x, state.ship.y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(sh.x + 6, sh.y); ctx.lineTo(sh.x - 5, sh.y - 4); ctx.lineTo(sh.x - 5, sh.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(sh.x, sh.y, 8, 0, Math.PI * 2);
    ctx.stroke();
    // Nav target route.
    if (state.navTarget) {
      var nt = toMap(state.navTarget.x, state.navTarget.y);
      ctx.strokeStyle = 'rgba(127, 212, 255, 0.7)';
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(sh.x, sh.y);
      ctx.lineTo(nt.x, nt.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(180, 195, 225, 0.8)';
    ctx.fillText('click the map to set a course · E scans · thrust burns fuel', MAP_X + 10, MAP_Y + MAP_SIZE + 18);
  }

  function drawLog(ctx, state) {
    panel(ctx, LOG_X, LOG_Y, LOG_W, LOG_H, 0.72);
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#cfe0ff';
    ctx.textAlign = 'left';
    ctx.fillText('DISCOVERY LOG', LOG_X + 12, LOG_Y + 20);
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    var entries = state.log.slice(-6);
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var y = LOG_Y + 42 + i * 28;
      // Keep the entry clear of the timestamp column at the right.
      var maxW = LOG_W - 12 - 52;
      var text = '› ' + e.text;
      while (text.length > 3 && ctx.measureText(text).width > maxW) {
        text = text.slice(0, -1);
      }
      if (text.length < ('› ' + e.text).length) text = text.slice(0, -1) + '…';
      ctx.fillStyle = e.tone === 'gold' ? '#ffd66e' : e.tone === 'red' ? '#ff8a7a' : e.tone === 'green' ? '#8fe6b0' : '#dbe6f7';
      ctx.fillText(text, LOG_X + 12, y);
      ctx.fillStyle = 'rgba(160, 175, 205, 0.7)';
      ctx.font = '11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(fmtClock(e.at), LOG_X + LOG_W - 46, y);
      ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    }
    if (entries.length === 0) {
      ctx.fillStyle = 'rgba(200, 212, 235, 0.7)';
      ctx.fillText('No discoveries yet. Scan (E) to find them.', LOG_X + 12, LOG_Y + 42);
    }
  }

  function drawObjective(ctx, state) {
    var text;
    if (state.phase === 'won') text = 'SURVEY COMPLETE — all 6 sites charted, home safe.';
    else if (state.phase === 'lost') text = 'ADRIFT — the tanks ran dry far from home.';
    else if (state.chartedCount >= 6) text = 'ALL SITES CHARTED — return to the Driftlight Beacon!';
    else if (state.fuel <= 15) text = '⚠ FUEL CRITICAL — reach the beacon or a derelict cache.';
    else text = 'Objective: scan (E), chart ' + (6 - state.chartedCount) + ' more site' + (6 - state.chartedCount === 1 ? '' : 's') + ', return to the beacon.';
    ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    var w = ctx.measureText(text).width + 32;
    panel(ctx, (W - w) / 2, H - 34, w, 26, 0.72);
    ctx.fillStyle = state.chartedCount >= 6 ? '#8fe6b0' : state.fuel <= 15 ? '#ff8a7a' : '#dbe6f7';
    ctx.fillText(text, W / 2, H - 16);
  }

  function drawBanner(ctx, state) {
    if (!state.banner || state.bannerUntil < state.time) return;
    var b = state.banner;
    ctx.textAlign = 'center';
    var alpha = Math.min(1, (state.bannerUntil - state.time) / 0.6);
    ctx.globalAlpha = alpha;
    panel(ctx, W / 2 - 330, 120, 660, 92, 0.85);
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffd66e';
    ctx.fillText(b.kicker, W / 2, 146);
    ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(b.title, W / 2, 178);
    ctx.font = '13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#dbe6f7';
    ctx.fillText(b.sub, W / 2, 200);
    ctx.globalAlpha = 1;
  }

  function drawHelp(ctx, state) {
    if (state.time > 14 || state.phase !== 'playing') return;
    ctx.textAlign = 'center';
    ctx.font = '13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(220, 230, 250, 0.9)';
    ctx.fillText('WASD / arrows — thrust · E — scan · click map — set course · R — restart', W / 2, 66);
  }

  function drawEndScreen(ctx, state) {
    var won = state.phase === 'won';
    ctx.fillStyle = won ? 'rgba(6, 26, 16, 0.72)' : 'rgba(26, 8, 10, 0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = '700 44px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = won ? '#8fe6b0' : '#ff8a7a';
    ctx.fillText(won ? 'SURVEY COMPLETE' : 'ADRIFT', W / 2, 300);
    ctx.font = '17px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#eef3ff';
    ctx.fillText(
      won ? 'All six sites charted and the Lantern is home. The Reach is mapped.'
          : 'Fuel hit zero far from the beacon. The Lantern drifts, lights dimming.',
      W / 2, 340);
    ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffd66e';
    ctx.fillText('◈ ' + state.credits.toLocaleString('en-US') + ' credits    ⬢ ' + state.ore + ' ore    ·    ' +
      state.chartedCount + '/6 sites    ·    ' + fmtClock(state.time), W / 2, 392);
    ctx.font = '14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(220, 230, 250, 0.9)';
    ctx.fillText('Press R to survey again', W / 2, 440);
  }

  function drawLowFuelWarning(ctx, state) {
    if (state.fuel > 15 || state.phase !== 'playing') return;
    var blink = Math.sin(state.time * 6) > 0;
    if (!blink) return;
    ctx.textAlign = 'center';
    ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ff6b5e';
    ctx.fillText('⚠ LOW FUEL ⚠', W / 2, 96);
  }

  window.DriftlightHud = {
    WIDTH: W,
    HEIGHT: H,
    MAP_X: MAP_X, MAP_Y: MAP_Y, MAP_SIZE: MAP_SIZE,
    LOG_X: LOG_X, LOG_Y: LOG_Y, LOG_W: LOG_W, LOG_H: LOG_H,
    fmtClock: fmtClock,
    drawTopBar: drawTopBar,
    drawStarMap: drawStarMap,
    drawLog: drawLog,
    drawObjective: drawObjective,
    drawBanner: drawBanner,
    drawHelp: drawHelp,
    drawEndScreen: drawEndScreen,
    drawLowFuelWarning: drawLowFuelWarning,
  };
})();
