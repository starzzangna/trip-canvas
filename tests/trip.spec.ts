import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const b = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" }).first();
const go = async (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (/hydration/i.test(msg.text())) errors.push(msg.text());
  });
  await page.goto("./");
  await expect(page.locator(".saved")).toHaveText("예시 일정");
  expect(errors).toEqual([]);
};
test("초기 HTML에 일정·검색 설명이 있으며 잘못된 API 요청 거부", async ({
  request,
  baseURL,
}) => {
  const html = (await (await request.get("./")).text()).split("</main>")[0];
  expect(html).toContain("경복궁");
  expect(html).toContain("36,000원");
  expect(html).toContain('name="description"');
  if (baseURL?.endsWith("/trip-canvas/")) {
    expect(html).toContain("/trip-canvas/places/0.jpg");
    return;
  }
  expect((await request.get("/api/places?q=" + "a".repeat(51))).status()).toBe(
    400,
  );
  expect(await (await request.get("/api/places?q=ddp")).json()).toEqual([9]);
});
test("검색 실패와 빈 결과 복구, 사진, 중복 차단, 장소 추가 및 실행 취소", async ({
  page,
  baseURL,
}) => {
  await go(page);
  const localSearch = baseURL?.endsWith("/trip-canvas/");
  if (!localSearch)
    await page.route("**/api/places*", (r) => r.fulfill({ status: 503 }), {
      times: 1,
    });
  await page.keyboard.press("/");
  if (!localSearch) await b(page, "다시 시도").click();
  await expect(b(page, "경복궁 추가")).toBeDisabled();
  await expect
    .poll(() =>
      page
        .locator(".results img")
        .evaluateAll(
          (els) =>
            els.filter((e) => (e as HTMLImageElement).naturalWidth > 0).length,
        ),
    )
    .toBe(10);
  await page.getByLabel("장소 검색", { exact: true }).fill("없는장소");
  await b(page, "검색 초기화").click();
  await page.getByLabel("장소 검색", { exact: true }).fill("ddp");
  await expect(page.locator(".found")).toHaveCount(1);
  await b(page, "전시").click();
  await b(page, "동대문디자인플라자 추가").click();
  await expect(page.locator(".budget")).toContainText("48,000원");
  await b(page, "실행 취소").click();
  await expect(page.locator(".budget")).toContainText("36,000원");
});
test("지도 경로 확대와 장소 편집, 재접속 후 예산 복구", async ({ page }) => {
  await go(page);
  const pin = b(page, "1번 경복궁 상세");
  const initial = page.locator(".route polyline").first();
  await expect(b(page, "지도 확대")).toBeVisible();
  const before = await initial.getAttribute("points");
  await b(page, "지도 확대").click();
  await expect(initial).not.toHaveAttribute("points", before!);
  await b(page, "전체 경로 보기").click();
  await pin.click();
  await page.getByLabel("예상 경비 (원)").fill("5500");
  await page.getByLabel("체류 시간 (분)").fill("75");
  await b(page, "변경 저장").click();
  await expect(page.locator(".budget")).toContainText("38,500원");
  await b(page, /오늘의 예상 경비/).click();
  await page.getByLabel("전체 예산 (원)").fill("80000");
  await expect(page.getByText("예산 초과 8,500원")).toBeVisible();
  await b(page, "예산 저장").click();
  await page.reload();
  await expect(page.locator(".stopdata").first()).toContainText("10:15");
  await b(page, /오늘의 예상 경비/).click();
  await expect(page.getByText("예산 초과 8,500원")).toBeVisible();
});
test("드래그와 키보드로 재정렬하고 다른 날로 이동", async ({ page }) => {
  await go(page);
  const first = page.locator(".stopdata").first();
  await page
    .locator(".handle")
    .first()
    .dragTo(page.locator(".stopdata").nth(1));
  await expect(first).toContainText("북촌");
  await page.locator(".handle").first().press("ArrowDown");
  await expect(first).toContainText("경복궁");
  await page.locator(".handle").first().dragTo(b(page, /Day 2/));
  await expect(page.locator(".budget")).toContainText("18,000원");
  await expect(page.locator(".stopdata").last()).toContainText("경복궁");
  await b(page, "실행 취소").click();
  await expect(first).toContainText("경복궁");
});
test("공유 링크를 열어도 내 일정은 유지되며 손상된 주소에서 복구", async ({
  page,
  context,
}) => {
  await go(page);
  await b(page, /Day 2/).click();
  await b(page, /공유/).click();
  const url = await page.getByLabel("공유 주소").inputValue();
  await page.keyboard.press("Escape");
  await b(page, /Day 3/).click();
  const copy = await context.newPage();
  await copy.goto(url);
  await expect(copy.locator(".notice")).toContainText("사본");
  await expect(b(copy, /Day 2/)).toHaveAttribute("aria-pressed", "true");
  await b(copy, "창덕궁 일정 편집").click();
  await b(copy, "삭제").click();
  await expect(copy.locator(".budget")).toContainText("12,000원");
  await page.reload();
  await expect(b(page, /Day 3/)).toHaveAttribute("aria-pressed", "true");
  const bad = await context.newPage();
  await bad.goto("./#plan=invalid");
  await expect(bad.locator(".notice")).toContainText("올바르지");
  await b(bad, /Day 2/).click();
  await expect(bad.locator(".budget")).toContainText("15,000원");
});
test("기간 단축 확인과 복원, 빈 날에서 시작", async ({ page }) => {
  await go(page);
  await b(page, "여행 설정").click();
  await page.getByLabel("여행 기간").selectOption("1");
  await b(page, "여행 정보 저장").click();
  await b(page, "확인").click();
  await expect(page.locator(".tabs button")).toHaveCount(1);
  await b(page, "실행 취소").click();
  await expect(page.locator(".tabs button")).toHaveCount(3);
  await b(page, "여행 설정").click();
  await page.getByLabel("여행 기간").selectOption("7");
  await b(page, "여행 정보 저장").click();
  await b(page, /Day 7/).click();
  await expect(page.locator(".empty")).toBeVisible();
});
test("모바일 목록에서 지도 지연 로딩과 키보드 포커스 복귀", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await go(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(
    await page.evaluate(
      () =>
        performance
          .getEntriesByType("resource")
          .filter(
            (e) =>
              e.name.includes("seoul.webp") ||
              (e.name.endsWith(".js") &&
                (e as PerformanceResourceTiming).decodedBodySize > 900000),
          ).length,
    ),
  ).toBe(0);
  await b(page, "장소 추가").press("Enter");
  await expect(page.getByLabel("장소 검색", { exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(b(page, "장소 추가")).toBeFocused();
  await b(page, "지도 보기").click();
  await expect(b(page, "지도 확대")).toBeVisible();
  await b(page, "2번 북촌한옥마을 상세").click();
  await b(page, "아래로").click();
  await b(page, "일정 보기").click();
  await expect(page.locator(".stopdata").nth(2)).toContainText("북촌");
});
test("데스크톱 자동 접근성 점검", async ({ page }) => {
  await go(page);
  await expect(b(page, "지도 확대")).toBeVisible();
  const axe = async () => {
    const report = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      report.violations.map((v) => [
        v.id,
        v.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary]),
      ]),
    ).toEqual([]);
  };
  await axe();
  await b(page, "장소 추가").click();
  await expect(b(page, "창덕궁 추가")).toBeVisible();
  await axe();
});
test("지도 데이터 실패 시 목록 편집 유지와 지도 재연결", async ({ page }) => {
  await page.route("**/seoul.webp*", (r) => r.abort());
  await go(page);
  await expect(b(page, "지도 다시 연결")).toBeVisible();
  await b(page, "경복궁 일정 편집").click();
  await b(page, "아래로").click();
  await expect(page.locator(".stopdata").first()).toContainText("북촌");
  await page.unroute("**/seoul.webp*");
  await b(page, "지도 다시 연결").click();
  await expect(b(page, "지도 확대")).toBeVisible();
});
test("스마트폰과 소형 화면의 접근성, 검색 결과 전체 너비", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 690 });
  await go(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  const report = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    report.violations.map((v) => [v.id, v.nodes[0]?.failureSummary]),
  ).toEqual([]);
  const list = await page.locator(".scroll").boundingBox();
  const toggle = await b(page, "지도 보기").boundingBox();
  expect(list!.y + list!.height).toBeLessThanOrEqual(toggle!.y);
  await b(page, "장소 추가").click();
  await expect(b(page, "동대문디자인플라자 추가")).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  expect(
    await page.locator("dialog, .results, .found").evaluateAll((rows) =>
      rows.every((el) => el.scrollWidth <= el.clientWidth),
    ),
  ).toBeTruthy();
  await b(page, "동대문디자인플라자 추가").click();
  await expect(b(page, /오늘의 예상 경비/)).toContainText("48,000원");
  expect(await page.locator(".scroll").evaluate(
    (el) => el.scrollWidth <= el.clientWidth,
  )).toBeTruthy();
});
test("사본 교체 확인 전까지 원본 보존, 교체 후 새로고침 복원", async ({
  page,
  context,
}) => {
  await go(page);
  await b(page, /Day 2/).click();
  await b(page, /공유/).click();
  const url = await page.getByLabel("공유 주소").inputValue();
  const tab = await context.newPage();
  await tab.goto(url);
  await b(tab, /Day 3/).click();
  await b(tab, "내 일정에 저장").click();
  await b(tab, "기존 일정을 사본으로 교체").click();
  await expect(tab.locator(".notice")).toHaveCount(0);
  await tab.reload();
  await expect(b(tab, /Day 3/)).toHaveAttribute("aria-pressed", "true");
});
