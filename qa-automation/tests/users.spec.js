import { test, expect } from "../fixtures/base.fixture.js";
import { LoginPage } from "../pages/LoginPage.js";
import { AdminDashboardPage } from "../pages/AdminDashboardPage.js";
import { Toast } from "../components/Toast.js";
import usersData from "../test-data/users.json" with { type: "json" };

test.describe.serial("Admin - Manage Users Suite", () => {
  let page;
  let adminPage;

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    const loginPage = new LoginPage(page);
    adminPage = new AdminDashboardPage(page);

    await loginPage.goto();
    await loginPage.login(usersData.admin.email, usersData.admin.password);
    await page.waitForURL(/.*\/dashboard/);
    await adminPage.expectPageLoaded();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test("TC-MANAGE-01: View users table with registered status badges", async () => {
    await adminPage.openManageUsers();
    await expect(adminPage.manageUsersTable.tableTitle).toBeVisible();

    await adminPage.manageUsersTable.expectUserPresent(usersData.admin.email);
    await adminPage.manageUsersTable.expectUserPresent(usersData.plus.email);
    await adminPage.manageUsersTable.expectUserPresent(usersData.pro.email);
  });

  test("TC-MANAGE-02: Self-deletion guardrail prevents logged-in admin from deleting themselves", async () => {
    const isProtected = await adminPage.manageUsersTable.isSelfProtected(usersData.admin.email);
    expect(isProtected).toBe(true);

    const adminRow = adminPage.manageUsersTable.getRowByEmail(usersData.admin.email);
    await expect(adminRow.locator("button:has-text('Delete')")).not.toBeVisible();
  });

  test("TC-MANAGE-03: Close Manage Users section using ✕ button", async () => {
    await adminPage.manageUsersTable.close();
    await expect(adminPage.manageUsersTable.tableTitle).not.toBeVisible();
  });
});

test.describe.serial("Admin - Add User Suite", () => {
  let page;
  let adminPage;
  let toast;

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    const loginPage = new LoginPage(page);
    adminPage = new AdminDashboardPage(page);
    toast = new Toast(page);

    await loginPage.goto();
    await loginPage.login(usersData.admin.email, usersData.admin.password);
    await page.waitForURL(/.*\/dashboard/);
    await adminPage.expectPageLoaded();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test("TC-ADDUSER-01: Admin opens modal and verifies role selection options", async () => {
    await adminPage.openAddUser();

    await expect(adminPage.addUserModal.plusRadio).toBeVisible();
    await expect(adminPage.addUserModal.proRadio).toBeVisible();
    await expect(adminPage.addUserModal.adminRadio).toBeVisible();

    await adminPage.addUserModal.close();
    await adminPage.addUserModal.expectHidden();
  });

  test("TC-ADDUSER-02: Prevent adding user if email already exists in database", async () => {
    await adminPage.openAddUser();

    await adminPage.addUserModal.fillForm({
      name: "Existing Plus User",
      email: usersData.plus.email,
      role: "plus"
    });
    await adminPage.addUserModal.submit();

    await toast.expectError(`User with email "${usersData.plus.email}" already exists`);
    await adminPage.addUserModal.close();
  });

  test("TC-ADDUSER-03: Close Add User modal using Cancel button", async () => {
    await adminPage.openAddUser();
    await adminPage.addUserModal.cancel();
    await adminPage.addUserModal.expectHidden();
  });
});

test.describe.serial("Admin - Role Management Suite", () => {
  let page;
  let adminPage;
  let toast;

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    const loginPage = new LoginPage(page);
    adminPage = new AdminDashboardPage(page);
    toast = new Toast(page);

    await loginPage.goto();
    await loginPage.login(usersData.admin.email, usersData.admin.password);
    await page.waitForURL(/.*\/dashboard/);
    await adminPage.expectPageLoaded();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test("TC-ROLE-01: Self-demotion guardrail prevents logged-in admin from altering own role", async () => {
    await adminPage.openRoleManagement();

    const isSelf = await adminPage.roleManagementSection.isSelfProtected(usersData.admin.email);
    expect(isSelf).toBe(true);

    await adminPage.roleManagementSection.changeRole(usersData.admin.email, "plus");
    await toast.expectError(
      "You cannot change your own access level to prevent locking yourself out of Admin Dashboard."
    );
  });

  test("TC-ROLE-02: Admin successfully updates role of a registered user", async () => {
    await adminPage.roleManagementSection.selectUserToEdit(usersData.plus.email);

    await adminPage.roleManagementSection.changeRole(usersData.plus.email, "pro");
    await toast.expectSuccess(`User ${usersData.plus.email} role changed to PRO successfully!`);

    await adminPage.roleManagementSection.selectUserToEdit(usersData.plus.email);
    await adminPage.roleManagementSection.changeRole(usersData.plus.email, "plus");
    await toast.expectSuccess(`User ${usersData.plus.email} role changed to PLUS successfully!`);
  });

  test("TC-ROLE-03: Close Role Management section using ✕ button", async () => {
    await adminPage.roleManagementSection.close();
    await expect(adminPage.roleManagementSection.sectionTitle).not.toBeVisible();
  });
});

