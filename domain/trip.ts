export const places = [
  {
    id: 0,
    name: "경복궁",
    area: "종로구",
    type: "고궁",
    lat: 37.57988,
    lon: 126.9768,
    cost: 3000,
    stay: 90,
    tip: "광화문을 지나 근정전과 경회루까지 천천히 걸어보세요.",
  },
  {
    id: 1,
    name: "북촌한옥마을",
    area: "종로구",
    type: "거리",
    lat: 37.583056,
    lon: 126.98361,
    cost: 0,
    stay: 60,
    tip: "주민이 거주하는 골목입니다. 방문 가능 시간을 확인하고 조용히 걸어주세요.",
  },
  {
    id: 2,
    name: "인사동길",
    area: "종로구",
    type: "거리",
    lat: 37.573,
    lon: 126.98618,
    cost: 18000,
    stay: 80,
    tip: "전통 찻집과 공예품 가게를 들르기 좋습니다. 식사 비용을 예산에 넣어보세요.",
  },
  {
    id: 10,
    name: "광장시장",
    area: "종로구",
    type: "시장",
    lat: 37.57,
    lon: 126.999,
    cost: 15000,
    stay: 60,
    tip: "먹거리 골목에서 빈대떡과 김밥을 맛보는 코스입니다.",
  },
  {
    id: 8,
    name: "창덕궁",
    area: "종로구",
    type: "고궁",
    lat: 37.57944,
    lon: 126.99278,
    cost: 3000,
    stay: 90,
    tip: "후원 관람은 별도 예약 여부를 확인하세요.",
  },
  {
    id: 16,
    name: "탑골공원",
    area: "종로구",
    type: "공원",
    lat: 37.57111,
    lon: 126.98849,
    cost: 0,
    stay: 40,
    tip: "팔각정과 원각사지 십층석탑을 둘러보세요.",
  },
  {
    id: 9,
    name: "동대문디자인플라자",
    area: "중구",
    type: "전시",
    lat: 37.5669,
    lon: 127.0094,
    cost: 12000,
    stay: 90,
    tip: "DDP의 곡선형 외관과 전시를 함께 즐겨보세요.",
  },
  {
    id: 15,
    name: "광화문광장",
    area: "종로구",
    type: "광장",
    lat: 37.57278,
    lon: 126.97667,
    cost: 0,
    stay: 45,
    tip: "세종대왕 동상에서 광화문 방향으로 산책해 보세요.",
  },
  {
    id: 3,
    name: "청계천",
    area: "중구",
    type: "산책",
    lat: 37.56917,
    lon: 126.9786,
    cost: 0,
    stay: 50,
    tip: "청계광장에서 시작해 물길을 따라 걷는 코스입니다.",
  },
  {
    id: 5,
    name: "명동거리",
    area: "중구",
    type: "거리",
    lat: 37.5637,
    lon: 126.984,
    cost: 35000,
    stay: 100,
    tip: "쇼핑과 길거리 음식을 즐길 수 있는 번화가입니다.",
  },
];
export function searchPlaces(query: string) {
  const clean = (s: string) => s.toLowerCase().replace(/\s+/g, "");
  const term = clean(query);
  return places
    .filter((p) =>
      clean(
        [p.name, p.area, p.type, p.id === 9 ? "DDP" : ""].join(" "),
      ).includes(term),
    )
    .map((p) => p.id);
}
export type Place = (typeof places)[number];
export type Stop = { id: number; cost: number; stay: number };
export type Plan = {
  title: string;
  start: string;
  budget: number;
  days: Stop[][];
};
export const place = (id: number) => places.find((p) => p.id === id)!;
export const stopFor = (id: number): Stop => {
  const { cost, stay } = place(id);
  return { id, cost, stay };
};
export const sample = (): Plan => ({
  title: "서울 여행",
  start: "2027-05-14",
  budget: 200000,
  days: [
    [0, 1, 2, 10],
    [8, 16, 9],
    [15, 3, 5],
  ].map((d) => d.map(stopFor)),
});
export const money = (v: number) => v.toLocaleString("ko-KR") + "원";
export const time = (mins: number) =>
  [Math.floor(mins / 60), mins % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
export const dateAt = (start: string, i: number) => {
  const d = new Date(start + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + i);
  return d;
};
export const shortDate = (start: string, i: number) => {
  const d = dateAt(start, i);
  return (
    d.getUTCMonth() +
    1 +
    "." +
    d.getUTCDate() +
    " (" +
    "일월화수목금토"[d.getUTCDay()] +
    ")"
  );
};
export function distance(a: Place, b: Place) {
  const rad = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.sqrt(
        Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
          Math.cos(a.lat * rad) *
            Math.cos(b.lat * rad) *
            Math.sin(((a.lon - b.lon) * rad) / 2) ** 2,
      ),
    )
  );
}
export function itinerary(day: Stop[]) {
  let minutes = 540,
    km = 0,
    walk = 0,
    cost = 0;
  const rows = day.map((s, i) => {
    const p = place(s.id),
      leg = i ? distance(place(day[i - 1]!.id), p) : 0,
      travel = Math.ceil((leg * 60) / 4);
    minutes += travel;
    km += leg;
    walk += travel;
    cost += s.cost;
    const at = minutes;
    minutes += s.stay;
    return { ...s, p, at, leg, travel };
  });
  return { rows, km, walk, cost, end: minutes };
}
export const integer = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
export function valid(x: Plan): boolean {
  return (
    !!x &&
    typeof x.title === "string" &&
    x.title.trim().length > 0 &&
    x.title.length <= 32 &&
    typeof x.start === "string" &&
    /^(20[0-9]{2})-\d\d-\d\d$/.test(x.start) &&
    Number.isFinite(Date.parse(x.start)) &&
    dateAt(x.start, 0).toISOString().slice(0, 10) === x.start &&
    integer(x.budget, 0, 99999999) &&
    Array.isArray(x.days) &&
    integer(x.days.length, 1, 7) &&
    x.days.every(
      (d) =>
        Array.isArray(d) &&
        d.length <= places.length &&
        d.every(
          (s) =>
            s &&
            !!place(s.id) &&
            integer(s.cost, 0, 9999999) &&
            integer(s.stay, 5, 480),
        ) &&
        new Set(d.map((s) => s.id)).size === d.length &&
        itinerary(d).end <= 1440,
    )
  );
}
export function move(
  plan: Plan,
  day: number,
  from: number,
  target: number,
  index: number,
) {
  const source = plan.days[day],
    dest = plan.days[target];
  if (!source?.[from] || !dest || !integer(index, 0, dest.length)) return false;
  const copy = JSON.parse(JSON.stringify(plan)) as Plan;
  const [item] = copy.days[day]!.splice(from, 1);
  if (!item) return false;
  copy.days[target]!.splice(index, 0, item);
  if (!valid(copy)) return false;
  plan.days = copy.days;
  return true;
}
export function encode(plan: Plan, day: number) {
  const data = JSON.stringify([
    1,
    day,
    plan.title,
    plan.start,
    plan.budget,
    plan.days.map((d) => d.map((s) => [s.id, s.stay, s.cost])),
  ]);
  return btoa(String.fromCharCode(...new TextEncoder().encode(data)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
export function decode(value: string): { plan: Plan; day: number } | null {
  try {
    if (value.length > 3000 || !/^[\w-]+$/.test(value)) return null;
    const [version, day, title, start, budget, days] = JSON.parse(
      new TextDecoder("utf8", { fatal: true }).decode(
        Uint8Array.from(
          atob(value.replaceAll("-", "+").replaceAll("_", "/")),
          (s) => s.charCodeAt(0),
        ),
      ),
    );
    const plan: Plan = {
      title,
      start,
      budget,
      days: days.map((d: number[][]) =>
        d.map(([id, stay, cost]) => ({ id, stay, cost })),
      ),
    };
    return version === 1 && valid(plan) && integer(day, 0, plan.days.length - 1)
      ? { plan, day }
      : null;
  } catch {
    return null;
  }
}
