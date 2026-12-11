# Studly

A mobile-first flashcard library stored in the current browser's IndexedDB. It opens with three sample pools. The production build caches the app for offline study after its first online visit.

## Development

Use Node 22.12 or newer. Run `npm install` and `npm run dev`. Run `npm test` for scoring and schema tests. For desktop and mobile browser tests, run `npm run build`, `npx playwright install chromium`, and `npm run e2e`.

## Question files

[Downloadable example pools](examples) · [Zod schema](src/model.ts)

Each JSON file contains an optional pool name and a questions array. Give each question a stable, pool-unique string ID, prompt, type, and optional list of distinct field names.

| Type | Answer definition | Score |
| --- | --- | --- |
| choice | options containing text and numeric credit from 0 to 1 | Credit of the chosen option. At least one option must award 1. |
| select | options and correct, both lists of strings | Correct picks minus incorrect picks, divided by the number of correct answers, floored at zero. |
| text | answers, a list of accepted strings, and optional fuzzy boolean | Full credit for a match after trimming, Unicode NFC normalization, and case folding. Fuzzy mode uses the best normalized Levenshtein similarity. |

Import into a new pool, append distinct IDs to an existing pool, or replace its entire question set. Validation finishes before changes are committed. Reusing an ID preserves that question's proficiency history. Use a new ID for a different question.

Each submitted answer records a score and the question's fields at the time. Field accuracy is the mean score for attempts tagged with that field. Each session draws without replacement. Optional weak-field practice gives a question higher odds based on its lowest-scoring field in the current pool. A field with no history starts at 50% for selection purposes.

## GitHub Pages

Select **Settings → Pages → Build and deployment → GitHub Actions** in the GitHub repository. Push to main to test, build and deploy. The workflow also runs checks for pull requests. Relative asset paths and hash routes support both root and project Pages URLs.

## Downloadable examples

Add a question-pool JSON file anywhere under `examples/` and rebuild. The import page lists each file by its relative path and downloads it with its original filename.

The independent [SecurityX CAS-005 practice pool](examples/comptia-securityx-cas-005.json) contains original scenarios across all 23 numbered objectives. Domain, objective and topic tags support proficiency tracking. Its 55 questions follow the published domain weighting to the nearest whole question. [CompTIA exam objectives](https://lecbyo.files.cmp.optimizely.com/download/35cf5f02b73211efa0ca8e42e80f1a8f)

Open **Settings** on a pool to search its questions, add or edit a card, delete a question, or export the pool as importable JSON. Edits preserve question IDs. Deleting a question retains historical attempts and field scores. Exports contain the pool name and question definitions.

During practice, **I don't know** records zero credit. The **Show correct answer after each question** switch controls immediate feedback and is remembered on the device. Completing a session shows a report with every response, full-credit answer, and score.

At session setup, choose the full pool or a sample of 10, 20, or 50 distinct questions when available. An optional time limit covers answering and reviewing feedback. The card timer flags questions that exceed the session time limit divided by its question count. At expiry the report includes submitted answers, and unanswered questions do not affect proficiency.

## Formatting questions

Prompts and choice labels accept Markdown, including emphasis, lists, and fenced code. Write inline TeX as `$x^2$` or `\(x^2\)`, and display equations as `$$\frac{a}{b}$$` or `\[\frac{a}{b}\]`. KaTeX renders TeX locally as MathML. Native presentation MathML such as `<math><msup><mi>x</mi><mn>2</mn></msup></math>` also works. Backticks display syntax literally.

In JSON files, double each TeX backslash, for example `"prompt": "Simplify $\\frac{6}{8}$."`. In the editor, enter ordinary TeX. For multiple-select questions, each correct answer must match its option's source string, including formatting. Text-answer grading continues to compare the entered text with the stored answer strings.

## Question charts

Any question can include one optional `chart` object. Charts render locally on the card and in the session report, with an expandable table containing every exact value. In pool Settings, use **Optional chart → Chart JSON** to add or edit the same object.

```json
{"type":"bar","title":"Quiz attempts","xLabel":"Day","yLabel":"Attempts","data":[{"x":"Monday","y":6},{"x":"Tuesday","y":9}]}
```

Bar charts use string categories in file order and include zero on the value axis. Line and scatter charts take numeric x and y values on linear axes. Line charts connect points in file order. All three require a title, both axis labels and at least one data point. See [Reading charts](examples/chart-practice.json) for a median frequency distribution, a time series and a scatter plot.

**Box-and-whisker** charts use `type: "box"`, a title, and both axis labels. Each data row names a group and supplies its five-number summary, for example `{"x":"North","min":2,"q1":6,"median":10,"q3":14,"max":21}`. Whiskers extend to the supplied minimum and maximum. All groups share the same numeric scale.

**Pie** charts use `type: "pie"`, a title, and category/value pairs such as `{"x":"Walking","y":12}` in the data array. Values must be nonnegative with at least one positive value. The legend shows the supplied values by default so students can calculate percentages themselves. Set `"showPercentages": true` inside the chart object to display each slice’s percentage of the whole pie. The data table always gives the original values.

**Normal distributions** use `type: "normal"`, a title, an x-axis label, a mean, and a positive standard deviation. The visible curve spans four standard deviations on either side of the mean. Optional shading uses x-axis units. Supply both bounds for an interval, only `from` for a right tail, or only `to` for a left tail.

```json
{"type":"normal","title":"Distribution of scores","xLabel":"Score","mean":100,"standardDeviation":15,"shade":{"from":85,"to":115}}
```

## Answer explanations

Explanations are optional Markdown strings with the same math support as prompts. For `choice`, add `"explanation"` to any object in `options`. For `select`, supply an `"optionExplanations"` object mapping exact option strings to their explanations. For `text`, add a question-level `"explanation"` describing the solution. See the [Life Sciences example](examples/life-sciences.json).

Session setup controls explanations by the learner's score. Full-credit explanations default off. Explanations for partial credit, zero credit, and “I don't know” default on. When enabled, feedback explains the selected choices and full-credit answers that have notes, or shows the worked solution for a text question. Deferred feedback keeps explanations in the session report.

## License

Copyright © 2026 Athan Clark. Studly is distributed under the [GNU General Public License, version 3 only](LICENSE), without warranty. Third-party dependencies retain their respective licenses.

## Share a standalone offline copy

Run `npm run build:offline` and share **dist-offline/studly.html**. Open that file directly in a browser with JavaScript and IndexedDB enabled. Scripts, styles, the icon, and downloadable example pools are embedded. The first launch works without internet or a local server. The source-code and license links point to GitHub.

The file starts a separate local library. To share a personal pool, export its JSON from the hosted app and import it into the offline copy. Browser storage belongs to the browser and may depend on the file’s location, so export important pools before moving the file or clearing site data. The regular `npm run build` command still produces the Pages PWA in `dist/`.

Open **Settings → Pool appearance** to preview and save an icon, background pattern, and color theme. The cover appears in the library and on the starred pool’s card. Exported pool JSON includes its appearance. Importing as a new pool restores it; appending or replacing questions keeps the destination pool’s appearance.

**Question selection** in session setup is saved per pool and also applies to tag-filtered practice. Choose purely random, unseen questions only, review missed questions, or prioritize weaker fields. Unseen means no submitted attempt in that pool. Review can include misses on the latest attempt or on any attempt. Both count partial credit and “I don’t know” as misses. Session sizes use the eligible count and each session draws without replacement.
