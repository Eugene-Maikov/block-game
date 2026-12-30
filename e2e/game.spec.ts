import { test, expect } from "@playwright/test";
test("play, save, continue, reset and end", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (text: string) =>
    page.getByRole("button", { name: text, exact: true }).click();
  const state = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("block-game:v1")!));
  await page.goto("/");
  await page.waitForTimeout(350);
  await page.screenshot({ path: info.outputPath("menu.png") });
  await click("Играть");
  await expect(page.locator(".cell")).toHaveCount(100);
  const drag = async (from: number, to: string) => {
    const a = (await page.locator(".slot").nth(from).boundingBox())!;
    const b = (await page.locator(to).boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
    await page.mouse.up();
  };
  await drag(1, ".pocket");
  expect((await state()).round.slots[1]).toBe(-1);
  await page.reload();
  await click("Продолжить");
  await drag(3, ".board");
  expect((await state()).round.score).toBeGreaterThan(0);
  await page.waitForTimeout(360);
  await page.screenshot({ path: info.outputPath("board.png") });
  await click("Начать сначала");
  await click("Отмена");
  const best = (await state()).best;
  await click("Начать сначала");
  await click("Начать");
  expect((await state()).round.score).toBe(0);
  expect((await state()).best).toBe(best);
  await page.evaluate(() =>
    localStorage.setItem(
      "block-game:v1",
      JSON.stringify({
        best: 100,
        round: {
          board: Array.from({ length: 100 }, (_, i) => i % 11 !== 0 && i !== 1),
          slots: [0, 10, 9, -1],
          score: 104,
        },
      }),
    ),
  );
  await page.reload();
  await click("Продолжить");
  await drag(0, ".cell:nth-child(2)");
  await expect(page.getByText("Игра окончена")).toBeVisible();
  expect(await state()).toEqual({ best: 105, round: null });
  await click("Главное меню");
  await expect(page.getByText("Играть")).toBeVisible();
  expect(errors).toEqual([]);
});
test("cached app loads offline", async ({ page, context, browserName }) => {
  test.skip(browserName === "webkit");
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await page.getByText("Играть").click();
  await expect(page.locator(".cell")).toHaveCount(100);
});
test("touch: bottom right placement above pocket, deposit, resume", async ({
  page,
  context,
}, info) => {
  test.skip(info.project.name !== "chrome");
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem(
      "block-game:v1",
      JSON.stringify({
        best: 0,
        round: {
          board: Array(100).fill(false),
          slots: [0, 1, 2, -1],
          score: 0,
        },
      }),
    ),
  );
  await page.reload();
  await page.getByText("Продолжить").tap();
  const c = await context.newCDPSession(page);
  async function touch(i: number, selector: string, offset: number) {
    const a = (await page.locator(".slot").nth(i).boundingBox())!;
    const b = (await page.locator(selector).boundingBox())!;
    await c.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: a.x + a.width / 2, y: a.y + a.height / 2 }],
    });
    await c.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 + offset }],
    });
    await c.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  }
  const board = (await page.locator(".board").boundingBox())!;
  await touch(0, ".cell:last-child", Math.min(80, board.width / 5));
  await expect(page.locator(".cell:last-child .block")).toHaveCount(1);
  await touch(1, ".pocket", 0);
  await expect(page.locator(".pocket .block")).toHaveCount(2);
  await page.reload();
  await page.getByText("Продолжить").tap();
  await expect(page.locator(".pocket .block")).toHaveCount(2);
});

