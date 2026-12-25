# Contributing

Use a current Node.js 22 or 24 release. Run `npm ci --ignore-scripts`, `npm run check`, `npm audit --omit=dev` and `npm pack --dry-run --ignore-scripts`. If a schema changes, regenerate it with `npm run schemas` and describe compatibility with previously signed events.

Use synthetic examples and temporary stores. Include both successful and denied paths. Identify changes to the trust model, data visibility, replay behavior, clock handling and access after revocation. Document any real-world checks that you could not perform. Never submit real personal profiles, production records, keys, local paths or customer data.
