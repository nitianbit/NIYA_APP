import { expect, test, type Page } from '@playwright/test';
import type { Overview } from '../src/lib/api';

const bearer = 'browser-test-access-token';
const employee: Overview['profile'] = {
  id: 'employee-1', fullName: 'Priya Example', employeeCode: 'EX-001',
  email: 'priya@example.test', phone: '+919000000001', gender: 'Female',
  dateOfBirth: 19900110, department: 'Operations', dateOfJoining: 20200115,
  corporateName: 'Example Industries',
};
const father = {
  id: 'dependent-1', fullName: 'Ravi Example', relation: 'Father',
  gender: 'Male', dateOfBirth: 19600220,
};
const logoPath = '/api/corporate-logos/0123456789abcdef01234567';
const overview: Overview = {
  profile: employee,
  family: [father],
  covers: [{
    id: 'base-1', name: 'Example Base GMI', type: 'base',
    periodStart: 20260101, periodEnd: 20261231,
    sumInsured: 500000, parentCoverLimit: 300000,
    members: [{ ...employee, relation: 'Self' }, father],
  }, {
    id: 'topup-1', name: 'Example Optional Top-up', type: 'topup',
    periodStart: 20260101, periodEnd: 20261231,
    sumInsured: 1000000, parentCoverLimit: 400000,
    members: [{ ...employee, relation: 'Self' }, father],
  }],
};

async function mockApi(page: Page, data: Overview = overview) {
  const state = { unauthorized: false, wrongCode: false, requests: 0, verifications: 0, reads: 0 };
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === '/api/employee/app/auth/otp/request') {
      state.requests += 1;
      expect(request.method()).toBe('POST');
      expect(request.postDataJSON()).toEqual({ identifier: employee.email });
      await route.fulfill({ json: { cooldownSeconds: 60 } });
      return;
    }
    if (path === '/api/employee/app/auth/otp/verify') {
      state.verifications += 1;
      expect(request.method()).toBe('POST');
      expect(request.postDataJSON()).toEqual({ identifier: employee.email, code: '123456' });
      await route.fulfill(state.wrongCode
        ? { status: 400, json: { message: 'The verification code is not correct.' } }
        : { json: { accessToken: bearer } });
      return;
    }
    if (path === logoPath) {
      await route.fulfill({ contentType: 'image/png', body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==', 'base64',
      ) });
      return;
    }
    if (path === '/api/employee/app/overview') {
      state.reads += 1;
      expect(request.headers().authorization).toBe(`Bearer ${bearer}`);
      await route.fulfill(state.unauthorized
        ? { status: 401, json: { message: 'Your session has expired. Please sign in again.' } }
        : { json: data });
      return;
    }
    throw new Error(`Unexpected employee-app request: ${request.method()} ${path}`);
  });
  return state;
}

async function enterCode(page: Page) {
  await page.goto('/');
  await page.getByLabel('Email or mobile number', { exact: true }).fill(employee.email);
  await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
  await expect(page.getByLabel('Verification code', { exact: true })).toBeVisible();
  await page.getByLabel('Verification code', { exact: true }).fill('123456');
}

async function signIn(page: Page) {
  await enterCode(page);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Priya', exact: true })).toBeVisible();
}

