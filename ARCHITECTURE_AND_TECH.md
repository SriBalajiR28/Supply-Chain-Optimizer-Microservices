# Architecture & Technical Reference

This document details the technical architecture, microservices topology, MongoDB schemas, REST API contracts, JWT security flow, and local setup instructions for the **AI-Driven Supply Chain Optimizer**.

---

## 1. Hybrid Spring Boot + MERN Architecture Diagram

```text
+-----------------------------------------------------------------------------------+
|                        React.js + Vite + Tailwind CSS UI                          |
|                (Port: 5173 | Axios + React Router + Chart.js)                     |
+-----------------------------------------+-----------------------------------------+
                                          |
                                          | HTTPS / REST + Bearer JWT
                                          v
+-----------------------------------------------------------------------------------+
|                      Spring Cloud API Gateway (Port: 8082)                        |
|        CORS Filter  |  Global JWT Auth Filter  |  Eureka Load Balancing           |
+----+--------------------+-----------------------+---------------------+-----------+
     |                    |                       |                     |
     | /api/auth/**       | /api/products/**      | /api/orders/**      | /api/ai/**
     | /api/users/**      | /api/inventory/**     |                     | (rewrite -> /ai/**)
     v                    v                       v                     v
+------------+     +---------------+       +-------------+       +--------------+
|user-service|     |inventory-     | <---- |order-service|       | ai-service   |
|Spring Boot |     |service        | REST  |Node/Express |       | Node/Express |
|Port: 8081  |     |Spring Boot    |-----> |Port: 8084   |       | Port: 8085   |
|            |     |Port: 8083     | Feign |             |       | Gemini SDK   |
+-----+------+     +-------+-------+       +------+------+       +------+-------+
      |                    |                      |                     |
      |                    +----------+-----------+---------------------+
      |                               | (Eureka Telemetry & Context Lookups)
      v                               v
+-----------------------------------------------------------------------------------+
|               MongoDB (mongodb://localhost:27017/supply_chain_db)                 |
|  Collections: users | products | inventory | orders | forecasts | recommendations |
+-----------------------------------------------------------------------------------+

                       +---------------------------------------+
                       |  Netflix Eureka Discovery (Port 8761) |
                       |   Registers all 5 backend services    |
                       +---------------------------------------+
```

---

## 2. Microservices Breakdown

| Service | Folder | Port | Runtime / Framework | Primary Responsibilities |
| :--- | :--- | :--- | :--- | :--- |
| **Discovery Server** | `discovery-server/` | `8761` | Spring Boot 3.2.5 + Netflix Eureka Server | Central service registry enabling dynamic `lb://` and client-side discovery across Spring and Node services. |
| **API Gateway** | `api-gateway/` | `8082` | Spring Cloud Gateway (WebFlux) + JJWT | Single entry point, CORS enforcement for `:5173`, stateless JWT verification, header propagation (`X-User-*`), and route rewriting. |
| **User Service** | `user-service/` | `8081` | Spring Boot 3.2.5 + Spring Security + MongoDB | Registration, login, BCrypt hashing, HS256 JWT generation, RBAC (`ADMIN`, `INVENTORY_MANAGER`, `SUPPLY_CHAIN_MANAGER`, `WAREHOUSE_MANAGER`), startup seeder. |
| **Inventory Service** | `inventory-service/` | `8083` | Spring Boot 3.2.5 + Data MongoDB + OpenFeign | Product catalog CRUD, warehouse inventory tracking, automatic `StockStatus` calculation, low-stock alerts, stock deduction/restock endpoints, Feign client to `order-service`. |
| **Order Service** | `order-service/` | `8084` | Node.js + Express.js + Mongoose + `eureka-js-client` | Order creation, tracking, status lifecycle, revenue/SKU analytics, stock deduction & rollback integration with `inventory-service`. |
| **AI Service** | `ai-service/` | `8085` | Node.js + Express.js + `@google/generative-ai` + Mongoose | Gemini AI demand forecasting, safety stock & reorder recommendations, live-telemetry-grounded supply chain chatbot, statistical fallback engine. |
| **Frontend** | `frontend/` | `5173` | React 18 + Vite + Tailwind CSS + Chart.js + Axios | Executive dashboard, inventory/product CRUD, order management, AI optimizer console, floating Gemini Copilot widget. |

