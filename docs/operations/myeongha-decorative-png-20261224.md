# Decorative PNG asset refresh (2026-12-24)

The existing geometric SVG scenery has been replaced with new raster illustrations; the site layout, character portraits and room artwork, logos, navigation icons, copy, catalog and checkout are unchanged. Original SVG files remain available for older cached CSS. All current scenery styles point at PNGs. Four paintings were generated using the built-in ImageGen tool; each is a distinct original asset with real transparency, resized for the browser and composited onto a transparent canvas to preserve its assigned proportions. The paper-grain tile is a lightweight deterministic raster texture replacing the old SVG turbulence filter.

| Asset | Art direction / image prompt | Dimensions |
|---|---|---|
| `apps/web/home-paper-mountains.png` | Authentic Korean ink-wash mountain ridges, layered fine mist, muted slate-blue gray and taupe, finely rendered pine detail, fading naturally to transparency. | 1200 × 312 |
| `apps/web/home-plum-branch.png` | Elegant natural plum blossom branch, sparse dusty-rose flowers, sienna bark, detailed botanical watercolor, true transparent background. | 960 × 411 |
| `apps/web/home-landscape.png` | Circular premium Korean night landscape, champagne moon, pine, layered granite peaks and moonlit water, outside circle transparent. | 640 × 640 |
| `apps/web/assets/saju/premium-landscape.png` | Antique-gold engraved Korean mountain scene with restrained sun, fine etched contours and mist that fades to transparent edges. | 1000 × 367 |
| `apps/web/assets/saju/premium-paper-grain.png` | Fine neutral paper texture, seamless raster grain; deterministic local generation. | 180 × 180 |

All assets contain PNG RGBA channels. The dark theme now explicitly uses the same plum illustration instead of overriding it with the generic texture. Desktop and mobile light/dark layout and public product detail are checked in the browser. No generated text or fake service data are used.
