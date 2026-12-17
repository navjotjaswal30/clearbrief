// Run locally once. Never run as a Vercel build step or in CI logs.
import { randomBytes, scryptSync } from "node:crypto";
if (process.env.CI || process.env.VERCEL)
  throw Error("Run on your private computer");
const password = randomBytes(24).toString("base64url");
const salt = randomBytes(16).toString("hex");
const manager = salt + ":" + scryptSync(password, salt, 64).toString("hex");
console.log("Save this login in your password manager.");
console.log("Username: manager\nPassword: " + password);
console.log("Paste only the following JSON into the Vercel USERS variable.");
console.log(JSON.stringify({ manager }));
