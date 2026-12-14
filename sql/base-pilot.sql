CREATE SCHEMA IF NOT EXISTS mint_base_pilot;
REVOKE ALL ON SCHEMA mint_base_pilot FROM PUBLIC;

CREATE TABLE IF NOT EXISTS mint_base_pilot.state (
  id smallint PRIMARY KEY CHECK (id=1),
  cursor_block bigint,
  safe_tip bigint NOT NULL,
  last_success timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS mint_base_pilot.observations (
  tx_hash text NOT NULL CHECK (tx_hash ~ '^0x[0-9a-f]{64}$'),
  log_index bigint NOT NULL CHECK (log_index >= 0),
  contract text NOT NULL CHECK (contract ~ '^0x[0-9a-f]{40}$'),
  block_number bigint NOT NULL,
  standard text NOT NULL CHECK (standard IN ('erc721','erc1155')),
  indexed_at timestamptz NOT NULL,
  PRIMARY KEY(tx_hash,log_index)
);
CREATE INDEX IF NOT EXISTS base_obs_indexed_at ON mint_base_pilot.observations (indexed_at);
