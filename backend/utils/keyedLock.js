const tails = new Map();

/**
 * Run tasks that share a key one after another. Two approvals for the same home must not both pass
 * the "is it free?" check before either is saved. The lock lives in this process, which is enough
 * for the single instance UrbanNest runs as.
 */
export const withLock = async (key, task) => {
  const previous = tails.get(key) || Promise.resolve();
  const run = previous.then(task, task);
  const tail = run.catch(() => {});
  tails.set(key, tail);
  try {
    return await run;
  } finally {
    if (tails.get(key) === tail) tails.delete(key);
  }
};
