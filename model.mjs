export const users = [
  { id: "d1", name: "Hostel A Kitchen", role: "donor" },
  { id: "d2", name: "Campus Canteen", role: "donor" },
  { id: "d3", name: "Jammu Events", role: "donor" },
  { id: "n1", name: "Community Kitchen", role: "ngo", approved: true },
  { id: "n2", name: "Helping Hands", role: "ngo", approved: true },
  { id: "n3", name: "Hope Collective", role: "ngo", approved: false },
  { id: "a1", name: "Demo Administrator", role: "admin" },
];
export const seed = (now = Date.now()) => ({
  users: structuredClone(users),
  reports: [],
  donations: [
    "Rajma rice",
    "Fresh rotis",
    "Vegetable curry",
    "Fruit baskets",
    "Dal rice",
  ].map((name, i) => ({
    id: "FB-DEMO-" + (i + 1),
    donor: "d" + ((i % 3) + 1),
    name,
    category: i === 3 ? "Fruit" : "Cooked food",
    diet: "Vegetarian",
    qty: 20 + i * 5,
    unit: "servings",
    prepared: now - 3600000,
    start: now - 600000,
    end: now + (i === 4 ? -1 : 60 + i * 25) * 60000,
    deadline: now + (i === 4 ? -1 : 90 + i * 25) * 60000,
    address: [
      "Gandhi Nagar, Jammu",
      "University of Jammu, Jammu",
      "Trikuta Nagar, Jammu",
    ][i % 3],
    meeting: "Main entrance",
    storage: "Covered, donor declared",
    allergens: "Unknown",
    notes: "Inspect before collection",
    status: ["Available", "Available", "Accepted", "Distributed", "Expired"][i],
    collector: i === 2 || i === 3 ? "n2" : null,
    actual: i === 3 ? 32 : null,
    collected: i === 3 ? now - 10000 : null,
  })),
});
export function status(d, now = Date.now()) {
  return ["Available", "Accepted"].includes(d.status) && d.end <= now
    ? "Expired"
    : d.status;
}
export function validate(d) {
  if (
    !d.name?.trim() ||
    !d.address?.trim() ||
    !d.meeting?.trim() ||
    !d.storage?.trim() ||
    !d.allergens?.trim()
  )
    throw Error("Complete all required fields.");
  if (!Number.isFinite(d.qty) || d.qty <= 0)
    throw Error("Quantity must be positive.");
  if (
    ![d.prepared, d.start, d.end, d.deadline].every(Number.isFinite) ||
    !(
      d.prepared <= d.start &&
      d.start < d.end &&
      d.end <= d.deadline &&
      d.end > Date.now()
    )
  )
    throw Error("Check preparation, pickup window and consumption deadline.");
}
export function transition(db, id, actor, action, qty, now = Date.now()) {
  const d = db.donations.find((x) => x.id === id),
    u = db.users.find((x) => x.id === actor);
  if (!d || !u) throw Error("Missing record");
  const s = status(d, now);
  const fail = () => {
    throw Error("Action unavailable for this account or donation state.");
  };
  if (action === "claim") {
    if (u.role !== "ngo" || !u.approved || s !== "Available") fail();
    d.status = "Accepted";
    d.collector = u.id;
  } else if (action === "release") {
    if (s !== "Accepted" || d.collector !== u.id) fail();
    d.status = "Available";
    d.collector = null;
  } else if (action === "collect") {
    if (d.collector !== u.id || u.role !== "ngo") fail();
    if (["Collected", "Distributed"].includes(s)) return d;
    if (s !== "Accepted" || now < d.start || !Number.isFinite(qty) || qty <= 0)
      fail();
    d.status = "Collected";
    d.actual = qty;
    d.collected = now;
  } else if (action === "distribute") {
    if (s !== "Collected" || d.collector !== u.id) fail();
    d.status = "Distributed";
    d.distributed = now;
  } else if (action === "cancel") {
    if (
      !["Available", "Accepted"].includes(s) ||
      (d.donor !== u.id && u.role !== "admin")
    )
      fail();
    d.status = "Cancelled";
  } else fail();
  return d;
}
export function impact(db, unit) {
  return db.donations
    .filter(
      (d) => ["Collected", "Distributed"].includes(d.status) && d.unit === unit,
    )
    .reduce((s, d) => s + d.actual, 0);
}