test("preview tracks the pointer, cancels cleanly and releases at the final location", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem(
      "block-game:v1",
      JSON.stringify({
        best: 0,
        round: {
          board: Array.from({ length: 100 }, (_, i) => i >= 90 && i < 97),
          slots: [3, 9, 10, -1],
          score: 0,
        },
      }),
    ),
  );
  await page.reload();
  await page.getByText("Продолжить").click();
  const a = (await page.locator(".slot").first().boundingBox())!;
  const b = (await page.locator(".cell").nth(98).boundingBox())!;
  const start = async () => {
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await expect(page.locator(".hint")).toHaveCount(3);
    await expect(page.locator(".line")).toHaveCount(10);
  };
  await start();
  await page.locator(".slot").first().dispatchEvent("pointercancel");
  await page.mouse.up();
  await expect(page.locator(".hint,.line,.ghost")).toHaveCount(0);
  await start();
  await page.mouse.move(b.x + b.width / 2, b.y - b.height / 2);
  await page.mouse.up();
  await expect(page.locator(".hint,.line,.ghost")).toHaveCount(0);
  await expect(page.locator(".cell:nth-child(89) .block")).toHaveCount(1);
  await expect(page.locator(".cell .block")).toHaveCount(10);
});

test("frame counter is opt-in", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("output")).toHaveCount(0);
  await page.goto("/?fps=1");
  await expect(page.locator("output")).toContainText("FPS");
});

test("near miss snaps into the gap shown by the shadow, far miss returns", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem(
      "block-game:v1",
      JSON.stringify({
        best: 0,
        round: {
          board: Array.from({ length: 100 }, (_, i) =>
            [43, 46, 53, 56].includes(i),
          ),
          slots: [9, 1, 2, -1],
          score: 0,
        },
      }),
    ),
  );
  await page.reload();
  await page.getByText("Продолжить").click();
  const a = (await page.locator(".slot").first().boundingBox())!;
  const b = (await page.locator(".cell").nth(44).boundingBox())!;
  const pick = async () => {
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
  };
  await pick();
  await page.mouse.move(b.x + b.width * 2.1, b.y + b.height);
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.mouse.up();
  await expect(page.locator(".slot").first().locator(".block")).toHaveCount(4);
  await pick();
  const pointerX = b.x + b.width * 1.7;
  await page.mouse.move(pointerX, b.y + b.height);
  await expect(page.locator(".hint")).toHaveCount(4);
  const indexes = () =>
    page
      .locator(".cell")
      .evaluateAll((cells) =>
        cells.flatMap((c, i) => (c.classList.contains("hint") ? [i] : [])),
      );
  expect(await indexes()).toEqual([44, 45, 54, 55]);
  const held = (await page.locator(".ghost").boundingBox())!;
  expect(Math.abs(held.x + held.width / 2 - pointerX)).toBeLessThan(1.1);
  await expect(page.locator(".cell .block")).toHaveCount(4);
  await page.mouse.up();
  await expect(page.locator(".cell .block")).toHaveCount(8);
  for (const i of [44, 45, 54, 55])
    await expect(page.locator(".cell").nth(i).locator(".block")).toHaveCount(1);
});

for (const [rows, cols, bonus] of [
  [1, 0, 10],
  [0, 2, 40],
  [2, 1, 90],
  [2, 2, 160],
]) {
  test(`clearing ${rows} rows and ${cols} columns in one move`, async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(
      ([r, c]) =>
        localStorage.setItem(
          "block-game:v1",
          JSON.stringify({
            best: 0,
            round: {
              board: Array.from(
                { length: 100 },
                (_, i) =>
                  (i % 10 >= 2 && i < r * 10) || (i >= 20 && i % 10 < c),
              ),
              slots: [9, 1, 2, -1],
              score: 0,
            },
          }),
        ),
      [rows, cols],
    );
    await page.reload();
    await page.getByText("Продолжить").click();
    const a = (await page.locator(".slot").first().boundingBox())!;
    const b = (await page.locator(".board").boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 10, b.y + b.height / 10);
    await expect(page.locator(".hint")).toHaveCount(4);
    const banner = page.getByRole("status");
    await expect(banner).toHaveCount(0);
    await page.mouse.up();
    if (rows + cols > 1)
      await expect(banner).toHaveText(`Комбо ×${rows + cols} +${bonus}`);
    else await expect(banner).toHaveCount(0);
    await expect(page.locator("header strong")).toHaveText(String(4 + bonus));
    expect(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("block-game:v1")!).best,
      ),
    ).toBe(4 + bonus);
    await expect(banner).toHaveCount(0);
  });
}
