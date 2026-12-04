# Frontend bug-fix report

`AUDIT_REPORT.md` is not in this repository. Every item below was checked against the current `HM-frontend-Side` source. Backend files were not modified. API paths, methods, and payloads were not changed.

## 1. Issues fixed

### FE-04 — Permission handling

IPD navigation treated every `ipd` user as allowed for every action, even when `/auth/me` had already returned a permission list. Doctor sidebar sections and the manager Bed Allocation and Nurse Workforce links did not consult that list.

- When a permission list is present, those screens now use the existing backend permission names.
- When the list is missing or empty, the previous role fallback stays in place. IPD still shows its nav for an IPD user. Doctor and manager links stay visible, which is what those screens already did.
- Admin and super-admin access is unchanged. `hasBackendPermission` still allows those roles.
- OPD, nurse, lab, pharmacy, and receptionist navigation already used backend permission strings. Those checks were left as they were.

### FE-05 — Billing role login

The OPD shell already accepts the `billing` role and sends it to `/dashboard`. Login rejected it because the Billing department was marked coming soon and `billing` was not in the live-role set.

Billing is now live, and the `billing` role passes the same module gate as OPD. `opd_billing` still normalizes to `opd` and was already allowed. No role was renamed.

### FE-07 — Session restoration

A cached, unexpired access token set `authReady` immediately, so protected pages could render before `/auth/me` finished.

A stored session now keeps `authReady` false until restore finishes. Protected routes and the guest login route already wait on that flag. Terminal auth failures still clear the session. A temporary network or timeout error still keeps a valid cached user, as the restore path already did. Refresh-token replacement, 401 retry, and 403 permission-denied behavior were not rewritten.

### Scheduled refresh transport failure

`refreshSession()` logged the user out on any refresh error, including a network drop or timeout while the access token was still valid.

A temporary transport failure (`status` 0, network, or timeout) now leaves the current session in place when `tokenRef.current` is still unexpired. Nothing is cleared from storage, user state, or React Query for that case. A later 401 can still refresh. If the access token is already expired, the session is not kept. A 401, inactive hospital, deactivated account, `invalid_tenant`, `platform_realm`, or superseded session still follows the existing logout or ignore path. No new retry loop was added.

### FE-10 — Tenant-scoped query keys

Data keys that were only module names now end with `hospitalQueryScope()` (`tenantId` and `userId`). Queries, mutations, and `setQueryData` calls go through the same factory, so they stay aligned.

Prefix keys used for invalidation stay unscoped: `*.all`, `*.notifications`, `doctor.records`, `doctor.prescriptions`, and `doctor.queue.all`. A shorter prefix still matches the scoped children. Logout still clears the React Query cache.

### FE-11 — `/auth/me` polling

Doctor, nurse, lab, pharmacy, receptionist, and IPD shells called `/auth/me` every 15 seconds. That interval was removed.

Each shell still refreshes permissions on mount, window focus, and when the tab becomes visible. Doctor, nurse, lab, pharmacy, and receptionist also still listen for storage and in-app permission bumps. The access-token refresh timer in `AuthContext` is unchanged.

### FE-13 — Module not-found routes

Doctor, lab, pharmacy, nurse, receptionist, and IPD used a bare `*` inside a pathless layout. That splat could catch another module's unknown URL. Each of those wildcards is now limited to its own prefix (`/doctor/*`, `/lab/*`, `/pharmacy/*`, `/nurse/*`, `/receptionist/*`, `/ipd/*`).

OPD has no single prefix, so unknown URLs are limited to `/dashboard/*`, `/billing/*`, `/appointments/*`, `/patients/*`, `/pricing/*`, `/payment-history/*`, and `/opd/*`. Admin already used `/admin/*`. Manager already used `/manager/*`. Anything else, for a signed-in user, hits one shared not-found page that is not inside another module's shell. Existing concrete routes are unchanged, so refresh on a real nested URL still matches that route. Role guards are unchanged.

### FE-14 — Profile photo checks

The nine hospital profile pages repeated the same JPG/PNG/WebP and 5 MB check. That check now lives in `src/shared/utils/profilePhoto.js`. Each page still shows its previous message, still uploads through its own mutation, and still uses its own layout. Admin still rejects by MIME type only and still says "Only JPG, PNG, or WEBP images are allowed". The other eight pages still allow a matching file name and still say "Use a JPG, PNG, or WebP image" and "Image must be 5 MB or smaller".

### FE-15 — Playwright

`e2e/dashboards.spec.mjs` expected the heading "Staff Sign In", OPD/Doctor quick-login buttons, and the demo accounts `opd@saffocare.local` / `doctor@saffocare.local`. The current login page says "Welcome back" and has no quick-login buttons.

The spec now checks the current form and that a signed-out visit to each of the nine module homes returns to `/login`. Login and logout against a real account run only when `E2E_STAFF_EMAIL` and `E2E_STAFF_PASSWORD` are set. No demo password was added.

### FE-16 — Login security claim

The login slide no longer says "End-to-end encrypted and built to meet healthcare compliance standards." It now says "Sign-in is limited to hospital staff accounts." Layout and styling were not changed.

## 2. Already working, left unchanged

- OPD `Layout` already hides links with `canAccessAction`, which reads backend permissions when they exist and falls back to the role map when they do not.
- Nurse, lab, pharmacy, and receptionist sidebars already call `hasBackendPermission`.
- `ProtectedRoute` already shows a spinner while `authReady` or `loading` is false, and already sends a failed role check to that role's home or `/unauthorized`.
- Admin and manager unknown URLs were already scoped to `/admin/*` and `/manager/*`.
- Scheduled refresh still replaces tokens on success and still calls `/auth/me` afterward.
- Platform Admin, CRM, accountant, and legal finance sign-in were not changed.

