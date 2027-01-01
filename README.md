# Campus Cleanliness System — alternate facility reviewer

This repository is separate from `Smart-Campus-Cleanliness-Reporting-and-Monitoring-System-`. It preserves regional/course facility category selection, local keyword category hints, a regional map, profile edit/password change, and the distinct Pending → Assigned → In Progress → Resolved → Completed → Closed lifecycle. It is a synthetic, local reviewer prototype, not a live campus service.

## Verified boundary

- Public registration grants only student role. Signed short-lived tokens use current account/role and credential version, so password change invalidates old tokens. Google sign-in is disabled until provider token verification exists. No guest bypass, default passwords, external avatar or phone collection.
- Students create bounded fictional text records and may read only their own. Admin assigns one staff member to a pending report. Assigned staff only starts/reports resolution. Admin may record administrative completion; only the owner may leave one rating, which closes the record. No reassignment of completed or active reports is supported.
- Category hints are deterministic word matches, not AI diagnosis, urgency, safety or confidence. Ambiguous hints return Other with candidate categories. User explicitly selects category; the server rejects externally supplied urgency, priority or safety fields. Priority is UNASSESSED, no safety confidence, no SLA target, no emergency response. The manual-review flag is not emergency dispatch. For a real emergency use appropriate local emergency/campus safety channels, not this demo.
- No image uploads, mock proof, public upload storage or provider calls. Staff-reported resolution and administrative completion do not prove a real fix. Regional counts are local report counts only; zero is not evidence of safe conditions. Health grade, safety assessment, fake SLA and fabricated fallback metrics are unavailable.

## Local run

Node 24 tested, install locked dependencies with `npm ci`. Generate a unique local random JWT secret using:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Copy .env.example to .env, replace placeholder key with the generated secret, and use a **new** local alternate-reviewer.sqlite database. Earlier self-registration and email-only OAuth vulnerabilities mean old account/status records are not trusted. Never connect real student data.

To create fictional reviewer roles only in an empty disposable database:

```bash
DATABASE_URL=sqlite:./alternate-reviewer.sqlite REVIEWER_PASSWORD='<chosen fictional password, 12–72 bytes>' npm run seed
npm run dev:server
# Separate terminal:
npm run dev:client
```

Access localhost:3000; seed creates alternate-student@example.org, alternate-staff@example.org and alternate-admin@example.org with your chosen password. No report/evidence generated. Repeat seed refuses nonempty records. Use localhost:3001 for API. The local same-origin production bundle can be exercised using `npm run build`, then `NODE_ENV=production npm start`. The Vercel/SQLite deployment remains unverified; no external complaint delivery.

## Verification and remaining blockers

Run `npm test`, `npm run lint`, `npm run build`. Tests use in-memory SQLite and localhost with fictional accounts; no external AI/provider, contacts, photos or actual reports. The app accepts no real safety decisions. Before production: verified campus identity, privacy and rate/revocation review, authorization and private media validation/storage, independent evidence verification, approved SLA policy, migration/backup/retention, deployment and load/recovery tests.