---

## 3. MongoDB Schema Designs (`supply_chain_db`)

### 3.1 `users` (`user-service`)
```json
{
  "_id": "ObjectId",
  "fullName": "Maya Lin",
  "email": "scm@supplychain.ai",
  "password": "$2a$10$<bcrypt_hash>",
  "role": "SUPPLY_CHAIN_MANAGER",
  "department": "Global Supply Chain",
  "active": true,
  "createdAt": "2026-11-26T12:00:00Z",
  "updatedAt": "2026-11-26T12:00:00Z"
}
```

### 3.2 `products` (`inventory-service`)
```json
{
  "_id": "ObjectId",
  "sku": "SKU-1001",
  "name": "Industrial Servo Motor X4",
  "category": "Automation",
  "description": "High-torque brushless servo motor for robotic assembly lines",
  "unitPrice": 420.0,
  "supplierName": "Apex Robotics Corp",
  "leadTimeDays": 7,
  "createdAt": "2026-11-26T12:00:00Z",
  "updatedAt": "2026-11-26T12:00:00Z"
}
```

### 3.3 `inventory` (`inventory-service`)
Compound unique index on `{ sku: 1, warehouseCode: 1 }`.
```json
{
  "_id": "ObjectId",
  "productId": "665f...",
  "sku": "SKU-1002",
  "productName": "IoT Thermal Sensor Pro",
  "category": "Sensors",
  "unitPrice": 85.5,
  "warehouseCode": "WH-WEST",
  "warehouseLocation": "Los Angeles, CA",
  "quantityAvailable": 22,
  "reservedQuantity": 0,
  "reorderPoint": 35,
  "safetyStock": 20,
  "maxCapacity": 400,
  "status": "LOW_STOCK",
  "lastRestockedAt": "2026-11-26T12:00:00Z",
  "updatedAt": "2026-11-26T12:00:00Z"
}
```

### 3.4 `orders` (`order-service`)
```json
{
  "_id": "ObjectId",
  "orderNumber": "ORD-20261120-A101",
  "customerName": "Horizon Manufacturing LLC",
  "customerEmail": "procurement@horizonmfg.com",
  "warehouseCode": "WH-WEST",
  "items": [
    {
      "productId": "665f...",
      "sku": "SKU-1001",
      "productName": "Industrial Servo Motor X4",
      "quantity": 12,
      "unitPrice": 420.0,
      "lineTotal": 5040.0
    }
  ],
  "totalAmount": 5040.0,
  "status": "SHIPPED",
  "priority": "EXPRESS",
  "shippingAddress": "450 Industrial Pkwy, San Jose, CA 95110",
  "notes": "Priority robotics assembly line replenishment",
  "createdBy": "scm@supplychain.ai",
  "createdAt": "2026-11-26T12:00:00Z",
  "updatedAt": "2026-11-26T12:00:00Z"
}
```

### 3.5 `forecasts` (`ai-service`)
```json
{
  "_id": "ObjectId",
  "sku": "SKU-1002",
  "productName": "IoT Thermal Sensor Pro",
  "warehouseCode": "WH-WEST",
  "currentStock": 22,
  "recentSalesVolume": 75,
  "horizonDays": 30,
  "predictedDemand": 84,
  "confidenceScore": 89,
  "trend": "GROWING",
  "riskLevel": "CRITICAL",
  "dailyProjection": [
    { "label": "Week 1", "expectedDemand": 19 },
    { "label": "Week 2", "expectedDemand": 21 },
    { "label": "Week 3", "expectedDemand": 22 },
    { "label": "Week 4", "expectedDemand": 22 }
  ],
  "aiSummary": "IoT Thermal Sensor Pro in WH-WEST is projected to require 84 units...",
  "modelUsed": "gemini-2.5-flash",
  "createdBy": "scm@supplychain.ai",
  "createdAt": "2026-11-26T12:00:00Z"
}
```

