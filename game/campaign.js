// SHADOWFERRY campaign data and rules. One noon crossing, eighteen sunlit
// yards, one courier carrying the $640 Noon Dial through a port where every
// yard is watched and the only safe ground is moving: the shadow of a mill
// sail, a crane load, a tram roof, a hauled banner, a passing cloud. Ride
// a shadow like a ferry, transfer where two shadows kiss, and never let
// your own shadow stand on lit stone in a warden's sight. At yard 10 of
// 18, Millrace Yard, the sail shadow you are riding leaves the gate in
// four seconds and Noon-Captain Mara Vane is watching its edge: pay the
// crane $90 to swing its load-shadow back across the gate, work the winch
// for +$110 while the shadow stops and suspicion climbs, or dash lit
// as-is and drop the whole $640 dial in her sight. Mara shrinks shadows
// twice as fast, watches the rim where riders step off, and knows a
// bought parasol on sight. 18 yards, 112 wardens, 7 kinds, 6 priced
// tools, 54 stars — counted by tools/verify.mjs from this same file, the
// data the page loads, so no number on the sheet is typed twice.
(function (root) {
  'use strict';

  var KINDS = {
    sun:     { label: 'Sun-warden',    rule: 'sight cone on lit stone; blind inside a moving shadow' },
    edge:    { label: 'Edge-watcher',  rule: 'watches the rim of a shadow; stepping off the edge shows' },
    glare:   { label: 'Glare-tower',   rule: 'long cone down the yard; cannot see into shadow at all' },
    crane:   { label: 'Crane-warden',  rule: 'halts the crane, so its load-shadow stops mid-yard' },
    bell:    { label: 'Bell-keeper',   rule: 'rings noon: every shadow vanishes for five seconds' },
    taxman:  { label: 'Shade-taxman',  rule: 'checks parasol permits; an unpermitted parasol is seized' },
    boss:    { label: 'Mara Vane',     rule: 'shrinks shadows 2x fast, watches the rim, knows a parasol' }
  };

  // name, wardens posted, silver banked clean, ferry shadow that serves
  // the yard, seconds that shadow stays on the gate each pass
  var YARDS = [
    ['Sail Loft Yard',    4,  300, 'mill sail',    14],
    ['Crane Row',         4,  340, 'crane load',   13],
    ['Tram Siding',       5,  380, 'tram roof',    13],
    ['Banner Court',      5,  420, 'hauled banner',12],
    ['Cloud Steps',       5,  460, 'passing cloud',12],
    ['Waterwheel Yard',   6,  510, 'wheel spokes', 11],
    ['Kite Market',       6,  550, 'kite train',   11],
    ['Awning Alley',      6,  590, 'shop awnings', 10],
    ['Gatehouse Shade',   6,  630, 'gate tower',   10],
    ['Millrace Yard',     6,  680, 'mill sail',     9],
    ['Winch Terrace',     7,  730, 'crane load',    9],
    ['Sailcloth Docks',   7,  780, 'drying sails',  8],
    ['Noon Arcade',       7,  830, 'arcade arches', 8],
    ['Bell Foundry',      7,  880, 'foundry crane', 8],
    ['Parasol Row',       7,  930, 'parasol rank',  7],
    ['Vane\'s Landing',   8,  990, 'mill sail',     7],
    ['High Sun Yard',     8, 1050, 'passing cloud', 6],
    ['The Noon Gate',     8, 1120, 'gate tower',    6]
  ];

  // Roster pattern per yard: kinds cycle in posting order, and Mara Vane
  // personally keeps yards 10, 14 and 18 (1-based), replacing the first
  // sun-warden there. The verifier recounts the roster it builds.
  var POSTING = ['sun', 'edge', 'glare', 'crane', 'bell', 'taxman'];
  var BOSS_YARDS = [10, 14, 18];

  function roster(yardIndex) {
    var y = YARDS[yardIndex];
    var out = [];
    for (var i = 0; i < y[1]; i++) out.push(POSTING[i % POSTING.length]);
    if (BOSS_YARDS.indexOf(yardIndex + 1) >= 0) out[0] = 'boss';
    return out;
  }

  var TOOLS = [
    { id: 'crane-swing', name: 'Crane swing',  price: 90,  note: 'load-shadow swings back across the gate' },
    { id: 'sail-brake',  name: 'Sail brake',   price: 65,  note: 'sail shadow lingers +6s, suspicion +14%' },
    { id: 'soot-cloak',  name: 'Soot cloak',   price: 75,  note: 'your own shadow is half as long' },
    { id: 'banner-haul', name: 'Banner haul',  price: 50,  note: 'a banner shadow bridges the lit gap' },
    { id: 'cloud-bell',  name: 'Cloud bell',   price: 110, note: 'a cloud shadow covers the yard 8s' },
    { id: 'parasol',     name: 'Parasol',      price: 85,  note: 'a small shadow of your own, slow; Mara knows it' }
  ];

  var CARGO = { name: 'Noon Dial', value: 640 };
  var START_PURSE = 230;

  function totals() {
    var wardens = 0, silver = 0;
    for (var i = 0; i < YARDS.length; i++) { wardens += YARDS[i][1]; silver += YARDS[i][2]; }
    return {
      yards: YARDS.length,
      wardens: wardens,
      kinds: Object.keys(KINDS).length,
      tools: TOOLS.length,
      stars: YARDS.length * 3,
      silver: silver
    };
  }

  // How much of you the sun can betray. depth is metres inside the moving
  // shadow (negative = standing on lit stone), sunHeight 0..1 (1 = noon,
  // your own shadow shortest but the ferry shadows smallest), running
  // stretches your own shadow, a soot cloak halves it, a parasol makes a
  // small shadow of your own that Mara Vane recognises.
  function exposure(state) {
    var own = (1.6 - state.sunHeight) * (state.running ? 1.5 : 1);
    if (state.sootCloak) own *= 0.5;
    var cover = state.depth + (state.parasol ? 0.9 : 0);
    var lit = Math.max(0, own - cover);
    var rate = lit * 0.55;
    if (state.inCone && lit > 0) rate += 0.45;
    if (state.onEdge && state.edgeWatcher) rate += 0.30;
    if (state.parasol && state.bossPresent) rate += 0.35;
    if (state.bellRung) rate += 0.50;
    return Math.min(1, rate);
  }

  // A ferry shadow shrinks as noon climbs; near Mara Vane it shrinks
  // twice as fast, and a sail brake buys six seconds back.
  function shadowSecondsLeft(state) {
    var base = state.passSeconds * (1 - 0.45 * state.sunHeight);
    if (state.bossPresent) base *= 0.5;
    if (state.sailBrake) base += 6;
    return Math.max(0, base - state.elapsed);
  }

  // Transferring between two shadows means crossing the lit gap between
  // them: gap metres at walking pace, priced in exposure. A banner haul
  // bridges the gap so the crossing is covered.
  function transfer(state) {
    var seconds = state.gap / (state.running ? 3.2 : 1.6);
    var lit = state.bannerHaul ? 0 : seconds;
    return { seconds: seconds, litSeconds: lit,
             risk: Math.min(1, lit * 0.28 * (state.inCone ? 1.8 : 1)) };
  }

  function buy(state, toolId) {
    var tool = null;
    for (var i = 0; i < TOOLS.length; i++) if (TOOLS[i].id === toolId) tool = TOOLS[i];
    if (!tool) return { ok: false, why: 'no such tool' };
    if (state.purse < tool.price) return { ok: false, why: 'purse cannot cover it' };
    var next = Object.assign({}, state, { purse: state.purse - tool.price });
    if (toolId === 'crane-swing') next.craneSwung = true;
    if (toolId === 'sail-brake') { next.sailBrake = true; next.suspicion = Math.min(1, state.suspicion + 0.14); }
    if (toolId === 'soot-cloak') next.sootCloak = true;
    if (toolId === 'banner-haul') next.bannerHaul = true;
    if (toolId === 'cloud-bell') next.cloudCover = 8;
    if (toolId === 'parasol') next.parasol = true;
    return { ok: true, state: next, spent: tool.price };
  }

  // Working the winch pays the dock wage, but the ferry shadow stops
  // while you haul and every warden looks at the stopped shadow.
  function workWinch(state) {
    return Object.assign({}, state, {
      purse: state.purse + 110,
      suspicion: Math.min(1, state.suspicion + 0.16),
      shadowStopped: true
    });
  }

  // Leaving a yard. Lit, too suspicious, or with no shadow on the gate
  // means caught on the threshold and the dial is dropped; blind pressing
  // of the exit key loses by construction. A clean exit banks the cargo
  // and earns stars for a short own-shadow and low suspicion.
  function exitYard(state) {
    var covered = state.depth > 0 || state.craneSwung || state.cloudCover > 0;
    if (state.suspicion >= 0.85 || !covered || state.bellRung) {
      return { caught: true, dropped: CARGO.value, banked: 0, stars: 0,
               why: state.bellRung ? 'noon bell: no shadow anywhere'
                    : (!covered ? 'lit stone at the gate' : 'stopped at the gate') };
    }
    var stars = 1 + (state.ownShadow < 0.8 ? 1 : 0) + (state.suspicion < 0.25 ? 1 : 0);
    return { caught: false, dropped: 0, banked: CARGO.value, stars: stars,
             why: 'out with the shadow, dial and all' };
  }

  var api = {
    KINDS: KINDS, YARDS: YARDS, TOOLS: TOOLS, CARGO: CARGO,
    START_PURSE: START_PURSE, roster: roster, totals: totals,
    exposure: exposure, shadowSecondsLeft: shadowSecondsLeft,
    transfer: transfer, buy: buy, workWinch: workWinch, exitYard: exitYard
  };
  root.SHADOWFERRY = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
