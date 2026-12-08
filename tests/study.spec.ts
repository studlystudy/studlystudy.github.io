import { test, expect } from "@playwright/test";
test("import, submit and retain proficiency after reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Import questions" }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "sample.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        name: "Test pool",
        questions: [
          {
            id: "one",
            prompt: "Name our planet",
            fields: ["Space"],
            type: "text",
            answers: ["Earth"],
          },
        ],
      }),
    ),
  });
  await page.getByRole("button", { name: "Import questions" }).click();
  await page.getByRole("link", { name: /Study Test pool/ }).click();
  await page.getByRole("button", { name: "Start session" }).click();
  await page.getByLabel("Your answer").fill("Earth");
  await expect(page.getByText("100% credit")).toHaveCount(0);
  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(page.getByText("100% credit")).toBeVisible();
  await page.getByRole("link", { name: "Statistics" }).click();
  await page.reload();
  await expect(page.getByText("1 attempt · 100%")).toBeVisible();
});

test("append rejects conflicting IDs and replace updates the pool", async ({
  page,
}) => {
  await page.goto("/");
  const openImport = async () => {
    await page.getByRole("link", { name: "Import questions" }).click();
    await page
      .getByLabel("Destination pool")
      .selectOption({ label: "Life Sciences" });
  };
  const upload = async (id: string) => {
    await page.locator("input[type=file]").setInputFiles({
      name: "change.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          questions: [
            { id, prompt: "A new prompt", type: "text", answers: ["yes"] },
          ],
        }),
      ),
    });
    await page.getByRole("button", { name: "Import questions" }).click();
  };
  await openImport();
  await upload("1");
  await expect(page.getByRole("alert")).toContainText("already exists");
  await upload("extra");
  await expect(
    page.getByRole("link", { name: /Life Sciences.*7 questions/ }),
  ).toBeVisible();
  await openImport();
  await page.getByLabel("Import mode").selectOption("true");
  await upload("replacement");
  await page.getByRole("link", { name: /Life Sciences.*1 question/ }).click();
  await page.getByRole("button", { name: "Start session" }).click();
  await expect(
    page.getByRole("heading", { name: "A new prompt" }),
  ).toBeVisible();
});

test("defer unknown answers until the report and remember feedback preference", async ({
  page,
}) => {
  await page.goto("/#/study/2");
  await page.getByRole("button", { name: "Start session" }).click();
  const toggle = page.getByRole("switch", {
    name: "Show correct answer after each question",
  });
  await toggle.uncheck();
  for (let i = 0; i < 4; i++) {
    await page.getByRole("button", { name: "I don't know" }).click();
    await expect(page.getByText(/Answer recorded/)).toBeVisible();
    await expect(page.getByText(/Full-credit answer/)).toHaveCount(0);
    await expect(page.getByText(/% credit/)).toHaveCount(0);
    await page
      .getByRole("button", {
        name: i === 3 ? "Finish session" : "Next question",
      })
      .click();
  }
  await expect(page.getByText("Your answer · I don't know")).toHaveCount(4);
  await expect(page.getByText(/Full-credit answer/)).toHaveCount(4);
  await expect(page.getByText("0% credit", { exact: true })).toHaveCount(4);
  await page.getByRole("button", { name: "Study again" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Start session" }).click();
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await page.getByRole("button", { name: "I don't know" }).click();
  await expect(page.getByText("0% credit")).toBeVisible();
});

test("manage a card and round-trip the pool download", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Settings for Earth & Space" }).click();
  await page.getByRole("button", { name: "Add question" }).click();
  await page.getByLabel("Prompt").fill("Which body orbits Earth?");
  await page.getByLabel("Option 1", { exact: true }).fill("Moon");
  await page.getByLabel("Option 2", { exact: true }).fill("Mars");
  await page.getByRole("button", { name: "Add field" }).click();
  await page.getByLabel("Field 1", { exact: true }).fill("Orbits");
  await page.getByRole("button", { name: "Save question" }).click();
  await page.getByLabel("Search questions").fill("Which body");
  const card = page.getByRole("listitem").filter({ hasText: "Which body" });
  await card.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Credit 2").fill("0.25");
  await page.getByRole("button", { name: "Save question" }).click();
  await expect(card).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON" }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  const contents = Buffer.concat(chunks);
  expect(JSON.parse(contents.toString()).questions.at(-1)).toMatchObject({
    prompt: "Which body orbits Earth?",
    fields: ["Orbits"],
    options: [
      { text: "Moon", credit: 1 },
      { text: "Mars", credit: 0.25 },
    ],
  });
  await card.getByRole("button", { name: "Delete" }).click();
  await card.getByRole("button", { name: "Confirm delete" }).click();
  await expect(card).toHaveCount(0);
  await page.goto("/#/import");
  await page.getByLabel("Pool name").fill("Restored pool");
  await page.locator("input[type=file]").setInputFiles({
    name: download.suggestedFilename(),
    mimeType: "application/json",
    buffer: contents,
  });
  await page.getByRole("button", { name: "Import questions" }).click();
  await expect(
    page.getByRole("link", { name: /Study Restored pool, 5 questions/ }),
  ).toBeVisible();
});

test("import fields stay inside the card on narrow phones", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/#/import");
  const form = page.locator(".import-form");
  await expect(form.getByLabel("Destination pool")).toBeVisible();
  const fits = () =>
    form.evaluate((el) => {
      const bounds = el.getBoundingClientRect();
      const contentRight =
        bounds.right - parseFloat(getComputedStyle(el).paddingRight);
      return (
        [...el.querySelectorAll("input, select, section, a")].every(
          (child) => child.getBoundingClientRect().right <= contentRight + 1,
        ) && el.scrollWidth <= el.clientWidth
      );
    });
  expect(await fits()).toBe(true);
  await form
    .getByLabel("Destination pool")
    .selectOption({ label: "Life Sciences" });
  expect(await fits()).toBe(true);
});