### 3.6 `recommendations` (`ai-service`)
```json
{
  "_id": "ObjectId",
  "sku": "SKU-1002",
  "productName": "IoT Thermal Sensor Pro",
  "warehouseCode": "WH-WEST",
  "currentStock": 22,
  "reorderPoint": 35,
  "recommendedOrderQty": 95,
  "recommendedSafetyStock": 25,
  "estimatedStockoutDays": 8,
  "urgency": "CRITICAL",
  "rationale": "Current stock (22) is below the 35-unit reorder point...",
  "actionPlan": [
    "Place expedite PO for 95 units with Nordic MicroSystems",
    "Raise safety stock buffer in WH-WEST from 20 to 25 units"
  ],
  "status": "PENDING",
  "modelUsed": "gemini-2.5-flash",
  "createdBy": "scm@supplychain.ai",
  "createdAt": "2026-11-26T12:00:00Z"
}
```

---

## 4. Complete REST API Documentation (via Gateway `http://localhost:8082`)

All protected endpoints require header:
```http
Authorization: Bearer <jwt_token>
```

### 4.1 Auth & Users (`user-service`)

#### `POST /api/auth/register` (Public)
Request:
```json
{
  "fullName": "Elena Vance",
  "email": "elena@supplychain.ai",
  "password": "Password@123",
  "role": "SUPPLY_CHAIN_MANAGER",
  "department": "Global Supply Chain"
}
```
Response (`201 Created`):
```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresInMs": 86400000,
  "user": {
    "id": "6745...",
    "fullName": "Elena Vance",
    "email": "elena@supplychain.ai",
    "role": "SUPPLY_CHAIN_MANAGER",
    "department": "Global Supply Chain",
    "active": true
  }
}
```

#### `POST /api/auth/login` (Public)
Request:
```json
{
  "email": "scm@supplychain.ai",
  "password": "Manager@123"
}
```
Response (`200 OK`): Same `AuthResponse` payload with JWT and `user`.

#### `GET /api/auth/validate?token=<jwt>` (Public)
Response (`200 OK`): `{ "valid": true }`

#### `GET /api/users` (`ADMIN`, `SUPPLY_CHAIN_MANAGER`)
#### `GET /api/users/me` (Authenticated)
#### `PATCH /api/users/{id}/role` (`ADMIN`)
Request: `{ "role": "INVENTORY_MANAGER" }`

---

### 4.2 Products & Inventory (`inventory-service`)

#### `GET /api/products` | `GET /api/products/{id}` | `GET /api/products/sku/{sku}`
#### `POST /api/products` (`ADMIN`, `INVENTORY_MANAGER`, `SUPPLY_CHAIN_MANAGER`)
Request:
```json
{
  "sku": "SKU-1007",
  "name": "Automated Pallet Scanner",
  "category": "Tracking",
  "description": "Optical barcode & RFID dock gate scanner",
  "unitPrice": 540.0,
  "supplierName": "OmniTrack Solutions",
  "leadTimeDays": 5
}
```
#### `PUT /api/products/{id}` | `DELETE /api/products/{id}`

#### `GET /api/inventory` (optional `?warehouseCode=WH-WEST`)
#### `GET /api/inventory/low-stock`
#### `GET /api/inventory/summary`
Response (`200 OK`):
```json
{
  "totalProducts": 6,
  "totalInventoryRecords": 6,
  "totalUnitsInStock": 348,
  "totalInventoryValue": 146581.0,
  "lowStockCount": 3,
  "outOfStockCount": 0,
  "warehouseUnitBreakdown": {
    "WH-WEST": 162,
    "WH-EAST": 73,
    "WH-CENTRAL": 113
  }
}
```
#### `GET /api/inventory/warehouses`
#### `GET /api/inventory/overview` (Aggregates `order-service` stats via OpenFeign)
#### `POST /api/inventory` (Upsert warehouse stock)
Request:
```json
{
  "sku": "SKU-1001",
  "warehouseCode": "WH-WEST",
  "warehouseLocation": "Los Angeles, CA",
  "quantityAvailable": 140,
  "reorderPoint": 40,
  "safetyStock": 25,
  "maxCapacity": 500
}
```
#### `POST /api/inventory/deduct` | `POST /api/inventory/restock`
Request:
```json
{
  "sku": "SKU-1001",
  "warehouseCode": "WH-WEST",
  "quantity": 10,
  "reason": "Order fulfillment reservation"
}
```

