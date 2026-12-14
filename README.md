# Free Mint Scanner

This read-only scanner lists public OpenSea drop calendar stages with an explicitly zero mint price. It is not a secondary-listing scanner and does not infer free mints from historical transactions. Live stages and scheduled stages are labelled separately. The calendar and each scan are bounded; neither guarantees support for all chains, availability, wallet eligibility or a zero transaction total.

## Run locally or in a Vercel Preview

1. Install dependencies with `npm install`.
2. Set `OPENSEA_API_KEY` in the local server environment or the Vercel Preview environment. Do not expose it as a public variable. Missing key shows a configuration message; upstream failure shows an error rather than synthetic deals.
3. Run `npm run dev` and test the page. Use the drop link to inspect the project and wallet cost on OpenSea. The scanner does not connect wallets, build approvals or submit transactions.

Uses the [OpenSea Drops API](https://docs.opensea.io/reference/get_drops), with up to two pages each of featured and upcoming results. Chain filters are passed to OpenSea. Confirm the price, contract, network, supply and fees on OpenSea before personally minting.

## Tests

`node --test tests/drops.test.mjs`