test('employee signs in, sees their family and separate covers, and signs out', async ({ page }) => {
  const state = await mockApi(page);
  await signIn(page);
  await expect(page.getByText('Example Industries', { exact: true })).toBeVisible();
  await expect(page.getByText('2 covered members', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'View e-cards', exact: true })).toHaveAttribute('href', '#/ecards');
  await expect(page.getByRole('link', { name: 'Claims', exact: true })).toHaveCount(0);

  const familyLink = page.getByRole('link', { name: /View family/ });
  const familyPanel = page.getByRole('region', { name: 'Your family', exact: true });
  await expect(familyPanel.locator('.relationship-avatar')).toHaveCount(2);
  await expect(familyPanel.locator('.relationship-avatar--woman'))
    .toHaveCSS('background-image', /relationship-avatars/);
  await familyLink.click();
  const fatherCard = page.locator('section').filter({ has: page.getByRole('heading', { name: father.fullName, exact: true }) });
  await expect(fatherCard.locator('.relationship-avatar--father'))
    .toHaveCSS('background-position', '50% 100%');
  await expect(fatherCard.getByText('20 Feb 1960', { exact: true })).toBeVisible();
  await expect(fatherCard.getByText('Male', { exact: true })).toBeVisible();

  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Cover', exact: true }).click();
  const base = page.getByRole('region', { name: 'Example Base GMI', exact: true });
  const topup = page.getByRole('region', { name: 'Example Optional Top-up', exact: true });
  await expect(base.getByText('₹5,00,000', { exact: true })).toBeVisible();
  await expect(topup.getByText('₹10,00,000', { exact: true })).toBeVisible();
  await expect(base.getByText('Lower limit for parents or in-laws: ₹3,00,000', { exact: true })).toBeVisible();
  await expect(topup.getByText('Lower limit for parents or in-laws: ₹4,00,000', { exact: true })).toBeVisible();
  await expect(base.getByText('One amount shared by all covered members, rather than a separate amount for each person.', { exact: true })).toBeVisible();
  await expect(base.getByText(father.fullName, { exact: true })).toBeVisible();
  await expect(topup.getByText(father.fullName, { exact: true })).toBeVisible();
  await expect(page.getByText(/premium/i)).toHaveCount(0);

  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Profile', exact: true }).click();
  await expect(page.getByText(employee.email, { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Your family', exact: true })).toHaveCount(0);
  await expect(page.getByText('10 Jan 1990', { exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Your cover', exact: true })).toBeVisible();
  await page.goForward();
  await expect(page.getByRole('heading', { name: 'Your profile', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Send verification code', exact: true })).toBeVisible();
  await expect(page.getByText(employee.fullName, { exact: true })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(0);
  expect(state).toMatchObject({ requests: 1, verifications: 1, reads: 1 });
});

test('incorrect OTP keeps the entered details and blocks duplicate requests during cooldown', async ({ page }) => {
  const state = await mockApi(page);
  state.wrongCode = true;
  await enterCode(page);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('The verification code is not correct.');
  await expect(page.getByLabel('Verification code', { exact: true })).toHaveValue('123456');
  await expect(page.getByLabel('Email or mobile number', { exact: true })).toHaveValue(employee.email);
  await expect(page.getByRole('button', { name: /Resend in \d+s/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Change details', exact: true }).click();
  await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
  await expect(page.getByText('Use the code already requested for this email or number.', { exact: true })).toBeVisible();
  expect(state.requests).toBe(1);
  state.wrongCode = false;
  await page.getByLabel('Verification code', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Priya', exact: true })).toBeVisible();
  expect(state.verifications).toBe(2);
});

test('browser login never persists the bearer token or employee data and reload requires sign-in', async ({ page }) => {
  const state = await mockApi(page);
  await signIn(page);
  const storedValues = await page.evaluate(() => [...Object.values(localStorage), ...Object.values(sessionStorage)]);
  expect(storedValues.join('\n')).not.toContain(bearer);
  expect(storedValues.join('\n')).not.toContain(employee.email);
  expect(storedValues.join('\n')).not.toContain(father.fullName);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Send verification code', exact: true })).toBeVisible();
  await expect(page.getByText(employee.fullName, { exact: true })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(0);
  expect(state.reads).toBe(1);
});

test('an expired session on refresh removes private screens and asks the employee to sign in', async ({ page }) => {
  const state = await mockApi(page);
  await signIn(page);
  state.unauthorized = true;
  await page.getByRole('button', { name: 'Refresh your details', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Send verification code', exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveText('Your session has expired. Please sign in again.');
  await expect(page.getByText('Shared family cover', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(0);
  await page.goto('/#/family');
  await expect(page.getByText(father.fullName, { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Send verification code', exact: true })).toBeVisible();
});

test('company name and logo can be hidden independently on refresh', async ({ page }) => {
  const data: Overview = { ...overview, profile: { ...employee, corporateName: '', corporateLogoUrl: logoPath } };
  await mockApi(page, data);
  await signIn(page);
  const company = page.getByText(employee.corporateName, { exact: true });
  const refresh = page.getByRole('button', { name: 'Refresh your details' });
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(page.getByRole('img', { name: 'Company logo' })).toHaveJSProperty('naturalWidth', 1);
  await expect(company).toHaveCount(0);
  await nav.getByRole('link', { name: 'Profile' }).click();
  await expect(page.getByRole('heading', { name: 'Your profile' })).toBeVisible();
  await expect(company).toHaveCount(0);
  await nav.getByRole('link', { name: 'Home' }).click();
  await expect(page.locator('.home-company')).toBeVisible();
  delete data.profile.corporateLogoUrl;
  await refresh.click();
  await expect(page.locator('.home-company')).toHaveCount(0);
  data.profile.corporateName = employee.corporateName;
  await refresh.click();
  await expect(company).toBeVisible();
  await expect(page.locator('.home-company-logo')).toHaveCount(0);
  await nav.getByRole('link', { name: 'Profile' }).click();
  await expect(page.locator('.profile-card')).toContainText(employee.corporateName);
});

test('employees without cover see their family and available profile details', async ({ page }) => {
  const empty: Overview = {
    profile: { ...employee, dateOfBirth: null, gender: '', phone: '', department: ' ', dateOfJoining: null },
    family: [father], covers: [],
  };
  await mockApi(page, empty);
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'No current cover to show', exact: true })).toBeVisible();
  await expect(page.getByText(/Your P&C team can help if you expected a policy here/)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Family members', exact: true })
    .getByText(father.fullName, { exact: true })).toBeVisible();
  await expect(page.locator('.home-company-logo')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'View e-cards', exact: true })).toBeVisible();
  await page.getByRole('link', { name: '2 family members. View family' }).click();
  await expect(page.getByRole('heading', { name: 'Your family' })).toBeVisible();
  await expect(page.getByRole('heading', { name: father.fullName, exact: true })).toBeVisible();
  await expect(page.getByText('No current policy cover is shown for this family.')).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('link', { name: 'Profile', exact: true }).click();
  const details = page.getByRole('region', { name: 'Employee details' });
  await expect(details.getByText(employee.email, { exact: true })).toBeVisible();
  await expect(details.getByText(/Mobile number|Date of birth|Gender|Department|Date of joining|Not on file/)).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Your family', exact: true })).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Cover', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No current cover to show', exact: true })).toBeVisible();
  await expect(page.getByText(/ask your P&C team to check your enrolment/)).toBeVisible();
  await expect(page.getByText('Shared family sum insured', { exact: true })).toHaveCount(0);
});

test('home scrolls through each covered member, including a top-up-only dependent', async ({ page }) => {
  const son = { id: 'son', fullName: 'Son Example', relation: 'Son' };
  const daughter = { id: 'daughter', fullName: 'Daughter Example', relation: 'Daughter' };
  const spouse = { id: 'spouse', fullName: 'Spouse Example', relation: 'Spouse' };
  const uncovered = { id: 'mother', fullName: 'Uncovered Example', relation: 'Mother' };
  const [base, topup] = overview.covers;
  await page.setViewportSize({ width: 320, height: 740 });
  await mockApi(page, {
    ...overview, profile: { ...employee, corporateLogoUrl: logoPath },
    family: [father, son, daughter, spouse, uncovered],
    covers: [
      { ...base, members: [...base.members, son, daughter] },
      { ...topup, members: [...topup.members, spouse] },
    ],
  });
  await signIn(page);
  const logo = page.locator('.home-company-logo');
  await expect(logo).toHaveAttribute('src', logoPath);
  await expect(logo).toHaveJSProperty('naturalWidth', 1);
  const people = page.getByRole('list', { name: 'Covered family members' });
  await expect(people.getByRole('listitem')).toHaveCount(5);
  await expect(people.getByText(uncovered.fullName, { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await people.focus();
  await people.press('ArrowRight');
  await expect.poll(() => people.evaluate(list => list.scrollLeft)).toBeGreaterThan(0);
  const last = people.getByText(spouse.fullName, { exact: true });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
  await page.getByRole('link', { name: '5 covered members. View family' }).click();
  await expect(page.getByRole('heading', { name: spouse.fullName, exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: uncovered.fullName, exact: true })).toHaveCount(0);
  await expect(page.getByText(/roster|Not on file/)).toHaveCount(0);
});

test('only the policy with a published guide offers authenticated PDF access', async ({ page }) => {
  await page.setContent('<p>Example employee benefits guide</p>');
  const guide = await page.pdf();
  await mockApi(page, { ...overview, covers: overview.covers.map(cover => ({
    ...cover, hasBenefitDeck: cover.type === 'topup',
  })) });
  let requests = 0;
  await page.route('**/api/employee/app/covers/topup-1/benefit-deck', async route => {
    expect(route.request().headers().authorization).toBe(`Bearer ${bearer}`);
    requests++;
    if (requests === 1) await route.fulfill({ status: 404, json: { error: 'Unavailable' } });
    else await route.fulfill({ contentType: 'application/pdf', body: guide });
  });
  await signIn(page);
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Cover', exact: true }).click();
  const base = page.getByRole('region', { name: 'Example Base GMI', exact: true });
  const topup = page.getByRole('region', { name: 'Example Optional Top-up', exact: true });
  await expect(base.getByRole('button', { name: /benefits guide/i })).toHaveCount(0);
  const download = topup.getByRole('button', { name: 'Download benefits guide PDF' });
  await expect(download).toBeVisible();
  expect(requests).toBe(0);
  await download.click();
  await expect(topup.getByRole('alert')).toContainText('Refresh your cover');
  const saved = page.waitForEvent('download');
  await download.click();
  expect((await saved).suggestedFilename()).toBe('benefits-guide.pdf');
  await expect(topup.getByRole('alert')).toHaveCount(0);
  const view = topup.getByRole('button', { name: 'View benefits guide' });
  if (!(await page.evaluate(() => navigator.pdfViewerEnabled))) {
    await expect(view).toHaveCount(0);
    expect(requests).toBe(2);
    return;
  }
  const popup = page.waitForEvent('popup');
  await view.click();
  const pdf = await popup;
  await expect(pdf).toHaveURL(/^blob:/);
  await pdf.close();
  expect(requests).toBe(3);
});
