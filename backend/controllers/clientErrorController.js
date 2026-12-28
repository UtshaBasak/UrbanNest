// Addresses, long codes and whatever follows a ? or # may say who somebody is, or open something
const scrub = (value, length) =>
  String(value ?? '')
    .replace(/[^\s@]+@[^\s@]+/g, '[address]')
    .replace(/[?#][^\s):]*/g, '')
    .replace(/[\w-]{32,}/g, '[code]')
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
