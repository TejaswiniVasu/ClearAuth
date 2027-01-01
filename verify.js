import "./server.js";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
let success = false;
try {
  const ctx = await browser.newContext({
    viewport: { width: 1420, height: 940 },
  });
  const pages = [];
  let post = 0,
    reads = 0;
  for (let i = 0; i < 3; i++) {
    const p = await ctx.newPage();
    pages.push(p);
    p.setDefaultTimeout(11000);
    p.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 160)));
    p.on("console", (m) => {
      if (["error", "warning"].includes(m.type()))
        console.log(m.text().slice(0, 145));
    });
    p.on("request", (r) => {
      if (r.method() === "POST" && r.url().includes("/v1/")) {
        post++;
        const x = r.postDataJSON();
        console.log(
          i,
          x.tools?.map((t) => t.function.name),
          x.messages.at(-1).role,
        );
      }
      if (
        !i &&
        new URL(r.url()).port !== String(process.env.CLEARAUTH_PORT || 6130) &&
        r.url().startsWith("http")
      )
        reads++;
    });
    await p.goto(
      "http://127.0.0.1:" +
        (Number(process.env.CLEARAUTH_PORT || 6130) + i) +
        "/",
    );
    await p.getByText(/Browser runtime ready/).waitFor();
  }
  const [c, p, f] = pages;
  const click = (a, t = c) => t.locator('[data-act="' + a + '"]').click();
  await c.bringToFront();
  assert.equal(reads, 0);
  await click("consent");
  await click("allow");
  await c.locator('[data-act="add:note"]').waitFor();
  await c.screenshot({ path: "reports/clinic.png" });
  for (let i = 0; i < 7; i++) await c.selectOption("#language", String(i));
  await c.selectOption("#language", "0");
  for (const [i, t] of [p, f].entries())
    await t.screenshot({ path: "reports/partner" + i + ".png" });
  await click("add:note");
  await click("attach:note");
  await click("review");
  await click("sign");
  await c.locator("[data-act=export]").waitFor();
  await click("publish", p);
  await c.locator('[data-act="add:attestation"]').waitFor();
  assert.equal(await c.locator("[data-act=export]").count(), 0);
  await click("add:attestation");
  await click("attach:attestation");
  await click("review");
  await click("sign");
  const [file] = await Promise.all([
    c.waitForEvent("download"),
    click("export"),
  ]);
  assert.equal(
    JSON.parse(fs.readFileSync(await file.path())).simulation.policy.version,
    2,
  );
  await click("publish", f);
  await click("check");
  await c.getByText(/Needs attention.*Stock unavailable/).waitFor();
  await click("replay");
  await click("next");
  await click("cancel");
  await click("revoke");
  console.log("workflow passed", reads);
  for (const [i, t] of pages.entries()) {
    await t.bringToFront();
    await t.click("#ai");
    await t.fill(
      "#ns-input",
      ["Inspect packet CA-101", "Read policy RX-01", "Check supply RX-01"][i],
    );
    await t.click("#ns-send");
    await t.waitForTimeout(5000);
    console.log((await t.locator("#agent-app").innerText()).slice(-340));
  }
  await c.bringToFront();
  await c.fill("#ns-input", "Ask PolicyLens for RX-01");
  await c.click("#ns-send");
  await c.getByRole("button", { name: "Allow", exact: true }).click();
  await c.waitForTimeout(6500);
  console.log(
    "Remote",
    (await c.locator("#agent-app").innerText()).slice(-430),
  );
  console.log("LLM requests", post);
  assert.match(
    await c.locator("#agent-app").innerText(),
    /Provider attestation/,
  );
  await click("prompt:Ask PharmaLink for RX-01");
  await c.click("#ns-send");
  await c.getByRole("button", { name: "Allow", exact: true }).click();
  await c
    .getByText(/Available units: 0/)
    .first()
    .waitFor();
  console.log("Both remote networks responded", post);
  assert.ok(post >= 14);
  for (const [i, t] of pages.entries()) {
    await t.setViewportSize({ width: 390, height: 844 });
    await t.click("#closeAI");
    await t.screenshot({ path: "reports/mobile" + i + ".png" });
    assert.equal(
      await t.evaluate(() => document.documentElement.scrollWidth),
      390,
    );
  }
  success = true;
} finally {
  await browser.close();
  if (success) process.exit(0);
  else setTimeout(() => process.exit(1), 300);
}
