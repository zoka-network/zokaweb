// The notice the Worker mails to the project's mailbox for each Season 2
// report: only what the server knows anyway (number, account, component,
// claimed severity, tag, hash, size). The report itself stays in D1,
// encrypted; workers/bounty/tools/exportar.mjs downloads it.

export interface Notice {
  from: string;
  to: string;
  id: string;
  login: string;
  githubId: number;
  component: string;
  severity: string;
  tag: string;
  ran: boolean;
  sha256: string;
  size: number;
  /** Whether the report brought the account's payout address. */
  payout: boolean;
  nowMs: number;
  messageId: string;
}

const crlf = (text: string) => text.replace(/\r?\n/g, "\r\n");

/** A header value in RFC 2047 encoded words when it is not plain ASCII, folded to fit. */
export function encodeHeader(value: string): string {
  if (/^[\x20-\x7e]*$/.test(value)) return value;
  const words: string[] = [];
  let chunk: number[] = [];
  const flush = () => {
    if (chunk.length === 0) return;
    words.push(`=?UTF-8?B?${btoa(String.fromCharCode(...chunk))}?=`);
    chunk = [];
  };
  for (const character of value) {
    const bytes = [...new TextEncoder().encode(character)];
    // 45 bytes are 60 Base64 characters: each word stays under 75.
    if (chunk.length + bytes.length > 45) flush();
    chunk.push(...bytes);
  }
  flush();
  return words.join("\r\n ");
}

export function noticeMail(notice: Notice): string {
  const domain = notice.from.split("@")[1] ?? "zoka.network";
  const lines = [
    `From: Zoka bug bounty <${notice.from}>`,
    `To: <${notice.to}>`,
    `Subject: ${encodeHeader(`[Zoka] Season 2 report ${notice.id} — ${notice.component}, ${notice.severity}`)}`,
    `Date: ${new Date(notice.nowMs).toUTCString()}`,
    `Message-ID: <${notice.messageId}@${domain}>`,
    `X-Zoka-Report: ${notice.id}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: 7bit",
    "",
    `Report:            ${notice.id}`,
    `Received:          ${new Date(notice.nowMs).toISOString()}`,
    `GitHub account:    ${notice.login} (id ${notice.githubId})`,
    `Component:         ${notice.component}`,
    `Claimed severity:  ${notice.severity}`,
    `Tested tag:        ${notice.tag}`,
    `Ran it:            ${notice.ran ? "yes" : "no"}`,
    `SHA-256:           ${notice.sha256}`,
    `Size:              ${notice.size} bytes`,
    `Payout address:    ${notice.payout ? "given with this report" : "not with this report"}`,
    "",
    "The report is stored encrypted to the Season 2 key. Download it with",
    "workers/bounty/tools/exportar.mjs and open it with descifrar.mjs.",
    "",
  ];
  return crlf(lines.join("\n"));
}
