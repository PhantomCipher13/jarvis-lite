# Contributing

Use Node.js 24.12 or newer in the 24.x line. Run `npm ci`, then `npm run typecheck`, `npm test`, `npm run evaluate` and `npm run test:runtime`. Use `npm run db:local` to apply migrations to Wrangler's local database.

Keep changes focused on the Telegram, decision, research or memory workflows in the README. Add a regression test when a change affects privacy, owner isolation, retries, stored data or an external request format. Introduce schema changes in a new numbered SQL migration and exercise upgrades on a local database.

Use synthetic IDs, text, keys and outbound responses in tests. Before sharing a change, inspect staged files for local secrets, bot messages, D1 files and build output. Describe the user-visible change, the checks you ran, any migration and the external account requirements in your pull request.

To report a security issue, contact the maintainer privately before sharing details publicly. Omit real credentials and personal data from reports.

Before your first commit, copy your own private noreply address from [GitHub email settings](https://github.com/settings/emails) and set it for this checkout with `git config --local user.email` followed by the address. Review the staged diff and open a pull request against the current default branch.
