import { isMailOn, mailer } from '../config/mailer.js';
import { siteUrl } from '../config/env.js';
import logger from '../config/logger.js';
import { translate } from '../i18n/index.js';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (letter) => ENTITIES[letter]);

const FONT = "font-family:'Segoe UI',Roboto,'Noto Sans Bengali',Arial,sans-serif";

const writeHtml = ({ language, title, paragraphs, button, url, footer }) => `<!doctype html>
<html lang="${language}">
<body style="margin:0;padding:24px;background:#f8f6f0;color:#14242b;${FONT}">
<div style="max-width:520px;margin:0 auto;padding:28px;background:#fff;border:1px solid #e3dfd4;border-radius:16px">
<p style="margin:0 0 20px;font-size:18px;font-weight:700;color:#0b7285">UrbanNest</p>
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3">${escapeHtml(title)}</h1>
${paragraphs.map((text) => `<p style="margin:0 0 14px;line-height:1.6">${escapeHtml(text)}</p>`).join('\n')}
<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#0b7285;color:#fff;font-weight:600;text-decoration:none">${escapeHtml(button)}</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#5b6b72">${escapeHtml(footer)}</p>
</div>
</body>
</html>`;

/** One email, in the reader's language. `path` is an address on the site. */
const send = ({ to, language, title, paragraphs, button, path, footer }) => {
  const say = (text) => translate(language, text);
  const content = {
    language,
    title,
    paragraphs,
    button: say(button),
    url: `${siteUrl()}${path}`,
    footer: say(footer),
  };
  const text = [title, ...paragraphs, `${content.button}: ${content.url}`, content.footer];
  return mailer.send({
    to,
    subject: title,
    text: text.join('\n\n'),
    html: writeHtml(content),
  });
};

/** A message that cannot be sent is logged and nothing else fails, so nobody has to wait for it. */
export const sendEmail = (mail) =>
  isMailOn()
    ? send(mail).catch((err) => logger.error({ err }, 'Could not send an email'))
    : undefined;

/** For an email the person is waiting for: it fails when the message cannot be sent. */
export const sendEmailNow = async (mail) => {
  try {
    await send(mail);
  } catch (err) {
    logger.error({ err }, 'Could not send an email');
    throw err;
  }
};
