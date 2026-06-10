/* ============================================================
 * MonadicSharp Lab — JS semantic engine
 * A faithful JavaScript port of MonadicSharp's Result<T> and
 * Option<T> semantics. Every interactive answer on this site is
 * COMPUTED by this engine at runtime — nothing is hard-coded.
 *
 * C# source of truth: github.com/Danny4897/MonadicSharp
 * ============================================================ */

"use strict";

/* ---------- Error ---------- */
const Err = (code, message) => Object.freeze({ code, message: message ?? code });

/* ---------- Result<T> ---------- */
const Result = (() => {
  const proto = {
    // Map: transformation that CANNOT fail (Rule 1: never use Map for failable ops)
    map(fn)      { return this.ok ? Success(fn(this.value)) : this; },
    // Bind: transformation that returns another Result — short-circuits on Failure
    bind(fn)     { return this.ok ? fn(this.value) : this; },
    mapError(fn) { return this.ok ? this : Failure(fn(this.error)); },
    // Recover: switch a Failure back to the success track
    bindError(fn){ return this.ok ? this : fn(this.error); },
    match(onSuccess, onFailure) {
      return this.ok ? onSuccess(this.value) : onFailure(this.error);
    },
    do(action)      { if (this.ok) action(this.value); return this; },
    doError(action) { if (!this.ok) action(this.error); return this; },
    where(predicate, error) {
      if (!this.ok) return this;
      return predicate(this.value) ? this : Failure(error);
    },
    getValueOrDefault(fallback) { return this.ok ? this.value : fallback; },
    toOption() { return this.ok ? Option.some(this.value) : Option.none(); },
    toString() {
      return this.ok
        ? `Success(${pretty(this.value)})`
        : `Failure(${this.error.message})`;
    }
  };

  const Success = value => Object.freeze(Object.assign(Object.create(proto), { ok: true,  value }));
  const Failure = error => Object.freeze(Object.assign(Object.create(proto), {
    ok: false,
    error: typeof error === "string" ? Err("Error", error) : error
  }));

  // Result.Combine — all succeed, or first failure wins
  const combine = (...results) => {
    const failed = results.find(r => !r.ok);
    return failed ?? Success(results.map(r => r.value));
  };

  return { success: Success, failure: Failure, combine };
})();

/* ---------- Option<T> ---------- */
const Option = (() => {
  const proto = {
    map(fn)  { return this.hasValue ? Some(fn(this.value)) : None; },
    bind(fn) { return this.hasValue ? fn(this.value) : None; },
    where(predicate) { return this.hasValue && predicate(this.value) ? this : None; },
    match(onSome, onNone) { return this.hasValue ? onSome(this.value) : onNone(); },
    getValueOrDefault(fallback) { return this.hasValue ? this.value : fallback; },
    toResult(error) { return this.hasValue ? Result.success(this.value) : Result.failure(error); },
    toString() { return this.hasValue ? `Some(${pretty(this.value)})` : "None"; }
  };

  const Some = value => Object.freeze(Object.assign(Object.create(proto), { hasValue: true, value }));
  const None = Object.freeze(Object.assign(Object.create(proto), { hasValue: false }));

  return {
    some: Some,
    none: () => None,
    ofNullable: v => (v === null || v === undefined ? None : Some(v))
  };
})();

/* ---------- Try — exceptions at I/O boundaries (Rule 6) ---------- */
const Try = {
  execute(fn) {
    try { return Result.success(fn()); }
    catch (ex) { return Result.failure(Err("Exception", ex.message)); }
  }
};

/* ---------- helpers ---------- */
function pretty(v) {
  if (typeof v === "string") return `"${v}"`;
  if (Array.isArray(v)) return `[${v.map(pretty).join(", ")}]`;
  if (typeof v === "object" && v !== null) return JSON.stringify(v);
  return String(v);
}

window.MS = { Result, Option, Try, Err, pretty };
