import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await browser.newPage({ viewport: { width: 1440, height: 990 } });
p.setDefaultTimeout(15000);
p.on("pageerror", console.error);
p.on("response", (r) => {
  if (r.status() > 399) console.log(r.status(), r.url());
});
await p.goto(process.env.TEST_URL);
await p.getByLabel("App password").fill(process.env.APP_PASSWORD);
await p.getByText("Continue in demo mode").click();
const click = (x) => p.getByText(x, { exact: true }).first().click();
await p.waitForSelector(".docrow");
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: "/tmp/home.png" });
await click("Strawberry Fruit Preparation Trial");
await p.waitForSelector(".preview img");
await p
  .locator(".preview img")
  .first()
  .screenshot({ path: "/tmp/preview.png" });
await click("Export");
for (const fmt of ["PDF", "DOCX"]) {
  const dl = p.waitForEvent("download");
  await click("Download " + fmt);
  await (await dl).saveAs("/tmp/report." + fmt.toLowerCase());
}
await click("Generate Email");
await p.waitForSelector(".modal textarea");
console.log(await p.locator(".modal textarea").inputValue());
await p.getByTitle("Close", { exact: true }).click();
await click("Home");
await click("Start with your notes");
await p
  .locator(".modal textarea")
  .fill(
    "Trial objective: Check viscosity. Compare color.\nObservations: Even color.",
  );
await click("Suggest template");
await click("Review fields");
await p.getByLabel("Document title").fill("New trial");
await p.locator("input[type=file]").first().setInputFiles("/tmp/home.png");
await p.waitForSelector("img.thumb");
await p.getByText("Saved", { exact: true }).waitFor();
await p.reload();
await click("New trial");
await p.waitForSelector("img.thumb");
await p.getByLabel("Trial objective", { exact: true }).waitFor();
await click("Generate document");
await click("Trial objective");
await click("Make this shorter");
await click("Suggest revision");
await click("Accept");
await click("Undo");
await click("Home");
await click("Create Document");
await click("Custom Document");
await p.locator(".modal textarea").fill("Weekly crate count");
await click("Suggest questions");
await click("Save template & start");
await p.getByLabel("Key facts").fill("Three crates");
await click("Generate document");
await p.waitForSelector(".preview img");
await click("Templates");
await p.getByText("Weekly crate count", { exact: true }).waitFor();
await p.setViewportSize({ width: 390, height: 840 });
await click("Home");
await p.waitForSelector(".docrow");
await p.screenshot({ path: "/tmp/mob.png" });
await click("Sign out");
await p.getByLabel("App password").fill(process.env.APP_PASSWORD);
await click("Continue in demo mode");
await p.getByText("New trial", { exact: true }).waitFor();
await browser.close();
