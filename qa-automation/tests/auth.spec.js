import { test, expect } from "../fixtures/base.fixture.js";
import usersData from "../test-data/users.json" with { type: "json" };
import invalidData from "../test-data/invalid-data.json" with { type: "json" };

test.describe("Authentication - Login Suite", () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.goto();
    await loginPage.expectPageLoaded();
  });

  test("TC-LOGIN-01: Admin user logs in and accesses Admin Dashboard", async ({
    loginPage,
    dashboardPage,
    navbar,
    page
  }) => {
    await loginPage.login(usersData.admin.email, usersData.admin.password);
    await expect(page).toHaveURL(/.*\/dashboard/);
    await dashboardPage.expectAdminDashboard();
    await navbar.logout();
  });

  test("TC-LOGIN-02: Plus user logs in and accesses Plus Dashboard", async ({
    loginPage,
    dashboardPage,
    navbar,
    page
  }) => {
    await loginPage.login(usersData.plus.email, usersData.plus.password);
    await expect(page).toHaveURL(/.*\/dashboard/);
    await dashboardPage.expectPlusDashboard();
    await navbar.logout();
  });

  test("TC-LOGIN-03: Pro user logs in and accesses Pro Dashboard", async ({
    loginPage,
    dashboardPage,
    navbar,
    page
  }) => {
    await loginPage.login(usersData.pro.email, usersData.pro.password);
    await expect(page).toHaveURL(/.*\/dashboard/);
    await dashboardPage.expectProDashboard();
    await navbar.logout();
  });

  test("TC-LOGIN-04: Show warning toast on empty credentials", async ({
    loginPage,
    toast
  }) => {
    await loginPage.login(
      invalidData.emptyCredentials.email,
      invalidData.emptyCredentials.password
    );
    await toast.expectWarning("Please enter email and password");
  });

  test("TC-LOGIN-05: Reject non-existent user with invalid credentials toast", async ({
    loginPage,
    toast,
    page
  }) => {
    await loginPage.login(
      invalidData.nonExistentUser.email,
      invalidData.nonExistentUser.password
    );
    await toast.expectError("Invalid email or password");
    await expect(page).toHaveURL(/.*\/login/);
  });
});

test.describe("Authentication - Signup Suite", () => {
  test.beforeEach(async ({ signupPage }) => {
    await signupPage.goto();
    await signupPage.expectPageLoaded();
  });

  test("TC-SIGNUP-01: Show warning if email or password is empty", async ({
    signupPage,
    toast
  }) => {
    await signupPage.signup(
      invalidData.emptyCredentials.email,
      invalidData.emptyCredentials.password
    );
    await toast.expectWarning("Please enter email and password");
  });

  test("TC-SIGNUP-02: Show warning if password is less than 6 characters", async ({
    signupPage,
    toast
  }) => {
    await signupPage.signup(
      invalidData.shortPassword.email,
      invalidData.shortPassword.password
    );
    await toast.expectWarning("Password must be at least 6 characters");
  });

  test("TC-SIGNUP-03: Inform user and redirect to login if account is already registered", async ({
    signupPage,
    toast,
    page
  }) => {
    await signupPage.signup(usersData.plus.email, usersData.plus.password);

    await toast.expectMessage("Email is already registered. Please go to Login.");
    await expect(page).toHaveURL(/.*\/login/);
  });

  test("TC-SIGNUP-04: Click 'Login' link navigates to /login page", async ({
    signupPage,
    loginPage,
    page
  }) => {
    await signupPage.clickLoginLink();
    await expect(page).toHaveURL(/.*\/login/);
    await loginPage.expectPageLoaded();
  });
});

test.describe("Authentication - Logout & Session Guards", () => {
  test("TC-LOGOUT-01: Successfully logout from Dashboard", async ({
    loginPage,
    navbar,
    page
  }) => {
    await loginPage.goto();
    await loginPage.login(usersData.plus.email, usersData.plus.password);
    await expect(page).toHaveURL(/.*\/dashboard/);

    await navbar.logout();
    await expect(page).toHaveURL(/.*(\/|\/login)$/);

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/.*\/login/);
  });

  test("TC-LOGOUT-02: Protected route redirects unauthenticated user to /login", async ({
    page
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/.*\/login/);
  });
});
