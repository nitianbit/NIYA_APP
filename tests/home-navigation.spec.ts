import { expect, test, type Page } from '@playwright/test';
import type { Overview } from '../src/lib/api';
import type { ClaimDetails, ClaimSummary } from '../src/lib/claim-cases';
const bearer = 'tok';
const employee: Overview['profile'] = { id: 'e1', fullName: 'Priya Example', employeeCode: 'EX-001', email: 'priya@example.test', phone: '+919000000001', gender: 'Female', dateOfBirth: 19900110, department: 'Operations', dateOfJoining: 20200115, corporateName: 'Example Industries' };
const father = { id: 'd1', fullName: 'rAVI   EXAMPLE McDonald-DeSouza II', relation: 'Father', gender: 'Male', dateOfBirth: 19600220 };
const overview: Overview = { profile: employee, claims: { enabled: true, mode: 'demo', intimation: true, reimbursement: true, documentHandlingEnabled: true }, family: [father], covers: [
  { id: 'b1', name: 'Example Base GMI', type: 'base', periodStart: 20260101, periodEnd: 20261231, sumInsured: 500000, parentCoverLimit: 300000, members: [{ ...employee, relation: 'Self' }, father] },
  { id: 't1', name: 'Example Optional Top-up', type: 'topup', periodStart: 20260101, periodEnd: 20261231, sumInsured: 1000000, parentCoverLimit: 400000, members: [{ ...employee, relation: 'Self' }] }] };
async function signIn(page: Page, options: {
  data?: Overview; recent?: ClaimSummary; failPreview?: boolean;
} = {}) {
  let failPreview = options.failPreview ?? false;
  const data = options.data ?? overview;
  const latest = options.recent;
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/otp/request')) return route.fulfill({ json: { cooldownSeconds: 60 } });
    if (path.endsWith('/otp/verify')) return route.fulfill({ json: { accessToken: bearer } });
    if (path.endsWith('/overview')) return route.fulfill({ json: data });
    if (path.endsWith('/ecards')) return route.fulfill({ json: { cards: [{ id: 'k1', title: 'Health e-card', source: 'link', url: 'https://example.test/c', contentType: null }] } });
    if (path.endsWith('/claims/options')) return route.fulfill({ json: {
      availability: { enabled: true }, policies: data.covers,
    } });
    if (path.endsWith('/claims')) {
      expect(route.request().headers().authorization).toBe(`Bearer ${bearer}`);
      if (new URL(route.request().url()).searchParams.get('limit') === '1' && failPreview) {
        failPreview = false;
        return route.fulfill({ status: 503, json: { error: 'Synthetic load failure.' } });
      }
      return route.fulfill({ json: {
        availability: { enabled: true, mode: 'demo' }, cases: latest ? [latest] : [], total: latest ? 1 : 0,
      } });
    }
    return route.fulfill({ json: {} });
  });
  await page.goto('/');
  await page.getByLabel('Email or mobile number', { exact: true }).fill(employee.email);
  await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
  await page.getByLabel('Verification code', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Priya', exact: true })).toBeVisible();
}

