import React, { useState } from "react";
import { client, live, upload } from "./store";
import { categories, inputTime } from "./helpers";
export function Access({ db, enter, refresh }) {
  const [signup, S] = useState(false),
    [msg, M] = useState(""),
    [busy, B] = useState(false);
  async function account(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    B(true);
    try {
      const { data, error } = signup
        ? await client.auth.signUp({
            email: f.email,
            password: f.password,
            options: { data: { role: f.role, name: f.name } },
          })
        : await client.auth.signInWithPassword({
            email: f.email,
            password: f.password,
          });
      if (error) throw error;
      if (data.session) {
        await refresh();
        enter(data.user.id);
      } else M("Check your inbox to confirm your email, then sign in.");
    } catch (x) {
      M(x.message);
    } finally {
      B(false);
    }
  }
  return (
    <section>
      <h1>{live ? "Your FoodBridge account" : "Choose a demo account"}</h1>
      {live ? (
        <form className="card narrow" onSubmit={account}>
          <h2>{signup ? "Create an account" : "Sign in"}</h2>
          {signup && (
            <>
              <label>
                Organization name
                <input name="name" required />
              </label>
              <label>
                Role
                <select name="role">
                  <option value="donor">Food donor</option>
                  <option value="ngo">Collection organization</option>
                </select>
              </label>
            </>
          )}
          <label>
            Email
            <input name="email" type="email" required />
          </label>
          <label>
            Password
            <input name="password" type="password" minLength={8} required />
          </label>
          <button disabled={busy}>{signup ? "Sign up" : "Log in"}</button>
          <button
            type="button"
            className="secondary"
            onClick={() => S(!signup)}
          >
            {signup ? "Use an existing account" : "Create an account"}
          </button>
          <p role="status">{msg}</p>
        </form>
      ) : (
        <>
          <p>Fictional accounts share records across tabs in this browser.</p>
          <div className="grid">
            {db.users
              .filter((u) => u.active !== false)
              .map((u) => (
                <article className="card" key={u.id}>
                  <small>
                    {u.role.toUpperCase()} {u.approved ? " · VERIFIED" : ""}
                  </small>
                  <h3>{u.name}</h3>
                  <button onClick={() => enter(u.id)}>Enter dashboard →</button>
                </article>
              ))}
          </div>
        </>
      )}
    </section>
  );
}
export function DonationForm({ row = {}, user, save }) {
  const now = Date.now(),
    [err, E] = useState(""),
    [busy, B] = useState(false);
  const field = (label, n, type = "text", value = row[n] ?? "") => (
    <label>
      {label}
      <input
        name={n}
        defaultValue={value}
        type={type}
        required
        min={type === "number" ? 0.01 : undefined}
        step={type === "number" ? "any" : undefined}
      />
    </label>
  );
  const pick = (label, n, opts) => (
    <label>
      {label}
      <select name={n} defaultValue={row[n]}>
        {opts.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
  async function submit(e) {
    e.preventDefault();
    B(true);
    E("");
    const f = Object.fromEntries(new FormData(e.currentTarget));
    try {
      for (const k of ["prepared", "start", "end", "deadline"])
        f[k] = Date.parse(f[k] + ":00+05:30");
      f.qty = Number(f.qty);
      const photo = f.photo;
      delete f.photo;
      if (photo.size) f.photo = await upload(photo, user.id);
      else if (row.photo) f.photo = row.photo;
      await save(f);
    } catch (x) {
      E(x.message || "Unable to publish. Clear the optional photo or retry.");
    } finally {
      B(false);
    }
  }
  return (
    <form className="card" onSubmit={submit}>
      <h2>{row.id ? "Edit donation" : "List surplus food"}</h2>
      <div className="formgrid">
        {field("Food name", "name")}
        {pick("Category", "category", categories)}
        {pick("Diet", "diet", ["Vegetarian", "Non-vegetarian"])}
        {field("Quantity", "qty", "number")}
        {pick("Unit", "unit", ["servings", "kg"])}
        {[
          ["Prepared at", "prepared", -60],
          ["Pickup starts", "start", 0],
          ["Pickup ends", "end", 60],
          ["Consume by", "deadline", 120],
        ].map(([s, k, m]) => (
          <React.Fragment key={k}>
            {field(
              s + " (IST)",
              k,
              "datetime-local",
              inputTime(row[k] || now + m * 60000),
            )}
          </React.Fragment>
        ))}
        {field("Pickup address", "address")}
        {field("Meeting point", "meeting")}
        {field("Storage conditions", "storage")}
        {field("Allergens", "allergens", "text", row.allergens || "Unknown")}
        <label>
          Additional instructions
          <textarea name="notes" defaultValue={row.notes} />
        </label>
        <label>
          Optional food photo · up to 1 MB
          <input
            name="photo"
            type="file"
            accept="image/png,image/webp,image/jpeg"
          />
        </label>
      </div>
      <p role="alert">{err}</p>
      <button disabled={busy}>{busy ? "Saving…" : "Publish donation"}</button>
    </form>
  );
}
