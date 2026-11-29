# EOL fixtures

Minimal slices of the real endoflife.date API responses, frozen on **2026-11-29** so the
contract tests are deterministic. Values mirror `https://endoflife.date/api/<product>.json`
on that date (subset of cycles). Regenerate with:

```sh
curl -s https://endoflife.date/api/nodejs.json > nodejs.json   # then trim to the cycles used by repo-ejemplo + 2 alive ones
```

Do not edit dates by hand to make a test pass; tests encode the expectations for `today = 2026-11-29`.
