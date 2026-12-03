import { test, expect } from "../fixtures/base.fixture.js";
import usersData from "../test-data/users.json" with { type: "json" };

test.describe.serial("Buildings Management Suite", () => {
  const newBuildingName = "Bharat Tech Lab " + Date.now().toString().slice(-4);

  test("TC-BLDG-01: Display registered buildings with facility icon and card layout", async ({
    loginPage,
    navbar,
    buildingsPage,
    page
  }) => {
    await loginPage.goto();
    await loginPage.login(usersData.admin.email, usersData.admin.password);
    await page.waitForURL(/.*\/dashboard/);

    await navbar.goToBuildings();

    // Verify building cards exist and display proper structure using CSS locators
    const cards = buildingsPage.buildingCards;
    await expect(cards.first()).toBeVisible({ timeout: 15000 });
    await expect(cards).not.toHaveCount(0);

    // Verify card structural components (building title, floor badge, address)
    const firstCard = cards.first();
    await expect(firstCard.locator("h4")).toBeVisible();
    await expect(firstCard.locator("p.text-xs, p.text-sm").first()).toBeVisible();

    await navbar.logout();
  });

  test("TC-BLDG-02: Filter buildings by Organization dropdown", async ({
    loginPage,
    navbar,
    buildingsPage,
    page
  }) => {
    await loginPage.goto();
    await loginPage.login(usersData.admin.email, usersData.admin.password);
    await page.waitForURL(/.*\/dashboard/);

    await navbar.goToBuildings();
    await expect(buildingsPage.buildingCards.first()).toBeVisible({ timeout: 15000 });

    // Dynamically retrieve the second option in the dropdown (first is 'All Organizations')
    const options = buildingsPage.orgFilterSelect.locator("option");
    await expect(options.nth(1)).toBeAttached({ timeout: 15000 });
    const optionCount = await options.count();
    if (optionCount > 1) {
      const targetOrg = (await options.nth(1).innerText()).trim();
      await buildingsPage.filterByOrganization(targetOrg);

      // Verify filtered cards are visible
      await expect(buildingsPage.buildingCards.first()).toBeVisible({ timeout: 15000 });

      // Verify "Showing buildings for:" text is not present (removed per design)
      await expect(page.locator("text=Showing buildings for")).toHaveCount(0);

      // Reset filter to All
      await buildingsPage.filterByOrganization("");
      await expect(buildingsPage.buildingCards.first()).toBeVisible({ timeout: 15000 });
    }

    await navbar.logout();
  });

  test("TC-BLDG-03: Pro & Admin add building inside Organization Edit view", async ({
    loginPage,
    navbar,
    organizationsPage,
    page
  }) => {
    await loginPage.goto();
    await loginPage.login(usersData.pro.email, usersData.pro.password);
    await page.waitForURL(/.*\/dashboard/);

    await navbar.goToOrganizations();
    await expect(organizationsPage.orgCards.first()).toBeVisible({ timeout: 15000 });

    // Open first organization dynamically using CSS selector
    await organizationsPage.orgCards.first().click();

    // Pro clicks Add Building inside organization view
    await expect(organizationsPage.addBuildingInOrgButton).toBeVisible({ timeout: 10000 });
    await organizationsPage.addBuildingFromOrg(newBuildingName);

    // Automatically redirected to buildings tab with the new building immediately visible
    await expect(page).toHaveURL(/.*tab=buildings/);
    await expect(page.locator(`div[role='button']:has(h4:has-text('${newBuildingName}'))`)).toBeVisible({ timeout: 15000 });

    await navbar.logout();
  });

  test("TC-BLDG-04: Edit building floors directory", async ({
    loginPage,
    navbar,
    buildingsPage,
    toast,
    page
  }) => {
    await loginPage.goto();
    await loginPage.login(usersData.pro.email, usersData.pro.password);
    await page.waitForURL(/.*\/dashboard/);

    await navbar.goToBuildings();
    await expect(buildingsPage.buildingCards.first()).toBeVisible({ timeout: 15000 });
    await buildingsPage.openBuilding(newBuildingName);

    // Add new floor
    await buildingsPage.addNewFloor("Executive Sky Deck");
    await buildingsPage.saveChangesButton.click();

    await toast.expectSuccess(`Building "${newBuildingName}" updated successfully!`);

    await navbar.logout();
  });

  test("TC-BLDG-05: Admin deletes building without alert prompts", async ({
    loginPage,
    navbar,
    buildingsPage,
    toast,
    page
  }) => {
    await loginPage.goto();
    await loginPage.login(usersData.admin.email, usersData.admin.password);
    await page.waitForURL(/.*\/dashboard/);

    await navbar.goToBuildings();
    await expect(buildingsPage.buildingCards.first()).toBeVisible({ timeout: 15000 });
    await buildingsPage.openBuilding(newBuildingName);

    // Admin deletes building
    await expect(buildingsPage.deleteBuildingButton).toBeVisible({ timeout: 10000 });
    await buildingsPage.deleteBuildingButton.click();

    await toast.expectSuccess(`Building "${newBuildingName}" deleted successfully!`);
    await expect(page.locator(`div[role='button']:has(h4:has-text('${newBuildingName}'))`)).toHaveCount(0);

    await navbar.logout();
  });

  test("TC-BLDG-06: Browser Back button from building returns to buildings list", async ({
    loginPage,
    navbar,
    buildingsPage,
    page
  }) => {
    await loginPage.goto();
    await loginPage.login(usersData.admin.email, usersData.admin.password);
    await page.waitForURL(/.*\/dashboard/);

    await navbar.goToBuildings();
    await expect(page).toHaveURL(/.*tab=buildings/);
    await expect(buildingsPage.orgFilterSelect).toBeVisible({ timeout: 15000 });
    await expect(buildingsPage.buildingCards.first()).toBeVisible({ timeout: 15000 });

    // Open first building card dynamically using structural CSS selector
    const firstCard = buildingsPage.buildingCards.first();
    const firstBuildingTitle = (await firstCard.locator("h4").innerText()).trim();
    await firstCard.click();
    await expect(page).toHaveURL(/.*building=/);

    // Press browser back button
    await page.goBack();
    await expect(page).toHaveURL(/.*tab=buildings$/);
    await expect(
      page
        .locator("div[role='button']")
        .filter({ has: page.locator("h4", { hasText: firstBuildingTitle }) })
        .first()
    ).toBeVisible({ timeout: 15000 });

    await navbar.logout();
  });
});

