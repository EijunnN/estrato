import type { Messages } from "../../../t";
import type { files as es } from "../../es/server/files";

export const files: Messages<typeof es> = {
  notASave: "does not contain a save",
  badVersion: "unsupported save version ({version})",
  damaged: "damaged data in «{key}»",
  tooBig: "The file is too large to be a save.",
  badJson: "The file is not valid JSON.",
  invalidSave: "Not a valid Estrato save: {problem}.",
  noRoom: "The save does not say which room it belongs to.",
  badReport: "Invalid report.",
  pickKind: "Pick a report type.",
  tooShort: "Write at least {min} characters.",
  tooLong: "At most {max} characters.",
  reportsDown: "Reports are not available right now.",
  reportBig: "The report is too long.",
  tooMany: "You have sent many reports in a row; try again in a few minutes.",
};
