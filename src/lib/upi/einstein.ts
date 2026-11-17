import { SPEED_OF_LIGHT } from "./physics.ts";
import { nearlyEqual } from "./group.ts";

export const ELECTRON_KG = 9.1093837139e-31;
export const PROTON_KG = 1.67262192595e-27;

export type MassPreset = "electron" | "proton" | "kilogram" | "photon";

export const MASS_PRESETS: { id: MassPreset; label: string; kg: number }[] = [
  { id: "electron", label: "electron", kg: ELECTRON_KG },
  { id: "proton", label: "proton", kg: PROTON_KG },
  { id: "kilogram", label: "1 kg", kg: 1 },
  { id: "photon", label: "photon", kg: 0 },
];

export function restEnergy(massKg: number) {
  return massKg * SPEED_OF_LIGHT * SPEED_OF_LIGHT;
}

export function fourMomentum(massKg: number, phi: number, photonEnergyJ = restEnergy(ELECTRON_KG)) {
  if (massKg <= 0) {
    const E = photonEnergyJ;
    return {
      E,
      p: E / SPEED_OF_LIGHT,
      E0: 0,
      gamma: Number.POSITIVE_INFINITY,
      vOverC: 1,
      lightlike: true as const,
    };
  }
  const E0 = restEnergy(massKg);
  const ch = Math.cosh(phi);
  const sh = Math.sinh(phi);
  return {
    E: E0 * ch,
    p: (E0 / SPEED_OF_LIGHT) * sh,
    E0,
    gamma: ch,
    vOverC: Math.tanh(phi),
    lightlike: false as const,
  };
}

/**
 * Compute the invariant mass of a four-vector (E, p).
 *
 * Returns m = √(E²/c⁴ − p²/c²), which classifies the vector:
 *   - m² > 0:  Timelike → massive particle (electron, proton, etc.). m = √(m²).
 *   - m² = 0:  Null/lightlike → massless particle (photon). m = 0.
 *   - m² < 0:  Spacelike → faster-than-light motion (unphysical). Gated to m = 0.
 *
 * **Spacelike gating:** In special relativity, a spacelike four-vector would require
 * FTL motion, which is forbidden. Numerical errors that make m² slightly negative
 * are filtered (threshold 1e-48 relative error); genuine spacelike vectors are
 * also set to 0 to indicate "undefined rest mass in this physical system."
 *
 * **Numerical stability:** Floating-point arithmetic is imperfect. The check
 * `m2 < 0 && Math.abs(m2) < 1e-48` catches avrundningsfel from trigonometric
 * or hyperbolic functions used in four-momentum calculations.
 *
 * **Mirror validation:** Part of the ODIN Mirror architecture. When you apply a
 * Lorentz boost Λ(φ) and then its inverse Λ(−φ), you should recover the original
 * mass. The return value being 0 for spacelike indicates "this is not a valid
 * particle state; boost/algorithm may be incorrect."
 *
 * @param energyJ - Total energy in Joules
 * @param momentumKgMs - Magnitude of momentum in kg⋅m/s
 * @returns Invariant rest mass in kg (≥ 0). Returns NaN if inputs are non-finite.
 *
 * @example
 * // Electron at rest
 * const E0 = 8.19e-14; // joules (electron rest energy)
 * const p0 = 0;
 * const m = invariantMass(E0, p0); // → 9.1e-31 kg (electron mass)
 *
 * @example
 * // Photon
 * const Ephoton = 1e-18; // joules
 * const pphoton = Ephoton / SPEED_OF_LIGHT;
 * const m = invariantMass(Ephoton, pphoton); // → 0 (massless)
 *
 * @example
 * // Spacelike (unphysical) — momentum exceeds energy/c
 * const E_bad = 100;
 * const p_bad = 1000; // p >> E/c
 * const m = invariantMass(E_bad, p_bad); // → 0 (gated; indicates error)
 */
