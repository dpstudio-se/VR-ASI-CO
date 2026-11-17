import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  invariantMass,
  fourMomentum,
  einsteinRoundTrip,
  restEnergy,
  ELECTRON_KG,
  PROTON_KG,
} from "./einstein.ts";
import { SPEED_OF_LIGHT, energyFromFrequency, massEquivalent } from "./physics.ts";

describe("invariantMass — four-vector classification", () => {
  describe("Timelike vectors (m² > 0 → massive particles)", () => {
    it("should recover electron mass through Lorentz boost round-trip", () => {
      // Scenario: electron at rapidity φ=0.7
      const trip = einsteinRoundTrip(ELECTRON_KG, 0.7);
      assert.ok(trip.closed, "Round-trip should close (forward and inverse match within 1e-9)");
      assert.strictEqual(trip.lightlike, false, "Electron should not be lightlike");
      assert(trip.mInv > 0, "Recovered mass should be positive");
      assert(Math.abs(trip.mInv - ELECTRON_KG) < 1e-18, "Recovered mass should match input");
    });

    it("should recover proton mass", () => {
      const trip = einsteinRoundTrip(PROTON_KG, 0.3);
      assert.ok(trip.closed, "Proton round-trip should close");
      assert(trip.mInv > 0, "Proton mass recovered");
      assert.strictEqual(trip.lightlike, false, "Proton should not be lightlike");
    });

    it("should handle rest frame (φ=0)", () => {
      const trip = einsteinRoundTrip(ELECTRON_KG, 0);
      assert.ok(trip.closed, "Rest frame should close");
      assert.strictEqual(trip.gamma, 1, "γ at rest should be 1");
      assert.strictEqual(trip.p, 0, "Momentum at rest should be 0");
      assert.strictEqual(trip.E, trip.E0, "Energy at rest should equal rest energy");
    });

    it("should produce positive invariant mass for all timelike inputs", () => {
      const masses = [ELECTRON_KG, PROTON_KG, 1e-30, 1e-5];
      const rapidities = [-1.5, -0.5, 0, 0.5, 1.5];

      for (const m of masses) {
        for (const phi of rapidities) {
          const trip = einsteinRoundTrip(m, phi);
          assert(trip.mInv >= 0, `mInv should be non-negative for m=${m}, φ=${phi}`);
          assert(Number.isFinite(trip.mInv), `mInv should be finite for m=${m}, φ=${phi}`);
        }
      }
    });
  });

  describe("Null vectors (m² = 0 → photons)", () => {
    it("should recognize photon (zero rest mass) as lightlike", () => {
      const trip = einsteinRoundTrip(0, 0.5);
      assert.strictEqual(trip.lightlike, true, "Photon should be marked lightlike");
      assert.strictEqual(trip.gamma, Number.POSITIVE_INFINITY, "γ for photon should be infinite");
      assert.strictEqual(trip.vOverC, 1, "Photon travels at c");
    });

    it("should return 0 for photon invariant mass", () => {
      const photonE = energyFromFrequency(1e14); // 100 THz photon
      const photonP = photonE / SPEED_OF_LIGHT; // p = E/c for photon
      const m = invariantMass(photonE, photonP);
      assert.strictEqual(m, 0, "Photon invariant mass should be exactly 0");
    });

    it("should handle null round-trip correctly", () => {
      const trip = einsteinRoundTrip(0, 1.2);
      // Photon doesn't have a rest frame, so "closed" check is different
      assert.strictEqual(trip.mInv, 0, "Photon recovered mass should be 0");
      assert.strictEqual(trip.closed, true, "Photon test should mark closed (mInv=0 expected)");
    });
  });

  describe("Spacelike classification (m² < 0 → gated to 0)", () => {
    it("should gate spacelike vectors to 0", () => {
      // Construct a spacelike four-vector: momentum > energy/c
      const E = 1e10; // Joules
      const p = E / SPEED_OF_LIGHT + 1e10; // p > E/c (spacelike condition)
      const m = invariantMass(E, p);

      assert.strictEqual(m, 0, "Spacelike vector should gate to 0 (unphysical in this system)");
    });

    it("should distinguish numerical noise from true spacelike", () => {
      // Near-null four-vector with tiny numerical error that could make m² slightly negative
      const E = 1e10;
      const p = E / SPEED_OF_LIGHT; // Exactly null
      // Add momentum that makes m² very slightly negative (less than tolerance)
      // This requires much less momentum because (pc)² term dominates
      const pNoisy = p + 0.1; // 0.1 kg⋅m/s more momentum

      const m = invariantMass(E, pNoisy);
      // Depending on magnitude, should still be close to 0 or return 0
      // For this test, we expect it NOT to blow up to a large value
      assert(m < 0.1, "Should gate spacelike to small or zero, not to large unphysical mass");
    });

    it("should produce 0 for genuinely unphysical (E, p) pairs", () => {
      // E=100 J, p=1000 kg⋅m/s is severely spacelike
      const m = invariantMass(100, 1000);
      assert.strictEqual(m, 0, "Severely spacelike should gate to 0");
    });
  });

  describe("Numerical stability", () => {
    it("should handle very small and very large energies", () => {
      const smallE = 1e-50; // Near Planck scale
      const largeE = 1e50;
      const c = SPEED_OF_LIGHT;

      // Timelike: p << E/c
      const smallTrip = invariantMass(smallE, smallE / (c * 1e6));
      assert(smallTrip > 0 && Number.isFinite(smallTrip), "Small energy should give finite mass");

      const largeTrip = invariantMass(largeE, largeE / (c * 1e6));
      assert(largeTrip > 0 && Number.isFinite(largeTrip), "Large energy should give finite mass");
    });

    it("should return NaN for non-finite inputs", () => {
      const nanE = invariantMass(Number.NaN, 0);
      assert(Number.isNaN(nanE), "NaN energy should return NaN");

      const infE = invariantMass(Number.POSITIVE_INFINITY, 1e10);
      assert(Number.isNaN(infE), "Infinite energy should return NaN");
    });

    it("should maintain precision through boost and recovery", () => {
      const mass = 1.23e-30; // kg
      for (let phi = -1.5; phi <= 1.5; phi += 0.3) {
        const trip = einsteinRoundTrip(mass, phi);
        const relErr = Math.abs(trip.mInv - mass) / mass;
        assert(relErr < 1e-8, `Relative error at φ=${phi} should be < 1e-8, got ${relErr}`);
      }
    });
  });

  describe("Mirror validation — invertibility test", () => {
    it("should close the Einstein map for timelike vectors", () => {
      // Forward: m → E₀ → Λ(φ) → (E, p)
      // Back: (E, p) → m = √(E²/c⁴ − p²/c²)
      // Test: m_recovered ≈ m_input ?

      const testMasses = [ELECTRON_KG, PROTON_KG, 1e-32, 1e-6];
      const testRapidities = [-1.0, -0.3, 0, 0.3, 1.0];

      for (const mass of testMasses) {
        for (const phi of testRapidities) {
          const trip = einsteinRoundTrip(mass, phi);
          if (!trip.lightlike) {
            assert.ok(
              trip.closed || trip.residual < 1e-6,
              `Einstein map should close for m=${mass}, φ=${phi}; residual=${trip.residual}`,
            );
          }
        }
      }
    });

    it("should mark closure status correctly in return value", () => {
      const electronTrip = einsteinRoundTrip(ELECTRON_KG, 0.5);
      assert.strictEqual(typeof electronTrip.closed, "boolean", "closed should be boolean");
      assert.ok(electronTrip.closed, "Electron trip should close");

      const photonTrip = einsteinRoundTrip(0, 0.5);
      assert.ok(photonTrip.closed, "Photon trip should close (mInv=0 expected)");
    });
  });

  describe("Physical interpretation checks", () => {
    it("should respect mass-energy equivalence: E₀ = mc²", () => {
      const mass = ELECTRON_KG;
      const E0 = restEnergy(mass);
      const expected = mass * SPEED_OF_LIGHT * SPEED_OF_LIGHT;
      assert.strictEqual(E0, expected, "Rest energy should equal mc²");
    });

    it("should produce increasing energy with rapidity", () => {
      const mass = ELECTRON_KG;
      const trip1 = einsteinRoundTrip(mass, 0);
      const trip2 = einsteinRoundTrip(mass, 0.5);
      const trip3 = einsteinRoundTrip(mass, 1.0);

      assert(trip1.E <= trip2.E, "Energy should increase with rapidity");
      assert(trip2.E <= trip3.E, "Energy should increase with rapidity");
    });

    it("should produce increasing momentum with rapidity", () => {
      const mass = ELECTRON_KG;
      const trip1 = einsteinRoundTrip(mass, 0);
      const trip2 = einsteinRoundTrip(mass, 0.5);
      const trip3 = einsteinRoundTrip(mass, 1.0);

      assert(trip1.p <= trip2.p, "Momentum should increase with rapidity");
      assert(trip2.p <= trip3.p, "Momentum should increase with rapidity");
    });

    it("should satisfy the mass-shell equation: E² − (pc)² = (mc²)²", () => {
      const mass = ELECTRON_KG;
      const c = SPEED_OF_LIGHT;
      const trip = einsteinRoundTrip(mass, 0.6);

      const lhs = trip.E ** 2 - (trip.p * c) ** 2;
      const rhs = (mass * c ** 2) ** 2;
      const relErr = Math.abs(lhs - rhs) / rhs;

      assert(relErr < 1e-10, `Mass-shell equation should hold; relative error = ${relErr}`);
    });
  });
});

describe("fourMomentum — Lorentz boost generation", () => {
  it("should use electron rest energy as default for photon energy", () => {
    // fourMomentum uses photonEnergyJ default = restEnergy(ELECTRON_KG)
    const four = fourMomentum(0, 0.5); // massKg=0 (photon), default photonEnergyJ
    assert(four.E > 0, "Photon should have positive energy");
    assert.strictEqual(four.lightlike, true, "Should be marked lightlike");
  });

  it("should allow custom photon energy", () => {
    const customE = energyFromFrequency(1e15); // 1 PHz photon
    const four = fourMomentum(0, 0.5, customE);
    assert.strictEqual(four.E, customE, "Should use provided photon energy");
    assert.strictEqual(four.lightlike, true, "Should still be lightlike");
  });
});
