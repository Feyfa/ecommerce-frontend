# Frontend Documentation

This folder contains technical documentation for the Vue frontend.

Frontend-specific documentation should live here. Backend API behavior, database decisions, Laravel configuration, and backend-owned behavior should live in the backend repository docs.

Deployment, branching, staging, production, Docker Compose, and server runbooks are owned by the deploy repository docs:

```text
../deploy/docs/
```

## Repository Path Aliases

Cross-repository documentation uses logical aliases so references do not depend
on each developer's local workspace layout:

- `frontend-repo:/` means the root of the frontend repository.
- `backend-repo:/` means the root of the backend repository.
- `deploy-repo:/` means the root of the deploy repository.

Use normal relative Markdown links for files inside this repository. Use an
alias path as inline code for a file owned by another repository.

## Current Documents

- [Local Native Development](setup/local-native-development.md)
  Explains how to run the frontend and backend locally without Docker by using local HTTPS domains and native app runtimes.

- [Clerk Authentication](application/auth/clerk-auth.md)
  Documents the frontend Clerk migration direction, custom auth pages, route guard strategy, backend bootstrap flow, and post-migration cleanup rules.

- [Seller Product](application/seller/product.md)
  Documents the seller product UI, state, flows, API usage, and UI decisions.

- [Seller Dashboard](application/seller/dashboard.md)
  Documents the seller dashboard UI, state, API usage, layout order, and UI decisions.

- [Buyer Belanja](application/buyer/belanja.md)
  Documents the buyer shopping UI, state, search flow, add-to-cart flow, API usage, and UI decisions.

- [Buyer Cart](application/buyer/cart.md)
  Documents the buyer cart UI, state, quantity controls, checked-state flows, API usage, and error sync behavior.

- [Buyer Checkout](application/buyer/checkout.md)
  Documents the buyer checkout UI, state, seller-package layout, courier/payment choices, API usage, and stale-checkout recovery behavior.

- [Transaction](application/transaction.md)
  Documents the shared buyer and seller transaction UI, filters, cards, detail modal, pagination, and role-based display rules.

- [Settings](application/settings/README.md)
  Documents the shared buyer and seller settings UI, route structure, profile forms, address management, balance, bank accounts, security settings, remaining coming soon settings routes, and shared styling rules.

- [App Updates After a Deploy](application/app-updates.md)
  Documents the build ID, the `version.json` check, the new-version notification and navigation reload, and chunk load recovery.

- [TOK-6 Product Images QA](qa/tok-6-product-images.md)
  Tracks the frontend manual QA status for product image selection, ordering, validation, and display.

- [TOK-8 Pinpoint Address QA](qa/tok-8-pinpoint-address.md)
  Tracks the frontend manual QA status for buyer addresses, store locations, cart-to-checkout guards, and checkout address behavior.

- [TOK-16 Product Audit Log QA](qa/tok-16-product-audit-log.md)
  Tracks the frontend manual QA status for product audit cards, details, filters, pagination, privacy presentation, and responsive behavior.

- [TOK-21 Address Audit Log QA](qa/tok-21-address-audit-log.md)
  Tracks the frontend manual QA status for buyer address audit cards, detail tables, phone reveal, filters, and privacy presentation.

- [TOK-29 Buyer Catalog Search QA](qa/tok-29-buyer-catalog-search.md)
  Tracks automated, local-browser, cross-repository, and staging verification for the Meilisearch buyer catalog migration.

- [TOK-32 Product Pagination QA](qa/tok-32-product-pagination.md)
  Tracks seller completion metadata, the 50-card buyer page size, frontend unit tests, and browser verification.

- [TOK-34 Seller Cursor Pagination QA](qa/tok-34-seller-cursor-pagination.md)
  Tracks Seller Product cursor requests, criteria resets, terminal behavior, and coordinated staging verification.

- [TOK-94 App Update After Deploy QA](qa/tok-94-app-update-after-deploy.md)
  Tracks automated and local-browser checks for the version check, the new-version notification, navigation reload, and chunk recovery.

- [Commit Guidelines](development/commit-guidelines.md)
  Explains how to keep commits focused on one purpose and separate unrelated changes.

## Documentation Rules

Use English for every Markdown document in this folder.

Existing component names, route names, state names, API field names, and other code identifiers should keep their real names even when they use Indonesian words.

Write documents for humans first:

- Start with the purpose of the document.
- Keep feature notes lightweight and practical.
- Prefer clear sections over long paragraphs.
- Include file paths when they help future maintenance.
- Update the relevant document whenever a frontend feature changes its flow, state, UI behavior, or API usage.
- Give every table in a new or substantially revised frontend QA document an
  `Evidence` column. Keep verification evidence in its matching row instead of
  adding a separate `Evidence Notes` section.

## Documentation Structure

```text
docs/
  README.md

  application/
    auth/
      clerk-auth.md
    buyer/
      belanja.md
      cart.md
      checkout.md
    seller/
      product.md
      dashboard.md
    settings/
      README.md
      shared-ui.md
      profile.md
      company-profile.md
      address.md
      balance.md
      bank-account.md
      security.md
      audit-log.md
    transaction.md
    app-updates.md

  qa/
    tok-6-product-images.md
    tok-8-pinpoint-address.md
    tok-16-product-audit-log.md
    tok-21-address-audit-log.md
    tok-29-buyer-catalog-search.md
    tok-32-product-pagination.md
    tok-34-seller-cursor-pagination.md
    tok-94-app-update-after-deploy.md

  development/
    commit-guidelines.md

  setup/
    local-native-development.md
```

Keep documentation directly related to Vue implementation inside `application/`.
Keep task-specific manual verification, status, and evidence inside `qa/`. Keep
setup and development-process documentation in their dedicated top-level
folders.
