(function () {
  const ROW_ID = "crx-steam-revenue-estimate";
  const STYLE_ID = "crx-steam-revenue-style";
  const TOOLTIP_ID = "crx-steam-revenue-tooltip";

  function estimateNetRevenue(reviewCount, currentPrice) {
    if (!reviewCount || currentPrice === null) {
      return null;
    }

    if (currentPrice === 0) {
      return {
        estimatedGrossRevenue: 0,
        regionalRateDeduction: 0,
        discountsDeduction: 0,
        refundsDeduction: 0,
        steamRevenueShareDeduction: 0,
        vatTaxDeduction: 0,
        estimatedDeveloperRevenue: 0
      };
    }

    let salesPerReview = 35;
    let regionalRate = 0.9;
    let discountRate = 0.3;
    let refundRate = 0.08;
    let vatTaxRate = 0.12;

    if (currentPrice < 5) {
      salesPerReview = 80;
      regionalRate = 0.92;
      discountRate = 0.2;
      refundRate = 0.07;
      vatTaxRate = 0.1;
    } else if (currentPrice < 10) {
      salesPerReview = 60;
      regionalRate = 0.9;
      discountRate = 0.24;
      refundRate = 0.07;
      vatTaxRate = 0.11;
    } else if (currentPrice < 20) {
      salesPerReview = 45;
      regionalRate = 0.88;
      discountRate = 0.28;
      refundRate = 0.08;
      vatTaxRate = 0.12;
    } else if (currentPrice < 30) {
      salesPerReview = 35;
      regionalRate = 0.86;
      discountRate = 0.33;
      refundRate = 0.09;
      vatTaxRate = 0.13;
    } else {
      salesPerReview = 30;
      regionalRate = 0.84;
      discountRate = 0.38;
      refundRate = 0.1;
      vatTaxRate = 0.14;
    }

    const estimatedUnits = reviewCount * salesPerReview;
    const estimatedGrossRevenue = estimatedUnits * currentPrice;
    const regionalAdjustedRevenue = estimatedGrossRevenue * regionalRate;
    const regionalRateDeduction = estimatedGrossRevenue - regionalAdjustedRevenue;

    const afterDiscountsRevenue = regionalAdjustedRevenue * (1 - discountRate);
    const discountsDeduction = regionalAdjustedRevenue - afterDiscountsRevenue;

    const afterRefundsRevenue = afterDiscountsRevenue * (1 - refundRate);
    const refundsDeduction = afterDiscountsRevenue - afterRefundsRevenue;

    const developerRevenueBeforeTax = applySteamRevenueShare(afterRefundsRevenue);
    const steamRevenueShareDeduction = afterRefundsRevenue - developerRevenueBeforeTax;

    const estimatedDeveloperRevenue = developerRevenueBeforeTax * (1 - vatTaxRate);
    const vatTaxDeduction = developerRevenueBeforeTax - estimatedDeveloperRevenue;

    return {
      estimatedGrossRevenue,
      regionalRateDeduction,
      discountsDeduction,
      refundsDeduction,
      steamRevenueShareDeduction,
      vatTaxDeduction,
      estimatedDeveloperRevenue
    };
  }

  function applySteamRevenueShare(netRevenueAfterRefunds) {
    let remainingRevenue = netRevenueAfterRefunds;
    let developerRevenue = 0;

    const tiers = [
      { cap: 10_000_000, share: 0.7 },
      { cap: 40_000_000, share: 0.75 },
      { cap: Infinity, share: 0.8 }
    ];

    for (const tier of tiers) {
      if (remainingRevenue <= 0) {
        break;
      }

      const tierRevenue = Math.min(remainingRevenue, tier.cap);
      developerRevenue += tierRevenue * tier.share;
      remainingRevenue -= tierRevenue;
    }

    return developerRevenue;
  }

  function parseCount(text) {
    const match = text && text.match(/([\d,]+)/);
    return match ? Number.parseInt(match[1].replace(/,/g, ""), 10) : null;
  }

  function parsePriceText(text) {
    if (!text) {
      return null;
    }

    const normalized = text.replace(/\s+/g, " ").trim();
    if (!normalized || /free to play|free/i.test(normalized)) {
      return 0;
    }

    const amountMatch = normalized.match(/(\d+[.,]\d{2})/);
    if (!amountMatch) {
      return null;
    }

    return Number.parseFloat(amountMatch[1].replace(",", "."));
  }

  function getPriceCurrency() {
    const metaCurrency = document.querySelector('meta[itemprop="priceCurrency"]');
    const currency = metaCurrency && metaCurrency.getAttribute("content");
    return currency ? currency.trim().toUpperCase() : "USD";
  }

  function getReviewCount() {
    const reviewRows = Array.from(document.querySelectorAll(".user_reviews_summary_row"));
    const allReviewsRow = reviewRows.find((row) =>
      /all reviews/i.test(row.textContent || "")
    );

    if (!allReviewsRow) {
      return null;
    }

    const summary = allReviewsRow.querySelector(".responsive_hidden");
    return parseCount(summary ? summary.textContent : allReviewsRow.textContent);
  }

  function getCurrentPrice() {
    const metaPrice = document.querySelector('meta[itemprop="price"]');
    const metaAmount = metaPrice && parsePriceText(metaPrice.getAttribute("content"));
    if (metaAmount !== null) {
      return metaAmount;
    }

    const selectors = [
      ".game_area_purchase_game .discount_final_price",
      ".game_area_purchase_game .game_purchase_price.price",
      ".game_area_purchase_game .game_purchase_price",
      ".game_purchase_action .discount_final_price",
      ".game_purchase_action .game_purchase_price"
    ];

    for (const selector of selectors) {
      const element = document.querySelector(selector);
      const price = parsePriceText(element && element.textContent);
      if (price !== null) {
        return price;
      }
    }

    return null;
  }

  function formatCurrency(amount, currency) {
    return new Intl.NumberFormat('en-US', {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  }

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) {
      return;
    }

    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${ROW_ID} {
        margin-top: 8px;
        position: relative;
      }

      #${ROW_ID} .crx-steam-revenue-value {
        color: #beee11;
        font-weight: 600;
      }

      #${ROW_ID} .crx-steam-revenue-trigger {
        display: inline-block;
        cursor: help;
      }

      #${TOOLTIP_ID} {
        position: absolute;
        left: 0;
        bottom: calc(100% + 10px);
        z-index: 9999;
        width: 320px;
        max-width: min(320px, calc(100vw - 32px));
        padding: 12px 14px;
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 3px;
        background: #3D4450;
        box-shadow: 3px 3px 5px -3px #000;
        color: #c6d4df;
        font-size: 12px;
        line-height: 1.45;
        white-space: normal;
        opacity: 0;
        visibility: hidden;
        transform: translateY(6px);
        transition:
          opacity 120ms ease,
          transform 120ms ease,
          visibility 120ms ease;
        pointer-events: none;
      }

      #${TOOLTIP_ID}.is-visible {
        opacity: 1;
        visibility: visible;
        transform: translateY(0);
      }

      #${TOOLTIP_ID} .crx-steam-revenue-tooltip-title {
        margin-bottom: 8px;
        color: #ffffff;
        font-size: 13px;
        font-weight: 700;
      }

      #${TOOLTIP_ID} .crx-steam-revenue-tooltip-line {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        padding: 2px 0;
      }

      #${TOOLTIP_ID} .crx-steam-revenue-tooltip-label {
        color: #c6d4df;
      }

      #${TOOLTIP_ID} .crx-steam-revenue-tooltip-amount {
        color: #ffffff;
        font-variant-numeric: tabular-nums;
        text-align: right;
      }

      #${TOOLTIP_ID} .crx-steam-revenue-tooltip-line.is-total {
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px solid rgba(255, 255, 255, 0.12);
      }

      #${TOOLTIP_ID} .crx-steam-revenue-tooltip-line.is-total .crx-steam-revenue-tooltip-label,
      #${TOOLTIP_ID} .crx-steam-revenue-tooltip-line.is-total .crx-steam-revenue-tooltip-amount {
        color: #beee11;
        font-weight: 700;
      }
    `;
    document.head.appendChild(style);
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function createTooltipLine(label, amount, currency, isTotal) {
    return [
      `<div class="crx-steam-revenue-tooltip-line${isTotal ? " is-total" : ""}">`,
      `<span class="crx-steam-revenue-tooltip-label">${escapeHtml(label)}</span>`,
      `<span class="crx-steam-revenue-tooltip-amount">${escapeHtml(formatCurrency(amount, currency))}</span>`,
      "</div>"
    ].join("");
  }

  function findInsertTarget() {
    const glanceLeft = document.querySelector(".glance_ctn_responsive_left");
    if (!glanceLeft) {
      return null;
    }

    const details = glanceLeft.querySelector(".glance_details");
    return details || glanceLeft;
  }

  function renderEstimate() {
    const target = findInsertTarget();
    if (!target) {
      return false;
    }

    const reviewCount = getReviewCount();
    const currentPrice = getCurrentPrice();
    const priceCurrency = getPriceCurrency();
    const estimate = estimateNetRevenue(reviewCount, currentPrice);

    let row = document.getElementById(ROW_ID);
    if (!row) {
      row = document.createElement("div");
      row.id = ROW_ID;
      row.className = "dev_row";
      row.innerHTML = [
        '<div class="subtitle column">Estimated Rev:</div>',
        '<div class="summary column">',
        '<span class="crx-steam-revenue-trigger" tabindex="0">',
        '<span class="crx-steam-revenue-value"></span>',
        `<div id="${TOOLTIP_ID}" role="tooltip" aria-hidden="true"></div>`,
        "</span>",
        "</div>"
      ].join("");
      target.appendChild(row);
    }

    const value = row.querySelector(".crx-steam-revenue-value");
    const trigger = row.querySelector(".crx-steam-revenue-trigger");
    const tooltip = row.querySelector(`#${TOOLTIP_ID}`);
    if (!value || !trigger || !tooltip) {
      return true;
    }

    if (!trigger.dataset.tooltipBound) {
      const showTooltip = () => {
        tooltip.classList.add("is-visible");
        tooltip.setAttribute("aria-hidden", "false");
      };

      const hideTooltip = () => {
        tooltip.classList.remove("is-visible");
        tooltip.setAttribute("aria-hidden", "true");
      };

      trigger.addEventListener("mouseenter", showTooltip);
      trigger.addEventListener("mouseleave", hideTooltip);
      trigger.addEventListener("focus", showTooltip);
      trigger.addEventListener("blur", hideTooltip);
      trigger.dataset.tooltipBound = "true";
    }

    if (estimate === null) {
      value.textContent = "N/A";
      tooltip.innerHTML = [
        '<div class="crx-steam-revenue-tooltip-title">Revenue estimate unavailable</div>',
        '<div class="crx-steam-revenue-tooltip-line">',
        '<span class="crx-steam-revenue-tooltip-label">Visible review or price data could not be read.</span>',
        '<span class="crx-steam-revenue-tooltip-amount">N/A</span>',
        "</div>"
      ].join("");
      return true;
    }

    value.textContent = formatCurrency(estimate.estimatedDeveloperRevenue, priceCurrency);
    tooltip.innerHTML = [
      '<div class="crx-steam-revenue-tooltip-title">Estimated Revenue Breakdown</div>',
      createTooltipLine("Gross revenue", estimate.estimatedGrossRevenue, priceCurrency, false),
      createTooltipLine("Adj. regional rate", estimate.regionalRateDeduction, priceCurrency, false),
      createTooltipLine("Discounts", estimate.discountsDeduction, priceCurrency, false),
      createTooltipLine("Refunds", estimate.refundsDeduction, priceCurrency, false),
      createTooltipLine("Steam revenue share", estimate.steamRevenueShareDeduction, priceCurrency, false),
      createTooltipLine("VAT / Sales tax", estimate.vatTaxDeduction, priceCurrency, false),
      createTooltipLine("Net developer revenue", estimate.estimatedDeveloperRevenue, priceCurrency, true)
    ].join("");

    return true;
  }

  function boot() {
    ensureStyles();

    if (renderEstimate()) {
      return;
    }

    const observer = new MutationObserver(() => {
      if (renderEstimate()) {
        observer.disconnect();
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  boot();
})();
