// map.js — the Veyl Reach star system: star, planets, survey sites, starfield.
// Own fiction, own names. World coordinates are centred on the star Aureline.
(function () {
  'use strict';

  var WORLD_HALF = 1800;

  // Deterministic starfield so screenshots are stable.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var STAR = { name: 'Aureline', x: 0, y: 0, radius: 110 };

  var BEACON = { name: 'Driftlight Beacon', x: -420, y: -300, radius: 26 };

  var PLANETS = [
    { name: 'Threnody', kind: 'scorched rock', x: 380, y: -260, radius: 46, color: '#c96a3b', dark: '#7a3a1e', orbit: 0, speed: 0.010 },
    { name: 'Vesska', kind: 'ocean world', x: 760, y: 420, radius: 62, color: '#3f8fd2', dark: '#1d4e7d', orbit: 0, speed: 0.006 },
    { name: 'Marrow', kind: 'rust desert', x: -820, y: 520, radius: 54, color: '#b3562e', dark: '#6e2f16', orbit: 0, speed: 0.008 },
    { name: 'Ilyra', kind: 'ice giant', x: -1150, y: -980, radius: 78, color: '#a8c8e0', dark: '#5d7d99', ring: true, orbit: 0, speed: 0.004 },
  ];

  // Six survey sites. The further from the beacon, the rarer the find.
  // reward: credits / ore on charting. fuelBonus: derelict cache refuels the ship.
  var SITES = [
    { id: 'reef', name: 'Glass Reef', kind: 'Anomaly', x: 520, y: -640, credits: 150, ore: 2, fuelBonus: 0, blurb: 'Crystalline shards hum in formation.' },
    { id: 'choir', name: 'The Shattered Choir', kind: 'Derelict', x: -560, y: 180, credits: 260, ore: 4, fuelBonus: 15, blurb: 'A dead freighter, tanks still half full.' },
    { id: 'garden', name: 'Pale Garden', kind: 'Biosign', x: 1080, y: -120, credits: 320, ore: 5, fuelBonus: 0, blurb: 'Pale fronds grow in the dark. Alive.' },
    { id: 'crown', name: 'The Hollow Crown', kind: 'Relic', x: -1420, y: 760, credits: 450, ore: 6, fuelBonus: 0, blurb: 'A crown of black metal. Older than the Reach.' },
    { id: 'vault', name: 'Ember Vault', kind: 'Relic', x: 1500, y: 900, credits: 500, ore: 7, fuelBonus: 0, blurb: 'A sealed vault, warm to the touch.' },
    { id: 'silence', name: 'The Long Silence', kind: 'Anomaly', x: 300, y: 1480, credits: 600, ore: 8, fuelBonus: 0, blurb: 'No signal. No echo. Something listens.' },
  ];

  function buildStarfield(count, seed) {
    var rnd = mulberry32(seed);
    var stars = [];
    for (var i = 0; i < count; i++) {
      stars.push({
        x: (rnd() * 2 - 1) * (WORLD_HALF + 400),
        y: (rnd() * 2 - 1) * (WORLD_HALF + 400),
        r: 0.6 + rnd() * 1.8,
        tw: rnd() * Math.PI * 2,
        tint: rnd() < 0.12 ? '#ffd9a0' : rnd() < 0.24 ? '#a8c8ff' : '#ffffff',
      });
    }
    return stars;
  }

  function siteById(id) {
    for (var i = 0; i < SITES.length; i++) if (SITES[i].id === id) return SITES[i];
    return null;
  }

  function distanceToBeacon(x, y) {
    var dx = x - BEACON.x, dy = y - BEACON.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function drawStarfield(ctx, cam, time) {
    var stars = DriftlightMap.stars;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      // Parallax: the field drifts slower than the world.
      var sx = s.x - cam.x * 0.35;
      var sy = s.y - cam.y * 0.35;
      // Wrap into view so the field never runs out.
      var w = 1280, h = 800;
      sx = ((sx % (w + 80)) + w + 80) % (w + 80) - 40;
      sy = ((sy % (h + 80)) + h + 80) % (h + 80) - 40;
      var a = 0.45 + 0.4 * Math.sin(time * 0.001 + s.tw);
      ctx.globalAlpha = a;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlanet(ctx, p, time) {
    var angle = p.orbit + time * 0.00001 * p.speed * 1000;
    var x = p.x + Math.cos(angle) * 6;
    var y = p.y + Math.sin(angle) * 6;
    if (p.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.4);
      ctx.strokeStyle = 'rgba(200, 220, 240, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius + 26, (p.radius + 26) * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    var g = ctx.createRadialGradient(x - p.radius * 0.35, y - p.radius * 0.35, p.radius * 0.1, x, y, p.radius);
    g.addColorStop(0, p.color);
    g.addColorStop(1, p.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    // Terminator shadow.
    ctx.fillStyle = 'rgba(0, 0, 10, 0.28)';
    ctx.beginPath();
    ctx.arc(x + p.radius * 0.25, y + p.radius * 0.2, p.radius * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, p.radius, 0, Math.PI * 2);
    ctx.globalAlpha = 0.25;
    ctx.fill();
    ctx.globalAlpha = 1;
    // Surface bands for the gas giant and the ocean world.
    if (p.kind === 'ice giant' || p.kind === 'ocean world') {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 4;
      for (var b = -1; b <= 1; b++) {
        ctx.beginPath();
        ctx.arc(x, y + b * p.radius * 0.45, p.radius * 0.9, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }
    }
    // Name label.
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(230, 238, 255, 0.92)';
    ctx.fillText(p.name.toUpperCase(), x, y + p.radius + 20);
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(180, 195, 225, 0.75)';
    ctx.fillText(p.kind, x, y + p.radius + 35);
  }

  function drawStar(ctx) {
    var g = ctx.createRadialGradient(STAR.x, STAR.y, 10, STAR.x, STAR.y, 320);
    g.addColorStop(0, 'rgba(255, 236, 180, 0.95)');
    g.addColorStop(0.25, 'rgba(255, 190, 90, 0.55)');
    g.addColorStop(0.6, 'rgba(255, 140, 60, 0.16)');
    g.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, 320, 0, Math.PI * 2);
    ctx.fill();
    var core = ctx.createRadialGradient(STAR.x - 20, STAR.y - 20, 5, STAR.x, STAR.y, STAR.radius);
    core.addColorStop(0, '#fff6d8');
    core.addColorStop(0.6, '#ffc861');
    core.addColorStop(1, '#e07f2e');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 226, 170, 0.95)';
    ctx.fillText('AURELINE', STAR.x, STAR.y + STAR.radius + 22);
  }

  function drawBeacon(ctx, time) {
    var pulse = 0.6 + 0.4 * Math.sin(time * 0.004);
    ctx.save();
    ctx.translate(BEACON.x, BEACON.y);
    ctx.strokeStyle = 'rgba(120, 230, 180, ' + (0.35 + 0.4 * pulse) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, BEACON.radius + 14 + pulse * 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#123b2a';
    ctx.strokeStyle = '#7fe6b4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, BEACON.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7fe6b4';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(190, 245, 215, 0.95)';
    ctx.fillText('DRIFTLIGHT BEACON', 0, BEACON.radius + 34);
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(150, 210, 180, 0.8)';
    ctx.fillText('home · refuel here', 0, BEACON.radius + 49);
    ctx.restore();
  }

  function drawSite(ctx, site, status, time) {
    var x = site.x, y = site.y;
    var bob = Math.sin(time * 0.002 + site.x) * 3;
    if (status === 'hidden') return;
    ctx.save();
    ctx.translate(x, y + bob);
    if (status === 'detected') {
      // Uncharted: a pulsing diamond + question mark.
      var p = 0.5 + 0.5 * Math.sin(time * 0.005);
      ctx.strokeStyle = 'rgba(255, 214, 110, ' + (0.5 + 0.5 * p) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -16); ctx.lineTo(12, 0); ctx.lineTo(0, 16); ctx.lineTo(-12, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 214, 110, 0.9)';
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', 0, 5);
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255, 224, 150, 0.9)';
      ctx.fillText('UNKNOWN CONTACT', 0, -26);
      ctx.font = '11px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(200, 210, 235, 0.75)';
      ctx.fillText(site.kind + ' · fly close to chart', 0, 32);
    } else {
      // Charted: a filled star marker with the site name.
      ctx.fillStyle = '#ffd66e';
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.lineTo(4, -4); ctx.lineTo(13, -4); ctx.lineTo(6, 3);
      ctx.lineTo(9, 12); ctx.lineTo(0, 7); ctx.lineTo(-9, 12); ctx.lineTo(-6, 3);
      ctx.lineTo(-13, -4); ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 214, 110, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255, 230, 170, 0.95)';
      ctx.fillText(site.name.toUpperCase(), 0, -28);
      ctx.font = '11px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(180, 195, 225, 0.8)';
      ctx.fillText('CHARTED · ' + site.kind, 0, 34);
    }
    ctx.restore();
  }

  window.DriftlightMap = {
    WORLD_HALF: WORLD_HALF,
    STAR: STAR,
    BEACON: BEACON,
    PLANETS: PLANETS,
    SITES: SITES,
    stars: buildStarfield(260, 20261204),
    siteById: siteById,
    distanceToBeacon: distanceToBeacon,
    drawStarfield: drawStarfield,
    drawPlanet: drawPlanet,
    drawStar: drawStar,
    drawBeacon: drawBeacon,
    drawSite: drawSite,
  };
})();
