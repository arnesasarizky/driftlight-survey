// ship.js — the surveyor ship "Kestrel's Lantern": thrust, drift, rendering.
// Fuel burns only while thrusting; coasting is free, so every burn is a decision.
(function () {
  'use strict';

  var THRUST_ACCEL = 150;      // world units per second^2
  var MAX_SPEED = 280;          // world units per second
  var DRAG = 0.12;              // gentle drag per second (space is never quite empty)
  var FUEL_BURN_PER_SEC = 1.0;  // fuel units burned at full thrust
  var TURN_RATE = 3.4;          // radians per second

  function createShip() {
    return {
      x: -420, y: -380,          // parked just off the beacon
      vx: 0, vy: 0,
      angle: -Math.PI / 2,       // nose up
      thrusting: false,
      thrustDir: 0,              // -1 left, 0 none, +1 right (turning)
      flame: 0,                  // flame flicker 0..1
      trail: [],                 // recent positions for the drift trail
    };
  }

  function resetShip(ship) {
    var fresh = createShip();
    ship.x = fresh.x; ship.y = fresh.y;
    ship.vx = 0; ship.vy = 0;
    ship.angle = fresh.angle;
    ship.thrusting = false;
    ship.trail = [];
  }

  // input: {forward, back, left, right} booleans. dt in seconds.
  // Returns the fuel burned this tick.
  function updateShip(ship, input, dt) {
    var burned = 0;
    if (input.left) ship.angle -= TURN_RATE * dt;
    if (input.right) ship.angle += TURN_RATE * dt;

    ship.thrusting = !!input.forward;
    if (input.forward) {
      ship.vx += Math.cos(ship.angle) * THRUST_ACCEL * dt;
      ship.vy += Math.sin(ship.angle) * THRUST_ACCEL * dt;
      burned = FUEL_BURN_PER_SEC * dt;
      ship.flame = 0.7 + Math.random() * 0.3;
    } else {
      ship.flame = Math.max(0, ship.flame - dt * 4);
    }
    if (input.back) {
      // Retro burn: brakes the drift, costs the same fuel.
      ship.vx -= Math.cos(ship.angle) * THRUST_ACCEL * 0.7 * dt;
      ship.vy -= Math.sin(ship.angle) * THRUST_ACCEL * 0.7 * dt;
      burned = Math.max(burned, FUEL_BURN_PER_SEC * 0.7 * dt);
      ship.flame = Math.max(ship.flame, 0.4);
    }

    // Drag + speed cap.
    var drag = Math.max(0, 1 - DRAG * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    var speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed > MAX_SPEED) {
      ship.vx = ship.vx / speed * MAX_SPEED;
      ship.vy = ship.vy / speed * MAX_SPEED;
    }

    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // The Reach has an edge; bounce softly off it.
    var half = DriftlightMap.WORLD_HALF;
    if (ship.x < -half) { ship.x = -half; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > half) { ship.x = half; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < -half) { ship.y = -half; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > half) { ship.y = half; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // Drift trail (for the visible drift).
    ship.trail.push({ x: ship.x, y: ship.y, a: 0.5 });
    if (ship.trail.length > 26) ship.trail.shift();
    for (var i = 0; i < ship.trail.length; i++) ship.trail[i].a *= 0.94;
    return burned;
  }

  function speedOf(ship) {
    return Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  }

  function drawShip(ctx, ship) {
    // Drift trail.
    for (var i = 0; i < ship.trail.length; i++) {
      var t = ship.trail[i];
      ctx.globalAlpha = t.a * 0.35;
      ctx.fillStyle = '#9fd8ff';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);

    // Thrust flame: visible, flickering, only while burning.
    if (ship.thrusting && ship.flame > 0.05) {
      var fl = 16 + ship.flame * 14;
      var fg = ctx.createLinearGradient(-10, 0, -10 - fl, 0);
      fg.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
      fg.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
      fg.addColorStop(1, 'rgba(255, 80, 40, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(-10 - fl, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
    }

    // Hull: a long surveyor dart, pale blue-grey with a gold stripe.
    ctx.fillStyle = '#dfe9f5';
    ctx.strokeStyle = '#5d7290';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -9);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cockpit.
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(7, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
    // Gold survey stripe.
    ctx.strokeStyle = '#ffd66e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, -3.5);
    ctx.lineTo(-6, -3.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(14, 3.5);
    ctx.lineTo(-6, 3.5);
    ctx.stroke();
    // Wingtip survey dishes.
    ctx.fillStyle = '#9fb4cc';
    ctx.beginPath();
    ctx.arc(-12, -9, 2.4, 0, Math.PI * 2);
    ctx.arc(-12, 9, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Velocity vector: a faint line showing where the drift carries her.
    var sp = speedOf(ship);
    if (sp > 20) {
      ctx.strokeStyle = 'rgba(160, 210, 255, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(ship.x + ship.vx * 0.35, ship.y + ship.vy * 0.35);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  window.DriftlightShip = {
    createShip: createShip,
    resetShip: resetShip,
    updateShip: updateShip,
    speedOf: speedOf,
    drawShip: drawShip,
    MAX_SPEED: MAX_SPEED,
  };
})();
