import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Clock3,
  MapPin,
  Soup,
  Users,
  ClipboardCheck,
  Home,
  Layers,
  LogOut,
} from "lucide-react";
import { client, live, snapshot, change, reset } from "./store";
import { status, impact, seed } from "./model.mjs";
import { time } from "./helpers";
import { DonationForm, Access } from "./Forms";
import { Board } from "./Board";
import kitchen from "./assets/kitchen.webp";
import logo from "./assets/mark.webp";
const sampleBoard = seed();
const empty = { users: [], donations: [], reports: [] };
export function App() {
  const [db, D] = useState(empty),
    [page, P] = useState("home"),
    [id, I] = useState(live ? null : sessionStorage.fbUser),
    [selected, S] = useState(null),
    [edit, E] = useState(null),
    [msg, M] = useState(""),
    [busy, B] = useState(false),
    [loading, L] = useState(true),
    [photo, F] = useState("");
  const dialog = useRef(),
    u = db.users.find((x) => x.id === id && x.active !== false),
    d = db.donations.find((x) => x.id === selected),
    who = (x) => db.users.find((v) => v.id === x)?.name || "Unassigned";
  async function refresh() {
    const next = await snapshot();
    D(next);
    return next;
  }
  useEffect(() => {
    let mounted = true;
    async function update() {
      try {
        const next = await snapshot();
        if (mounted) {
          D(next);
          if (live) I((await client.auth.getSession()).data.session?.user.id);
        }
      } catch (e) {
        if (mounted) M(e.message);
      } finally {
        if (mounted) L(false);
      }
    }
    update();
    const interval = setInterval(update, live ? 5000 : 15000);
    window.addEventListener("storage", update);
    return () => {
      mounted = false;
      clearInterval(interval);
      window.removeEventListener("storage", update);
    };
  }, []);
  useEffect(() => {
    if (d && !dialog.current.open) dialog.current.showModal();
  }, [d]);
  useEffect(() => {
    let active = true;
    F("");
    if (d?.photo) {
      if (!live) F(d.photo);
      else
        client.storage
          .from("food-photos")
          .createSignedUrl(d.photo, 300)
          .then(({ data }) => {
            if (active) F(data?.signedUrl || "");
          });
    }
    return () => {
      active = false;
    };
  }, [d?.id, d?.photo]);
  function nav(p) {
    S(null);
    E(null);
    P(p);
    window.scrollTo(0, 0);
  }
  function enter(x) {
    I(x);
    if (!live) sessionStorage.fbUser = x;
    nav("dashboard");
  }
  async function act(op, target, payload = {}) {
    B(true);
    try {
      const saved = await change(op, target, payload, id);
      await refresh();
      M(
        {
          claim: "Pickup confirmed",
          collect: "Collection receipt saved",
          distribute: "Distribution recorded",
          report: "Concern sent for review",
        }[op] || "Changes saved",
      );
      return saved;
    } catch (e) {
      M(e.message);
      throw e;
    } finally {
      B(false);
    }
  }
  const run = (op, target, payload) => act(op, target, payload).catch(() => {});
  const confirmAction = (op, target) => {
    if (confirm("Confirm " + op + "?")) run(op, target);
  };
  const mine = db.donations.filter(
    (v) => u?.role === "admin" || v.donor === id || v.collector === id,
  );
  const localMode = () => {
    sessionStorage.fbMode = live ? "demo" : "live";
    location.reload();
  };
  function metrics(rows) {
    const data = { donations: rows };
    return (
      <div className="metrics">
        {[
          [impact(data, "servings"), "Servings collected"],
          [impact(data, "kg"), "Kilograms collected"],
          [rows.filter((v) => v.collected).length, "Completed handoffs"],
        ].map(([n, l]) => (
          <div key={l}>
            <b>{n}</b>
            <span>{l}</span>
          </div>
        ))}
      </div>
    );
  }
  const openForm = () => nav(u?.role === "donor" ? "form" : "accounts");
  return (
    <>
      <header>
        <button className="brand" onClick={() => nav("home")}>
          <img src={logo} alt="" />
          FoodBridge
        </button>
        <nav>
          <button onClick={() => nav("home")}>Home</button>
          <button onClick={() => nav("board")}>Find pickups</button>
          <button onClick={() => nav(u ? "dashboard" : "accounts")}>
            My handoffs
          </button>
        </nav>
        <span className="location">
          <MapPin size={16} /> Jammu
        </span>
        <button
          className="dark"
          onClick={() => nav(u ? "dashboard" : "accounts")}
        >
          {u ? "Dashboard" : "Sign in"} ↗
        </button>
      </header>
      <main>
        <div className="modetag">
          <span className="dot" />
          {live ? "Supabase workspace" : "Local demo · same-browser tabs"}{" "}
          {client && (
            <button onClick={localMode}>
              {live ? "Try local demo" : "Open live workspace"}
            </button>
          )}{" "}
          {u && (
            <>
              <span>{u.name}</span>
              <button
                onClick={async () => {
                  if (live) await client.auth.signOut();
                  delete sessionStorage.fbUser;
                  I(null);
                  await refresh();
                  nav("home");
                }}
              >
                Sign out
              </button>
            </>
          )}
        </div>
        {msg && (
          <div className="feedback" role="status">
            {msg}
            <button aria-label="Dismiss message" onClick={() => M("")}>
              ×
            </button>
          </div>
        )}
        {loading && <p>Loading pickups…</p>}
        {page === "home" && (
          <>
            <div className="lead">
              <section className="hero">
                <div className="herocopy">
                  <small>FOOD REDISTRIBUTION · JAMMU</small>
                  <h1>
                    Good Food Deserves a <em>Second Chance.</em>
                  </h1>
                  <p>
                    Connect surplus from local kitchens with verified NGOs
                    before the pickup window closes.
                  </p>
                  <button onClick={openForm}>
                    Donate surplus food <ArrowRight size={17} />
                  </button>
                  <button className="dark" onClick={() => nav("board")}>
                    Find food donations ↗
                  </button>
                </div>
                <img
                  src={kitchen}
                  alt="Kitchen staff handing a covered food container to a collector"
                />
              </section>
              <div className="previewboard">
                {live && !u && (
                  <small className="samplelabel">
                    Illustrative pickups · Sign in for live listings
                  </small>
                )}
                <Board
                  compact
                  db={live && !u ? sampleBoard : db}
                  open={live && !u ? () => nav("accounts") : S}
                />
              </div>
            </div>
            <h2>Surplus food. A confirmed pickup.</h2>
            <div className="steps">
              {[
                [
                  Soup,
                  "List surplus",
                  "Publish the food, quantity and pickup window.",
                ],
                [
                  Users,
                  "Claim a pickup",
                  "A verified NGO reserves the collection.",
                ],
                [
                  MapPin,
                  "Coordinate",
                  "Meet at the pickup point and inspect the food.",
                ],
                [
                  ClipboardCheck,
                  "Get a receipt",
                  "Record the quantity actually collected.",
                ],
              ].map(([Icon, h, t]) => (
                <article key={h}>
                  <Icon />
                  <h3>{h}</h3>
                  <p>{t}</p>
                </article>
              ))}
            </div>
            {db.totals ? (
              <div className="metrics">
                {[
                  ["servings", "Servings collected"],
                  ["kg", "Kilograms collected"],
                  ["handoffs", "Completed handoffs"],
                ].map(([k, l]) => (
                  <div key={k}>
                    <b>{db.totals[k]}</b>
                    <span>{l}</span>
                  </div>
                ))}
              </div>
            ) : (
              metrics(db.donations)
            )}
            <h2>About FoodBridge</h2>
            <p>
              Built for the Jammu college hackathon to help nearby kitchens and
              collection organizations coordinate surplus food.
            </p>
          </>
        )}
        {page === "accounts" && (
          <Access db={db} enter={enter} refresh={refresh} />
        )}
        {page === "board" && (
          <>
            <h1>Find food donations</h1>
            {live && !u && (
              <button onClick={() => nav("accounts")}>
                Sign in to see pickup locations
              </button>
            )}
            <Board db={db} open={S} />
          </>
        )}
        {page === "form" && u?.role === "donor" && (
          <DonationForm
            user={u}
            row={db.donations.find((v) => v.id === edit)}
            save={async (f) => {
              const saved = await act(edit ? "edit" : "publish", edit, f);
              nav("dashboard");
              S(saved);
            }}
          />
        )}
        {page === "dashboard" && u && (
          <div className="dashboard">
            <aside>
              <small>{u.role.toUpperCase()}</small>
              <h3>{u.name}</h3>
              {u.approved && <span className="pill">✓ Verified NGO</span>}
              <button onClick={() => nav("board")}>Pickup board</button>
              {u.role === "donor" && (
                <button onClick={openForm}>New donation +</button>
              )}
            </aside>
            <section>
              <h1>My handoffs</h1>
              {metrics(mine)}
              <p>
                {mine.length} donations ·{" "}
                {
                  mine.filter((v) =>
                    ["Available", "Accepted"].includes(status(v)),
                  ).length
                }{" "}
                pending
              </p>
              {u.role === "admin" && (
                <>
                  <h2>Organization review</h2>
                  <p>
                    {db.users.length} users ·{" "}
                    {
                      db.users.filter(
                        (v) =>
                          v.role === "ngo" &&
                          !v.approved &&
                          v.decision !== "Rejected",
                      ).length
                    }{" "}
                    awaiting review
                  </p>
                  {db.users
                    .filter((v) => v.role !== "admin")
                    .map((v) => (
                      <article className="listing" key={v.id}>
                        <div>
                          <b>{v.name}</b>
                          <p>
                            {v.role} ·{" "}
                            {v.approved ? "Approved" : v.decision || "Active"}
                          </p>
                        </div>
                        <div>
                          {v.role === "ngo" && (
                            <>
                              {!v.approved && (
                                <button
                                  onClick={() => confirmAction("verify", v.id)}
                                >
                                  Approve
                                </button>
                              )}
                              <button
                                className="secondary"
                                onClick={() =>
                                  confirmAction(
                                    v.approved ? "revoke" : "reject",
                                    v.id,
                                  )
                                }
                              >
                                {v.approved ? "Revoke" : "Reject"}
                              </button>
                            </>
                          )}
                          <button
                            className="secondary"
                            onClick={() => confirmAction("toggle", v.id)}
                          >
                            {v.active === false ? "Enable" : "Suspend"}
                          </button>
                        </div>
                      </article>
                    ))}
                  <h2>Safety concerns</h2>
                  {db.reports.length === 0
                    ? "No reports."
                    : db.reports.map((r) => (
                        <article key={r.id} className="card">
                          {r.reason} · {r.donation}{" "}
                          {r.resolved ? (
                            "Resolved"
                          ) : (
                            <button
                              onClick={() => confirmAction("resolve", r.id)}
                            >
                              Resolve
                            </button>
                          )}
                        </article>
                      ))}
                </>
              )}
              <h2>Donation history</h2>
              {mine.map((v) => (
                <button className="history" key={v.id} onClick={() => S(v.id)}>
                  <b>{v.name}</b>
                  <span>
                    {v.qty} {v.unit} · {who(v.collector)}
                  </span>
                  <small>{status(v)} ↗</small>
                </button>
              ))}
              {!mine.length && <p>Your next handoff will appear here.</p>}
            </section>
          </div>
        )}
        {d && (
          <dialog ref={dialog} onCancel={() => S(null)}>
            <div className="dialogtop">
              <span className="pill">{status(d)}</span>
              <button aria-label="Close details" onClick={() => S(null)}>
                ×
              </button>
            </div>
            <h2>{d.name}</h2>
            <p>
              {who(d.donor)} · {d.qty} {d.unit} · {d.diet}
            </p>
            {photo && (
              <img
                className="foodphoto"
                src={photo}
                alt="Donor provided food"
              />
            )}
            <dl>
              {[
                ["Prepared", time(d.prepared)],
                ["Pickup (IST)", time(d.start) + " – " + time(d.end)],
                ["Consume by (IST)", time(d.deadline)],
                ["Meet at", d.address + " · " + d.meeting],
                ["Storage", d.storage],
                ["Allergens", d.allergens],
                ["Instructions", d.notes || "None"],
                ["Collector", who(d.collector)],
              ].map(([a, b]) => (
                <React.Fragment key={a}>
                  <dt>{a}</dt>
                  <dd>{b}</dd>
                </React.Fragment>
              ))}
            </dl>
            <a
              target="_blank"
              rel="noreferrer"
              href={
                "https://www.google.com/maps/search/?api=1&query=" +
                encodeURIComponent(d.address)
              }
            >
              Get directions ↗
            </a>
            {d.collected && (
              <section className="receipt">
                <small>FOODBRIDGE · COLLECTION RECEIPT</small>
                <h2>
                  {d.actual} {d.unit} collected
                </h2>
                <p>
                  {d.qty} offered · {time(d.collected)} IST
                </p>
                <p>
                  {who(d.donor)} → {who(d.collector)}
                </p>
                <small>{d.id}</small>
                {d.status === "Distributed" && (
                  <p>Distribution reported by NGO</p>
                )}
              </section>
            )}
            <div className="toolbar">
              {!u && (
                <button onClick={() => nav("accounts")}>
                  Choose an account
                </button>
              )}
              {u?.role === "ngo" &&
                status(d) === "Available" &&
                (u.approved ? (
                  <button disabled={busy} onClick={() => run("claim", d.id)}>
                    Confirm pickup
                  </button>
                ) : (
                  <p>Organization approval required.</p>
                ))}
              {u && u.id === d.collector && status(d) === "Accepted" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    run("collect", d.id, {
                      actual: Number(new FormData(e.target).get("actual")),
                    });
                  }}
                >
                  <label>
                    Actual quantity collected
                    <input
                      required
                      name="actual"
                      type="number"
                      step="any"
                      min=".01"
                      defaultValue={d.qty}
                    />
                  </label>
                  <button disabled={busy}>Confirm collection</button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => confirmAction("release", d.id)}
                  >
                    Release pickup
                  </button>
                </form>
              )}
              {u && u.id === d.collector && status(d) === "Collected" && (
                <button onClick={() => confirmAction("distribute", d.id)}>
                  Mark distributed
                </button>
              )}
              {u && u.id === d.donor && status(d) === "Available" && (
                <button
                  onClick={() => {
                    nav("form");
                    E(d.id);
                  }}
                >
                  Edit donation
                </button>
              )}
              {u &&
                (u.id === d.donor || u.role === "admin") &&
                ["Available", "Accepted"].includes(status(d)) && (
                  <button
                    className="secondary"
                    onClick={() => confirmAction("cancel", d.id)}
                  >
                    Withdraw
                  </button>
                )}
              {u && (
                <button
                  className="secondary"
                  onClick={() => {
                    const reason = prompt("Describe the food safety concern");
                    if (reason?.trim()) run("report", d.id, { reason });
                  }}
                >
                  Report a concern
                </button>
              )}
            </div>
            {msg && <p role="status">{msg}</p>}
          </dialog>
        )}
      </main>
      <footer>
        <strong>FoodBridge</strong>
        <p>
          Jammu college hackathon · Donors supply handling details. Collectors
          should inspect food at handoff. FoodBridge coordinates donations and
          does not independently certify food safety.
        </p>
        {import.meta.env.VITE_CONTACT_EMAIL && (
          <a href={"mailto:" + import.meta.env.VITE_CONTACT_EMAIL}>
            Contact the project
          </a>
        )}
        {!live && (
          <button
            className="secondary"
            onClick={() => {
              if (confirm("Restore the original local demo records?")) {
                reset();
                I(null);
                refresh();
                nav("home");
              }
            }}
          >
            Reset Demo Data
          </button>
        )}
      </footer>
    </>
  );
}
