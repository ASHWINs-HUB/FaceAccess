# FaceAccess • Product requirements v1

Your Face. Your Photos. Your Privacy.

An event photographer wants to deliver group photos without publishing a searchable guest list. A guest wants to see their own photos without enrolling or creating an account. Both must understand that a group picture can reveal other people. Limit the pilot to adults who explicitly agreed to upload and matching. Owners must be able to remove a photo on request.

## Release scope and acceptance

| MVP capability | Acceptance test |
|---|---|
| Owner identity | Register a unique email, sign in, restore a valid session and sign out. Expired tokens and cross-owner requests fail. |
| Private albums | Create, list, rename and delete an album. A new album has no active link. Deletion immediately blocks reads. |
| Import | Select multiple JPEG/PNG images. Show per-file progress, failures and retry. Validate decoded dimensions and bytes, strip metadata, encrypt and detect all faces. Never serve failed or no-face items to viewers. |
| Sharing | Issue a random link, toggle download permission and revoke access including existing sessions. No album listing for guests. |
| Verification | Open an invitation, read the purpose and retention notice, accept or decline before camera permission. Decline and denial send no image. Require a fresh single-face challenge. Reject expired or reused challenges. |
| Gallery | Only matched ready images open in grid and full screen. Check each original, thumbnail and download on the server. Empty results reveal no album contents. |
| Erasure | End or expire a viewer session, clear memory and invalidate grants. Remove owner photo ciphertext and face records on deletion. |

QR sharing, 24-hour expiry, queued uploads, duplicate detection, aggregate completion counts and optional alerts are implemented. Configurable expiry and stronger presentation attack defenses remain open. No public search, facial enrollment or administrative website.

## Release gates

Android first, retain iOS compatibility. Verify with TalkBack, large text, both themes, offline recovery and a small phone. Require HTTPS, secret rotation rehearsal, rate limits and negative authorization tests. Never log images, templates, link secrets or tokens. No real participant access until privacy review, consent process and model license clearance.

A false acceptance exposes another person's photo. A false rejection hides a legitimate match. Evaluate both on separate consented calibration and held-out events across lighting, pose, demographic groups and gallery sizes. Record wrong grants per impostor trial and missed grants per genuine trial with sample counts and confidence intervals. Report end-to-end gallery leakage separately. Measure mean and p95 verification, upload processing and API times with device, network and load recorded. Set release thresholds before held-out testing. See [test evidence](progress.md) for synthetic measurements. Human error rates remain unknown.
