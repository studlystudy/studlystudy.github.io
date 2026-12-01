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
  await page.getByRole("link", { name: /Test pool/ }).click();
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
  await expect(
    page.getByRole("heading", { name: "A new prompt" }),
  ).toBeVisible();
});
