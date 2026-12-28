// Addresses, long codes and whatever follows a ? or # may say who somebody is, or open something
const scrubWord = (word) => {
  if (word.includes('@')) return '[address]';
  const place = /:\d+(?::\d+)?\)?$/.exec(word)?.[0] || '';
  const [address] = word.split(/[?#]/);
  return (address === word ? word : address + place).replace(/[\w-]{32,}/g, '[code]');
};
const scrub = (value, length) =>
  String(value ?? '')
    .slice(0, 4 * length)
    .split(/(\s)/)
    .map(scrubWord)
    .join('')
    .slice(0, length);

// POST /api/client-errors (public): something broke in a browser. It goes to the log, and nowhere
// else.
export const logClientError = (req, res) => {
  const { message, stack, page } = req.body;
  req.log?.warn(
    {
      clientError: {
        message: scrub(message, 300),
        stack: scrub(stack, 2000),
        page: scrub(page, 200),
        browser: scrub(req.get('user-agent'), 200),
      },
    },
    'Something broke in a browser'
  );
  res.status(204).end();
};
