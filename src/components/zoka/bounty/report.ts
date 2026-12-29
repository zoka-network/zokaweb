// What the Season 2 report form does with what you type: checks it, writes
// it as text with one `== Section ==` per field and encrypts it in the
// browser with the season's OpenPGP key. The payout address is encrypted
// on its own. Only the encrypted text, and the metadata the account page
// shows, ever leave the page.

import projectKey from "./zokanetwork-proton.asc?raw";
import seasonKey from "./season2-key.asc?raw";
import { SEASON2_HEADER, TAG_PATTERN, components, isMainnetAddress, severities } from "@/lib/bounty-meta";

/** projectKey is Proton's key for the mailbox; seasonKey seals Season 2 reports. */
export { projectKey, seasonKey };

export interface Report {
  title: string;
  component: string;
  severity: string;
  tag: string;
  rootCauseAt: string;
  rootCause: string;
  description: string;
  reproduction: string;
  output: string;
  ran: "" | "yes" | "no";
  impact: string;
  payout: string;
  credit: "name" | "anonymous";
  creditName: string;
  rules: boolean;
  noDisclosure: boolean;
}

export const emptyReport: Report = {
  title: "",
  component: "",
  severity: "",
  tag: "",
  rootCauseAt: "",
  rootCause: "",
  description: "",
  reproduction: "",
  output: "",
  ran: "",
  impact: "",
  payout: "",
  credit: "name",
  creditName: "",
  rules: false,
  noDisclosure: false,
};

/** A mainnet address (ZQ, then 61 Base58 characters), or nothing. */
export function validPayout(address: string): boolean {
  const value = address.trim();
  return value === "" || isMainnetAddress(value);
}

export type Errors = Partial<Record<keyof Report, string>>;

export const PAYOUT_ERROR = "A mainnet address starts with ZQ and has 63 characters.";

export function validate(report: Report): Errors {
  const errors: Errors = {};
  if (report.title.trim().length < 5) errors.title = "Give the issue a short title.";
  if (!components.includes(report.component as (typeof components)[number])) errors.component = "Choose the part it affects.";
  if (!severities.includes(report.severity as (typeof severities)[number])) errors.severity = "Choose a severity, or Not sure.";
  if (!TAG_PATTERN.test(report.tag.trim())) errors.tag = "Write the tag or commit you tested: letters, digits, dots, dashes, underscores or slashes.";
  if (!/^\S+:\d+/.test(report.rootCauseAt.trim())) errors.rootCauseAt = "Write the file and line of the root cause, like src/quantic/ledger.rs:412.";
  if (report.rootCause.trim().length < 10) errors.rootCause = "Say the root cause in one sentence.";
  if (report.reproduction.trim().length < 10) errors.reproduction = "Paste the test, the short program or the exact commands.";
  if (report.output.trim().length < 3) errors.output = "Paste the output the reproduction gave you.";
  if (report.ran === "") errors.ran = "Say whether you ran the reproduction.";
  if (!validPayout(report.payout)) errors.payout = PAYOUT_ERROR;
  if (report.credit === "name" && report.creditName.trim() === "") errors.creditName = "Write the name to credit, or choose anonymous.";
  if (!report.rules) errors.rules = "Required.";
  if (!report.noDisclosure) errors.noDisclosure = "Required.";
  return errors;
}

/** A line of the text that looks like a section header gets a space in front, so it stays inside its section. */
const body = (text: string) => text.trim().replace(/\r\n/g, "\n").replace(/^(== .+ ==)$/gm, " $1");
const section = (name: string, text: string) => [`== ${name} ==`, body(text), ""];

/** The report as plain text, before encryption. Section names: reportSections in bounty-meta. */
export function reportText(report: Report, sentAt: Date, login: string): string {
  return [
    SEASON2_HEADER,
    "",
    ...section("Title", report.title),
    ...section("Component", report.component),
    ...section("Claimed severity", report.severity),
    ...section("Tested tag or commit", report.tag),
    ...section("I ran this reproduction", report.ran),
    ...section("Root cause at", report.rootCauseAt),
    ...section("Root cause", report.rootCause),
    ...section("What is wrong", report.description),
    ...section("Reproduction", report.reproduction),
    ...section("Output", report.output),
    ...section("Impact", report.impact),
    ...section("Credit", report.credit === "anonymous" ? "anonymous" : report.creditName),
    ...section("GitHub account", login),
    ...section("Sent", `zoka.network/#bounty on ${sentAt.toISOString()}`),
  ].join("\n");
}

/** Encrypts text to `armoredKey`, the season's key unless a test passes another. */
export async function encryptText(text: string, armoredKey: string = seasonKey): Promise<string> {
  const openpgp = await import("openpgp");
  const encryptionKeys = await openpgp.readKey({ armoredKey });
  // Binary literal data: the text arrives exactly as written, line ends included.
  const message = await openpgp.createMessage({ binary: new TextEncoder().encode(text) });
  return (await openpgp.encrypt({ message, encryptionKeys, format: "armored" })) as string;
}

/** Groups a fingerprint in blocks of four, as OpenPGP tools print it. */
export function formatFingerprint(hex: string): string {
  const blocks = hex.toUpperCase().match(/.{4}/g) ?? [];
  return `${blocks.slice(0, 5).join(" ")}  ${blocks.slice(5).join(" ")}`;
}