---

### 4.3 Orders (`order-service`)

#### `GET /api/orders` (optional `?status=PROCESSING&warehouseCode=WH-WEST`)
#### `GET /api/orders/stats`
Response (`200 OK`):
```json
{
  "totalOrders": 3,
  "activeOrders": 2,
  "totalRevenue": 17865.0,
  "statusBreakdown": { "SHIPPED": 1, "PROCESSING": 1, "DELIVERED": 1 },
  "skuSales": { "SKU-1001": 12, "SKU-1002": 20 }
}
```
#### `POST /api/orders`
Request:
```json
{
  "customerName": "Apex Logistics Inc.",
  "customerEmail": "orders@apex.com",
  "warehouseCode": "WH-WEST",
  "priority": "EXPRESS",
  "shippingAddress": "742 Supply Blvd, Austin, TX",
  "items": [
    { "sku": "SKU-1001", "quantity": 5 }
  ]
}
```
Response (`201 Created`): Returns persisted order with generated `orderNumber` (`ORD-YYYYMMDD-XXXXXXXX`) and automatically deducts stock in `inventory-service`.

#### `PATCH /api/orders/{id}/status`
Request: `{ "status": "SHIPPED" }`

#### `POST /api/orders/{id}/cancel`
Marks order `CANCELLED` and automatically restocks items in `inventory-service`.

---

### 4.4 Gemini AI Optimizer (`ai-service`)

> Routed at `/api/ai/**` via API Gateway (rewritten to `/ai/**`), or directly on port `8085` at `/ai/**`.

#### `POST /ai/forecast` (Gateway: `POST /api/ai/forecast`)
Request:
```json
{
  "sku": "SKU-1002",
  "productName": "IoT Thermal Sensor Pro",
  "warehouseCode": "WH-WEST",
  "currentStock": 22,
  "recentSalesVolume": 75,
  "horizonDays": 30,
  "seasonalityFactor": "Peak Q4 Demand"
}
```
Response (`201 Created`):
```json
{
  "_id": "6746...",
  "sku": "SKU-1002",
  "predictedDemand": 84,
  "confidenceScore": 89,
  "trend": "GROWING",
  "riskLevel": "CRITICAL",
  "dailyProjection": [
    { "label": "Week 1", "expectedDemand": 19 },
    { "label": "Week 2", "expectedDemand": 21 },
    { "label": "Week 3", "expectedDemand": 22 },
    { "label": "Week 4", "expectedDemand": 22 }
  ],
  "aiSummary": "Projected 84 units of demand over 30 days...",
  "modelUsed": "gemini-2.5-flash"
}
```

#### `POST /ai/recommendation` (Gateway: `POST /api/ai/recommendation`)
Request:
```json
{
  "sku": "SKU-1002",
  "productName": "IoT Thermal Sensor Pro",
  "warehouseCode": "WH-WEST",
  "currentStock": 22,
  "reorderPoint": 35,
  "safetyStock": 20,
  "leadTimeDays": 4,
  "averageDailyDemand": 3
}
```
Response (`201 Created`): Returns `recommendedOrderQty`, `recommendedSafetyStock`, `estimatedStockoutDays`, `urgency`, `rationale`, `actionPlan`, and `status: "PENDING"`.

#### `GET /ai/forecasts` | `GET /ai/recommendations`
#### `PATCH /ai/recommendations/{id}/status`
Request: `{ "status": "APPROVED" }`

