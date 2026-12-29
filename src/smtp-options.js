// Nodemailer settings from the SMTP account set in the hosting panel
// (Hostinger email: smtp.hostinger.com, port 465). Kept apart from
// src/server/mailer.js so the rules can be tested without a server.
// Host, port and login are passed one by one, never as a connection URL or a
// service name: a URL could choose another transport or weaken these options
// (the nodemailer advisories hPanel listed in December 2026).

// A test mail server on this same machine.
const loopback = (host) =>
  /^(127(\.\d{1,3}){3}|::1|\[::1\]|localhost)$/i.test(host);

export function smtpOptions(env = process.env) {
  const read = (name) => env[name]?.trim() || "";
  const host = read("SMTP_HOST");
  const port = Number(read("SMTP_PORT") || 465);
  const secure = read("SMTP_SECURE")
    ? read("SMTP_SECURE") === "true"
    : port === 465;
  return {
    host,
    port,
    secure,
    // Without TLS from the first byte (port 587), the server must still
    // switch to TLS before the password is sent, or the email is not sent at
    // all. Someone on the network could otherwise strip STARTTLS and read
    // the password. A test server on this machine is left as it is.
    requireTLS: !secure && !loopback(host),
    auth: { user: read("SMTP_USER"), pass: env.SMTP_PASS },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
  };
}
