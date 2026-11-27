import { createClient } from "@supabase/supabase-js";
import { seed, validate, transition, status } from "./model.mjs";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const client = url && key ? createClient(url, key) : null;
export const live = Boolean(client) && sessionStorage.fbMode !== "demo";
const records = "foodbridge.records.v2";
export function demo() {
  if (!localStorage.getItem(records))
    localStorage.setItem(records, JSON.stringify(seed()));
  return JSON.parse(localStorage.getItem(records));
}
export async function snapshot() {
  if (!live) return demo();
  if (!(await client.auth.getSession()).data.session) {
    const { data, error } = await client.rpc("fb_impact");
    if (error) throw error;
    return { users: [], donations: [], reports: [], totals: data };
  }
  const { data, error } = await client.rpc("fb_snapshot");
  if (error) throw error;
  return data;
}
export function reset() {
  localStorage.setItem(records, JSON.stringify(seed()));
  sessionStorage.removeItem("fbUser");
}
export async function change(op, target, payload = {}, user) {
  if (["publish", "edit"].includes(op)) validate(payload);
  if (live) {
    const { data, error } = await client.rpc("fb_action", {
      op,
      target: target || null,
      payload,
    });
    if (error) throw error;
    return data;
  }
  return navigator.locks.request(records, () => {
    const db = demo(),
      u = db.users.find((x) => x.id === user);
    if (!u || u.active === false) throw Error("Choose an active account.");
    let id = target;
    const row = db.donations.find((d) => d.id === id);
    if (op === "publish" && u.role === "donor") {
      id = crypto.randomUUID();
      db.donations.unshift({
        ...payload,
        id,
        donor: u.id,
        status: "Available",
      });
    } else if (
      op === "edit" &&
      row?.donor === u.id &&
      status(row) === "Available"
    )
      Object.assign(row, payload);
    else if (op === "report" && row && payload.reason?.trim())
      db.reports.push({
        id: crypto.randomUUID(),
        donation: id,
        reason: payload.reason,
        reporter: u.id,
      });
    else if (
      ["verify", "reject", "revoke", "toggle", "resolve"].includes(op) &&
      u.role === "admin"
    ) {
      const subject =
        op === "resolve"
          ? db.reports.find((r) => r.id === id)
          : db.users.find((x) => x.id === id);
      if (op === "resolve") subject.resolved = true;
      else if (op === "toggle" && subject.role !== "admin")
        subject.active = subject.active === false;
      else {
        subject.approved = op === "verify";
        subject.decision = {
          verify: "Approved",
          reject: "Rejected",
          revoke: "Pending",
        }[op];
      }
      subject.review = { by: u.id, at: Date.now(), action: op };
    } else transition(db, id, u.id, op, payload.actual);
    localStorage.setItem(records, JSON.stringify(db));
    return id;
  });
}
export async function upload(file, id) {
  if (!file) return "";
  if (
    file.size > 1048576 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw Error(
      "Choose a JPG, PNG or WebP under 1 MB, or clear the photo to continue.",
    );
  if (!live)
    return new Promise((res, rej) => {
      const f = new FileReader();
      f.onload = () => res(f.result);
      f.onerror = rej;
      f.readAsDataURL(file);
    });
  const path = id + "/" + crypto.randomUUID();
  const { error } = await client.storage.from("food-photos").upload(path, file);
  if (error) throw error;
  return path;
}
