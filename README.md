# Steam Revenue Estimate

Simple Chrome extension that adds an `Estimated Rev:` line to Steam app pages.

## Heuristic

This extension uses a practical baseline estimate based on:

- total review count from the store page
- visible current price from the store page
- a price-tiered sales-per-review multiplier
- a discount-adjusted average selling price factor
- a 70% net share to approximate Steam's platform cut

Formula:

`estimated net revenue = reviews * salesPerReview(price) * price * averageSellingPriceFactor(price) * 0.7`

Current defaults:

- `< $5`: `80` sales/review, `0.65` ASP factor
- `< $10`: `60` sales/review, `0.62` ASP factor
- `< $20`: `45` sales/review, `0.60` ASP factor
- `< $30`: `35` sales/review, `0.55` ASP factor
- `>= $30`: `30` sales/review, `0.50` ASP factor

This is intentionally a rough estimate, not a precise financial model.

## Load in Chrome

1. Open `chrome://extensions`
2. Enable `Developer mode`
3. Click `Load unpacked`
4. Select this folder: `/Users/ryanschie/code/codex/crx-steam-revenue`
