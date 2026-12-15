// ═══════════════════════════════════════════════════════════════
//  PhysicsTests.ts
//
//  Automated verification suite for the physics engine.
//  Each test checks one specific behaviour of the simulation.
//  Results are printed to the browser console and returned as
//  a structured report.
//
//  Run from the PhysicsTestScene or call runAllTests() directly.
//
//  Tests:
//    1. Gravity — heavier gravity → shorter flight time
//    2. Pullback — greater pullback → higher launch speed
//    3. Mass     — heavier seal → lower launch speed (same k, x)
//    4. Wind     — tailwind → longer range than no wind
//    5. Drag     — drag present → shorter range than no drag
//    6. Stiffness — stiffer elastic → higher launch speed
//    7. Analytic vs numerical — no-drag results match closely
//    8. Energy conservation — KE at launch ≈ elastic PE stored
// ═══════════════════════════════════════════════════════════════

import {
  computeTrajectory,
  computeLaunchSpeed,
  computeElasticEnergy,
  computeKineticEnergy,
} from './PhysicsEngine';
import type { LaunchConfig } from './PhysicsTypes';

// ── Test result ─────────────────────────────────────────────────
export interface TestResult {
  name:    string;
  passed:  boolean;
  message: string;
  values?: Record<string, number>;
}

// ── Base config (Earth, standard seal, standard elastic) ────────
const BASE: LaunchConfig = {
  launchHeight:     5,
  launchAngle:      45,
  elasticStiffness: 150,
  pullbackDistance: 1.0,
  mass:             6,
  gravity:          9.81,
  dragCoefficient:  0,
  windSpeedX:       0,
  windSpeedY:       0,
};

// ── Helper: clone and override fields ───────────────────────────
function cfg(overrides: Partial<LaunchConfig>): LaunchConfig {
  return { ...BASE, ...overrides };
}

// ── Tolerance for floating-point comparisons ────────────────────
const EPS = 1e-6;

// ═══════════════════════════════════════════════════════════════
//  Individual tests
// ═══════════════════════════════════════════════════════════════

/** Test 1 — Higher gravity → shorter flight time */
function testGravity(): TestResult {
  const earth   = computeTrajectory(cfg({ gravity: 9.81  }));
  const moon    = computeTrajectory(cfg({ gravity: 1.62  }));
  const jupiter = computeTrajectory(cfg({ gravity: 24.79 }));

  const passed = moon.landingT > earth.landingT && earth.landingT > jupiter.landingT;

  return {
    name:   'Gravity: Moon > Earth > Jupiter flight time',
    passed,
    message: passed
      ? `Moon ${moon.landingT.toFixed(3)}s > Earth ${earth.landingT.toFixed(3)}s > Jupiter ${jupiter.landingT.toFixed(3)}s`
      : `FAIL — Moon ${moon.landingT.toFixed(3)}s, Earth ${earth.landingT.toFixed(3)}s, Jupiter ${jupiter.landingT.toFixed(3)}s`,
    values: { moonT: moon.landingT, earthT: earth.landingT, jupiterT: jupiter.landingT },
  };
}

/** Test 2 — Greater pullback → greater launch speed */
function testPullback(): TestResult {
  const small  = computeLaunchSpeed(BASE.elasticStiffness, 0.5, BASE.mass);
  const medium = computeLaunchSpeed(BASE.elasticStiffness, 1.0, BASE.mass);
  const large  = computeLaunchSpeed(BASE.elasticStiffness, 2.0, BASE.mass);

  const passed = small < medium && medium < large;

  return {
    name:   'Pullback: greater distance → greater launch speed',
    passed,
    message: passed
      ? `0.5m→${small.toFixed(3)}m/s  1.0m→${medium.toFixed(3)}m/s  2.0m→${large.toFixed(3)}m/s`
      : `FAIL — ${small.toFixed(3)}, ${medium.toFixed(3)}, ${large.toFixed(3)} m/s`,
    values: { small, medium, large },
  };
}

/** Test 3 — Heavier seal → lower launch speed (same k and x) */
function testMass(): TestResult {
  const speedy   = computeLaunchSpeed(BASE.elasticStiffness, BASE.pullbackDistance, 3);
  const standard = computeLaunchSpeed(BASE.elasticStiffness, BASE.pullbackDistance, 6);
  const chunky   = computeLaunchSpeed(BASE.elasticStiffness, BASE.pullbackDistance, 12);

  const passed = speedy > standard && standard > chunky;

  return {
    name:   'Mass: lighter seal → higher launch speed',
    passed,
    message: passed
      ? `Speedy(3kg)→${speedy.toFixed(3)}  Standard(6kg)→${standard.toFixed(3)}  Chunky(12kg)→${chunky.toFixed(3)} m/s`
      : `FAIL — ${speedy.toFixed(3)}, ${standard.toFixed(3)}, ${chunky.toFixed(3)} m/s`,
    values: { speedy, standard, chunky },
  };
}

