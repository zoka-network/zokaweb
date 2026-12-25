// The mail the Worker sends: PGP/MIME (RFC 3156), so Proton decrypts it in
// the project's mailbox like any encrypted mail. The subject and headers
// carry only the report number: title, component and severity are inside
// the encrypted part.

export interface Mail {
  from: string;
  to: string;
  id: string;
  armored: string;
  nowMs: number;
  messageId: string;
}

const crlf = (text: string) => text.replace(/\r?\n/g, "\r\n");

export function pgpMimeMessage(mail: Mail): string {
  const boundary = `zoka-bounty-${mail.messageId.replace(/[^A-Za-z0-9]/g, "").slice(0, 24)}`;
  const domain = mail.from.split("@")[1] ?? "zoka.network";
  const lines = [
    `From: Zoka bug bounty <${mail.from}>`,
    `To: <${mail.to}>`,
    `Subject: [Zoka] Bug bounty report ${mail.id}`,
    `Date: ${new Date(mail.nowMs).toUTCString()}`,
    `Message-ID: <${mail.messageId}@${domain}>`,
    `X-Zoka-Report: ${mail.id}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/encrypted; protocol="application/pgp-encrypted"; boundary="${boundary}"`,
    "",
    "This is an OpenPGP/MIME encrypted message (RFC 3156).",
    "",
    `--${boundary}`,
    "Content-Type: application/pgp-encrypted",
    "Content-Description: PGP/MIME version identification",
    "",
    "Version: 1",
    "",
    `--${boundary}`,
    'Content-Type: application/octet-stream; name="encrypted.asc"',
    "Content-Description: OpenPGP encrypted message",
    'Content-Disposition: inline; filename="encrypted.asc"',
    "",
    mail.armored.trim(),
    "",
    `--${boundary}--`,
    "",
  ];
  return crlf(lines.join("\n"));
}
