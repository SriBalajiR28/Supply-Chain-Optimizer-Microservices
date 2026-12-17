# AI-Driven Supply Chain Optimizer

A full-stack, cloud-ready **Hybrid Microservices** platform combining **Spring Boot** enterprise services with the **MERN Stack (MongoDB, Express.js, React.js, Node.js)** and **Google Gemini AI** to unify warehouse inventory control, order fulfillment, predictive demand forecasting, and conversational operational intelligence.

---

## 1. Project Overview

Modern supply chains rely on fragmented spreadsheets, disconnected warehouse tools, and reactive replenishment workflows. **AI-Driven Supply Chain Optimizer** solves this by uniting a reactive **React + Tailwind CSS** executive command center with a polyglot microservices backend:

- **Spring Boot & Spring Cloud** manage service discovery (`discovery-server`), centralized API routing & JWT validation (`api-gateway`), role-based identity (`user-service`), and high-integrity product/warehouse inventory operations (`inventory-service`).
- **Node.js & Express** power agile, event-ready **Order Management** (`order-service`) and **Generative AI Intelligence** (`ai-service` via `@google/generative-ai`).
- **MongoDB** serves as the unified document store across six domain collections (`users`, `products`, `inventory`, `orders`, `forecasts`, `recommendations`).

---

## 2. Business Problems Solved

1. **Stockouts & Overstocking:** Static reorder rules fail when seasonal demand spikes or supplier lead times fluctuate. Gemini AI analyzes recent sales velocity, stock coverage, and supplier lead times to predict demand and recommend optimal reorder quantities.
2. **Inventory-Order Desynchronization:** Manual order entry often oversells warehouse stock. Order creation in `order-service` atomically calls `inventory-service` to validate and deduct stock—and automatically restores stock if an order is cancelled or fails mid-flight.
3. **Lack of Cross-Warehouse Visibility:** Executives and warehouse managers lack a single pane of glass showing low-stock alerts, warehouse capacity distribution, and active order pipelines.
4. **Slow Root-Cause Analysis:** Instead of querying multiple reports, operators can ask the **Gemini Supply Chain Copilot** natural-language questions grounded directly in live warehouse and order telemetry.

---

## 3. Main Objectives

- Deliver a **Hybrid Polyglot Microservices Architecture** where Spring Boot and Node.js services register seamlessly with **Netflix Eureka** and sit behind a single **Spring Cloud Gateway**.
- Enforce **Stateless JWT Authentication & RBAC** across both Java and Node.js services using a shared HMAC signing secret and forwarded identity headers.
- Provide **Real-Time Inventory Monitoring** with automatic `IN_STOCK`, `LOW_STOCK`, and `OUT_OF_STOCK` status calculation.
- Automate **Order Fulfillment & Stock Rollback** across service boundaries.
- Integrate **Google Gemini AI** (`gemini-2.5-flash`) for 30-day demand forecasting, safety-stock/reorder optimization, and an interactive supply chain chatbot (with deterministic statistical fallback when offline or unkeyed).

---

## 4. System Workflow (Step-by-Step)

### A. User Authentication Flow
1. A user signs in (or registers) on the **React Frontend** (`http://localhost:5173`).
2. The request travels to **API Gateway** (`http://localhost:8082/api/auth/login`), which permits open auth endpoints and routes to **User Service** (`8081`).
3. `user-service` verifies the BCrypt password hash against MongoDB (`users` collection) and returns a signed **HS256 JWT** containing `userId`, `sub` (email), `role`, and `fullName`.
4. The React app stores the JWT in `localStorage` and attaches `Authorization: Bearer <token>` to every subsequent API call.

### B. Order Placement & Inventory Deduction Flow
1. A manager opens **Order Management** and creates an order for a specific warehouse (e.g., `WH-WEST`) and SKU (e.g., `SKU-1001`, Qty `10`).
2. `api-gateway` validates the JWT, extracts `X-User-Id`, `X-User-Email`, and `X-User-Role`, and routes `POST /api/orders` to **Order Service** (`8084`).
3. `order-service` queries **Inventory Service** (`8083`, resolved via Eureka) to enrich product details (`GET /api/products/sku/{sku}`) and deducts stock (`POST /api/inventory/deduct`).
4. `inventory-service` checks availability, deducts `10` units, recalculates `StockStatus` (`IN_STOCK` / `LOW_STOCK` / `OUT_OF_STOCK`), and saves to MongoDB.
5. `order-service` persists the order in the `orders` collection. If any item fails deduction, previously deducted items are automatically rolled back via `/api/inventory/restock`.
6. Cancelling an active order (`POST /api/orders/:id/cancel`) automatically restores the deducted stock back into `inventory-service`.

