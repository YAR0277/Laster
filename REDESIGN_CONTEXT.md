# Laster redesign: context for Claude Code

Written 2026-12-21, from a planning chat in the Claude app. No app code has been changed yet.

## What to do first

1. Read this file, then `CLAUDE.md` / `AGENTS.md` (Expo SDK 54: read the versioned docs before writing code).
2. Make sure the shared repo is on this PC (see "Projects and folders"). **Nobody has read it yet in this work.** Everything below about it comes from David's description.
3. Read the shared repo in full, including its instructions and context files, then read every screen of both apps in this repo.
4. Give David a summary of the shared project, so he can confirm you are on the same page.
5. Give him a screen-by-screen list for both apps: what changes, what stays, and any open questions.
6. **Stop there and wait for his approval. Do not build anything before it.**

## The product

Two mobile apps that work together, like Uber but for bulky items that do not fit in an ordinary car.

- **Laster** (customer): request a trip with a pickup truck or van and its driver.
- **Laster Driver**: truck owners pick a requested trip and carry it out.

## The goal

Give David's version of Laster the same look and feel as the shared version, in **both** apps.

What David said he likes in the shared version (examples, not a full list):

- The general UI layout
- The login screen
- The vertical line with circles showing the trip life cycle
- The message about helpers
- The maps
- The in-app photo

What David wants to keep from his own version:

- The Laster icons
- The pickup truck icon

What David wants in the Customer app: three screens, like the shared version.

1. **Rent or Haul**
2. **Trips**, with the trip history
3. **Account**

He has not said how the Driver app's screens should be arranged.

## How David wants to work

- Claude does most of the work. David oversees and approves.
- Decide what to change and keep together with him.

## Projects and folders

| What | Where | Notes |
|---|---|---|
| David's Laster (work here) | `/home/david/Projects/Laster`, GitHub `YAR0277/Laster`, branch `master` | On 2026-12-21 the PC and GitHub matched at commit `70f3cdb`, with no uncommitted changes |
| Shared Laster (design reference) | GitHub `talkingbern/laster` | Owned by David's son. Appears to be private. David has read and write access |
| Old driver app | `/home/david/Projects/LasterDriver` | Old copy that David plans to delete. Do not use it as a source |

If the shared repo is not on the PC yet, this puts it beside the main one:

```
git clone https://github.com/talkingbern/laster.git /home/david/Projects/LasterShared
```

Then start Claude Code from `/home/david/Projects/Laster` with both folders available:

```
claude --add-dir /home/david/Projects/LasterShared
```

Suggested limits, unless David says otherwise:

- Treat the shared repo as read-only. Do not commit or push to it.
- Do not delete `LasterDriver` without asking him at that time.

## David's repo as it is now

One npm-workspaces monorepo:

| Folder | What it is |
|---|---|
| `Customer/` | Customer app: Expo SDK 54, React Native 0.81, expo-router, TypeScript. App ID `com.laster.customer` |
| `Driver/` | Driver app, same stack. App ID `com.laster.driver` |
| `Common/` | Shared trip model, messages, some shared styles, utilities, branding images |
| `Admin/` | Vite web dashboard: fare model, logs, transfers |
| `Web/` | Vite marketing website |
| `supabase/` | Backend: 30 migrations, 24 edge functions |

The apps use Supabase for sign-in, data and live updates, Stripe for payments and driver payouts, and Mapbox (there is an access token setting for it). They need these environment variables: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN`.

### Customer app today

| Tab | File in `Customer/app/(tabs)/` | What it has |
|---|---|---|
| Home | `index.tsx` | Menu, "Rent a Pickup" and "Open an Account" buttons, average fare and distance |
| Rent | `customer.tsx` (1,558 lines) | The request form and the whole live trip, through driver rating. It already has an in-app cargo camera (`expo-camera`) |
| Account | `customer_account.tsx` | Login or open account (email and password), contact, payment card, trip history |

So the move to three screens means deciding what happens to Home and moving trip history out of Account into its own Trips tab. `settings.tsx` is reached from the Home menu, so it needs a new way in if Home goes.

### Driver app today

| Tab | File in `Driver/app/(tabs)/` | What it has |
|---|---|---|
| Home | `index.tsx` | Overview |
| Drive | `driver.tsx` | Nearby trips as cards; accept, arrive, abort; opens Google Maps to navigate |
| Payouts | `payouts.tsx` | Driver payouts |
| Account | `driver_account.tsx` (1,639 lines) | Login or open account, driver and vehicle details, documents |

### Trip life cycle

Defined in `Common/src/data/Trip.ts`:

`Not submitted` → `Requested` → `Accepted` → `ArrivedAtPickup` → `ArrivedAtDestination` → `Completed`, or `Aborted`

The customer presses **Complete Trip**, and that starts the driver's payout. Status is shown as plain text today. The vertical timeline from the shared version would replace that text, using these same statuses.

### Look today

- A dark theme with hard-coded colors: background `#252A32`, cards `#303641` / `#292F38`, purple `#8B5CF6` for customer buttons, amber `#F59E0B` for driver buttons.
- Colors are repeated across many files. `constants/theme.ts` is still the Expo starter file and drives little beyond the tab bar.
- Styles are in `Common/src/components/{common,account}.ts`, `Customer/components/*.ts` and `Driver/components/*.ts`. `check_styles.py` checks style use across the three folders.

### Icons to keep

- Branding images: `Common/assets/branding/`
- Pickup truck: `car-pickup` from `MaterialCommunityIcons`

## Suggested approach (not yet approved by David)

- Change the look, not the backend: leave Supabase functions, migrations, payments and trip statuses alone unless a screen cannot work without a change, and ask first if so.
- Put colors, spacing and type in one shared theme in `Common/`, then restyle screen by screen, Customer first.
- Work on a branch, with a small commit for each screen, so David can review and undo each one.

## Questions to settle with David

1. Should the Customer Home tab go away, and should its average fare and distance move somewhere else or be dropped?
2. Should the Driver app keep its four tabs?
3. What is "Haul", compared with "Rent"? Is it a second kind of trip, or only wording? The current app has only one kind of request.
4. Is the helpers message only information, or can customers request helpers? A real option may affect the fare and the backend.
5. Should the colors come from the shared version too, or should purple and amber stay?

## Things noticed in the code, worth asking about

- `Driver/app.json` uses the **customer** Laster icon as the Driver app's icon, although a Laster Driver icon exists and is used on its splash screen.
- The Rent form has a free-text "Payment" box, while Account already has a saved Stripe card. Customers could type card details into it.

## What has not been checked

- The shared repo: nothing in it has been read.
- The apps have not been run or tested.
- The screens in this repo were read in part, not in full. Check the details above against the code before relying on them.