test("a timed session highlights slow questions and reports only submitted answers at expiry", async ({
  page,
}) => {
  await page.goto("/#/study/2");
  await page.clock.install();
  await page.getByLabel("Set a session timer").check();
  await page.getByLabel("Time limit (minutes)").fill("1");
  await page.getByRole("button", { name: "Start session" }).click();
  await page.clock.fastForward(16000);
  await expect(page.getByText(/Over target/)).toBeVisible();
  await page.getByRole("button", { name: "I don't know" }).click();
  await page.getByRole("button", { name: "Next question" }).click();
  await page.clock.fastForward(45000);
  await expect(page.getByText("Time limit reached.")).toBeVisible();
  await expect(page.getByText(/1 of 4 answered/)).toBeVisible();
});

test("finish a ten-question sample from a larger pool", async ({ page }) => {
  await page.goto("/#/import");
  const questions = Array.from({ length: 51 }, (_, i) => ({
    id: String(i),
    prompt: "Sample card " + i,
    type: "text",
    answers: ["yes"],
  }));
  await page.locator("input[type=file]").setInputFiles({
    name: "sample.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ name: "Sample test", questions })),
  });
  await page.getByRole("button", { name: "Import questions" }).click();
  await page.getByRole("link", { name: /Study Sample test/ }).click();
  const size = page.getByLabel("Session size");
  await expect(size.locator("option")).toHaveText([
    "10 questions",
    "20 questions",
    "50 questions",
    "Full pool (51)",
  ]);
  await size.selectOption("10");
  await page.getByRole("button", { name: "Start session" }).click();
  const prompts = new Set<string>();
  for (let i = 1; i <= 10; i++) {
    await expect(
      page.getByText("QUESTION " + i + " OF 10", { exact: true }),
    ).toBeVisible();
    prompts.add(
      await page
        .locator(".study")
        .getByRole("heading", { level: 2 })
        .innerText(),
    );
    await page.getByRole("button", { name: "I don't know" }).click();
    await page
      .getByRole("button", {
        name: i === 10 ? "Finish session" : "Next question",
      })
      .click();
  }
  expect(prompts.size).toBe(10);
  await expect(page.getByText(/10 of 10 answered/)).toBeVisible();
  await expect(page.locator(".report li")).toHaveCount(10);
});

test("render Markdown, TeX and native MathML while scoring the original option", async ({
  page,
}) => {
  const right = "**Half**: $\\frac{1}{2}$";
  await page.goto("/#/import");
  await page.locator("input[type=file]").setInputFiles({
    name: "math.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        name: "Math practice",
        questions: [
          {
            id: "half",
            type: "choice",
            prompt:
              "**Identify** the fraction $\\frac{2}{4}$. Keep `$x$` literal.",
            options: [
              { text: right, credit: 1 },
              { text: "<math><mn>3</mn></math>", credit: 0 },
            ],
          },
        ],
      }),
    ),
  });
  await page.getByRole("button", { name: "Import questions" }).click();
  await page.getByRole("link", { name: /Study Math practice/ }).click();
  await page.getByRole("button", { name: "Start session" }).click();
  const card = page.locator(".study");
  await expect(
    card.locator("strong").filter({ hasText: "Identify" }),
  ).toBeVisible();
  await expect(card.locator("code")).toHaveText("$x$");
  await expect(card.locator("mfrac")).toHaveCount(2);
  for (const content of [
    card.getByRole("heading", { level: 2 }),
    card.locator(".option .rich-text").first(),
  ]) {
    await expect(content).toHaveCSS("overflow-y", "hidden");
    await expect(content).toHaveCSS("scrollbar-width", "none");
    await expect(content).toHaveCSS("overflow-x", "auto");
  }
  await expect(card.locator("label math")).toHaveCount(2);
  await card.getByRole("radio").first().check();
  await card.getByRole("button", { name: "Submit answer" }).click();
  await expect(card.getByText("100% credit")).toBeVisible();
  await card.getByRole("button", { name: "Finish session" }).click();
  await expect(page.locator(".report mfrac")).toHaveCount(3);
});