#### `POST /ai/chat` (Gateway: `POST /api/ai/chat`)
Request:
```json
{
  "message": "Which SKUs are at highest stockout risk right now?",
  "history": []
}
```
Response (`200 OK`):
```json
{
  "reply": "Based on live warehouse telemetry, SKU-1002 in WH-WEST (22 units) and SKU-1005 in WH-EAST (9 units) are below reorder thresholds...",
  "modelUsed": "gemini-2.5-flash",
  "timestamp": "2026-11-26T13:45:00.000Z"
}
```

---

## 5. Cross-Platform JWT Security Flow

1. **Token Issuance (`user-service`):** Signs JWTs with **HS256** using UTF-8 bytes of `JWT_SECRET` (`SupplyChainOptimizerSuperSecretKey2026ForJwtSigningAndValidationAcrossSpringAndNode!`).
2. **Gateway Enforcement (`api-gateway`):** `JwtAuthenticationFilter` intercepts all non-auth routes, verifies the signature and expiration, and injects `X-User-Id`, `X-User-Email`, and `X-User-Role` headers downstream.
3. **Downstream Zero-Trust Verification:**
   - `inventory-service` validates the Bearer JWT via Spring Security `OncePerRequestFilter` and `@PreAuthorize` role guards.
   - `order-service` and `ai-service` verify the exact same Bearer JWT using `jsonwebtoken.verify(token, process.env.JWT_SECRET)` in `authMiddleware.js`.

---

## 6. Local Setup & Run Instructions

### Prerequisites
- **Java 17+** & **Maven 3.9+**
- **Node.js 18+** & **npm**
- **MongoDB** running locally on `mongodb://localhost:27017`
- **Google Gemini API Key** (optional; statistical fallback works out of the box if omitted)

### Step 1: Configure Environment Files
Copy each `.env.example` to `.env`:
- `order-service/.env`
  ```env
  PORT=8084
  MONGODB_URI=mongodb://localhost:27017/supply_chain_db
  EUREKA_HOST=localhost
  EUREKA_PORT=8761
  INVENTORY_SERVICE_URL=http://localhost:8083
  JWT_SECRET=SupplyChainOptimizerSuperSecretKey2026ForJwtSigningAndValidationAcrossSpringAndNode!
  ```
- `ai-service/.env`
  ```env
  PORT=8085
  MONGODB_URI=mongodb://localhost:27017/supply_chain_db
  EUREKA_HOST=localhost
  EUREKA_PORT=8761
  INVENTORY_SERVICE_URL=http://localhost:8083
  ORDER_SERVICE_URL=http://localhost:8084
  GEMINI_API_KEY=your_google_gemini_api_key_here
  GEMINI_MODEL=gemini-2.5-flash
  JWT_SECRET=SupplyChainOptimizerSuperSecretKey2026ForJwtSigningAndValidationAcrossSpringAndNode!
  ```
- `frontend/.env`
  ```env
  VITE_API_BASE_URL=http://localhost:8082
  ```

Spring Boot `application.yml` files in `discovery-server`, `api-gateway`, `user-service`, and `inventory-service` already default to `localhost:8761`, `mongodb://localhost:27017/supply_chain_db`, and the shared `JWT_SECRET` (overridable via `MONGODB_URI` and `JWT_SECRET` environment variables).

### Step 2: Start Services in Order

1. **Discovery Server (Port 8761)**
   ```bash
   cd discovery-server
   mvn spring-boot:run
   ```
   Verify Eureka dashboard at `http://localhost:8761`.

2. **User Service (Port 8081)**
   ```bash
   cd user-service
   mvn spring-boot:run
   ```

3. **Inventory Service (Port 8083)**
   ```bash
   cd inventory-service
   mvn spring-boot:run
   ```

4. **Order Service (Port 8084)**
   ```bash
   cd order-service
   npm install
   npm start
   ```

5. **AI Service (Port 8085)**
   ```bash
   cd ai-service
   npm install
   npm start
   ```

6. **API Gateway (Port 8082)**
   ```bash
   cd api-gateway
   mvn spring-boot:run
   ```

7. **Frontend (Port 5173)**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

Open **`http://localhost:5173`** in your browser and sign in with any of the pre-seeded accounts (e.g., `scm@supplychain.ai` / `Manager@123`).
