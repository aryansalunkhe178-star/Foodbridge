import assert from "node:assert/strict";
import { seed, transition, status, impact, validate } from "./model.mjs";
const now = Date.now(),
  db = seed(now),
  base = impact(db, "servings");
let d = { ...db.donations[0], id: "test", name: "Veg pulao", qty: 30 };
db.donations.push(d);
validate(d);
assert.throws(() => transition(db, d.id, "n3", "claim"));
transition(db, d.id, "n1", "claim");
assert.throws(() => transition(db, d.id, "n2", "claim"));
transition(db, d.id, "n1", "release");
assert.equal(d.status, "Available");
transition(db, d.id, "n1", "claim");
transition(db, d.id, "n1", "collect", 28);
const collected = d.collected;
transition(db, d.id, "n1", "collect", 99);
assert.equal(d.actual, 28);
assert.equal(d.collected, collected);
transition(db, d.id, "n1", "distribute");
assert.equal(impact(db, "servings"), base + 28);
assert.equal(status(db.donations[4]), "Expired");
assert.throws(() => transition(db, db.donations[4].id, "n1", "claim"));
console.log(
  "PASS: validation, unverified rejection, duplicate claim, release, collection idempotency, distribution impact, expiry",
);
