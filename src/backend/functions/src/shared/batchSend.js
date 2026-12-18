// Sends in small batches without retrying an uncertain provider outcome.

const BATCH_SIZE = 10;
const BATCH_PAUSE_MS = 250;

const realSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function sendOnce(send, recipient) {
  try {
    await send(recipient);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || String(err) };
  }
}

async function sendInBatches(recipients, { send, onProgress = async () => {}, onFailure = async () => {}, sleep = realSleep, batchSize = BATCH_SIZE } = {}) {
  let sent = 0;
  let failed = 0;
  for (let i = 0; i < recipients.length; i += batchSize) {
    const batch = recipients.slice(i, i + batchSize);
    const results = await Promise.all(batch.map((r) => sendOnce(send, r)));
    for (const [j, result] of results.entries()) {
      if (result.ok) sent++;
      else {
        failed++;
        await onFailure(batch[j], result.error);
      }
    }
    await onProgress({ sent, failed, total: recipients.length });
    if (i + batchSize < recipients.length) await sleep(BATCH_PAUSE_MS);
  }
  return { sent, failed, total: recipients.length };
}

export { sendInBatches };
