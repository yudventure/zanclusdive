import test from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import nodemailer from "nodemailer";
import { smtpOptions } from "../src/smtp-options.js";

const account = { SMTP_USER: "web@zanclus.test", SMTP_PASS: "rahasia" };

test("port 465 is TLS from the start", () => {
  const o = smtpOptions({ ...account, SMTP_HOST: "smtp.hostinger.com" });
  assert.equal(o.port, 465);
  assert.equal(o.secure, true);
  assert.equal(o.requireTLS, false);
  assert.deepEqual(o.auth, { user: "web@zanclus.test", pass: "rahasia" });
});

test("port 587 must switch to TLS before the password is sent", () => {
  const o = smtpOptions({
    ...account,
    SMTP_HOST: "smtp.hostinger.com",
    SMTP_PORT: "587",
  });
  assert.equal(o.secure, false);
  assert.equal(o.requireTLS, true);
  const forced = smtpOptions({
    ...account,
    SMTP_HOST: "smtp.hostinger.com",
    SMTP_PORT: "587",
    SMTP_SECURE: "false",
  });
  assert.equal(forced.requireTLS, true);
});

test("a test server on this machine may stay without TLS", () => {
  for (const host of ["127.0.0.1", "localhost", "::1"]) {
    const o = smtpOptions({
      ...account,
      SMTP_HOST: host,
      SMTP_PORT: "3525",
      SMTP_SECURE: "false",
    });
    assert.equal(o.requireTLS, false, host);
  }
  const lookalike = smtpOptions({
    ...account,
    SMTP_HOST: "127.0.0.1.example.com",
    SMTP_PORT: "587",
  });
  assert.equal(lookalike.requireTLS, true);
});

test("the options are passed one by one, never as a connection URL", () => {
  const o = smtpOptions({
    ...account,
    SMTP_HOST: "smtp.hostinger.com",
    SMTP_PORT: "587",
  });
  assert.equal("url" in o, false);
  assert.equal("service" in o, false);
});

// A server that offers no STARTTLS: with requireTLS the login never starts.
test("no password goes to a server that will not start TLS", async () => {
  const seen = [];
  const sockets = new Set();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.write("220 test ESMTP\r\n");
    socket.on("data", (chunk) => {
      for (const line of String(chunk).split("\r\n").filter(Boolean)) {
        seen.push(line);
        if (/^EHLO/i.test(line)) socket.write("250-test\r\n250 AUTH PLAIN\r\n");
        else if (/^STARTTLS/i.test(line))
          socket.write("454 TLS not available\r\n");
        else socket.write("250 OK\r\n");
      }
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  const transport = nodemailer.createTransport({
    ...smtpOptions({
      ...account,
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: String(port),
    }),
    requireTLS: true,
    connectionTimeout: 3000,
    greetingTimeout: 3000,
    socketTimeout: 3000,
  });
  try {
    await assert.rejects(
      transport.sendMail({
        from: "web@zanclus.test",
        to: "tamu@example.com",
        subject: "x",
        text: "x",
      }),
    );
  } finally {
    transport.close();
    for (const s of sockets) s.destroy();
    await new Promise((r) => server.close(r));
  }
  assert.ok(seen.some((l) => /^STARTTLS/i.test(l)));
  assert.equal(
    seen.some((l) => /^AUTH/i.test(l)),
    false,
  );
});
