# Warung POS

[![Verify Warung POS](https://github.com/daffaarigoh/warung-pos/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/daffaarigoh/warung-pos/actions/workflows/ci.yml)

**Offline-first checkout and inventory for Indonesian neighborhood shops.** A cashier can complete a sale during an outage, reload the register, and sync the receipt without deducting stock twice.

[Indonesia](README.id.md) · [Quick start](#run-from-a-fresh-checkout) · [Receipt flow](#receipt-lifecycle) · [Test results](docs/verifikasi.md) · [Engineering decisions](docs/keputusan.md) · [Portfolio](docs/portfolio.md)

![Owner dashboard with revenue, gross profit, best sellers and stock alerts](docs/images/portfolio.png)

| Workspace | What you can do |
| --- | --- |
| Cashier | Open a shift, scan a barcode, take cash or simulated QRIS, and reconcile the drawer. |
| Branch manager | Record purchases, incoming returns and transfers. Review low stock and inspect the movement ledger. |
| Owner | Compare branches, review profit, manage staff and queue a CSV export. |

<details>
<summary>See checkout and mobile layouts</summary>

![Cashier catalog and cart](docs/images/pos-Kasir-1440.png)

<img src="docs/images/dashboard-Pemilik-375.png" width="30%" alt="Owner dashboard"> <img src="docs/images/dashboard-Kepala-375.png" width="30%" alt="Branch inventory"> <img src="docs/images/pos-Kasir-375.png" width="30%" alt="Cashier register">

</details>

Built by [Muhammad Daffa Arigoh](https://github.com/daffaarigoh). The interface is in Indonesian. All accounts, shops and sales are fictional.

## Run from a fresh checkout

Install Docker Desktop with Linux containers and Compose v2 or newer. Start Docker and keep port 8080 available. In the repository root, run the following commands. The initial build requires internet access to download images and dependencies. PHP, Composer and Node run inside containers.

```sh
git clone https://github.com/daffaarigoh/warung-pos.git
cd warung-pos
docker compose up -d
docker compose ps
```

Open [localhost:8080](http://localhost:8080) once the app is healthy. Compose generates an ignored `.env` with a random application key and database password, installs the locked dependencies, builds the UI, migrates MySQL, seeds an empty local store and starts Horizon. The setup and assets containers exit successfully after initialization.

Use `docker compose logs -f setup assets app horizon` to inspect progress. Run `docker compose down` to stop while retaining data. Keep your generated .env with the database volume. Use `docker compose up -d --build` after changing the Dockerfile.

## Demo accounts

All five accounts use `WarungDemo26!` locally. The owner covers both branches. The login screen also offers demo shortcuts.

| | Melati Raya | Kemuning |
|---|---|---|
| Pemilik | pemilik@warung.test | pemilik@warung.test |
| Kepala cabang | kepala@warung.test | kepala2@warung.test |
| Kasir | kasir@warung.test | kasir2@warung.test |

The initial data includes 60 products and 60 calendar days of receipts. Monetary values are whole Indonesian rupiah. The reporting day uses Asia/Jakarta.

1. Sign in as Kasir. Enter opening cash and choose **Buka shift**. Wait for the catalog to load. F2 focuses search. Scan a USB barcode followed by Enter or choose a product. F9 opens payment.
2. Simulate offline mode in Chromium DevTools. Complete two purchases with cash and simulated QRIS. Reload and check the pending counter. Reconnect and leave the register open until the counter clears.
3. In another browser profile, sign in as Pemilik. Open **Laporan** to check totals, recent receipts, current inventory, best sellers and gross profit. **Ekspor CSV** queues a private download. **Tim & cabang** manages staff and branches.
4. As Kepala cabang, use **Produk & stok → Catat stok** for purchases, incoming returns, transfers and corrections. **Kartu stok** shows movements. Review exceptions under **Transaksi**.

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

See [Checkout](app/Checkout.php), [Inventory](app/Inventory.php), [offline storage](resources/js/offline.ts) and [the export job](app/ExportSales.php). The stack uses Laravel 13, PHP 8.5, MySQL 9.7, Redis, Horizon, React 19, TypeScript, Inertia 3 and Tailwind CSS 4. TanStack Table handles sorting, Recharts draws charts, and Lucide supplies icons.

## Verification

With the services running, execute each line in order.

```sh
docker compose exec -T app vendor/bin/pint --test
docker compose exec -T app vendor/bin/pest
docker compose run --rm --no-deps assets npm run lint
docker compose run --rm --no-deps assets npm run typecheck
docker compose run --rm --no-deps assets npm run build
docker compose run --rm --no-deps browser npm test
```

Pest 5 rebuilds only `warung_test` on real MySQL. Two independent PHP processes submit receipts against one locked inventory row. Playwright uses Chromium and the live demo database. It adds two sales, opens and closes shifts, downloads an export and updates screenshots. Use a disposable demo checkout. The workflow is in [.github/workflows/ci.yml](.github/workflows/ci.yml).

## Boundaries

- Local demo only. The sample password is public. Do not expose the development server or seed to the internet.
- Login, shift changes and administrative work require a connection. Use one dedicated browser profile and one register per shift. Keep browser data until sync completes. A lost device or cleared storage can lose pending sales. Reauthenticate as the same cashier if the session expires.
- Stock is provisional offline. Negative balances keep the sale and require physical reconciliation. A reused UUID with a different payload is rejected.
- Returns adjust inventory only. Purchases do not automatically recalculate cost. Use the product editor for price and cost revisions. Transfers require the same SKU at both branches.
- QRIS is simulated. No payment gateway, tax accounting, marketplace integration or AI is included.