## 3. Left untouched because they need backend or product work

- **FE-01:** Refresh-token revocation and rotation.
- **FE-02:** Doctor quick notes persistence API.
- **FE-03:** Patient login backend integration.
- **FE-06:** Nurse alerts backend endpoints.
- **FE-08:** httpOnly cookie sessions.
- **FE-09:** Multi-module access and a module switcher.

No fake clients or mock permissions were added for these.

## 4. Files modified

- `src/hooks/permissions.js`
- `src/features/ipd/hooks/useIpdPermission.js`
- `src/features/doctor/hooks/useDoctorPermission.js`
- `src/features/doctor/pages/DoctorDashboardPage.jsx`
- `src/features/doctor/pages/DoctorProfilePage.jsx`
- `src/features/manager/components/ManagerLayout.jsx`
- `src/shared/constants/moduleAvailability.js`
- `src/components/security/AuthContext.jsx`
- `src/components/security/httpSessionPolicy.js`
- `src/shared/api/queryKeys.js`
- `src/features/doctor/components/DoctorAppShell.jsx`
- `src/features/nurse/components/NurseAppShell.jsx`
- `src/features/lab/components/LabAppShell.jsx`
- `src/features/pharmacy/components/PharmacyAppShell.jsx`
- `src/features/receptionist/components/ReceptionistAppShell.jsx`
- `src/features/ipd/components/IpdAppShell.jsx`
- `src/App.jsx`
- `src/routes/doctorRoutes.jsx`
- `src/routes/labRoutes.jsx`
- `src/routes/pharmacyRoutes.jsx`
- `src/routes/nurseRoutes.jsx`
- `src/routes/receptionistRoutes.jsx`
- `src/routes/ipdRoutes.jsx`
- `src/routes/opdRoutes.jsx`
- `src/shared/utils/profilePhoto.js` (new)
- `src/features/admin/pages/AdminProfilePage.jsx`
- `src/features/manager/pages/ManagerProfilePage.jsx`
- `src/features/opd/pages/OpdBillingProfilePage.jsx`
- `src/features/ipd/pages/IpdProfilePage.jsx`
- `src/features/doctor/pages/DoctorProfilePage.jsx`
- `src/features/nurse/pages/NurseProfilePage.jsx`
- `src/features/pharmacy/pages/PharmacistProfilePage.jsx`
- `src/features/lab/pages/LabProfilePage.jsx`
- `src/features/receptionist/pages/ReceptionistProfilePage.jsx`
- `src/pages/landing/LoginPage.jsx`
- `e2e/dashboards.spec.mjs`
- `src/components/security/httpSessionPolicy.test.js` (new)
- `src/shared/api/queryKeys.test.js` (new)
- `src/shared/utils/profilePhoto.test.js` (new)

## 5. What each change does

- Permission helper `allowWhenPermissionsKnown` uses the backend list only when that list exists.
- IPD flags no longer OR every check with the role once permissions are known.
- Doctor Patients, Lab Tests, and Calendar, plus the two manager links, hide when the returned list does not include the existing permission.
- Billing is a live module for login.
- Session restore waits for `/auth/me` before protected content.
- Refresh transport failures keep a still-valid access token.
- Query keys carry the hospital scope except for invalidation prefixes.
- The 15-second `/auth/me` interval is gone from the six shells.
- Unknown URLs stay inside the module prefix that owns them.
- Profile pages share one photo validator and keep their own messages and upload calls.
- The login slide no longer claims end-to-end encryption or a compliance certification.
- Playwright matches the current login screen and does not embed demo passwords.

## 6. Tests executed

- `npm test` — 61 passed, 0 failed.
- `npm run build` — production build completed.
- `npm run lint` — failed on three existing problems, none in the files changed for this fix:
  - `src/pages/landing/components/Navbar.jsx` unused `location`
  - `src/features/opd/hooks/useOpdBillingSettingsQuery.js` hook dependency warning
  - `src/features/opd/pages/BookAppointmentPage.jsx` hook dependency warning
- `npx playwright test e2e/dashboards.spec.mjs` — 3 failed because the Playwright Chromium binary is not installed (`npx playwright install` has not been run). The dev server on port 5173 was already running, but the browser could not launch. Credentialed login was not run. `E2E_STAFF_EMAIL` and `E2E_STAFF_PASSWORD` were not set.

## 7. Remaining risks

- Browser login, reload, logout-during-refresh, and direct URL checks were not clicked through in a browser. The refresh decision is covered by unit tests for transport failure versus 401, inactive hospital, and deactivated account.
- An empty permission list still shows the previous IPD, doctor, and manager navigation. That matches the previous empty-list behavior. A session that never receives permissions will not hide those links.
- Playwright cannot run until the browser binary is installed, and full login/logout still needs a live API plus the two environment variables.
- Project lint is already red for the three files listed above.

## 8. API contracts

No endpoint path, HTTP method, request body, or response handling contract was changed. Profile upload still sends the same file through each module's existing mutation.

## 9. UI design

Colors, spacing, sidebars, headers, forms, and profile layouts were not redesigned. The only visible copy change is the one login-slide sentence. Navigation items hide only when the signed-in user lacks an existing permission.

## 10. Backend

No file under `HM-System-Backend-Recovery` was modified.

## 11. Login, logout, refresh, and restore

Login still uses the existing hospital and platform clients. Logout still starts a new session epoch, tells the server, and clears hospital storage and React Query. A successful refresh still stores the new tokens and reloads `/auth/me`. A failed refresh still logs out for terminal auth errors. A network failure during a scheduled refresh no longer logs out a user whose access token is still valid. Restore still verifies `/auth/me` and still keeps the cached user when that call fails because the network is down and the token has not expired.
