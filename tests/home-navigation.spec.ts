import { expect, test, type Page } from '@playwright/test';
import type { Overview } from '../src/lib/api';
const bearer = 'tok';
const employee: Overview['profile'] = { id: 'e1', fullName: 'Priya Example', employeeCode: 'EX-001', email: 'priya@example.test', phone: '+919000000001', gender: 'Female', dateOfBirth: 19900110, department: 'Operations', dateOfJoining: 20200115, corporateName: 'Example Industries' };
const father = { id: 'd1', fullName: 'Ravi Example', relation: 'Father', gender: 'Male', dateOfBirth: 19600220 };
const overview: Overview = { profile: employee, claims: { enabled: true, mode: 'demo', intimation: true, reimbursement: true, documentHandlingEnabled: true }, family: [father], covers: [
  { id: 'b1', name: 'Example Base GMI', type: 'base', periodStart: 20260101, periodEnd: 20261231, sumInsured: 500000, parentCoverLimit: 300000, members: [{ ...employee, relation: 'Self' }, father] },
  { id: 't1', name: 'Example Optional Top-up', type: 'topup', periodStart: 20260101, periodEnd: 20261231, sumInsured: 1000000, parentCoverLimit: 400000, members: [{ ...employee, relation: 'Self' }] }] };
async function signIn(page: Page) {
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/otp/request')) return route.fulfill({ json: { cooldownSeconds: 60 } });
    if (path.endsWith('/otp/verify')) return route.fulfill({ json: { accessToken: bearer } });
    if (path.endsWith('/overview')) return route.fulfill({ json: overview });
    if (path.endsWith('/ecards')) return route.fulfill({ json: { cards: [{ id: 'k1', title: 'Card A', source: 'link', url: 'https://example.test/c', contentType: null }] } });
    if (path.endsWith('/claims')) return route.fulfill({ json: { availability: { enabled: true, mode: 'demo' }, cases: [], total: 0 } });
    return route.fulfill({ json: {} });
  });
  await page.goto('/');
  await page.getByLabel('Email or mobile number', { exact: true }).fill(employee.email);
  await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
  await page.getByLabel('Verification code', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Priya', exact: true })).toBeVisible();
}

test('every home tile and the hero link actually navigate', async ({ page }) => {
  await signIn(page);
  // the hero link sits under the decorative overlay — a real click proves it is not blocked
  await page.getByRole('link', { name: /View cover/ }).click();
  await expect(page.getByRole('heading', { name: 'Your cover', exact: true })).toBeVisible();

  for (const [name, heading] of [
    [/E-cards.*View e-cards/, 'Your e-cards'],
    [/Claims.*View claims/, 'Claims'],
    [/Your family.*View family/, 'Your family'],
    [/Your profile.*View profile/, 'Your profile'],
  ] as const) {
    await page.goto('/#/home');
    await page.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }

  await page.goto('/#/home');
  await page.getByRole('link', { name: /See all covers/ }).click();
  await expect(page.getByRole('heading', { name: 'Your cover', exact: true })).toBeVisible();

  await page.goto('/#/home');
  await page.getByRole('link', { name: 'View your profile' }).click();
  await expect(page.getByRole('heading', { name: 'Your profile', exact: true })).toBeVisible();
});

test('bottom nav and header stay clickable under the blur layers', async ({ page }) => {
  await signIn(page);
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  for (const [tab, heading] of [['Cover', 'Your cover'], ['Profile', 'Your profile'], ['Home', 'Hi, Priya']] as const) {
    await nav.getByRole('link', { name: tab, exact: true }).click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Refresh your details' }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Priya', exact: true })).toBeVisible();
});

test('e-card action still opens and sign out still works', async ({ page }) => {
  await signIn(page);
  await page.goto('/#/ecards');
  const open = page.getByRole('link', { name: /Open e-card/ });
  await expect(open).toHaveAttribute('href', 'https://example.test/c');
  await expect(open).toBeVisible();
  await page.goto('/#/profile');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Send verification code', exact: true })).toBeVisible();
});
