# Hirezium — Stage 01 homepage artwork

Use these assets with the approved reference and previous corrective implementation prompt. These are decorative images, NOT functional UI. The files do not contain a full webpage screenshot.

## Files
- `homepage-hero-background.webp` (1920 x 880): ready-to-use integrated hero background, artwork on right and dark text area on left. Recommended desktop option.
- `homepage-hero-background-1280.webp` (1280 x 587): smaller version of integrated background.
- `hero-illustration.webp` (1774 x 887): original standalone generated globe artwork, opaque dark background, no real UI controls. Use for mobile or custom composition.
- `hero-landscape.webp` (1920 x 414): decorative mountain strip.
- `light-ribbons.webp` (1920 x 355): decorative light ribbon strip, opaque background.
- `cta-landscape.webp` (1920 x 397): decorative landscape strip for custom CTA composition.
- `cta-background.webp` (1920 x 500): composed CTA background with dark center for text.

The three decorative strips were extracted from artwork-only regions of a generated asset board (native width 686 px) and upscaled. They are not native 1920px renders. The integrated hero and CTA backgrounds are composites. All images are opaque WebP, not transparent PNG. The main globe illustration is a native 1774 x 887 image. The artwork is illustrative, not actual candidate data.

## Antigravity instructions
Copy all WebP files into `public/assets/homepage/` (adapt to project conventions). Remove the old cropped reference screenshot. Use the integrated background on desktop OR use the standalone globe plus landscape strip; do not stack the integrated background and globe again. Render the headline, descriptions, feature labels, buttons, search bar and header as real HTML. Each feature label appears once. Use the existing search handlers, links and APIs. On mobile, use the standalone globe below the real text, without cropping the subject. Use `cta-background.webp` for final CTA. Use light ribbons sparingly; the file is opaque, so blend or mask its edges if used as an overlay. Preserve the brand palette #0B3048, #F2F0E9, #B9F12F. Verify contrast and adjust positioning at 1440, 1920 and 390px. Do not publish unverified business metrics or add functionality not present in the app.

Example CSS (adapt to existing architecture):
```css
.home-hero { background: #061d29 url('/assets/homepage/homepage-hero-background.webp') center center / cover no-repeat; }
.home-cta { background: #061d29 url('/assets/homepage/cta-background.webp') center bottom / cover no-repeat; }
@media (max-width: 767px) {
  .home-hero { background: #061d29; }
  /* Render standalone hero-illustration.webp in a responsive decorative img, below the copy. */
}
```
