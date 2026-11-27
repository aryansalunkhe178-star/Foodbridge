export const time = (t) =>
  new Date(t).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
export const inputTime = (t) =>
  new Date(t + 19800000).toISOString().slice(0, 16);
export const categories = ["Cooked food", "Fruit", "Bakery", "Packaged"];
export const places = [
  ["Gandhi Nagar", 32.7, 74.852],
  ["University of Jammu", 32.721, 74.868],
  ["Trikuta Nagar", 32.694, 74.872],
];
export function coords(d) {
  return places
    .find(([n]) => d.address.toLowerCase().includes(n.toLowerCase()))
    ?.slice(1);
}
export function distance(d) {
  const c = coords(d);
  if (!c) return Infinity;
  const rad = Math.PI / 180,
    lat = 32.714,
    lon = 74.862;
  return (
    12742 *
    Math.asin(
      Math.sqrt(
        Math.sin(((c[0] - lat) * rad) / 2) ** 2 +
          Math.cos(lat * rad) *
            Math.cos(c[0] * rad) *
            Math.sin(((c[1] - lon) * rad) / 2) ** 2,
      ),
    )
  );
}
