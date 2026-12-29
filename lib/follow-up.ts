import type { Application } from "./types";

export const MESSAGE_KINDS = [
  ["applied", "After applying"],
  ["thanks", "Thank you after an interview"],
  ["time", "Ask for time on an offer"],
] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number][0];

/** A short draft built only from what is on the application. Nothing is sent by the app. */
export function followUpMessage(kind: MessageKind, application: Application, name: string) {
  const { company, role, contact, appliedOn } = application;
  const when = appliedOn
    ? ` on ${new Date(`${appliedOn}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}`
    : "";
  const text = {
    applied: [
      `Following up: ${role} application`,
      `I applied for the ${role} role at ${company}${when} and wanted to ask whether there is any news. I am still very interested and happy to send anything else that would help.`,
    ],
    thanks: [
      `Thank you: ${role} interview`,
      `Thank you for taking the time to talk with me about the ${role} role. I enjoyed hearing about the work at ${company}, and I am glad to answer any further questions.`,
    ],
    time: [
      `${role} offer: a little more time`,
      `Thank you for the offer of the ${role} role at ${company}. I would like to give it proper thought. Would it be possible to have a few more days before I answer?`,
    ],
  }[kind];
  return { subject: text[0]!, body: `Hello${contact ? ` ${contact}` : ""},\n\n${text[1]}\n\nKind regards,\n${name}` };
}
