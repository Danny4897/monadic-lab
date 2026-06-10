# MonadicSharp Lab 🚂

The first interactive playground for **Railway-Oriented Programming in C#**.
Toggle failures, watch `Result<T>` short-circuit in real time, and learn functional
error handling through predict-the-output katas.

**Zero frameworks. Zero build steps. Zero dependencies.** Open `index.html` and it works.

## Structure

```
monadic-lab/
├── index.html          # the whole page (sections: hero, visualizer, katas, pro, about)
└── assets/
    ├── style.css       # brand theme (purple #7c3aed, matches ecosystem docs)
    ├── engine.js       # JS port of Result<T>/Option<T> semantics — computes all answers
    ├── lessons.js      # kata definitions (data-driven — add yours here)
    └── app.js          # railway visualizer + lesson runner UI
```

## Deploy on GitHub Pages

1. Create a repo (e.g. `monadic-lab`) and push this folder's contents to `main`.
2. Repo → **Settings → Pages** → Source: *Deploy from a branch* → Branch `main`, folder `/ (root)`.
3. Done: `https://danny4897.github.io/monadic-lab/`

No CI, no npm, no Jekyll needed (add an empty `.nojekyll` file if you ever use folders starting with `_`).

## Add a kata

Append an object to `LESSONS` in `assets/lessons.js`:

```js
{
  id: "my-kata",                  // unique slug
  level: "Core",                  // Basics | Core | Advanced
  title: "My kata",
  minutes: 3,
  intro: `HTML explanation`,
  code: `C# snippet shown to the user`,
  question: "What is `result`?",
  choices: ["Success(1)", "Failure(boom)", "null", "42"],
  compute: ({ Result, Option, Try }) => {
    // Recreate the C# snippet with the engine. The returned string
    // must EXACTLY match one of the choices — it becomes the correct answer.
    return Result.success(1).toString();
  },
  takeaway: `HTML shown after answering`
}
```

Rules:

- Keep the C# snippet and the `compute()` logic **semantically identical** — that's the
  product's promise ("answers are computed, not hard-coded").
- C# snippets must follow green-code principles: `Bind` for failable steps, `Try.Execute`
  at I/O boundaries, cheap validations first.
- Choices are shuffled at render time; order in the array doesn't matter.

## Modify the visualizer pipeline

Edit `PIPELINE` in `assets/app.js` (id, name, icon, cost label, error message per step)
and keep `renderCode()` lines in sync.

## Testing

A headless smoke test (jsdom) covers the run loop, short-circuit classes, and the kata
modal flow. To re-run locally:

```bash
npm i jsdom && node test.js   # see /docs or ask Claude for the test harness
```

## Roadmap (sellable surface)

- [ ] Validation applicative kata (collect ALL errors)
- [ ] Async pipeline visualizer (`BindAsync`, retry with jitter)
- [ ] Green-code score: token/compute savings calculator for LLM pipelines
- [ ] Team mode: private kata packs per company domain (paid)
- [ ] Certificates of completion (paid)

## License

MIT — © Danny ([Danny4897](https://github.com/Danny4897)), creator of
[MonadicSharp](https://github.com/Danny4897/MonadicSharp).
