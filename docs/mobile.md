# Mobile design and navigation

Inter 700 for 34 pt headings and 20 pt brand, 400 for 16/24 body, 600 for 16 pt actions. Midnight #0B1020 with #F8FAFC text or the inverse. Indigo #6366F1 for artwork, darker #4F46E5 under white button text. Cyan #22D3EE for dark-mode accents. Use 4 pt spacing increments, 24 pt gutters, 16 pt control radii, 56 pt actions, safe insets and scrollable content. Follow OS appearance and motion preferences. Pair icons with text and announce validation inline.

- Launch → welcome → create account ↔ sign in → authenticated tabs (Home, My albums, Profile).
- Home or My albums → create → select photos → processing → details → share → QR / revoke.
- Profile → privacy and security → sign out.
- Welcome → paste invitation or faceaccess://invite → notice → explicit consent → camera permission → scanner → progress → result → matched grid → full-screen viewer. No owner tabs during verification. Back cancels capture. End session purges local data. Replace custom scheme with verified HTTPS app links before distributing secrets.
- Use skeletons during fetch, a create action for empty albums, retry for network failure and neutral wording for zero matches. Never show partial results while verification is pending.

The native build supports owner signup, sign-in, session restoration and sign-out. Owners can manage private albums and uploads from the Home, My albums and Profile tabs. Research guests can complete a three-frame motion check and open a responsive grid of matched images. Tapping an image opens a larger preview with a conditional export action. The gallery refreshes access every ten seconds. Server checks apply on every request.
