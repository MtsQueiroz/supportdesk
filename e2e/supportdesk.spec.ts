import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const password = 'SupportDeskDemo!';

async function signIn(page: Page, role: 'admin' | 'agent' | 'customer') {
  await page.goto('/login');
  await expect(page.locator('form')).toHaveAttribute('method', 'post');
  await page.getByLabel('Email address').fill(role + '@supportdesk.example');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
}

async function createTicket(page: Page, title: string) {
  await page.getByRole('link', { name: 'New ticket' }).click();
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('TECHNICAL');
  await page.getByRole('combobox', { name: 'Priority', exact: true }).selectOption('HIGH');
  await page.getByLabel('Description', { exact: true }).fill('The export is blank after selecting this month.');
  await page.getByRole('button', { name: 'Create ticket' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText('Ticket created successfully.')).toBeVisible();
}

test('visitors can open the demo without providing credentials', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByText('This demo session is temporary. Use fictional data only.')).toBeVisible();
  await page.getByRole('link', { name: 'Tickets', exact: true }).click();
  await expect(page.getByText('Unable to access billing portal')).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('sign-up, ticket creation and commenting work on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/register');
  await page.getByLabel('Full name').fill('Bianca Rocha');
  await page.getByLabel('Email address').fill('browser-' + randomUUID() + '@example.test');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  const title = 'Mobile export issue ' + randomUUID();
  await createTicket(page, title);
  await page.getByRole('textbox', { name: 'Comment', exact: true }).fill('This started after switching reports.');
  await page.getByRole('button', { name: 'Post comment' }).click();
  await expect(page.getByText('Comment posted.')).toBeVisible();
  await expect(page.getByText('This started after switching reports.', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('administrator assigns a ticket and an agent changes status', async ({ page }) => {
  await signIn(page, 'admin');
  const title = 'Agent workflow ' + randomUUID();
  await createTicket(page, title);
  const ticketUrl = page.url().split('?')[0];
  await page.getByRole('combobox', { name: 'Assignee', exact: true }).selectOption({ label: 'João da Silva' });
  await page.getByRole('button', { name: 'Save assignment' }).click();
  await expect(page.getByText('Assignment updated.')).toBeVisible();
  await expect(page.getByText('assigned this ticket to João da Silva')).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await signIn(page, 'agent');
  await page.goto(ticketUrl);
  const comment = page.getByRole('textbox', { name: 'Comment', exact: true });
  const draft = 'Checking whether this also affects PDF exports.';
  await comment.fill(draft);
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('IN_PROGRESS');
  await page.getByRole('button', { name: 'Update status' }).click();
  await expect(page.getByText('Status updated.')).toBeVisible();
  await expect(page.getByText('changed the status from Open to In progress')).toBeVisible();
  await expect(comment).toHaveValue(draft);
  await expect(page.getByRole('button', { name: 'Save assignment' })).toHaveCount(0);
});

test('customer cannot access administrative controls', async ({ page }) => {
  await page.goto('/users');
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page, 'customer');
  await expect(page.getByRole('link', { name: 'Users', exact: true })).toHaveCount(0);
  await page.goto('/users');
  await expect(page.getByRole('heading', { name: 'Access restricted' })).toBeVisible();
  const response = await page.request.get('/api/users');
  expect(response.status()).toBe(403);
});

test('administrator can search and update a registered account', async ({ browser, page, baseURL }) => {
  const email = 'directory-' + randomUUID() + '@example.test';
  const customer = await browser.newPage({ baseURL });
  try {
    await customer.goto('/register');
    await customer.getByLabel('Full name').fill('Luiza Ribeiro');
    await customer.getByLabel('Email address').fill(email);
    await customer.getByLabel('Password', { exact: true }).fill(password);
    await customer.getByRole('button', { name: 'Create account' }).click();
    await expect(customer.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    await signIn(page, 'admin');
    await page.getByRole('link', { name: 'Users', exact: true }).click();
    await page.getByRole('textbox', { name: 'Search users' }).fill(email);
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page.getByLabel('Account status for Luiza Ribeiro').selectOption('disabled');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('User access updated.')).toBeVisible();
    await customer.reload();
    await expect(customer).toHaveURL(/\/login$/);
  } finally {
    await customer.close();
  }
});