### C. AI Demand Forecast & Reorder Recommendation Flow
1. A manager opens **AI Optimizer & Chat** and triggers a **Demand Forecast** (`POST /api/ai/forecast`) or **Reorder Recommendation** (`POST /api/ai/recommendation`), or asks a question in the **Gemini Copilot** (`POST /api/ai/chat`).
2. `api-gateway` validates the JWT and rewrites `/api/ai/**` to `/ai/**` on **AI Service** (`8085`).
3. `ai-service` fetches live inventory levels, low-stock alerts, and order stats from `inventory-service` and `order-service` via Eureka service discovery.
4. `ai-service` sends the enriched telemetry context to **Google Gemini** (`@google/generative-ai`), parses the structured JSON forecast/recommendation, persists it to MongoDB (`forecasts` / `recommendations`), and returns actionable insights to the React dashboard.

---

## 5. User Roles & Permissions (RBAC)

| Role | Seeded Demo Email | Password | Core Responsibilities & Access |
| :--- | :--- | :--- | :--- |
| **`ADMIN`** | `admin@supplychain.ai` | `Admin@123` | Full system access: manage users & roles, delete catalog/inventory records, approve AI plans, manage orders. |
| **`SUPPLY_CHAIN_MANAGER`** | `scm@supplychain.ai` | `Manager@123` | Executive analytics, product catalog updates, order creation/tracking, AI forecasting & reorder approvals. |
| **`INVENTORY_MANAGER`** | `inventory@supplychain.ai` | `Manager@123` | Product CRUD, stock adjustments, reorder threshold tuning, restocking, and low-stock resolution. |
| **`WAREHOUSE_MANAGER`** | `warehouse@supplychain.ai` | `Manager@123` | Warehouse-level stock monitoring, order fulfillment status updates, and physical restock confirmations. |

---

## 6. Feature Walkthrough

- **Login & Registration (`/login`, `/register`):** Modern authentication screens with one-click demo role autofill buttons for immediate evaluation.
- **Executive Dashboard (`/dashboard`):**
  - **KPI Cards:** Total Units & Active SKUs, Low/Out-of-Stock Alerts, Active Orders, and Total Inventory Asset Value + Order Revenue.
  - **Chart.js Visualizations:** Bar chart comparing *Available Stock vs. Reorder Point*, Doughnut chart of *Warehouse Unit Distribution*, and Line chart of *AI 4-Week Demand Trajectory*.
  - **Priority Watchlist:** Real-time list of at-risk SKUs paired with AI-recommended replenishment quantities.
- **Inventory & Products (`/inventory`):** Tabbed view for **Warehouse Stock** and **Product Catalog**, warehouse filtering (`WH-WEST`, `WH-EAST`, `WH-CENTRAL`), low-stock alert banner, creation modals, and one-click **Restock**.
- **Order Management (`/orders`):** Create multi-warehouse fulfillment orders with live SKU stock preview, transition order lifecycle statuses (`PENDING` → `CONFIRMED` → `PROCESSING` → `SHIPPED` → `DELIVERED`), or cancel orders with automatic stock restoration.
- **AI Optimizer & Gemini Copilot (`/ai-optimizer` + Floating Widget):**
  - Run custom 30-day demand forecasts by SKU and seasonality signal.
  - Generate reorder quantities, target safety stock, and stockout runway days—with **Approve PO Plan** / **Dismiss** workflow actions.
  - Chat with the **Gemini Supply Chain Copilot** either from the embedded panel or the floating widget available on every page.

---

## 7. Expected Outcomes

- **Reduced Stockout Incidents:** Early detection of items approaching reorder thresholds paired with lead-time-aware safety stock recommendations.
- **Zero Inventory Drift:** Transactional stock deduction on order creation and automatic rollback/restock on cancellation keep order and warehouse records consistent.
- **Accelerated Decision Making:** Supply chain teams move from raw operational data to executive-ready forecasts and natural-language answers in seconds.
- **Production-Grade Reference Architecture:** Demonstrates clean interoperability between Spring Boot 3.x, Spring Cloud Gateway, Netflix Eureka, Node.js/Express, MongoDB, React/Vite, and Google Gemini AI.
