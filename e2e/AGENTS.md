# Browser coverage

- Use the existing Playwright suites and local QA fixtures. Keep production accounts, credentials, and delivery endpoints out of tests.
- Run the normal suite with `npm run test:e2e` and use the relevant root Playwright config for specialized coverage.
- Save booking screenshots through Playwright’s per-test output path.
