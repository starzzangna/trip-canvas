import test from "node:test";
import assert from "node:assert/strict";
import {
  sample,
  encode,
  decode,
  valid,
  place,
  move,
  distance,
  itinerary,
  shortDate,
  stopFor,
} from "../domain/trip.ts";
test("세 날짜별 경비와 시간, 빈 날", () => {
  const days = sample().days.map(itinerary);
  assert.deepEqual(
    days.map((d) => d.cost),
    [36000, 15000, 35000],
  );
  assert.equal(days[0]!.walk, 47);
  assert.equal(days[0]!.end, 877);
  assert.equal(itinerary([]).km, 0);
  assert.equal(distance(place(0), place(0)), 0);
  assert.equal(shortDate("2028-02-28", 1), "2.29 (화)");
});
test("한글·특수 문자와 선택 날짜, 경비가 일치하는 공유 링크", () => {
  const plan = sample();
  plan.title = "친구들과 ✈️ 서울 & 북촌 #1";
  plan.days[0]![0]!.cost = 0;
  assert.deepEqual(decode(encode(plan, 2)), { plan, day: 2 });
});
test("잘못된 날짜와 잘린 링크, 알 수 없는 장소, 음수 비용 차단", () => {
  for (const x of [
    "",
    "!",
    "x".repeat(3001),
    encode(sample(), 5),
    encode(sample(), 2).slice(0, -2),
  ])
    assert.equal(decode(x), null);
  for (const start of ["2027-02-29", "2027-04-31", "2027-99-90"])
    assert.equal(valid({ ...sample(), start }), false);
  const p = sample();
  p.days[0]![0]!.cost = -1;
  assert.equal(decode(encode(p, 0)), null);
  p.days[0]![0] = { id: 111, cost: 0, stay: 60 };
  assert.equal(valid(p), false);
});
test("중복 이동과 자정 초과는 원본을 보존", () => {
  const p = sample();
  p.days[1]!.push(stopFor(0));
  const before = structuredClone(p);
  assert.equal(move(p, 0, 0, 1, 0), false);
  assert.deepEqual(p, before);
  p.days[1] = [
    { ...stopFor(5), stay: 460 },
    { ...stopFor(8), stay: 380 },
  ];
  const prev = structuredClone(p);
  assert.equal(move(p, 0, 0, 1, 0), false);
  assert.deepEqual(p, prev);
});
test("날짜 이동과 순서 재계산 후 경비 보존", () => {
  const p = sample();
  assert.ok(move(p, 0, 0, 1, 1));
  assert.equal(p.days[1]![1]!.id, 0);
  assert.equal(
    p.days.map(itinerary).reduce((acc, x) => acc + x.cost, 0),
    86000,
  );
  assert.ok(move(p, 0, 1, 0, 0));
  assert.equal(p.days[0]![0]!.id, 2);
});
test("7일 최대 구성도 링크 길이 제한 내 복원", () => {
  const plan = sample();
  plan.days = Array.from({ length: 7 }, () =>
    plan.days.flat().map((s) => ({ ...s, stay: 5, cost: 9999999 })),
  );
  assert.deepEqual(decode(encode(plan, 6)), { plan, day: 6 });
});
