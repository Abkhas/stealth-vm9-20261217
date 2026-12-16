// SHADOWFERRY verifier: counts the campaign and proves the shadow,
// exposure, transfer and purse rules from game/campaign.js — the same
// data the page loads. Run: node tools/verify.mjs
import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('../game/campaign.js');

let n = 0;
function ok(cond, label) {
  n++;
  if (!cond) { console.error('FAIL', label); process.exit(1); }
  console.log('ok', n, '-', label);
}
const T = S.totals();
ok(T.yards === 18, '18 sunlit yards');
ok(T.yards >= 18, 'yard count clears the 18 floor');
ok(T.wardens === 112, '112 wardens posted across the yards');
ok(T.wardens >= 108, 'warden count clears the 108 floor');
ok(T.kinds === 7, '7 mechanically distinct warden kinds');
ok(T.tools === 6, '6 priced tools');
ok(T.stars === 54, '54 stars (3 per yard)');
ok(T.stars >= 54, 'star count clears the 54 floor');
ok(T.silver === 12170, '$12,170 of silver across the campaign');
ok(S.YARDS[9][0] === 'Millrace Yard', 'cover yard is 10/18 Millrace Yard');
ok(S.roster(9)[0] === 'boss', 'Mara Vane personally keeps yard 10');
ok(S.roster(0).indexOf('boss') < 0, 'no boss in yard 1');
ok(S.roster(17)[0] === 'boss', 'Mara Vane keeps the Noon Gate');
ok(S.CARGO.value === 640, 'the Noon Dial is worth $640');
ok(S.TOOLS[0].price === 90, 'a crane swing costs $90');
for (let i = 0; i < 18; i++) ok(S.roster(i).length === S.YARDS[i][1], 'roster recounts yard ' + (i + 1));

// exposure geometry: deep in a moving shadow is the only invisibility
const base = { depth: 2.5, sunHeight: 0.8, running: false, sootCloak: false,
               parasol: false, inCone: false, onEdge: false,
               edgeWatcher: false, bossPresent: false, bellRung: false };
ok(S.exposure(base) < 0.01, 'deep inside the sail shadow gains almost no exposure');
ok(S.exposure({ ...base, depth: -1 }) > 0.5, 'standing on lit stone shows');
ok(S.exposure({ ...base, depth: -1, inCone: true }) > 0.9, 'lit inside a sight cone is near-certain');
ok(S.exposure({ ...base, depth: 0.2 }) > S.exposure(base), 'the shadow rim is worse than the deep shadow');
ok(S.exposure({ ...base, depth: 0.2, onEdge: true, edgeWatcher: true }) >
   S.exposure({ ...base, depth: 0.2 }), 'an edge-watcher prices the rim');
ok(S.exposure({ ...base, depth: -0.5, running: true }) >
   S.exposure({ ...base, depth: -0.5 }), 'running stretches your own shadow');
ok(S.exposure({ ...base, depth: -0.5, sootCloak: true }) <
   S.exposure({ ...base, depth: -0.5 }), 'a soot cloak halves your own shadow');
ok(S.exposure({ ...base, depth: -0.5, parasol: true }) <
   S.exposure({ ...base, depth: -0.5 }), 'a parasol covers you against ordinary wardens');
ok(S.exposure({ ...base, depth: -0.5, parasol: true, bossPresent: true }) >
   S.exposure({ ...base, depth: -0.5, parasol: true }), 'Mara Vane knows a bought parasol');
ok(S.exposure({ ...base, bellRung: true }) > 0.45, 'the noon bell leaves nowhere to stand');
ok(S.exposure({ ...base, sunHeight: 0.2, depth: 0.5 }) >
   S.exposure({ ...base, sunHeight: 0.9, depth: 0.5 }), 'low sun throws a longer own-shadow');

// ferry shadow timing: noon and Mara shrink it, a brake buys it back
const ferry = { passSeconds: 9, sunHeight: 0.8, bossPresent: false, sailBrake: false, elapsed: 0 };
ok(S.shadowSecondsLeft(ferry) > 5 && S.shadowSecondsLeft(ferry) < 6, 'millrace sail shadow pass is about 5.8s at this sun');
ok(S.shadowSecondsLeft({ ...ferry, bossPresent: true }) <
   S.shadowSecondsLeft(ferry) * 0.6, 'Mara Vane shrinks the shadow twice as fast');
ok(S.shadowSecondsLeft({ ...ferry, sailBrake: true }) >
   S.shadowSecondsLeft(ferry) + 5, 'a sail brake buys six seconds back');
ok(S.shadowSecondsLeft({ ...ferry, elapsed: 99 }) === 0, 'a departed shadow leaves nothing');
ok(S.shadowSecondsLeft({ ...ferry, sunHeight: 1 }) <
   S.shadowSecondsLeft({ ...ferry, sunHeight: 0 }), 'noon shrinks every ferry shadow');

// transfer pricing: the lit gap between shadows is the toll
const gap = { gap: 3.2, running: false, bannerHaul: false, inCone: false };
ok(Math.abs(S.transfer(gap).seconds - 2) < 0.01, 'a 3.2m gap is 2s at walking pace');
ok(S.transfer(gap).risk > 0.5, 'crossing lit is a real risk');
ok(S.transfer({ ...gap, bannerHaul: true }).litSeconds === 0, 'a banner haul bridges the gap covered');
ok(S.transfer({ ...gap, inCone: true }).risk > S.transfer(gap).risk, 'a cone over the gap raises the toll');
ok(S.transfer({ ...gap, running: true }).seconds < S.transfer(gap).seconds, 'running crosses faster but shows more');

// purse and priced decisions
const st = { purse: 230, suspicion: 0.58, depth: 1.2, craneSwung: false,
             cloudCover: 0, bellRung: false, ownShadow: 0.7 };
const bought = S.buy(st, 'crane-swing');
ok(bought.ok && bought.state.purse === 140 && bought.state.craneSwung, 'crane swing: $230-$90=$140, shadow back on gate');
ok(!S.buy({ ...st, purse: 40 }, 'cloud-bell').ok, 'purse cannot overspend on the cloud bell');
const braked = S.buy(st, 'sail-brake');
ok(braked.ok && braked.state.sailBrake && braked.state.suspicion > st.suspicion, 'sail brake lingers but suspicion climbs');
const winched = S.workWinch(st);
ok(winched.purse === 340 && winched.suspicion > st.suspicion && winched.shadowStopped,
   'working the winch pays +$110 and stops the shadow');
ok(!S.buy(st, 'no-such-tool').ok, 'unknown tools are refused');

// exit: blind pressing loses, riding out clean banks the dial
ok(S.exitYard({ ...st, depth: -1 }).caught, 'exiting on lit stone is caught');
ok(S.exitYard({ ...st, depth: -1 }).dropped === 640, 'caught drops the whole $640 dial');
ok(S.exitYard({ ...st, bellRung: true }).caught, 'exiting under the noon bell is caught');
ok(S.exitYard({ ...st, suspicion: 0.9 }).caught, 'exiting too suspicious is caught');
const clean = S.exitYard({ ...st, suspicion: 0.1 });
ok(!clean.caught && clean.banked === 640 && clean.stars === 3, 'clean ride-out banks $640 and 3 stars');
ok(S.exitYard({ ...st, depth: -1, craneSwung: true, suspicion: 0.1 }).caught === false,
   'the swung crane shadow covers the gate exit');

console.log('ALL CHECKS PASS —', n, 'asserts');
