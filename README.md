# Free Mint Scanner

This read-only scanner lists public OpenSea drop calendar stages with an explicitly zero mint price. It is not a secondary-listing scanner and does not infer free mints from historical transactions. Live stages and scheduled stages are labelled separately. The calendar and each scan are bounded; neither guarantees support for all chains, availability, wallet eligibility or a zero transaction total.

## Run locally or in a Vercel Preview

1. Install dependencies with `npm install`.
2. Set `OPENSEA_API_KEY` in the local server environment or the Vercel Preview environment. Do not expose it as a public variable. Missing key shows a configuration message; upstream failure shows an error rather than synthetic deals.
3. Run `npm run dev` and test the page. Use the drop link to inspect the project and wallet cost on OpenSea. The scanner does not connect wallets, build approvals or submit transactions.

Uses the [OpenSea Drops API](https://docs.opensea.io/reference/get_drops), with up to two pages each of featured and upcoming results. Chain filters are passed to OpenSea. Confirm the price, contract, network, supply and fees on OpenSea before personally minting.

## Tests

`node --test tests/drops.test.mjs`

## Base on-chain activity pilot (opt-in)

The OpenSea calendar remains independent. The separate Base page only shows observed ERC-721/1155 mint logs. No claim about price, eligibility or mintability is derived from logs. It links to BaseScan for inspection, never directly to a contract transaction.

- Use a dedicated pilot Postgres database. Apply `sql/base-pilot.sql` once as its owner. Grant the website role schema USAGE and SELECT on the two tables only; grant the worker role schema USAGE and SELECT, INSERT, UPDATE, DELETE on those tables. Do not reuse the owner credentials for either service.
- Worker only: `BASE_PILOT_RPC_HTTPS` and `BASE_PILOT_WRITE_DB_URL`. Web preview only: `BASE_PILOT_READ_DB_URL`. Outside loopback, connections require verified TLS. Supply URLs as server-side secrets.
- Worker: `node workers/base-pilot.mjs --once` for one poll, or omit `--once` for an isolated always-on process. Use the provided Dockerfile with a supervised restart policy only after the pilot review. A separate worker host is not required for this smoke test.
- The worker validates Base mainnet chain ID, waits 20 blocks behind head, and scans four blocks at a time. It retries a failed batch without moving the cursor. This small pilot is not a full historical index or proof against deeper reorganizations.
- Web: `/base-activity` and `/api/health` expose the pilot. Leaving its read URL unset shows Disabled and has no effect on the OpenSea reader.
- Use an isolated database for tests, never production. The included tests do not truncate or reset a configured database.

- Optional worker watchlist: `BASE_PILOT_WATCHLIST` accepts up to ten Base contract addresses, comma separated. Some public RPCs require an address filter. Without a watchlist the provider must permit network-wide log queries. Watchlist changes only affect newly scanned blocks; use a fresh pilot database for a clean backfill. Test a small watchlist on public endpoints before considering paid coverage.
