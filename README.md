# Warung POS

[Bahasa Indonesia](README.id.md) · [Architecture decisions](docs/keputusan.md) · [Portfolio](docs/portfolio.md)

When a small shop loses connectivity, a customer may have already paid and taken the goods. Warung POS lets the cashier keep trading, then reconciles receipts with branch inventory when connectivity returns.

Built by Muhammad Daffa Arigoh as a full-stack portfolio project. The interface is in Indonesian. All demo activity and store identities are fictional.

![Dashboard](docs/images/portfolio.png)

![Kasir](docs/images/pos-Kasir-1440.png)

<img src="docs/images/dashboard-Pemilik-375.png" width="30%" alt="Pemilik"> <img src="docs/images/dashboard-Kepala-375.png" width="30%" alt="Kepala cabang"> <img src="docs/images/pos-Kasir-375.png" width="30%" alt="Kasir">

## Run from a fresh checkout

Install Docker Desktop with Linux containers and Compose v2 or newer. Start Docker and keep port 8080 available. In the repository root, run the following commands. The initial build requires internet access to download images and dependencies. PHP, Composer and Node run inside containers.

```sh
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
 A[Payment confirmed] --> B[Dexie saves UUID and updates local stock]
 B --> C{Connected?}
 C -->|No| D[Keep pending on this device]
 D -->|Reconnect| C
 C -->|Yes| E[Authorize cashier and lock shift]
 E --> F{Identical receipt already stored?}
 F -->|Yes| G[Return original receipt]
 F -->|No| H[Validate price version and lock stock rows]
 H --> I[Commit receipt, item costs and movements together]
 I --> J{Stock below zero?}
 J -->|Yes| K[Flag sale for review]
 J -->|No| L[Acknowledge and clear local entry]
 G --> L
 K --> L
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