test('home shortcuts navigate and the empty claims row opens filing', async ({ page }) => {
  await signIn(page);
  await expect(page.getByText('Ravi Example McDonald-DeSouza II', { exact: true })).toBeVisible();
  const external = page.getByRole('link', { name: 'Find a hospital', exact: true });
  await expect(external).toHaveAttribute('href', 'https://mediassisttpa.in/network-hospital-search/');
  await expect(external).toHaveAttribute('target', '_blank');
  await expect(page.getByRole('status')).toHaveText('No claims yet');

  for (const [name, heading] of [
    ['View cover', 'Your cover'],
    ['View e-cards', 'Your e-cards'],
    [/View family/, 'Your family'],
  ] as const) {
    await page.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    if (heading !== 'Your e-cards') await expect(page.getByText('Ravi Example McDonald-DeSouza II', { exact: true })).toBeVisible();
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Home', exact: true }).click();
  }

  await page.getByRole('link', { name: 'Start a claim', exact: true }).click();
  await expect(page).toHaveURL(/#\/claims\/new$/);
  await expect(page.getByRole('form', { name: 'Intimation draft' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page).toHaveURL(/#\/claims$/);
  await expect(page.getByRole('button', { name: 'New claim', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Hi, Priya', exact: true })).toBeVisible();
});

test('leaving a saved draft opened from Home does not reopen the new claim form on Back', async ({ page }) => {
  await signIn(page);
  const base = overview.covers[0];
  const details = {
    hospitalName: 'Example Hospital', hospitalCity: 'Example City',
    admissionType: 'planned', reason: 'Example admission',
  } as const;
  const draft: ClaimDetails = {
    id: 'draft-1', memberName: employee.fullName, relation: 'Self', memberId: employee.id,
    policyId: base.id, policyName: base.name, treatmentDate: 20261126,
    hospitalName: details.hospitalName, state: 'draft', claimType: 'intimation',
    version: 1, providerReference: null, createdAt: '2026-11-26T12:00:00Z', details,
  };
  await page.route('**/api/employee/app/claims', async route => {
    if (route.request().method() === 'POST') return route.fulfill({ status: 201, json: { claim: draft } });
    return route.fallback();
  });
  await page.route('**/api/employee/app/claims/draft-1', route =>
    route.fulfill({ json: { claim: draft, history: [] } }));

  await page.getByRole('link', { name: 'Start a claim', exact: true }).click();
  const form = page.getByRole('form', { name: 'Intimation draft' });
  await form.getByLabel('Policy', { exact: true }).selectOption(base.id);
  await form.getByLabel('Covered family member').selectOption(employee.id);
  await form.getByLabel('Hospital name').fill(details.hospitalName);
  await form.getByLabel('Hospital city').fill(details.hospitalCity);
  await form.getByLabel('Reason for admission').fill(details.reason);
  await form.getByRole('button', { name: 'Next', exact: true }).click();

  const review = page.getByRole('region', { name: 'Intimation details' });
  await review.getByRole('button', { name: 'Edit draft', exact: true }).click();
  await form.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(review).toBeVisible();
  await review.getByRole('button', { name: 'Back to claims', exact: true }).click();
  await expect(page).toHaveURL(/#\/claims$/);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Hi, Priya', exact: true })).toBeVisible();
});

test('home shows covered members and a recent claim after a failed preview recovers', async ({ page }) => {
  const spouse = { id: 'd2', fullName: 'Akshay Example', relation: 'Spouse', gender: 'Male' };
  const daughter = { id: 'd3', fullName: 'Mira Example', relation: 'Daughter', gender: 'Female' };
  const mother = { id: 'd4', fullName: 'Meera Example', relation: 'Mother', gender: 'Female' };
  const base = { ...overview.covers[0], members: [{ ...employee, relation: 'Self' }, spouse, daughter] };
  const recent: ClaimSummary = {
    id: 'claim-1', memberName: employee.fullName, relation: 'Self', policyId: base.id, policyName: base.name,
    memberId: employee.id, treatmentDate: 20261126, hospitalName: 'Example Hospital', state: 'pending',
    mode: 'demo', claimType: 'reimbursement', version: 1, providerReference: null, createdAt: '2026-11-26T12:00:00Z',
  };
  await signIn(page, { data: { ...overview, family: [spouse, daughter, father, mother], covers: [base] }, recent,
    failPreview: true });
  await expect(page.getByRole('status')).toHaveText('Recent claims are temporarily unavailable.');
  await expect(page.getByText('No claims yet', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Refresh your details' }).click();

  const family = page.getByRole('region', { name: 'Your family', exact: true });
  await expect(family.getByText('3 covered members', { exact: true })).toBeVisible();
  await expect(family.getByText(daughter.fullName, { exact: true })).toBeVisible();
  await expect(family.getByText(mother.fullName, { exact: true })).toHaveCount(0);
  await expect(family.getByText('₹5,00,000', { exact: true })).toBeVisible();
  await expect(family.getByText('₹3,00,000', { exact: true })).toBeVisible();
  const claim = page.getByRole('region', { name: 'Recent claim', exact: true });
  await expect(claim.getByText('Pending review', { exact: true })).toBeVisible();
  await expect(claim.getByText('26 Nov 2026', { exact: true })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(nav.getByRole('link')).toHaveText(['Home', 'Cover', 'Claims', 'Hospitals', 'Profile']);
  await page.setViewportSize({ width: 320, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const tabRows = await nav.getByRole('link').evaluateAll(links =>
    new Set(links.map(link => link.getBoundingClientRect().top)).size);
  expect(tabRows).toBe(1);
  await claim.getByRole('link', { name: 'View claims', exact: true }).click();
  await expect(nav.getByRole('link', { name: 'Claims', exact: true })).toHaveAttribute('aria-current', 'page');
});

test('bottom nav and header stay clickable under the blur layers', async ({ page }) => {
  await signIn(page);
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  for (const [tab, heading] of [['Cover', 'Your cover'], ['Claims', 'Claims'], ['Profile', 'Your profile'], ['Home', 'Hi, Priya']] as const) {
    await nav.getByRole('link', { name: tab, exact: true }).click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Refresh your details' }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Priya', exact: true })).toBeVisible();
});

test('e-card action still opens and sign out still works', async ({ page }) => {
  await signIn(page);
  await page.goto('/#/ecards');
  await expect(page.getByRole('heading', { name: 'Medical insurance e-card', exact: true })).toBeVisible();
  const support = page.getByRole('link', { name: 'support@niyacovr.com' });
  await expect(support).toHaveAttribute('href', 'mailto:support@niyacovr.com');
  const open = page.getByRole('link', { name: /Open e-card/ });
  await expect(open).toHaveAttribute('href', 'https://example.test/c');
  await expect(open).toBeVisible();
  await page.goto('/#/profile');
  await expect(page.getByRole('heading', { name: 'Your profile', exact: true })).toBeVisible();
  await expect(page.locator('.page-heading p')).toHaveCount(0);
  await expect(support).toHaveAttribute('href', 'mailto:support@niyacovr.com');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Send verification code', exact: true })).toBeVisible();
});

test('image-only e-cards keep their custom title and need no password hint', async ({ page }) => {
  await signIn(page);
  await page.route('**/api/employee/app/ecards', route => route.fulfill({ json: {
    passwordHint: 'Use your employee ID.',
    cards: [{ id: 'img', title: 'Family card', source: 'file', contentType: 'image/png' }],
  } }));
  await page.goto('/#/ecards');
  await expect(page.getByRole('heading', { name: 'Family card', exact: true })).toBeVisible();
  await expect(page.getByText('Password hint')).toHaveCount(0);
});

test('page titles receive focus without a visible outline and controls keep it', async ({ page }) => {
  await signIn(page);
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('link', { name: 'Profile', exact: true }).press('Enter');
  const profile = page.getByRole('heading', { name: 'Your profile', exact: true });
  await expect(profile).toBeFocused();
  await expect(profile).toHaveCSS('outline-style', 'none');

  await page.keyboard.press('Tab');
  const support = page.getByRole('link', { name: 'support@niyacovr.com' });
  await expect(support).toBeFocused();
  await expect(support).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Tab');
  const signOut = page.getByRole('button', { name: 'Sign out', exact: true });
  await expect(signOut).toBeFocused();
  await expect(signOut).toHaveCSS('outline-style', 'solid');

  await nav.getByRole('link', { name: 'Home', exact: true }).press('Enter');
  const home = page.getByRole('heading', { name: 'Hi, Priya', exact: true });
  await expect(home).toBeFocused();
  await expect(home).toHaveCSS('outline-style', 'none');
});
