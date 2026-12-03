import { test, expect } from "../fixtures/base.fixture.js";
import usersData from "../test-data/users.json" with { type: "json" };
import invalidData from "../test-data/invalid-data.json" with { type: "json" };

test.describe("Intentional Failure Demo Suite", () => {
  test("TC-FAIL-01: Verify incorrect navbar brand title (expected to fail)", async ({
    loginPage,
    navbar,
    page
  }) => {
    await loginPage.goto();
    await loginPage.expectPageLoaded();
    await loginPage.login(usersData.admin.email, usersData.admin.password);
    await expect(page).toHaveURL(/.*\/dashboard/);

    // Intentionally wrong assertion: actual brand title is "FirebaseApp"
    await expect(navbar.brandTitle).toHaveText("WrongAppTitle");
  });

  test("TC-FAIL-02: Verify incorrect empty-credentials warning toast (expected to fail)", async ({
    loginPage,
    toast
  }) => {
    await loginPage.goto();
    await loginPage.expectPageLoaded();
    await loginPage.login(
      invalidData.emptyCredentials.email,
      invalidData.emptyCredentials.password
    );

    // Intentionally wrong assertion: actual warning is "Please enter email and password"
    await toast.expectWarning("Incorrect warning text");
  });

  test("TC-FAIL-03: Expect card count for non-existent organization search (expected to fail)", async ({
    loginPage,
    navbar,
    organizationsPage,
    page
  }) => {
    await loginPage.goto();
    await loginPage.expectPageLoaded();
    await loginPage.login(usersData.admin.email, usersData.admin.password);
    await expect(page).toHaveURL(/.*\/dashboard/);

    await navbar.goToOrganizations();
    await expect(organizationsPage.orgCards.first()).toBeVisible({ timeout: 15000 });

    await organizationsPage.search("NonExistentOrgXYZ999");

    // Intentionally wrong assertion: search yields 0 cards, not 1
    await expect(organizationsPage.orgCards).toHaveCount(1);
  });
});