test.describe.serial("Users Archive Workflow Suite", () => {
  test("TC-USER-ARCH-01: Verify top-right Users controls & Active Users card layout", async ({
    loginPage,
    navbar,
    page
  }) => {
    await loginPage.goto();
    await loginPage.login(usersData.admin.email, usersData.admin.password);
    await expect(page).toHaveURL(/.*\/dashboard/, { timeout: 15000 });

    await navbar.goToUsers();
    await expect(page).toHaveURL(/.*tab=users/);

    const searchInput = page.locator("input[aria-label='Search users']");
    const addUserBtn = page.locator("button:has-text('Add User')");
    const statusDropdown = page.locator("select[aria-label='Filter users by status']");

    await expect(searchInput).toBeVisible();
    await expect(addUserBtn).toBeVisible();
    await expect(statusDropdown).toBeVisible();
    await expect(statusDropdown).toHaveValue("active");

    const adminCard = page.locator("div.bg-white.rounded-xl", { hasText: usersData.admin.email }).first();
    await expect(adminCard).toBeVisible({ timeout: 15000 });
    await expect(adminCard.locator("text=Archived")).toHaveCount(0);

    await navbar.logout();
  });

  test("TC-USER-ARCH-02: Search users dynamically in Users section", async ({
    loginPage,
    navbar,
    page
  }) => {
    await loginPage.goto();
    await loginPage.login(usersData.admin.email, usersData.admin.password);
    await expect(page).toHaveURL(/.*\/dashboard/, { timeout: 15000 });

    await navbar.goToUsers();

    const searchInput = page.locator("input[aria-label='Search users']");
    await searchInput.fill(usersData.admin.email);

    await expect(page.locator("div.bg-white.rounded-xl", { hasText: usersData.admin.email }).first()).toBeVisible({
      timeout: 15000
    });

    await searchInput.fill("NoSuchUserXYZ999");
    await expect(page.locator("text=No active users matched")).toBeVisible();

    await searchInput.fill("");
    await navbar.logout();
  });

  test("TC-USER-ARCH-03: Archive user from Manage Users and Activate from Archived Users card", async ({
    loginPage,
    navbar,
    adminPage,
    toast,
    page
  }) => {
    await loginPage.goto();
    await loginPage.login(usersData.admin.email, usersData.admin.password);
    await expect(page).toHaveURL(/.*\/dashboard/, { timeout: 15000 });

    await navbar.goToUsers();

    await adminPage.openManageUsers();
    await adminPage.manageUsersTable.tableRows.first().waitFor({ state: "visible", timeout: 15000 });

    // Ensure Plus user starts in Active state if left archived by a previous failed run
    const plusRow = adminPage.manageUsersTable.getRowByEmail(usersData.plus.email);
    const activateInTable = plusRow.locator("button:has-text('Activate')");
    if (await activateInTable.isVisible().catch(() => false)) {
      await activateInTable.click();
      await toast.expectSuccess("restored to Active Users");
    }

    await expect(plusRow.locator("button:has-text('Archive')")).toBeVisible();
    await expect(plusRow.locator("button:has-text('Delete')")).toBeVisible();

    await adminPage.manageUsersTable.archiveUser(usersData.plus.email);
    await toast.expectSuccess("moved to Archived Users");

    const statusDropdown = page.locator("select[aria-label='Filter users by status']");
    await statusDropdown.selectOption("archived");

    const archivedCard = page
      .locator("div.bg-white.rounded-xl:has(h4):has(button:has-text('Activate'))", { hasText: usersData.plus.email })
      .first();
    await expect(archivedCard).toBeVisible({ timeout: 15000 });
    await expect(archivedCard.getByText("Archived", { exact: true })).toBeVisible();

    const activateBtn = archivedCard.locator("button:has-text('Activate')");
    await expect(activateBtn).toBeVisible();

    await activateBtn.click();
    await toast.expectSuccess("restored to Active Users");

    await statusDropdown.selectOption("active");
    await expect(page.locator("div.bg-white.rounded-xl", { hasText: usersData.plus.email }).first()).toBeVisible({
      timeout: 15000
    });

    await adminPage.manageUsersTable.close();
    await navbar.logout();
  });
});