test.describe("Buildings Enhancements Suite (Search, Bookmarks & Card Actions)", () => {
  test.beforeEach(async ({ loginPage, navbar, buildingsPage, page }) => {
    await loginPage.goto();
    await loginPage.login(usersData.admin.email, usersData.admin.password);
    await expect(page).toHaveURL(/.*\/dashboard/, { timeout: 15000 });
    await navbar.goToBuildings();
    await expect(page).toHaveURL(/.*tab=buildings/, { timeout: 15000 });
    await expect(buildingsPage.buildingSearchInput).toBeVisible({ timeout: 15000 });
    await expect(buildingsPage.buildingCards.first()).toBeVisible({ timeout: 15000 });
  });

  test("TC-BLDG-07: Search buildings dynamically in Buildings filter bar", async ({
    buildingsPage,
    navbar
  }) => {
    const firstTitle = (await buildingsPage.buildingCards.first().locator("h4").innerText()).trim();
    const queryTerm = firstTitle.split(" ")[0];

    await expect(buildingsPage.buildingSearchInput).toBeVisible();
    await buildingsPage.buildingSearchInput.fill(queryTerm);

    await expect(
      buildingsPage.buildingCards.filter({ has: buildingsPage.page.locator("h4", { hasText: firstTitle }) }).first()
    ).toBeVisible();

    // Non-matching query displays empty state
    await buildingsPage.buildingSearchInput.fill("NonExistentBuildingXYZ999");
    await expect(buildingsPage.buildingCards).toHaveCount(0);
    await expect(buildingsPage.page.locator("h3:has-text('No buildings found')")).toBeVisible();

    // Clear search restores cards
    await buildingsPage.buildingSearchInput.fill("");
    await expect(buildingsPage.buildingCards.first()).toBeVisible();

    await navbar.logout();
  });

  test("TC-BLDG-08: Bookmark building card and filter bookmarked buildings", async ({
    buildingsPage,
    navbar
  }) => {
    const firstCard = buildingsPage.buildingCards.first();
    const firstTitle = (await firstCard.locator("h4").innerText()).trim();

    // Bookmark the first building card
    const bookmarkBtn = firstCard.locator("button[aria-label='Bookmark building']");
    await expect(bookmarkBtn).toBeVisible();
    await bookmarkBtn.click();

    // Toggle bookmark filter icon on
    await expect(buildingsPage.bookmarkFilterButton).toBeVisible();
    await buildingsPage.bookmarkFilterButton.click();
    await expect(buildingsPage.bookmarkFilterButton).toHaveAttribute("aria-pressed", "true");

    // Bookmarked building should be visible in filtered list
    await expect(
      buildingsPage.buildingCards.filter({ has: buildingsPage.page.locator("h4", { hasText: firstTitle }) }).first()
    ).toBeVisible();

    // Remove bookmark and turn off filter to keep state clean
    const removeBtn = buildingsPage.buildingCards.first().locator("button[aria-label='Remove bookmark']");
    await removeBtn.click();
    await buildingsPage.bookmarkFilterButton.click();
    await expect(buildingsPage.bookmarkFilterButton).toHaveAttribute("aria-pressed", "false");

    await navbar.logout();
  });

  test("TC-BLDG-09: Open Building Information modal from card three-dot menu", async ({
    buildingsPage,
    navbar,
    page
  }) => {
    const firstCard = buildingsPage.buildingCards.first();
    const firstTitle = (await firstCard.locator("h4").innerText()).trim();

    const menuBtn = firstCard.locator("button[aria-label='Building actions']");
    await expect(menuBtn).toBeVisible();
    await menuBtn.click();

    const infoOption = page.locator("button:has-text('Building Information')");
    await expect(infoOption).toBeVisible();
    await infoOption.click();

    // Verify Building Details modal opens with the building name
    await expect(page.locator(`.fixed:has-text('${firstTitle}')`)).toBeVisible({ timeout: 10000 });

    // Close modal
    const closeModalBtn = page.locator(".fixed button:has-text('Close'), .fixed button:has-text('✕')").first();
    await closeModalBtn.click();

    await navbar.logout();
  });

  test("TC-BLDG-10: Navigate to Edit Building from card three-dot menu", async ({
    buildingsPage,
    navbar,
    page
  }) => {
    const firstCard = buildingsPage.buildingCards.first();
    const menuBtn = firstCard.locator("button[aria-label='Building actions']");
    await menuBtn.click();

    const editOption = page.locator("button:has-text('Edit Building')");
    await expect(editOption).toBeVisible();
    await editOption.click();

    await expect(page).toHaveURL(/.*building=/);
    await expect(buildingsPage.backButton).toBeVisible({ timeout: 10000 });

    await buildingsPage.backToBuildings();
    await navbar.logout();
  });
});
