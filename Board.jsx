import React, { useState } from "react";
import {
  MapPin,
  Clock3,
  ArrowUpRight,
  Map,
  List,
  Utensils,
  Search,
} from "lucide-react";
import { status } from "./model.mjs";
import { categories, time, distance, coords } from "./helpers";
import rice from "./assets/pulao.webp";
export function Board({ db, open, compact = false }) {
  const [mode, V] = useState("map"),
    [order, O] = useState("Closing soon"),
    [q, Q] = useState(""),
    [cat, C] = useState(""),
    [unit, U] = useState(""),
    [min, M] = useState(""),
    [limit, L] = useState(""),
    [selected, S] = useState("");
  const rows = db.donations
    .filter(
      (d) =>
        status(d) === "Available" &&
        (!q ||
          (d.name + " " + d.address).toLowerCase().includes(q.toLowerCase())) &&
        (!cat || d.category === cat) &&
        (!unit || d.unit === unit) &&
        d.qty >= Number(min) &&
        (!limit || d.end < Date.now() + Number(limit) * 3600000),
    )
    .sort((a, b) =>
      order === "Nearest"
        ? distance(a) - distance(b) || a.end - b.end
        : a.end - b.end,
    );
  const chosen = rows.find((d) => d.id === selected) || rows[0];
  function card(d) {
    return (
      <article className="listing" key={d.id}>
        <div className="foodicon">
          {d.name.toLowerCase().match(/rice|pulao/) ? (
            <img src={rice} alt="Rice dish illustration" />
          ) : (
            <Utensils />
          )}
        </div>
        <div>
          <small>{db.users.find((u) => u.id === d.donor)?.name}</small>
          <h3>{d.name}</h3>
          <p>
            {d.qty} {d.unit} · {d.meeting}
          </p>
          <p>{d.address}</p>
          <span className="deadline">
            <Clock3 size={13} /> {time(d.end)} IST
          </span>
        </div>
        <button
          className="arrow"
          aria-label={"View " + d.name}
          onClick={() => open(d.id)}
        >
          <ArrowUpRight />
        </button>
      </article>
    );
  }
  return (
    <section className="board">
      <div className="boardhead">
        <h2>
          <MapPin /> Pickups near you
        </h2>
        <div className="switch">
          {[
            ["map", Map],
            ["list", List],
          ].map(([n, I]) => (
            <button aria-pressed={mode === n} key={n} onClick={() => V(n)}>
              <I size={15} />
              {n}
            </button>
          ))}
        </div>
      </div>
      {!compact && (
        <div className="filters">
          <label>
            Food or location
            <input
              type="search"
              value={q}
              onChange={(e) => Q(e.target.value)}
            />
          </label>
          {[
            ["Category", cat, C, categories],
            ["Unit", unit, U, ["servings", "kg"]],
          ].map(([l, v, f, opts]) => (
            <label key={l}>
              {l}
              <select value={v} onChange={(e) => f(e.target.value)}>
                <option value="">All</option>
                {opts.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Minimum quantity
            <input
              type="number"
              min="0"
              value={min}
              onChange={(e) => M(e.target.value)}
            />
          </label>
          <label>
            Pickup deadline
            <select value={limit} onChange={(e) => L(e.target.value)}>
              <option value="">Any time</option>
              <option value="1">Next hour</option>
              <option value="3">Next 3 hours</option>
            </select>
          </label>
        </div>
      )}
      <div className="sort">
        {["Closing soon", "Nearest"].map((a) => (
          <button key={a} aria-pressed={order === a} onClick={() => O(a)}>
            {a}
          </button>
        ))}
        <small>{rows.length} available</small>
      </div>
      {mode === "map" && (
        <div className="map">
          <i className="river" />
          <span className="maplabel">Jammu</span>
          {rows.filter(coords).map((d) => {
            const [lat, lon] = coords(d);
            return (
              <button
                className="pin"
                key={d.id}
                aria-label={"Select " + d.name}
                aria-pressed={d.id === chosen?.id}
                style={{
                  top: 78 - (lat - 32.694) * 1800 + "%",
                  left: 20 + (lon - 74.852) * 2700 + "%",
                }}
                onClick={() => S(d.id)}
              >
                <MapPin size={18} />
              </button>
            );
          })}
        </div>
      )}
      {chosen ? (
        mode === "map" ? (
          <>
            {card(chosen)}
            {rows.filter((d) => !coords(d) && d.id !== chosen.id).map(card)}
          </>
        ) : (
          rows.map(card)
        )
      ) : (
        <p className="empty">
          No open pickups match. Check again later or try another filter.
        </p>
      )}
      {mode === "map" && (
        <small className="mapnote">
          Schematic map · distances from Jammu demo centre
          {order === "Nearest" && chosen && isFinite(distance(chosen))
            ? " · " + distance(chosen).toFixed(1) + " km"
            : ""}
        </small>
      )}
    </section>
  );
}
