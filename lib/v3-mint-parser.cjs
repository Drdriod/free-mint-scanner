"use strict";

// keccak256 of the event signatures. Verified in test/unit/parse.test.js.
const TOPIC_TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"; // Transfer(address,address,uint256)
const TOPIC_TRANSFER_SINGLE = "0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62"; // ERC-1155 TransferSingle
const TOPIC_TRANSFER_BATCH = "0x4a39dc06d4c0dbc64b70af90fd698a233a518aa5d07e595d983b8c0526c8f7fb"; // ERC-1155 TransferBatch
const ZERO_TOPIC = "0x" + "0".repeat(64);

const MAX_QTY = 1_000_000;

// eth_subscribe / eth_getLogs filters. Mints are transfers FROM the zero address.
// ERC-721 Transfer and ERC-20 Transfer share a signature; only ERC-721 has 4 topics,
// which parseMintLog uses to drop ERC-20 mints.
const FILTER_721 = { topics: [TOPIC_TRANSFER, ZERO_TOPIC] };
const FILTER_1155 = { topics: [[TOPIC_TRANSFER_SINGLE, TOPIC_TRANSFER_BATCH], null, ZERO_TOPIC] };

function topicToAddress(topic) {
  return "0x" + String(topic).slice(26).toLowerCase();
}

// Returns the 32-byte word at `index`, or "" when the data is too short to contain it.
function word(data, index) {
  const start = 2 + index * 64;
  const w = data.slice(start, start + 64);
  return w.length === 64 ? w : "";
}

function toBig(hexNoPrefix) {
  return hexNoPrefix && hexNoPrefix.length ? BigInt("0x" + hexNoPrefix) : 0n;
}

function capQty(big) {
  if (big < 1n) return 1;
  return big > BigInt(MAX_QTY) ? MAX_QTY : Number(big);
}

/**
 * Returns { standard, contract, recipient, tokenId, quantity, txHash, logIndex, blockNumber }
 * for a mint log, or null if the log is not an NFT mint.
 */
function parseMintLog(log) {
  if (!log || log.removed === true) return null;
  const topics = log.topics;
  if (!Array.isArray(topics) || !log.address || !log.transactionHash) return null;

  const base = {
    contract: String(log.address).toLowerCase(),
    txHash: String(log.transactionHash).toLowerCase(),
    logIndex: log.logIndex != null ? Number(BigInt(log.logIndex)) : 0,
    blockNumber: log.blockNumber != null ? Number(BigInt(log.blockNumber)) : null,
  };

  const t0 = topics[0];

  if (t0 === TOPIC_TRANSFER) {
    if (topics.length !== 4) return null; // ERC-20 mint, not an NFT
    if (topics[1] !== ZERO_TOPIC || topics[2] === ZERO_TOPIC) return null;
    return {
      ...base,
      standard: "erc721",
      recipient: topicToAddress(topics[2]),
      tokenId: BigInt(topics[3]).toString(),
      quantity: 1,
    };
  }

  if (t0 === TOPIC_TRANSFER_SINGLE) {
    if (topics.length !== 4 || topics[2] !== ZERO_TOPIC || topics[3] === ZERO_TOPIC) return null;
    const data = String(log.data || "0x");
    if (data.length < 2 + 128) return null;
    return {
      ...base,
      standard: "erc1155",
      recipient: topicToAddress(topics[3]),
      tokenId: toBig(word(data, 0)).toString(),
      quantity: capQty(toBig(word(data, 1))),
    };
  }

  if (t0 === TOPIC_TRANSFER_BATCH) {
    if (topics.length !== 4 || topics[2] !== ZERO_TOPIC || topics[3] === ZERO_TOPIC) return null;
    const data = String(log.data || "0x");
    let quantity = 1;
    let tokenId = null;
    try {
      const idsOffsetWords = Number(toBig(word(data, 0)) / 32n);
      const n = Number(toBig(word(data, idsOffsetWords)));
      if (n > 0 && n < 100000) {
        quantity = Math.min(n, MAX_QTY);
        tokenId = toBig(word(data, idsOffsetWords + 1)).toString();
      }
    } catch {
      /* malformed batch data: keep defaults */
    }
    return { ...base, standard: "erc1155", recipient: topicToAddress(topics[3]), tokenId, quantity };
  }

  return null;
}

module.exports = {
  TOPIC_TRANSFER,
  TOPIC_TRANSFER_SINGLE,
  TOPIC_TRANSFER_BATCH,
  ZERO_TOPIC,
  FILTER_721,
  FILTER_1155,
  parseMintLog,
};
