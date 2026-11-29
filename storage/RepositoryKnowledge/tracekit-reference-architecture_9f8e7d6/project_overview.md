# nexus-commerce-core — Whole-Codebase Intelligence Dossier
**Analysis ID**: `tracekit-reference-architecture_9f8e7d6` | **Commit**: `9f8e7d6`

## 01 — Project Overview
- **What It Does**: `nexus-commerce-core` is a 20-file software system organized across 11 functional modules (analytics, api, auth, config, database, notifications) and 5 architectural subsystems.
- **Problem It Solves**: Nexus Commerce Core is a service-oriented order, authentication, payment, and notification backend platform built with TypeScript, Express, and a Python fraud-scoring analytics engine. It provides JWT session authentication, role-based access control, transactional order orchestration, payment gateway settlement, and real-time audit/webhook notifications.

## 02 — Architecture Overview
- **Pattern**: Layered Modular Service Architecture
- **Technology Stack**: Markdown, Python, TypeScript

## 03 — How the Application Works
- **Startup**: Application execution initializes through entry point(s) `src/main.ts`, which wire configuration and dispatch into downstream modules.
- **Request Lifecycle**: Requests enter through the entry/routing layer, pass through authentication or validation guards where configured, execute domain business rules in service modules, and persist or retrieve state through repository/data abstractions.

## 04 — Module Breakdown
- **Analytics Module (`analytics`)**: Analytics Module encapsulates 2 source file(s) (analytics/feature_extractor.py, analytics/risk_scorer.py). It exposes extract_order_velocity_features, FraudRiskScorer, depends on no internal modules, and serves top-level application entry points. (Files: `analytics/feature_extractor.py`, `analytics/risk_scorer.py`)
- **Api Module (`api`)**: Api Module encapsulates 3 source file(s) (src/api/auth.controller.ts, src/api/order.controller.ts, src/api/routes.ts). It exposes AuthController, OrderController, registerApiRoutes, depends on auth, orders, user, and serves src. (Files: `src/api/auth.controller.ts`, `src/api/order.controller.ts`, `src/api/routes.ts`)
- **Auth Module (`auth`)**: Auth Module encapsulates 3 source file(s) (src/auth/auth.middleware.ts, src/auth/auth.service.ts, src/auth/jwt.utils.ts). It exposes requireAuthenticatedUser, AuthService, SessionTokenClaims, signJwtToken, verifyJwtToken, depends on config, database, notifications, user, and serves api. (Files: `src/auth/auth.middleware.ts`, `src/auth/auth.service.ts`, `src/auth/jwt.utils.ts`)
- **Config Module (`config`)**: Config Module encapsulates 1 source file(s) (src/config/env.config.ts). It exposes AppConfig, loadAppConfig, depends on no internal modules, and serves auth, database, payments, src. (Files: `src/config/env.config.ts`)
- **Database Module (`database`)**: Database Module encapsulates 2 source file(s) (src/database/database.ts, src/database/schema.types.ts). It exposes QueryResult, executeQuery, initializeDatabasePool, runInTransaction, OrderRecord, UserRecord, depends on config, and serves auth, notifications, orders, payments, src, user. (Files: `src/database/database.ts`, `src/database/schema.types.ts`)
- **Notifications Module (`notifications`)**: Notifications Module encapsulates 2 source file(s) (src/notifications/audit.logger.ts, src/notifications/notification.dispatcher.ts). It exposes AuditLogger, NotificationDispatcher, depends on database, and serves auth, orders, payments, src, user. (Files: `src/notifications/audit.logger.ts`, `src/notifications/notification.dispatcher.ts`)
- **Orders Module (`orders`)**: Orders Module encapsulates 2 source file(s) (src/orders/order.repository.ts, src/orders/order.service.ts). It exposes OrderRepository, OrderService, depends on database, notifications, payments, user, and serves api. (Files: `src/orders/order.repository.ts`, `src/orders/order.service.ts`)
- **Payments Module (`payments`)**: Payments Module encapsulates 1 source file(s) (src/payments/payment.gateway.ts). It exposes PaymentGateway, depends on config, database, notifications, and serves orders. (Files: `src/payments/payment.gateway.ts`)
- **Root Module (`root`)**: Root Module encapsulates 1 source file(s) (README.md). It exposes internal domain logic, depends on no internal modules, and serves top-level application entry points. (Files: `README.md`)
- **Src Module (`src`)**: Src Module encapsulates 1 source file(s) (src/main.ts). It exposes bootstrapApplication, depends on api, config, database, notifications, and serves top-level application entry points. (Files: `src/main.ts`)
- **User Module (`user`)**: User Module encapsulates 2 source file(s) (src/user/user.repository.ts, src/user/user.service.ts). It exposes UserRepository, UserService, depends on database, notifications, and serves api, auth, orders. (Files: `src/user/user.repository.ts`, `src/user/user.service.ts`)

## 05 — Developer Onboarding
- **Environment Variables**: `DATABASE_URL`, `JWT_SECRET`, `NODE_ENV`, `PAYMENT_WEBHOOK_SECRET`, `PORT`

## 06 — Technical Assessment
- Repository exhibits a directed dependency density of 1.75 edges per file across 11 modules.
- Identified 1 entry point(s) and 4 central structural hub(s).