/** Test 4 — Tailwind → longer range */
function testWind(): TestResult {
  const noWind    = computeTrajectory(cfg({ windSpeedX:  0  }));
  const tailwind  = computeTrajectory(cfg({ windSpeedX:  10, dragCoefficient: 0.3 }));
  const headwind  = computeTrajectory(cfg({ windSpeedX: -10, dragCoefficient: 0.3 }));

  const passed = tailwind.landingX > noWind.landingX && noWind.landingX > headwind.landingX;

  return {
    name:   'Wind: tailwind > no wind > headwind range',
    passed,
    message: passed
      ? `Tail ${tailwind.landingX.toFixed(2)}m  None ${noWind.landingX.toFixed(2)}m  Head ${headwind.landingX.toFixed(2)}m`
      : `FAIL — Tail ${tailwind.landingX.toFixed(2)}m  None ${noWind.landingX.toFixed(2)}m  Head ${headwind.landingX.toFixed(2)}m`,
    values: { tailwind: tailwind.landingX, noWind: noWind.landingX, headwind: headwind.landingX },
  };
}

/** Test 5 — Drag reduces range compared to no drag */
function testDrag(): TestResult {
  const noDrag    = computeTrajectory(cfg({ dragCoefficient: 0   }));
  const lowDrag   = computeTrajectory(cfg({ dragCoefficient: 0.3 }));
  const highDrag  = computeTrajectory(cfg({ dragCoefficient: 1.5 }));

  const passed = noDrag.landingX > lowDrag.landingX && lowDrag.landingX > highDrag.landingX;

  return {
    name:   'Drag: more drag → shorter range',
    passed,
    message: passed
      ? `NoDrag ${noDrag.landingX.toFixed(2)}m  Low ${lowDrag.landingX.toFixed(2)}m  High ${highDrag.landingX.toFixed(2)}m`
      : `FAIL — NoDrag ${noDrag.landingX.toFixed(2)}m  Low ${lowDrag.landingX.toFixed(2)}m  High ${highDrag.landingX.toFixed(2)}m`,
    values: { noDrag: noDrag.landingX, lowDrag: lowDrag.landingX, highDrag: highDrag.landingX },
  };
}

/** Test 6 — Stiffer elastic → greater launch speed */
function testElasticStiffness(): TestResult {
  const soft     = computeLaunchSpeed(50,  BASE.pullbackDistance, BASE.mass);
  const standard = computeLaunchSpeed(150, BASE.pullbackDistance, BASE.mass);
  const strong   = computeLaunchSpeed(350, BASE.pullbackDistance, BASE.mass);
  const superEl  = computeLaunchSpeed(700, BASE.pullbackDistance, BASE.mass);

  const passed = soft < standard && standard < strong && strong < superEl;

  return {
    name:   'Elastic stiffness: stiffer → greater launch speed',
    passed,
    message: passed
      ? `Soft ${soft.toFixed(3)}  Std ${standard.toFixed(3)}  Strong ${strong.toFixed(3)}  Super ${superEl.toFixed(3)} m/s`
      : `FAIL — ${soft.toFixed(3)}, ${standard.toFixed(3)}, ${strong.toFixed(3)}, ${superEl.toFixed(3)} m/s`,
    values: { soft, standard, strong, superEl },
  };
}

/** Test 7 — Analytic vs numerical with no drag/wind match within 1% */
function testAnalyticVsNumerical(): TestResult {
  // Analytic mode: drag=0, wind=0
  const analytic = computeTrajectory(cfg({ dragCoefficient: 0, windSpeedX: 0, windSpeedY: 0 }));

  // Numerical mode forced by adding tiny drag (above DRAG_THRESHOLD = 1e-6)
  const numerical = computeTrajectory(cfg({ dragCoefficient: 1e-5, windSpeedX: 0, windSpeedY: 0 }));

  const rangeDiff = Math.abs(analytic.landingX - numerical.landingX);
  const relError  = rangeDiff / Math.max(analytic.landingX, EPS);
  const passed    = relError < 0.01;   // within 1%

  return {
    name:   'Analytic vs numerical: landing range matches within 1%',
    passed,
    message: passed
      ? `Analytic ${analytic.landingX.toFixed(4)}m  Numerical ${numerical.landingX.toFixed(4)}m  Error ${(relError * 100).toFixed(4)}%`
      : `FAIL — Error ${(relError * 100).toFixed(4)}% exceeds 1% threshold`,
    values: { analyticX: analytic.landingX, numericalX: numerical.landingX, relErrorPct: relError * 100 },
  };
}