export function invariantMass(energyJ: number, momentumKgMs: number) {
  const c = SPEED_OF_LIGHT;
  const m2 = (energyJ * energyJ) / c ** 4 - (momentumKgMs * momentumKgMs) / c ** 2;

  if (!Number.isFinite(m2)) return Number.NaN;

  // Filter: Numerical noise near zero (e.g., -1e-50 instead of 0 due to floating-point rounding).
  if (m2 < 0 && Math.abs(m2) < 1e-48) return 0;

  // Classify: Spacelike (m² < 0) is unphysical in this system → gate to 0.
  // Timelike (m² > 0) gives the real mass. Null (m² = 0) is massless.
  return m2 <= 0 ? 0 : Math.sqrt(m2);
}

export function naiveMass(energyJ: number) {
  return energyJ / (SPEED_OF_LIGHT * SPEED_OF_LIGHT);
}

/**
 * Verify that the Einstein map is invertible (Lorentz boost is a symmetry).
 *
 * This is a "Mirror" test: apply a Lorentz boost and check that applying the
 * inverse recovers the original mass.
 *
 * **Forward:** m → E₀ = mc² → Λ(φ) → (E, p)
 *   Apply rapidity boost φ to a particle at rest. This generates energy and momentum.
 *
 * **Back:** (E, p) → m = √(E²/c⁴ − p²/c²)
 *   Compute invariant mass from (E, p) using the mass-shell relation.
 *
 * **Test:** Is m_recovered ≈ m_input?
 *   - For massive particles: nearlyEqual(mInv, massKg, 1e-9) uses relative tolerance.
 *   - For photons (massKg=0): mInv === 0 is exact (symbolic zero).
 *
 * **Physical meaning:**
 * - If `closed: true`, the boost generates a valid four-vector and can be inverted.
 * - If `closed: false`, there's either a numerical error or the boost is degenerate.
 * - If `residual` is large, the round-trip lost precision (numerical instability).
 *
 * **Spacelike gate:** If the boost somehow produces m² < 0 (which shouldn't happen
 * from `fourMomentum()` for valid inputs), `invariantMass()` gates it to 0, and
 * this test becomes a fail-safe: `closed` will be false, `residual` will be large.
 *
 * @param massKg - Rest mass in kg (use 0 for photons)
 * @param phi - Rapidity (dimensionless hyperbolic parameter)
 * @returns Object with:
 *   - `closed: boolean` — Did the round-trip recover the mass?
 *   - `residual: number` — Absolute difference |mInv − massKg|
 *   - `mInv: number` — Recovered invariant mass
 *   - Plus all fields from `fourMomentum()`: E, p, gamma, vOverC, etc.
 *
 * @example
 * // Electron at rapidity 0.7
 * const trip = einsteinRoundTrip(ELECTRON_KG, 0.7);
 * console.log(trip.closed); // true (round-trip closed)
 * console.log(trip.residual); // ~1e-15 (numerical precision limit)
 * console.log(trip.mInv); // ~9.1e-31 kg (recovered electron mass)
 *
 * @example
 * // Photon (massless)
 * const trip = einsteinRoundTrip(0, 0.5);
 * console.log(trip.lightlike); // true
 * console.log(trip.closed); // true (mInv === 0 expected)
 * console.log(trip.mInv); // 0 (massless)
 */
export function einsteinRoundTrip(massKg: number, phi: number) {
  const four = fourMomentum(massKg, phi);
  const mInv = invariantMass(four.E, four.p);
  const mNaive = naiveMass(four.E);
  const EBack = restEnergy(mInv);
  const residual = massKg === 0 ? Math.abs(mInv) : Math.abs(mInv - massKg);
  const closed = massKg === 0 ? mInv === 0 : nearlyEqual(mInv, massKg, 1e-9);
  return {
    ...four,
    mInv,
    mNaive,
    EBack,
    residual,
    naiveResidual: Math.abs(mNaive - massKg),
    restMapHolds: Math.abs(phi) < 1e-9 && massKg > 0,
    closed,
    forward: "E₀ → Λ(φ) → (E, p)",
    back: "m = √(E²/c⁴ − p²/c²)",
  };
}