test("star, switch, and clear the currently studying pool", async ({
  page,
}) => {
  await page.goto("/");
  const hero = page.locator(".hero");
  const star = (name: string) =>
    page.getByRole("button", { name: "Star " + name, exact: true });
  await star("Earth & Space").click();
  await expect(hero.getByRole("heading")).toHaveText("Earth & Space");
  await page.reload();
  await expect(star("Earth & Space")).toHaveAttribute("aria-pressed", "true");
  await star("Life Sciences").click();
  await expect(star("Earth & Space")).toHaveAttribute("aria-pressed", "false");
  await expect(hero.getByRole("link")).toHaveAttribute("href", "#/study/1");
  await star("Life Sciences").click();
  await expect(
    hero.getByText("Star a pool below to keep it here."),
  ).toBeVisible();
});

test("Back and Forward restore statistics pools and question filters", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Star Life Sciences", exact: true })
    .click();
  await page.getByRole("link", { name: "Statistics" }).click();
  const pool = page.getByRole("combobox", { name: "Pool", exact: true });
  await expect(pool).toHaveValue("1");
  await pool.selectOption("");
  await pool.selectOption("2");
  const tag = page.locator(".tag-layout li a").first();
  await tag.click();
  const tagUrl = page.url();
  await page.getByLabel("Search questions").fill("planet");
  await page.goBack();
  await expect(page).toHaveURL(tagUrl);
  await expect(page.getByLabel("Search questions")).toHaveValue("");
  await page.goBack();
  await expect(pool).toHaveValue("2");
  await page.reload();
  await expect(pool).toHaveValue("2");
  await page.goBack();
  await expect(pool).toHaveValue("");
  await page.goBack();
  await expect(pool).toHaveValue("1");
  await page.goForward();
  await expect(pool).toHaveValue("");
});

test("save a custom pool cover and keep it after reloading", async ({page})=>{
  await page.goto("/#/pool/1");
  await page.getByText("Pool appearance",{exact:true}).click();
  await page
    .getByRole("combobox", { name: "Icon", exact: true })
    .selectOption("Calculator");
  await page
    .getByRole("combobox", { name: "Background pattern", exact: true })
    .selectOption("Dots");
  await page
    .getByRole("combobox", { name: "Color theme", exact: true })
    .selectOption("Sky");
  await expect(page.locator(".appearance-settings .color-Sky.pattern-Dots svg")).toHaveClass(/calculator/);
  await page.getByRole("button",{name:"Save appearance"}).click();
  await expect(page.locator(".appearance-settings[open]")).toHaveCount(0);
  await page.goto("/");
  await page.reload();
  const card=page.locator("article").filter({has:page.getByRole("heading",{name:"Life Sciences"})});
  await expect(card.locator(".color-Sky.pattern-Dots svg")).toHaveClass(/calculator/);
});

test("statistics remembers each pool's last chosen tag order", async ({page})=>{
  await page.goto("/#/stats?pool=1");
  const pool=page.getByRole("combobox",{name:"Pool",exact:true});
  const sort=page.getByRole("combobox",{name:"Sort tags by"});
  await expect(sort).toHaveValue("name");
  await sort.selectOption("least");
  await pool.selectOption("2");
  await expect(sort).toHaveValue("name");
  await sort.selectOption("most");
  await pool.selectOption("1");
  await expect(sort).toHaveValue("least");
  await sort.selectOption("name");
  await page.goBack();
  await expect(sort).toHaveValue("least");
  await page.goto("/#/stats?pool=1");
  await expect(sort).toHaveValue("name");
  await pool.selectOption("2");
  await page.reload();
  await expect(sort).toHaveValue("most");
});

test("selection scheme persists per pool and unseen sessions shrink after an attempt", async ({page})=>{
  await page.goto("/#/study/2");
  const scheme=page.getByRole("combobox",{name:"Question selection"});
  await scheme.selectOption("unseen");
  await page.getByRole("button",{name:"Start session"}).click();
  await page.getByRole("button",{name:"I don't know"}).click();
  await expect(page.getByText("0% credit")).toBeVisible();
  await page.reload();
  await expect(scheme).toHaveValue("unseen");
  await expect(page.getByRole("option",{name:"All matching questions (3)"})).toHaveCount(1);
  await scheme.selectOption("missed");
  await expect(page.getByRole("option",{name:"All matching questions (1)"})).toHaveCount(1);
  await page.goto("/#/study/1");
  await expect(scheme).toHaveValue("random");
  await page.goto("/#/study/2");
  await expect(scheme).toHaveValue("missed");
});
