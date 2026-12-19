# Hoop Twist — App Store Connect & ASO Listing Kit

## App Identity
- **App Name (Title, 30 chars max):** `Hoop Twist: Ring Puzzle` (23 chars)
- **Subtitle (30 chars max):** `Untangle Circles & Unlink` (25 chars)
- **Bundle ID:** `com.riverdevelopment.hooptwist`
- **Primary Category:** Games → Puzzle
- **Secondary Category:** Games → Casual
- **Age Rating:** 4+ (Advertising: Yes)
- **App Availability:** 174 regions (uncheck China mainland to avoid AIGC/Security Assessment filing)

## Keywords (100 chars max — exact)
`ring,untangle,rotate,circle,spin,unlock,brain,offline,logic,iq,relax,satisfying,unlink,loop,align`
*(97 characters)*

## Promotional Text (170 chars max)
Twist candy-gloss hoops, stretch glowing partner bands, and pop every tangled ring free! Now featuring Daily Puzzles, Combo Streaks, and Snap-Free Boosters.

## App Description
Unwind your mind with **Hoop Twist**, the tactile 3D ring-untangling puzzle that feels like spinning glossy glass jewelry in your hands!

Drag or tap each interlocking C-shaped hoop to align its opening and watch it snap free in a shower of sparks. Just when you think you have mastered the board, **Linked Stretchy-Band Partner Rings** twist the rules — spinning one hoop stretches a glowing elastic band and rotates its partner in sync or in reverse!

### WHY YOU'LL LOVE HOOP TWIST
- **Tactile Candy-Gloss Feel:** Smooth spring physics, precision 30-degree detent clicks, haptic feedback, and juicy pop-off animations.
- **Stretchy-Band Partner Rings:** Cyan Sync Bands spin partners together; Magenta Reverse Bands twist them in opposite directions. Free either ring to snap the band!
- **100% Provably Solvable Puzzles:** Every campaign level and Daily Puzzle is mathematically verified solvable with a live smart Hint system.
- **Combo Streaks & Daily Puzzles:** Chain rapid unlinks for escalating combo multipliers, earn gold coins, and keep your Daily Puzzle streak alive.
- **Play Offline Anywhere:** Zero internet required for puzzles — perfect for flights, commutes, and quick brain breaks.

## In-App Purchases (StoreKit 2 — App Store Connect Setup)
Configure under *App Store Connect → Monetization → In-App Purchases*:

| Reference Name | Product ID | Type | Price | Contents |
|---|---|---|---|---|
| Starter Pack | `com.riverdevelopment.hooptwist.starter_pack` | Non-Consumable | $2.99 | 600 Coins + 5 Hints + 3 Snap-Free |
| Remove Ads | `com.riverdevelopment.hooptwist.remove_ads` | Non-Consumable | $3.99 | Permanently removes interstitial ads |
| Coin Pouch | `com.riverdevelopment.hooptwist.coins_small` | Consumable | $0.99 | 250 Gold Coins |
| Coin Chest | `com.riverdevelopment.hooptwist.coins_medium` | Consumable | $2.99 | 900 Gold Coins + 2 Hints |
| Mega Vault | `com.riverdevelopment.hooptwist.coins_large` | Consumable | $6.99 | 2,500 Coins + 6 Hints + 4 Snap-Free |

## App Privacy Disclosures (AdMob — 6 Items, then Publish)
1. **Identifiers → Device ID:** Third-Party Advertising + Analytics, Linked = Yes, Tracking = Yes
2. **Location → Coarse Location:** Third-Party Advertising + Analytics, Linked = No, Tracking = No
3. **Usage Data → Product Interaction:** Third-Party Advertising + Analytics, Linked = No, Tracking = No
4. **Usage Data → Advertising Data:** Third-Party Advertising + Analytics, Linked = No, Tracking = No
5. **Diagnostics → Crash Data:** App Functionality + Analytics, Linked = No, Tracking = No
6. **Diagnostics → Performance Data:** App Functionality + Analytics, Linked = No, Tracking = No

## Support & Contact
- **Support URL:** https://adelrio23.github.io/hoop-twist/
- **Privacy Policy URL:** https://adelrio23.github.io/hoop-twist/privacy.html
- **Support Contact:** `80riveronpc+RiverDevelopment@gmail.com`
- **Screenshots:**
  - 6.9" iPhone (`1320×2868`) → Media Manager → iPhone with Dynamic Island (large display)
  - 13" iPad (`2064×2752`) → Media Manager → iPad 13" Display
