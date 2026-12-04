// audio.js — small WebAudio bleeps for the surveyor's instruments.
// No audio files: every sound is synthesised, so the game loads nothing.
(function () {
  'use strict';

  var ctx = null;
  var muted = false;
  var thrustGain = null;
  var thrustOsc = null;

  function ensure() {
    if (ctx) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      return true;
    } catch (e) {
      return false;
    }
  }

  function blip(freq, dur, type, vol, slideTo) {
    if (muted || !ensure()) return;
    try {
      if (ctx.state === 'suspended') ctx.resume();
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch (e) { /* audio is decoration, never fatal */ }
  }

  function playClick() { blip(660, 0.07, 'square', 0.04); }

  function playScan() {
    blip(320, 0.5, 'sine', 0.09, 980);
    setTimeout(function () { blip(980, 0.3, 'sine', 0.06, 420); }, 120);
  }

  function playReveal() {
    blip(520, 0.12, 'triangle', 0.08);
    setTimeout(function () { blip(780, 0.16, 'triangle', 0.08); }, 110);
  }

  function playDiscovery() {
    blip(523, 0.14, 'triangle', 0.09);
    setTimeout(function () { blip(659, 0.14, 'triangle', 0.09); }, 130);
    setTimeout(function () { blip(784, 0.22, 'triangle', 0.09); }, 260);
    setTimeout(function () { blip(1046, 0.3, 'sine', 0.07); }, 390);
  }

  function playAlarm() { blip(220, 0.25, 'sawtooth', 0.06, 180); }

  function playWin() {
    [523, 659, 784, 1046, 1318].forEach(function (f, i) {
      setTimeout(function () { blip(f, 0.35, 'triangle', 0.09); }, i * 150);
    });
  }

  function playLose() {
    blip(330, 0.6, 'sawtooth', 0.07, 110);
    setTimeout(function () { blip(220, 0.9, 'sawtooth', 0.06, 82); }, 300);
  }

  function setThrust(on) {
    if (muted || !ensure()) return;
    try {
      if (on && !thrustOsc) {
        thrustOsc = ctx.createOscillator();
        thrustGain = ctx.createGain();
        thrustOsc.type = 'sawtooth';
        thrustOsc.frequency.setValueAtTime(58, ctx.currentTime);
        thrustGain.gain.setValueAtTime(0.0, ctx.currentTime);
        thrustGain.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 0.15);
        thrustOsc.connect(thrustGain);
        thrustGain.connect(ctx.destination);
        thrustOsc.start();
      } else if (!on && thrustOsc) {
        var o = thrustOsc, g = thrustGain;
        thrustOsc = null; thrustGain = null;
        g.gain.linearRampToValueAtTime(0.0, ctx.currentTime + 0.12);
        setTimeout(function () { try { o.stop(); } catch (e) {} }, 200);
      }
    } catch (e) { /* never fatal */ }
  }

  function toggleMute() {
    muted = !muted;
    if (muted) setThrust(false);
    return muted;
  }

  window.DriftlightAudio = {
    playClick: playClick,
    playScan: playScan,
    playReveal: playReveal,
    playDiscovery: playDiscovery,
    playAlarm: playAlarm,
    playWin: playWin,
    playLose: playLose,
    setThrust: setThrust,
    toggleMute: toggleMute,
    isMuted: function () { return muted; },
  };
})();
