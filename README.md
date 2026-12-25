# Warung POS

[![Verify Warung POS](https://github.com/daffaarigoh/warung-pos/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/daffaarigoh/warung-pos/actions/workflows/ci.yml)

**Offline-first checkout and inventory for Indonesian neighborhood shops.** A cashier can complete a sale during an outage, reload the register, and sync the receipt without deducting stock twice.

[Indonesia](README.id.md) · [Quick start](#run-from-a-fresh-checkout) · [Receipt flow](#receipt-lifecycle) · [Test results](docs/verifikasi.md) · [Engineering decisions](docs/keputusan.md) · [Portfolio](docs/portfolio.md)

![The register, with products as painted price cards and a cart under an awning](docs/images/portfolio.png)

| Workspace | What you can do |
| --- | --- |
| Cashier | Open a shift, scan a barcode, take cash or QRIS, print the receipt, and reconcile the drawer. |
| Branch manager | Record purchases, incoming returns and transfers. Review low stock and inspect the movement ledger. |
| Owner | Compare branches, review profit, manage staff and queue a CSV export. |

<details>
<summary>See the dashboard and mobile layouts</summary>

![Owner dashboard with revenue, gross profit and best sellers](docs/images/dashboard-Pemilik-1440.png)

<img src="docs/images/dashboard-Pemilik-375.png" width="30%" alt="Owner dashboard"> <img src="docs/images/dashboard-Kepala-375.png" width="30%" alt="Branch inventory"> <img src="docs/images/pos-Kasir-375.png" width="30%" alt="Cashier register">

</details>

Built by [Muhammad Daffa Arigoh](https://github.com/daffaarigoh). The interface is in Indonesian. The store and sales in the pictures are sample data.

## Run from a fresh checkout

Install Docker Desktop with Linux containers and Compose v2 or newer. Start Docker and keep port 8080 available. In the repository root, run the following commands. The initial build requires internet access to download images and dependencies. PHP, Composer and Node run inside containers.

```sh
git clone https://github.com/daffaarigoh/warung-pos.git
cd warung-pos
docker compose up -d
docker compose ps
```

Open [localhost:8080](http://localhost:8080) once the app is healthy. Compose generates an ignored `.env` with a random application key and database password, installs the locked dependencies, builds the UI, migrates MySQL and starts Horizon. The setup and assets containers exit successfully after initialization.

Use `docker compose logs -f setup assets app horizon` to inspect progress. Run `docker compose down` to stop while retaining data. Keep your generated .env with the database volume. Use `docker compose up -d --build` after changing the Dockerfile.

## Open the store

A new installation is empty. The first page asks for the name of the store, its first branch, and the owner's account. It works only once, so open the store before you share its address. Then, as the owner:

1. **Produk & stok**: add products, and record the units on the shelf with **Catat stok**. New categories can be added from the product form.
2. **Tim & cabang**: create accounts for cashiers and branch managers.
3. **Toko**: upload a picture of the store's own QRIS code. The browser reads the code, and the server checks its checksum. The picture itself is never uploaded.

A cashier signs in, counts the drawer, and chooses **Buka shift**. F2 focuses the search, a USB scanner followed by Enter adds a product, and F9 opens the payment. After a sale, **Cetak** prints the receipt on 58 mm paper.

Set `SESSION_SECURE_COOKIE=true` and `APP_URL` in `.env` once the store runs behind HTTPS. Amounts are whole rupiah, and the reporting day follows Asia/Jakarta.

## Receipt lifecycle

```mermaid
flowchart TD
    A[Confirm payment] --> B[Save receipt UUID and provisional stock in IndexedDB]
    B --> C{Online?}
    C -->|No| D[Keep receipt on device]
    D -->|Reconnect| E[Authorize cashier and lock shift]
    C -->|Yes| E
    E --> F{UUID already recorded?}
    F -->|Identical receipt| G[Return original receipt]
    F -->|Different contents| H[Reject conflict and keep local copy]
    F -->|New| I[Lock inventory rows and validate price versions]
    I --> J{Insufficient stock?}
    J -->|Yes| K[Flag for physical review]
    K --> L[Commit sale, costs and stock movements together]
    J -->|No| L
    G --> M[Clear local receipt after acknowledgement]
    L --> M
    classDef ok fill:#dff5e8,stroke:#16785e,color:#103b31
    classDef attention fill:#fff1d9,stroke:#b76c13,color:#653300
    class G,L,M ok
    class H,K attention
```

See [Checkout](app/Checkout.php), [Inventory](app/Inventory.php), [offline storage](resources/js/offline.ts) and [the export job](app/ExportSales.php). The stack uses Laravel 13, PHP 8.5, MySQL 9.7, Redis, Horizon, React 19, TypeScript, Inertia 3 and Tailwind CSS 4. TanStack Table handles sorting, Recharts draws charts, GSAP animates the shop, and Lucide supplies icons. FrankenPHP serves the app.

## Verification

The browser tests need sample data. On an empty database, choose a password of your own (at least 10 characters) and start the services. This adds 60 products and 60 days of fictional receipts. Without `SAMPLE_PASSWORD`, nothing is ever added.

```sh
export SAMPLE_PASSWORD=choose-your-own
docker compose up -d
```

Then run each line in order.

```sh
docker compose exec -T app vendor/bin/pint --test
docker compose exec -T app vendor/bin/pest
docker compose run --rm --no-deps assets npm run lint
docker compose run --rm --no-deps assets npm run typecheck
docker compose run --rm --no-deps assets npm run build
docker compose run --rm --no-deps browser npm test
```

Pest 5 rebuilds only `warung_test` on real MySQL. Two independent PHP processes submit receipts against one locked inventory row. Playwright uses Chromium and the running store. It adds two sales, opens and closes shifts, downloads an export and updates screenshots. Use a disposable checkout. `npm run test:setup` covers the first opening and needs an empty database instead. The workflow is in [.github/workflows/ci.yml](.github/workflows/ci.yml).

## Boundaries

- The first person to open a new installation becomes its owner.
- Login, shift changes and administrative work require a connection. Use one dedicated browser profile and one register per shift. Keep browser data until sync completes. A lost device or cleared storage can lose pending sales. Reauthenticate as the same cashier if the session expires.
- Stock is provisional offline. Negative balances keep the sale and require physical reconciliation. A reused UUID with a different payload is rejected.
- Returns adjust inventory only. Purchases do not automatically recalculate cost. Use the product editor for price and cost revisions. Transfers require the same SKU at both branches.
- The register shows the store's static QRIS code. It is not connected to a bank, so the cashier has to check that the money arrived. No payment gateway, tax accounting or marketplace integration is included.
