// What the report form does with what you type: checks it, writes it as the
// body of a mail and encrypts it in the browser with the project's OpenPGP
// key. Only the encrypted text ever leaves the page.

import projectKey from "./zokanetwork-proton.asc?raw";
import { components, severities } from "./program";

export { projectKey };

export interface Report {
  title: string;
  component: string;
  severity: string;
  description: string;
  steps: string;
  impact: string;
  version: string;
  contact: string;
  credit: "name" | "anonymous";
  creditName: string;
  payout: string;
  rules: boolean;
  noDisclosure: boolean;
}

export const emptyReport: Report = {
  title: "",
  component: "",
  severity: "",
  description: "",
  steps: "",
  impact: "",
  version: "",
  contact: "",
  credit: "name",
  creditName: "",
  payout: "",
  rules: false,
  noDisclosure: false,
};

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/** A mainnet address: ZQ, then 61 Base58 characters (63 in all). Empty is fine. */
export function validPayout(address: string): boolean {
  const value = address.trim();
  if (value === "") return true;
  return value.length === 63 && value.startsWith("ZQ") && [...value].every((c) => BASE58.includes(c));
}

export type Errors = Partial<Record<keyof Report, string>>;

export function validate(report: Report): Errors {
  const errors: Errors = {};
  if (report.title.trim().length < 5) errors.title = "Give the issue a short title.";
  if (!components.includes(report.component as (typeof components)[number])) errors.component = "Choose the part it affects.";
  if (!severities.includes(report.severity as (typeof severities)[number])) errors.severity = "Choose a severity, or Not sure.";
  if (report.description.trim().length < 20) errors.description = "Describe the issue in a few sentences.";
  if (!validPayout(report.payout)) errors.payout = "A mainnet address starts with ZQ and has 63 characters.";
  if (report.credit === "name" && report.creditName.trim() === "") errors.creditName = "Write the name to credit, or choose anonymous.";
  if (!report.rules) errors.rules = "Required.";
  if (!report.noDisclosure) errors.noDisclosure = "Required.";
  return errors;
}

const section = (title: string, text: string) => (text.trim() ? [`== ${title} ==`, text.trim(), ""] : []);

/** The report as plain text: the body of the mail, before encryption. */
export function reportText(report: Report, sentAt: Date): string {
  return [
    "Zoka bug bounty report",
    "",
    `Title: ${report.title.trim()}`,
    `Component: ${report.component}`,
    `Estimated severity: ${report.severity}`,
    `Version or commit: ${report.version.trim() || "not given"}`,
    `Contact: ${report.contact.trim() || "none given"}`,
    `Credit: ${report.credit === "anonymous" ? "anonymous" : report.creditName.trim()}`,
    `Payout address: ${report.payout.trim() || "not given yet"}`,
    "The reporter followed the rules for testing and will not publish the issue before the fix.",
    `Sent from zoka.network/#bounty on ${sentAt.toISOString()}`,
    "",
    ...section("Description", report.description),
    ...section("Steps to reproduce", report.steps),
    ...section("Impact", report.impact),
  ].join("\n");
}

function base64Lines(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/.{1,76}/g, "$&\r\n");
}

/** The MIME entity that goes inside PGP/MIME, so the mail client shows it as text. */
export function innerMime(text: string): string {
  return [
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(text),
  ].join("\r\n");
}

/** Encrypts the report to `armoredKey` (the project's key unless a test passes another). */
export async function encryptReport(text: string, armoredKey: string = projectKey): Promise<string> {
  const openpgp = await import("openpgp");
  const encryptionKeys = await openpgp.readKey({ armoredKey });
  // Binary literal data, so the MIME entity keeps its CRLF line ends exactly.
  const message = await openpgp.createMessage({ binary: new TextEncoder().encode(innerMime(text)) });
  return (await openpgp.encrypt({ message, encryptionKeys, format: "armored" })) as string;
}

/** Groups a fingerprint in blocks of four, as OpenPGP tools print it. */
export function formatFingerprint(hex: string): string {
  const blocks = hex.toUpperCase().match(/.{4}/g) ?? [];
  return `${blocks.slice(0, 5).join(" ")}  ${blocks.slice(5).join(" ")}`;
}
