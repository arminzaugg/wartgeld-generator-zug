import { test, expect, type Page } from "@playwright/test";

// The Swiss Post address search is down: every lookup answers with a server error.
// Returns the search texts that reached the lookup service.
const lookupIsDown = async (page: Page) => {
  const searched: string[] = [];
  await page.route("**/api/address", route => {
    searched.push(JSON.parse(route.request().postData() ?? "{}").searchTerm);
    return route.fulfill({ status: 502, json: { error: "Address lookup failed" } });
  });
  return searched;
};

const addressSearch = (page: Page) => page.getByPlaceholder("Strasse und Hausnummer");
const municipality = (page: Page) => page.getByLabel("Zuständige Gemeinde");
// The toggle under the field (the failed search offers a second button of the same name inside its list).
const manualToggle = (page: Page) => page.getByRole("button", { name: "Adresse manuell eingeben" }).last();

const typeAddressByHand = async (page: Page, street: string, plz: string, ort: string) => {
  await page.getByLabel("Strasse und Nr.").fill(street);
  await page.getByLabel("PLZ", { exact: true }).fill(plz);
  await page.getByLabel("Ort", { exact: true }).fill(ort);
};

test("with the address search down, an invoice is made from an address typed by hand", { tag: ["@FR-01.01", "@FR-01.03"] }, async ({ page }) => {
  const searched = await lookupIsDown(page);
  await page.goto("/");

  await page.getByLabel("Vorname").fill("Anna");
  await page.getByLabel("Nachname").fill("Muster");
  await manualToggle(page).click();
  await expect(page.getByLabel("Strasse und Nr."), "focus moves to the street").toBeFocused();
  await typeAddressByHand(page, "Dorfstrasse 3", "6319", "Allenwinden");

  await expect(municipality(page)).toBeEnabled();
  await expect(municipality(page)).toHaveValue("1701");
  await expect(page.getByText("Einwohnergemeinde Baar")).toBeVisible();

  await page.getByLabel("Geburtsdatum").fill("2026-10-01");
  await page.getByText("Betreuung der Gebärenden zuhause").click();
  await page.getByRole("button", { name: "Rechnung generieren" }).click();

  const preview = page.locator("iframe");
  await expect(preview).toHaveAttribute("src", /^data:application\/pdf/, { timeout: 15_000 });
  const pdf = Buffer.from(((await preview.getAttribute("src")) ?? "").split(",")[1], "base64").toString("latin1");
  expect(pdf).toContain("(Dorfstrasse 3, 6319 Allenwinden)");
  expect(pdf).toContain("(Einwohnergemeinde Baar)");
  expect(searched, "nothing typed by hand reaches the address search").toEqual([]);
});

test("a failed search says so and offers manual entry, with the mouse and with the keyboard", { tag: ["@FR-01.02"] }, async ({ page }) => {
  await lookupIsDown(page);
  await page.goto("/");

  await addressSearch(page).fill("Bahnhofstr");
  await expect(page.getByText("Adresssuche nicht erreichbar")).toBeVisible({ timeout: 5_000 });
  await expect(page.getByText("Fehler bei der Adresssuche").first()).toBeVisible();

  const offer = page.locator(".street-lookup").getByRole("button", { name: "Adresse manuell eingeben" });
  await offer.click();
  await expect(page.getByLabel("Strasse und Nr.")).toBeFocused();

  await page.getByRole("button", { name: "Adresse suchen" }).click();
  await addressSearch(page).fill("Seestr");
  await expect(page.getByText("Adresssuche nicht erreichbar")).toBeVisible({ timeout: 5_000 });
  // Keyboard only: from the search, Tab passes the clear button and reaches the offer.
  await addressSearch(page).press("Tab");
  await page.keyboard.press("Tab");
  await expect(offer).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Strasse und Nr.")).toBeFocused();
});

test("switching back to the search starts empty and sends nothing typed by hand", { tag: ["@FR-01.01"] }, async ({ page }) => {
  const searched = await lookupIsDown(page);
  await page.goto("/");
  await manualToggle(page).click();
  await typeAddressByHand(page, "Dorfstrasse 3", "6319", "Allenwinden");

  await page.getByRole("button", { name: "Adresse suchen" }).click();

  await expect(addressSearch(page)).toHaveValue("");
  await expect(addressSearch(page)).toBeFocused();
  await expect(municipality(page)).toBeDisabled();
  await page.waitForTimeout(600); // longer than the typing pause before a lookup
  expect(searched).toEqual([]);
});

test("a hand-typed postcode outside the Canton of Zug is refused", { tag: ["@FR-01.01"] }, async ({ page }) => {
  await lookupIsDown(page);
  await page.goto("/");
  await manualToggle(page).click();
  await typeAddressByHand(page, "Bahnhofstrasse 1", "8001", "Zürich");

  await page.getByRole("button", { name: "Rechnung generieren" }).click();

  await expect(page.getByRole("button", { name: "PLZ: Diese PLZ liegt nicht im Kanton Zug" })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
});
