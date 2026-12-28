import jwt from 'jsonwebtoken';

// A note is a short-lived cookie that carries something between two requests of one browser, signed
// so that nobody can change it. Each kind has its own audience, which keeps it apart from the others
// and from the sign-in cookie: { cookie, audience, seconds, path }.

const cookieOptions = ({ path }) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  // Not strict: some are read when the browser comes back from another site
  sameSite: 'lax',
  path,
});

export const leaveNote = (res, kind, content) => {
  const note = jwt.sign(content, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    audience: kind.audience,
    expiresIn: kind.seconds,
  });
  res.cookie(kind.cookie, note, { ...cookieOptions(kind), maxAge: kind.seconds * 1000 });
};

export const readNote = (req, { cookie, audience }) => {
  try {
    return jwt.verify(req.cookies[cookie], process.env.JWT_SECRET, {
      algorithms: ['HS256'],
      audience,
    });
  } catch {
    return null;
  }
};

export const removeNote = (res, kind) => res.clearCookie(kind.cookie, cookieOptions(kind));
