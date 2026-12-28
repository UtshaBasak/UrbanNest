import nodemailer from 'nodemailer';

// Sends email from a Gmail account, one of two ways:
// - Gmail's web API over HTTPS, when the three GMAIL_ settings are present. Render's free plan blocks
//   the SMTP ports, so this is how a live site sends.
// - SMTP with an app password (SMTP_PASS) otherwise.
// Without either, UrbanNest works as before and simply sends nothing.

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
const TIMEOUT_MS = 15_000;

const settings = () => ({
  address: process.env.SMTP_USER,
  password: process.env.SMTP_PASS,
  clientId: process.env.GMAIL_CLIENT_ID,
  clientSecret: process.env.GMAIL_CLIENT_SECRET,
  refreshToken: process.env.GMAIL_REFRESH_TOKEN,
});
const usesGmailApi = ({ clientId, clientSecret, refreshToken }) =>
  Boolean(clientId && clientSecret && refreshToken);

export const isMailOn = () => {
  const all = settings();
  return Boolean(all.address && (usesGmailApi(all) || all.password));
};

// An access token lasts an hour and is used until shortly before that
let access = { token: null, until: 0 };

const getAccessToken = async ({ clientId, clientSecret, refreshToken }) => {
  if (access.token && access.until > Date.now() + 60_000) return access.token;
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const body = await response.json().catch(() => ({}));
  // "invalid_grant" means the refresh token was revoked or has run out
  if (!body.access_token) {
    throw new Error(`Gmail gave no access token: ${response.status} ${body.error || ''}`);
  }
  access = { token: body.access_token, until: Date.now() + (body.expires_in || 3600) * 1000 };
  return access.token;
};

const sendWithGmailApi = async (all, mail) => {
  // Only writes the message; nothing is sent by this transport
  const composer = nodemailer.createTransport({ streamTransport: true, buffer: true });
  const { message } = await composer.sendMail(mail);
  const response = await fetch(SEND_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${await getAccessToken(all)}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: message.toString('base64url') }),
  });
  if (!response.ok) {
    if (response.status === 401) access = { token: null, until: 0 };
    throw new Error(`Gmail did not take the message: ${response.status}`);
  }
};

const sendWithSmtp = (all, mail) =>
  nodemailer
    .createTransport({
      service: 'gmail',
      requireTLS: true,
      auth: { user: all.address, pass: all.password },
    })
    .sendMail(mail);

// An object, so a test can put its own `send` in place
export const mailer = {
  /** `mail` has to, subject, text and html. */
  send: async (mail) => {
    const all = settings();
    const complete = { from: { name: 'UrbanNest', address: all.address }, ...mail };
    await (usesGmailApi(all) ? sendWithGmailApi(all, complete) : sendWithSmtp(all, complete));
  },
};
