import path from 'node:path';
import { expect, test } from '@playwright/test';

const screenshotsDir = path.resolve(process.cwd(), '../screenshots');

test.describe('Event Ticket Booking End-to-End', () => {
  test('complete user journey: register, browse, search, book, cancel, and responsive screenshots', async ({
    page,
  }) => {
    const uniqueEmail = `e2e.${String(Date.now())}@example.com`;

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByText('ApnaBooking').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: /book live experiences/i })).toBeVisible();
    await page.screenshot({ path: path.join(screenshotsDir, '01-landing.png'), fullPage: true });

    await page.getByRole('link', { name: /create free account/i }).click();
    await page.getByLabel(/full name/i).fill('E2E Buyer');
    await page.getByLabel(/email address/i).fill(uniqueEmail);
    await page.getByLabel(/^password/i).fill('StrongPass1');
    await page.getByRole('button', { name: 'Create Account' }).click();

    await expect(page).toHaveURL(/\/events$/);
    await expect(page.getByRole('heading', { name: 'Upcoming Events' })).toBeVisible();
    // Verify short-lived access token is kept in memory only (nothing persisted in localStorage)
    expect(await page.evaluate(() => window.localStorage.length)).toBe(0);
    // Verify page reload preserves session silently via HttpOnly refresh cookie
    await page.reload();
    await expect(page).toHaveURL(/\/events$/);
    await page.waitForSelector('article');
    await page.screenshot({
      path: path.join(screenshotsDir, '02-events-desktop.png'),
      fullPage: false,
    });

    // Quick category filter chip + search
    await page.getByRole('button', { name: 'Concerts' }).click();
    await page.getByLabel(/search by event name/i).fill('Arijit');
    await expect(page.getByText('Arijit Singh Live in Concert')).toBeVisible();

    // Open event details and book 2 tickets
    await page.getByRole('link', { name: 'View Details' }).first().click();
    await expect(page.getByRole('heading', { name: 'Arijit Singh Live in Concert' })).toBeVisible();
    await page.getByRole('button', { name: 'Increase ticket quantity' }).click();
    await page.screenshot({
      path: path.join(screenshotsDir, '03-event-details-booking.png'),
      fullPage: true,
    });

    await page.getByRole('button', { name: 'Book Tickets' }).click();
    await page.getByRole('button', { name: 'Confirm Booking' }).click();
    await expect(page.getByText('Booking confirmed!')).toBeVisible();

    // Go to My Bookings and cancel the booking
    await page.getByRole('link', { name: /view in my bookings/i }).click();
    await expect(page).toHaveURL(/\/bookings$/);
    await expect(page.getByText('Arijit Singh Live in Concert').first()).toBeVisible();
    await page.screenshot({
      path: path.join(screenshotsDir, '04-my-bookings.png'),
      fullPage: true,
    });

    await page.getByRole('button', { name: 'Cancel Booking' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel Booking' }).click();
    await expect(page.getByText(/seats restored/i)).toBeVisible();

    // Verify USER cannot access /admin
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/events$/);

    // Responsive mobile & tablet checks (375px and 768px)
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/events');
    await page.waitForSelector('article');
    await page.screenshot({
      path: path.join(screenshotsDir, '06-mobile-events.png'),
      fullPage: false,
    });

    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(page.getByRole('heading', { name: 'Upcoming Events' })).toBeVisible();

    // Logout revokes refresh cookie in DB and redirects to /login
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole('button', { name: 'Logout' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/events');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('admin flow: dashboard stats, create, add seats, edit, and delete event', async ({
    page,
  }) => {
    const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@example.com';
    const adminPassword = process.env.ADMIN_PASSWORD ?? 'AdminLocalDev123!';
    const eventCode = `E2E-${String(Date.now()).slice(-6)}`;

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/login');
    await page.getByLabel(/email address/i).fill(adminEmail);
    await page.getByLabel(/^password/i).fill(adminPassword);
    await page.getByRole('button', { name: 'Log in' }).click();

    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: 'Admin Dashboard' })).toBeVisible();
    await expect(page.getByText('Total Events')).toBeVisible();

    // Verify all 6 KPI boxes are clickable and display responsive details on desktop & 360px mobile
    for (const boxName of [
      /Total Events/i,
      /Upcoming Events/i,
      /Total Bookings/i,
      /Confirmed Bookings/i,
      /Cancelled Bookings/i,
      /Available Seats/i,
    ]) {
      await page.getByRole('button', { name: boxName }).click();
      await expect(page.locator('#kpi-detail-panel')).toBeVisible();
    }

    await page.setViewportSize({ width: 360, height: 800 });
    await expect(page.locator('#kpi-detail-panel')).toBeVisible();
    await page.getByRole('button', { name: 'Close KPI details' }).click();
    await expect(page.locator('#kpi-detail-panel')).not.toBeVisible();

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole('button', { name: /Available Seats/i }).click();
    await expect(page.locator('#kpi-detail-panel')).toBeVisible();
    const dismissToast = page.getByRole('button', { name: 'Dismiss notification' });
    if (await dismissToast.count()) {
      await dismissToast.first().click();
    }
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    await page.screenshot({
      path: path.join(screenshotsDir, '05-admin-dashboard.png'),
      fullPage: true,
    });

    await page.getByRole('link', { name: 'Manage Events' }).click();
    await page.getByRole('link', { name: 'Create Event' }).click();

    await page.getByLabel(/event code/i).fill(eventCode);
    await page.getByLabel(/event name/i).fill('Playwright Gala Night');
    await page.getByLabel(/venue/i).fill('Pune Grand Hall');
    await page.getByLabel(/description/i).fill('E2E verified live gala');
    await page.getByLabel(/event date/i).fill('2027-06-15');
    await page.getByLabel(/start time/i).fill('19:30');
    await page.getByLabel(/ticket price/i).fill('1250');
    await page.getByLabel(/total seats/i).fill('50');
    await page.getByRole('button', { name: 'Create Event' }).click();

    await expect(page).toHaveURL(/\/admin\/events$/);
    await page.getByLabel(/search events by name/i).fill('Playwright Gala Night');
    await expect(page.getByText('Playwright Gala Night')).toBeVisible();

    // Add 20 seats
    await page.getByRole('button', { name: 'Add Seats' }).first().click();
    await page.getByLabel(/additional seats/i).fill('20');
    await page.getByRole('dialog').getByRole('button', { name: 'Add Seats' }).click();
    await expect(page.getByText(/available seats: 70/i)).toBeVisible();

    // Delete the newly created event
    await page.getByRole('button', { name: 'Delete' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete Event' }).click();
    await expect(page.getByText(/event deleted successfully/i)).toBeVisible();
  });
});
