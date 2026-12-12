# UI/UX Guidelines

Event Ticket Booking System · Version 1.0

## 1. Design Principles

- **Clear first:** the primary action on every screen (Book, Confirm, Cancel) is obvious.
- **Trustworthy:** booking totals, seat counts and statuses are always visible and accurate.
- **Calm and premium:** generous whitespace, restrained colour, subtle motion.
- **Mobile-first:** every screen works at 360 px before it is enhanced for larger screens.

## 2. Design System (Tailwind tokens)

Tokens are defined in `tailwind.config` and CSS variables so they can be reused everywhere.

### Colour palette

| Role | Token | Hex |
|---|---|---|
| Primary | brand-600 | #4F46E5 (indigo) |
| Primary hover | brand-700 | #4338CA |
| Primary tint | brand-50 | #EEF2FF |
| Accent | accent-500 | #F59E0B (amber, highlights and low-seat warnings) |
| Success | success-600 | #059669 |
| Danger | danger-600 | #DC2626 |
| Warning | warning-500 | #F59E0B |
| Text | slate-900 / slate-600 | #0F172A / #475569 |
| Surface | white / slate-50 | #FFFFFF / #F8FAFC |
| Border | slate-200 | #E2E8F0 |

Text on backgrounds must meet WCAG AA contrast (4.5:1 for body text).

### Typography

- Font: Inter (system sans-serif fallback). Headings may use Plus Jakarta Sans.
- Scale: display 48/56, h1 36/44, h2 28/36, h3 20/28, body 16/24, small 14/20, caption 12/16.
- Weights: 400 body, 500 labels, 600 to 700 headings.

### Spacing and shape

- 4 px base unit (Tailwind scale): 4, 8, 12, 16, 24, 32, 48, 64.
- Page container max width 1200 px with 16 px side padding on mobile, 24 px on tablet and 32 px on desktop.
- Radius: 8 px inputs and buttons, 16 px cards, full for badges and avatars.
- Shadows: sm on cards, md on hover, lg on modals.

## 3. Components

### Buttons
Variants: primary, secondary (outlined), ghost, danger. Sizes: sm, md, lg. States: default, hover, focus-visible ring (2 px brand), active, disabled (reduced opacity, `aria-disabled`, not-allowed cursor), loading (spinner, label kept, click blocked).

### Cards
Event card contents: image or gradient visual with category badge, event name, venue, date and time, price, seats-left indicator (amber when 10 or fewer, "Sold out" badge at 0, "Started" badge when past), View Details button and Book Tickets button (disabled when sold out or started, with a tooltip explaining why).

### Forms
Visible labels above inputs, helper text, inline error text linked via `aria-describedby`, error shown after blur or submit, required fields marked, submit disabled while submitting. Password field has a show/hide toggle.

### Navigation
Sticky header: logo, Events, My Bookings (USER), Admin (ADMIN), profile menu with Logout. On mobile the links collapse into a slide-in drawer with a focus trap. A footer carries product links and copyright.

### Feedback components
Toast notifications (success, error, info; auto-dismiss after 5 s; `role="status"` or `"alert"`), confirmation dialogs for cancel booking, delete event and sensitive admin actions, skeleton loaders, badges for booking status (green CONFIRMED, grey CANCELLED).

## 4. Page Inventory

| Page | Route | Access |
|---|---|---|
| Landing | / | Public |
| Register | /register | Public |
| Login | /login | Public |
| Events listing with search and filters | /events | Authenticated |
| Event details with booking panel | /events/:id | Authenticated |
| My Bookings | /bookings | Authenticated |
| Profile | /profile | Authenticated |
| Admin dashboard | /admin | ADMIN |
| Admin event management | /admin/events | ADMIN |
| Create or edit event | /admin/events/new, /admin/events/:id/edit | ADMIN |
| Not found | * | Public |

## 5. Key Screen Behaviour

- **Events listing:** filter bar (name, venue, category, date range, price range) with a Clear button; responsive grid; pagination; filters reflected in the URL query string so results are shareable.
- **Event details:** large visual, full description, venue, date and time, price, seats left; quantity stepper (min 1, max available) showing price per ticket and live total; Confirm Booking opens a summary dialog before submitting.
- **My Bookings:** list of cards or table with event, date, tickets, total, status and booked time; Cancel only on CONFIRMED bookings of future events; status filter tabs.
- **Admin dashboard:** six statistic cards, recent bookings table and quick links.
- **Admin event management:** searchable table with edit, delete and add-seats actions; add-seats opens a small dialog with a validated number field.

## 6. Responsive Breakpoints

| Name | Min width | Layout |
|---|---|---|
| Mobile | 0 | One column, drawer navigation, filters in a collapsible panel |
| Tablet (sm/md) | 640 / 768 px | Two-column card grid, inline filters wrap |
| Laptop (lg) | 1024 px | Three-column grid, full header |
| Desktop (xl) | 1280 px | Four-column grid where space allows, container capped at 1200 px |

Tables convert to stacked cards on mobile. Touch targets are at least 44 by 44 px.

## 7. Loading, Empty and Error States

- **Loading:** skeleton cards matching final layout; buttons show a spinner when submitting.
- **Empty:** illustration or icon, one-line explanation and a next action (for example "No events match your filters" with Clear filters; "No bookings yet" with Browse events).
- **Error:** inline message with Retry for failed fetches; field-level errors for validation; a friendly full-page state for 404 and unexpected failures; toasts for action failures. Error codes from the API map to plain-language messages (for example INSUFFICIENT_SEATS becomes "Only N seats are left").

## 8. Motion

Subtle only: 150 to 250 ms ease-out transitions for hover, dialogs and toasts; card lift on hover; respect `prefers-reduced-motion` by disabling non-essential animation.

## 9. Accessibility Requirements

- Target WCAG 2.1 AA.
- Semantic HTML landmarks (header, nav, main, footer) and one h1 per page.
- Full keyboard operation; visible focus; logical tab order; focus trapped in modals and returned on close; Escape closes dialogs.
- All form controls have labels; errors announced to screen readers.
- Images have alt text; icons that carry meaning have accessible names; decorative icons are `aria-hidden`.
- Colour is never the only indicator (status badges include text and icons).
- Disabled booking buttons expose the reason through accessible text.
