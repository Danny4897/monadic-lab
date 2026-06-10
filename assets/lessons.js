/* ============================================================
 * MonadicSharp Lab — lessons (data-driven)
 *
 * To add a lesson: append an object to LESSONS. The correct
 * answer is COMPUTED by `compute()` using the engine — keep the
 * C# snippet and the JS computation semantically identical.
 * ============================================================ */

"use strict";

const LESSONS = [
  {
    id: "option-vs-null",
    level: "Basics",
    title: "Option vs null",
    minutes: 3,
    intro: `<code>null</code> is an invisible landmine: the type system can't tell you it's there.
            <code>Option&lt;T&gt;</code> makes absence <em>explicit and composable</em> — the compiler
            forces you to handle the empty case.`,
    code: `Option<User> FindUser(string email) =>
    _users.TryGetValue(email, out var u)
        ? Option<User>.Some(u)
        : Option<User>.None;

var displayName = FindUser("ghost@example.com")
    .Map(u => u.Name.ToUpper())
    .GetValueOrDefault("GUEST");`,
    question: "The email is not in the dictionary. What is `displayName`?",
    choices: [`"GUEST"`, `null`, `""`, `NullReferenceException`],
    compute: ({ Option }) => {
      const users = new Map(); // empty — ghost@example.com not present
      const findUser = email => Option.ofNullable(users.get(email));
      return MS.pretty(
        findUser("ghost@example.com")
          .map(u => u.name.toUpperCase())
          .getValueOrDefault("GUEST")
      );
    },
    takeaway: `<code>Map</code> never ran — there was nothing to map. No null check, no exception,
               and the fallback lives exactly where the value is consumed.`
  },

  {
    id: "map-vs-bind",
    level: "Basics",
    title: "Map vs Bind",
    minutes: 4,
    intro: `<code>Map</code> is for transformations that <strong>cannot fail</strong>.
            <code>Bind</code> is for steps that return another <code>Result</code> — and it
            <strong>short-circuits</strong>: the instant a step fails, everything after it is skipped.
            That skipped work is free compute.`,
    code: `Result<int> ParseQuantity(string raw) =>
    int.TryParse(raw, out var n)
        ? Result<int>.Success(n)
        : Result<int>.Failure("Not a number");

var result = ParseQuantity("12")
    .Where(n => n > 0, "Quantity must be positive")
    .Map(n => n * 2)          // cannot fail → Map
    .Bind(n => n <= 100       // can fail → Bind
        ? Result<int>.Success(n)
        : Result<int>.Failure("Max 100 per order"));`,
    question: `What is \`result\` for input "12"?`,
    choices: [`Success(24)`, `Success(12)`, `Failure(Max 100 per order)`, `Failure(Not a number)`],
    compute: ({ Result }) => {
      const parseQuantity = raw => {
        const n = Number.parseInt(raw, 10);
        return Number.isNaN(n) ? Result.failure("Not a number") : Result.success(n);
      };
      return parseQuantity("12")
        .where(n => n > 0, MS.Err("Validation", "Quantity must be positive"))
        .map(n => n * 2)
        .bind(n => n <= 100 ? Result.success(n) : Result.failure("Max 100 per order"))
        .toString();
    },
    takeaway: `Read the chain like a sentence: parse, validate, transform, validate again.
               Each step only runs if the previous one succeeded.`
  },

  {
    id: "short-circuit",
    level: "Core",
    title: "Short-circuit = free compute",
    minutes: 4,
    intro: `Order matters. Put the <strong>cheapest, most likely-to-fail</strong> checks first:
            every expensive step a failure prevents from running is CPU, I/O — and with LLM
            pipelines, real money — saved. This is the heart of <em>green code</em>.`,
    code: `var result = ValidateEmail(request.Email)   // pure, ~0 cost
    .Bind(_ => ValidateBusinessRules(request))   // pure, ~0 cost
    .Bind(_ => LoadCustomer(request.Email))      // DB query  💾
    .Bind(c  => CallLlmSummary(c))               // LLM call  💸
    .Bind(s  => SaveReport(s));                  // DB write  💾

// request.Email = "not-an-email"`,
    question: "Email validation fails. How many of the 5 steps actually execute?",
    choices: ["1", "2", "5", "0"],
    compute: ({ Result }) => {
      let executed = 0;
      const step = fails => x => { executed++; return fails ? Result.failure("Invalid email") : Result.success(x); };
      step(true)("not-an-email")      // ValidateEmail — fails
        .bind(step(false))
        .bind(step(false))
        .bind(step(false))
        .bind(step(false));
      return String(executed);
    },
    takeaway: `One cheap string check just saved a DB query, an LLM call and a DB write.
               Now imagine that at 10k requests/day.`
  },

  {
    id: "try-boundaries",
    level: "Core",
    title: "Try at I/O boundaries",
    minutes: 4,
    intro: `A <code>try/catch</code> inside a <code>Bind</code> lambda breaks the railway —
            exceptions escape the monadic context and bypass downstream error handling.
            <code>Try.Execute</code> converts exceptions into <code>Failure</code>
            exactly at the boundary where the outside world (JSON, DB, HTTP) meets your chain.`,
    code: `var result = Result<string>.Success("{ bad json !!!")
    .Bind(raw => Try.Execute(() =>
        JsonSerializer.Deserialize<Order>(raw)))
    .Map(order => order.Total)
    .Bind(SaveTotal);`,
    question: "Deserialize throws. What happens?",
    choices: [
      "Chain returns Failure; SaveTotal never runs",
      "JsonException crashes the request",
      "order is null, SaveTotal saves 0",
      "Map catches the exception"
    ],
    compute: ({ Result, Try }) => {
      let saved = false;
      const r = Result.success("{ bad json !!!")
        .bind(raw => Try.execute(() => { throw new Error("JsonException"); }))
        .map(order => order.total)
        .bind(t => { saved = true; return Result.success(t); });
      return (!r.ok && !saved)
        ? "Chain returns Failure; SaveTotal never runs"
        : "something else";
    },
    takeaway: `The exception was captured as data. Downstream code didn't run, and the caller
               gets a Result it can Match on — not a stack trace.`
  },

  {
    id: "combine",
    level: "Core",
    title: "Combine: validate everything at once",
    minutes: 3,
    intro: `Sequential validation reports one error at a time — users hate fixing forms
            field-by-field. <code>Result.Combine</code> evaluates independent validations
            and fails with the <strong>first</strong> failure (or succeeds with all values).`,
    code: `var name  = ValidateName("Danny");        // Success
var email = ValidateEmail("dannyexample");  // Failure: "Invalid email"
var age   = ValidateAge(-5);                // Failure: "Age must be ≥ 0"

var form = Result.Combine(name, email, age);`,
    question: "What is `form`?",
    choices: [
      `Failure(Invalid email)`,
      `Failure(Age must be ≥ 0)`,
      `Success(["Danny"])`,
      `Failure(Invalid email, Age must be ≥ 0)`
    ],
    compute: ({ Result }) => {
      const form = Result.combine(
        Result.success("Danny"),
        Result.failure("Invalid email"),
        Result.failure("Age must be ≥ 0")
      );
      return form.toString();
    },
    takeaway: `Combine is order-preserving: the first Failure in argument order wins.
               Need ALL errors? That's what a validation applicative is for — coming to the Lab soon.`
  },

  {
    id: "recover",
    level: "Advanced",
    title: "Recovery: back on the success track",
    minutes: 4,
    intro: `<code>MapError</code> transforms an error; <code>BindError</code> can <em>recover</em>
            from one — switching a Failure back to Success. Perfect for fallbacks:
            cache miss → hit the source; primary provider down → use the backup.`,
    code: `var price = GetFromCache(sku)              // Failure: cache miss
    .BindError(_ => GetFromDatabase(sku))      // Success(42.5)  ← recovered
    .BindError(_ => GetFromApi(sku))           // skipped — already Success
    .Map(p => p * 1.22m);                      // VAT`,
    question: "Cache misses, DB has the price (42.5). What is `price`?",
    choices: [`Success(51.85)`, `Failure(cache miss)`, `Success(42.5)`, `Success(0)`],
    compute: ({ Result }) => {
      let apiCalled = false;
      const r = Result.failure("cache miss")
        .bindError(() => Result.success(42.5))
        .bindError(() => { apiCalled = true; return Result.success(0); })
        .map(p => Math.round(p * 1.22 * 100) / 100);
      return apiCalled ? "API was called (wrong)" : r.toString();
    },
    takeaway: `BindError mirrors Bind on the failure track. The API fallback never ran —
               recovery short-circuits too. Symmetry is what makes railways composable.`
  }
];

window.LESSONS = LESSONS;
