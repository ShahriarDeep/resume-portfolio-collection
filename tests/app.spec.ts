import { test, expect, Page } from "@playwright/test";
const password = "fictional-passphrase-123";
async function register(page: Page, email: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Sign up" }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  const submit = page.getByRole("button", { name: "Sign up" });
  await page.getByLabel("Invite code").fill("wrong");
  await submit.click();
  await expect(page.getByRole("status")).toContainText("Invalid invite");
  await page.getByLabel("Invite code").fill(process.env.INVITE_CODE!);
  await submit.click();
  await expect(page.getByText("My resumes")).toBeVisible();
}
test("invite, login, editing, isolation, sharing and export", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  const stamp = Date.now(),
    email = stamp + "@example.org";
  await register(page, email);
  await page.getByText("Log out").click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByText("Use sample").click();
  const name = page.getByLabel("name", { exact: true });
  await name.fill("First draft");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(name).toHaveValue("Aarav Mehta");
  await expect(page.getByRole("status")).toContainText("Saved");
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(name).toHaveValue("First draft");
  await name.fill("Test Author");
  await page.locator("aside").getByText("Share", { exact: true }).click();
  await page.getByLabel("Slug").fill("test-" + stamp);
  await page.getByLabel("Visibility").selectOption("unlisted");
  const link = "/p/test-" + stamp;
  await expect(page.locator('aside a[href$="' + link + '"]')).toBeVisible();
  const row = (await (await page.request.get("/api/studio")).json()).rows[0];
  expect(row.body.name).toBe("Test Author");
  const guest = await browser.newPage({ baseURL: "http://localhost:3000" });
  await guest.goto(link);
  await expect(
    guest.getByRole("heading", { name: "Test Author" }),
  ).toBeVisible();
  await register(guest, "other" + email);
  const headers = { origin: "http://localhost:3000" };
  expect(
    (await guest.request.post("/api/studio", { headers, data: row })).status(),
  ).toBe(409);
  expect(
    (
      await guest.request.post("/api/studio", {
        headers,
        data: { remove: row.id },
      })
    ).status(),
  ).toBe(404);
  await page.locator("aside").getByText("Export", { exact: true }).click();
  for (const name of ["ATS PDF", "DOCX", "Website ZIP"]) {
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name, exact: true }).click();
    expect(await (await pending).failure()).toBeNull();
  }
  expect((await page.pdf()).length).toBeGreaterThan(1000);
  await page.getByText("Unpublish").click();
  await expect
    .poll(async () => (await guest.request.get(link)).status())
    .toBe(404);
  expect(await (await guest.request.get(link)).text()).not.toContain("Test Author");
  await guest.close();
});
test.beforeEach(async ({ page }) => {
  page.setDefaultTimeout(9000);
  page.on("pageerror", (error) => console.error(error.message));
  page.on("response", async (res) => {
    if (res.status() >= 400 && res.url().includes("/api/"))
      console.log(
        res.status(),
        new URL(res.url()).pathname,
        (await res.text().catch(() => "")).slice(0, 200),
      );
  });
});

test("private file ownership, redaction, published media and account removal", async ({
  page,
  browser,
}) => {
  const id = Date.now();
  await register(page, "files" + id + "@example.org");
  await page.getByText("Use sample").click();
  await expect(page.getByText("Personal information")).toBeVisible();
  const headers = { origin: "http://localhost:3000" };
  const upload = await page.request.post("/api/studio", {
    headers: { ...headers, "Content-Type": "application/pdf" },
    data: Buffer.from("%PDF-1.4\n%%EOF"),
  });
  expect(upload.ok()).toBeTruthy();
  const file = (await upload.json()).id;
  const r = (await (await page.request.get("/api/studio")).json()).rows[0];
  r.body.show = [];
  r.body.sections[1].items[0].files = [file];
  r.access = "public";
  r.slug = "files-" + id;
  const save = await page.request.post("/api/studio", { headers, data: r });
  expect(save.ok()).toBeTruthy();
  const visitor = await browser.newContext({
    baseURL: "http://localhost:3000",
  });
  const url = "/api/studio?file=" + file;
  expect((await visitor.request.get(url)).status()).toBe(404);
  expect((await visitor.request.get(url + "&slug=" + r.slug)).status()).toBe(
    404,
  );
  expect(
    await (await visitor.request.get("/p/" + r.slug)).text(),
  ).not.toContain(r.body.email);
  r.body.sections[1].items[0].visible = [file];
  r.revision++;
  expect(
    (await page.request.post("/api/studio", { headers, data: r })).ok(),
  ).toBeTruthy();
  expect(
    (await visitor.request.get(url + "&slug=" + r.slug)).ok(),
  ).toBeTruthy();
  await page.getByRole("button", { name: "Dashboard" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete account" }).click();
  await expect
    .poll(async () =>
      (await visitor.request.get(url + "&slug=" + r.slug)).status(),
    )
    .toBe(404);
  await visitor.close();
});

test("reduced motion, templates and mobile layout", async ({page})=>{
 await page.setViewportSize({width:390,height:844})
 await page.emulateMedia({reducedMotion:"reduce"})
 await page.goto("/")
 const gallery=page.locator("#gallery")
 for(const name of ["Ledger","Column","Terminal","Folio","Offset","Stack","Orbit","Sculpt"]){
 await gallery.getByRole("button",{name:new RegExp(name)}).click()
 await expect(gallery.locator("article")).toHaveClass(new RegExp(name))
 await expect(gallery.locator("h1")).toHaveText("Aarav Mehta")
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
 }
 await expect(gallery.locator("canvas")).toHaveCount(0)
 await gallery.getByText("View details",{exact:false}).first().click()
 await expect(gallery.locator("details[open]")).toHaveCount(1)
})

test("auth endpoint enforces invites and Studio imports stay private", async ({ page }) => {
  const email = "legacy" + Date.now() + "@example.org";
  const signup = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin: "http://localhost:3000" },
    data: { email, password, name: "Legacy" },
  });
  expect(signup.ok()).toBeFalsy();
  await register(page, email);
  await page.getByText("Import backup").click();
  await page.getByLabel("Studio v3 or Folio JSON").setInputFiles("sample.json");
  await expect(page.locator("article h1")).toHaveText("Aarav Mehta");
  const { rows } = await (await page.request.get("/api/studio")).json();
  expect(rows[0].access).toBe("private");
  expect(rows[0].body.sections.find((s: {kind:string}) => s.kind === "Experience").items).toHaveLength(3);
});