/** Test 8 — Energy conservation: elastic PE ≈ KE at launch */
function testEnergyConservation(): TestResult {
  const k  = BASE.elasticStiffness;
  const x  = BASE.pullbackDistance;
  const m  = BASE.mass;

  const pe  = computeElasticEnergy(k, x);                           // ½kx²
  const v0  = computeLaunchSpeed(k, x, m);
  const ke  = computeKineticEnergy(m, v0);                          // ½mv₀²

  const diff    = Math.abs(pe - ke);
  const relErr  = diff / Math.max(pe, EPS);
  const passed  = relErr < 1e-10;    // should be exact (same formula rearranged)

  return {
    name:   'Energy conservation: elastic PE = kinetic KE at launch',
    passed,
    message: passed
      ? `PE=${pe.toFixed(6)}J  KE=${ke.toFixed(6)}J  diff=${diff.toExponential(3)}J`
      : `FAIL — PE=${pe.toFixed(6)}J  KE=${ke.toFixed(6)}J  relErr=${relErr.toExponential(3)}`,
    values: { pe, ke, diff },
  };
}

/** Test 9 — Analytic range formula check for flat ground (y₀=0) */
function testAnalyticRangeFormula(): TestResult {
  // With y₀=0 and 45° launch:  R = v₀²/g
  const flatCfg = cfg({ launchHeight: 0, launchAngle: 45 });
  const v0      = computeLaunchSpeed(flatCfg.elasticStiffness, flatCfg.pullbackDistance, flatCfg.mass);
  const formula = (v0 * v0) / flatCfg.gravity;
  const sim     = computeTrajectory(flatCfg);

  const relErr  = Math.abs(sim.landingX - formula) / Math.max(formula, EPS);
  const passed  = relErr < 0.001;   // within 0.1% (small DT error expected)

  return {
    name:   'Analytic range formula: R = v₀²/g at 45° flat ground',
    passed,
    message: passed
      ? `Formula ${formula.toFixed(4)}m  Sim ${sim.landingX.toFixed(4)}m  Error ${(relErr * 100).toFixed(4)}%`
      : `FAIL — Formula ${formula.toFixed(4)}m  Sim ${sim.landingX.toFixed(4)}m  Error ${(relErr * 100).toFixed(4)}%`,
    values: { formula, simRange: sim.landingX, relErrPct: relErr * 100 },
  };
}

/** Test 10 — Peak height: sim max height ≈ analytic v₀ᵧ²/(2g) + y₀ */
function testPeakHeight(): TestResult {
  const v0   = computeLaunchSpeed(BASE.elasticStiffness, BASE.pullbackDistance, BASE.mass);
  const v0y  = v0 * Math.sin(Math.PI / 4);   // 45°
  const yMax = BASE.launchHeight + (v0y * v0y) / (2 * BASE.gravity);

  const sim    = computeTrajectory(BASE);
  const relErr = Math.abs(sim.maxHeight - yMax) / Math.max(yMax, EPS);
  const passed = relErr < 0.001;

  return {
    name:   'Peak height: sim matches analytic y_max = y₀ + v₀ᵧ²/(2g)',
    passed,
    message: passed
      ? `Analytic ${yMax.toFixed(4)}m  Sim ${sim.maxHeight.toFixed(4)}m  Error ${(relErr * 100).toFixed(4)}%`
      : `FAIL — Analytic ${yMax.toFixed(4)}m  Sim ${sim.maxHeight.toFixed(4)}m  Error ${(relErr * 100).toFixed(4)}%`,
    values: { analytic: yMax, simMax: sim.maxHeight, relErrPct: relErr * 100 },
  };
}

// ═══════════════════════════════════════════════════════════════
//  Test runner
// ═══════════════════════════════════════════════════════════════

export interface TestReport {
  results:  TestResult[];
  passed:   number;
  failed:   number;
  total:    number;
  allPass:  boolean;
}

export function runAllTests(): TestReport {
  const tests = [
    testGravity,
    testPullback,
    testMass,
    testWind,
    testDrag,
    testElasticStiffness,
    testAnalyticVsNumerical,
    testEnergyConservation,
    testAnalyticRangeFormula,
    testPeakHeight,
  ];

  const results: TestResult[] = [];

  console.group('%c🦭 ANGRY SEALS — Physics Engine Tests', 'font-size:14px;font-weight:bold;color:#5bc8f5');

  for (const testFn of tests) {
    const result = testFn();
    results.push(result);

    const icon  = result.passed ? '✅' : '❌';
    const style = result.passed ? 'color:#44ff88' : 'color:#ff4444;font-weight:bold';
    console.log(`%c${icon} ${result.name}`, style);
    console.log(`   ${result.message}`);
    if (result.values) {
      console.log('   values:', result.values);
    }
  }

  const passed  = results.filter(r => r.passed).length;
  const failed  = results.length - passed;
  const allPass = failed === 0;

  const summaryStyle = allPass ? 'color:#44ff88;font-weight:bold' : 'color:#ff4444;font-weight:bold';
  console.log(`%c\n📊 Results: ${passed}/${results.length} passed`, summaryStyle);

  if (!allPass) {
    console.warn('Some physics tests failed. Check the values above.');
  }

  console.groupEnd();

  return { results, passed, failed, total: results.length, allPass };
}
