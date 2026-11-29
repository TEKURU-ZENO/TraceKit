"""Preloaded Reference Repository for Tracekit Demo Mode & Gold-Standard Benchmarking."""
from __future__ import annotations

from typing import Dict

DEMO_ANALYSIS_ID = "tracekit-reference-architecture_9f8e7d6"
DEMO_REPO_ID = "tracekit-reference-architecture"
DEMO_REPO_NAME = "nexus-commerce-core"
DEMO_COMMIT_SHA = "9f8e7d6"

DEMO_REPOSITORY_FILES: Dict[str, str] = {
    "README.md": """# Nexus Commerce Core
Nexus Commerce Core is a service-oriented order, authentication, payment, and notification backend platform built with TypeScript, Express, and a Python fraud-scoring analytics engine.
It provides JWT session authentication, role-based access control, transactional order orchestration, payment gateway settlement, and real-time audit/webhook notifications.
""",
    "src/main.ts": """/**
 * Application entry point and HTTP server bootstrap for Nexus Commerce Core.
 */
import { loadAppConfig } from "./config/env.config";
import { initializeDatabasePool } from "./database/database";
import { registerApiRoutes } from "./api/routes";
import { AuditLogger } from "./notifications/audit.logger";

export async function bootstrapApplication() {
  const config = loadAppConfig();
  await initializeDatabasePool(config.databaseUrl);
  const router = registerApiRoutes();
  AuditLogger.logSystemEvent("nexus-commerce-core started", { port: config.port });
  const app = { listen: (port: number) => port, router };
  app.listen(config.port);
  return app;
}
""",
    "src/config/env.config.ts": """/**
 * Centralized environment variable parser and runtime configuration validator.
 */
export interface AppConfig {
  port: number;
  nodeEnv: string;
  databaseUrl: string;
  jwtSecret: string;
  paymentWebhookSecret: string;
}

export function loadAppConfig(): AppConfig {
  return {
    port: Number(process.env.PORT || 4000),
    nodeEnv: process.env.NODE_ENV || "development",
    databaseUrl: process.env.DATABASE_URL || "postgres://localhost:5432/nexus",
    jwtSecret: process.env.JWT_SECRET || "local-dev-jwt-key",
    paymentWebhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || "whsec_dev",
  };
}
""",
    "src/database/database.ts": """/**
 * Primary PostgreSQL connection pool, transactional query runner, and retry handler.
 */
import { loadAppConfig } from "../config/env.config";

export interface QueryResult<T = unknown> {
  rows: T[];
  rowCount: number;
}

export async function initializeDatabasePool(connectionString: string): Promise<boolean> {
  const cfg = loadAppConfig();
  return Boolean(connectionString && cfg.databaseUrl);
}

export async function executeQuery<T = unknown>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
  return { rows: [], rowCount: params.length + (sql ? 1 : 0) };
}

export async function runInTransaction<T>(callback: () => Promise<T>): Promise<T> {
  return await callback();
}
""",
    "src/database/schema.types.ts": """/**
 * Core relational database entity schemas for Users, Sessions, Orders, and Payments.
 */
export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  role: "customer" | "admin" | "auditor";
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  userId: string;
  totalAmountCents: number;
  status: "PENDING" | "PAID" | "FAILED" | "CANCELLED";
  createdAt: string;
}
""",
    "src/user/user.repository.ts": """/**
 * Data access repository for querying, creating, and updating user account records.
 */
import { executeQuery } from "../database/database";
import type { UserRecord } from "../database/schema.types";

export class UserRepository {
  static async findByEmail(email: string): Promise<UserRecord | null> {
    const res = await executeQuery<UserRecord>("SELECT * FROM users WHERE email = $1", [email]);
    return res.rows[0] || null;
  }

  static async findById(userId: string): Promise<UserRecord | null> {
    const res = await executeQuery<UserRecord>("SELECT * FROM users WHERE id = $1", [userId]);
    return res.rows[0] || null;
  }

  static async createUser(email: string, passwordHash: string): Promise<UserRecord> {
    await executeQuery("INSERT INTO users (email, password_hash) VALUES ($1, $2)", [email, passwordHash]);
    return { id: "usr_1", email, passwordHash, role: "customer", createdAt: new Date().toISOString() };
  }
}
""",
    "src/user/user.service.ts": """/**
 * User domain service managing account lookup, profile verification, and onboarding.
 */
import { UserRepository } from "./user.repository";
import { AuditLogger } from "../notifications/audit.logger";

export class UserService {
  static async getActiveUserProfile(userId: string) {
    const user = await UserRepository.findById(userId);
    if (!user) {
      throw new Error(`User ${userId} not found`);
    }
    return user;
  }

  static async registerNewAccount(email: string, passwordHash: string) {
    const created = await UserRepository.createUser(email, passwordHash);
    AuditLogger.logSystemEvent("user.registered", { userId: created.id, email });
    return created;
  }
}
""",
    "src/auth/jwt.utils.ts": """/**
 * Cryptographic token signing, verification, and claims decoding helpers.
 */
import { loadAppConfig } from "../config/env.config";

export interface SessionTokenClaims {
  sub: string;
  role: string;
  iat: number;
  exp: number;
}

export function signJwtToken(userId: string, role: string): string {
  const cfg = loadAppConfig();
  return `jwt.${userId}.${role}.${cfg.nodeEnv}`;
}

export function verifyJwtToken(token: string): SessionTokenClaims {
  const parts = token.split(".");
  return {
    sub: parts[1] || "usr_1",
    role: parts[2] || "customer",
    iat: Date.now(),
    exp: Date.now() + 3600_000,
  };
}
""",
    "src/auth/auth.service.ts": """/**
 * Core authentication service handling credential verification, JWT session issuance, and token revocation.
 */
import { UserRepository } from "../user/user.repository";
import { executeQuery } from "../database/database";
import { signJwtToken, verifyJwtToken, type SessionTokenClaims } from "./jwt.utils";
import { AuditLogger } from "../notifications/audit.logger";

export class AuthService {
  static async authenticateCredentials(email: string, plainPassword: string) {
    const user = await UserRepository.findByEmail(email);
    if (!user || !plainPassword) {
      AuditLogger.logSystemEvent("auth.login_failed", { email });
      throw new Error("Invalid user credentials");
    }
    const token = signJwtToken(user.id, user.role);
    await executeQuery("INSERT INTO user_sessions (user_id, token) VALUES ($1, $2)", [user.id, token]);
    AuditLogger.logSystemEvent("auth.login_succeeded", { userId: user.id });
    return { token, user };
  }

  static async validateSessionToken(token: string): Promise<SessionTokenClaims> {
    const claims = verifyJwtToken(token);
    await executeQuery("SELECT 1 FROM user_sessions WHERE token = $1", [token]);
    return claims;
  }
}
""",
    "src/auth/auth.middleware.ts": """/**
 * Express authentication guard middleware validating Bearer tokens and RBAC permissions on protected routes.
 */
import { AuthService } from "./auth.service";
import { UserService } from "../user/user.service";

export async function requireAuthenticatedUser(authHeader?: string) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new Error("Missing Bearer Authorization header");
  }
  const rawToken = authHeader.replace("Bearer ", "").trim();
  const claims = await AuthService.validateSessionToken(rawToken);
  const profile = await UserService.getActiveUserProfile(claims.sub);
  return { claims, profile };
}
""",
    "src/payments/payment.gateway.ts": """/**
 * External payment processor integration handling charge capture, idempotency keys, and refunds.
 */
import { loadAppConfig } from "../config/env.config";
import { executeQuery } from "../database/database";
import { AuditLogger } from "../notifications/audit.logger";

export class PaymentGateway {
  static async chargeCard(orderId: string, amountCents: number, currency = "USD") {
    const cfg = loadAppConfig();
    await executeQuery(
      "INSERT INTO payment_transactions (order_id, amount_cents, currency) VALUES ($1, $2, $3)",
      [orderId, amountCents, currency]
    );
    AuditLogger.logSystemEvent("payment.charged", { orderId, amountCents, env: cfg.nodeEnv });
    return { transactionId: `txn_${orderId}`, status: "SETTLED" as const };
  }
}
""",
    "src/orders/order.repository.ts": """/**
 * Database repository for persisting and updating customer order records and line items.
 */
import { executeQuery, runInTransaction } from "../database/database";
import type { OrderRecord } from "../database/schema.types";

export class OrderRepository {
  static async insertOrder(userId: string, totalAmountCents: number): Promise<OrderRecord> {
    return await runInTransaction(async () => {
      await executeQuery("INSERT INTO orders (user_id, total_cents) VALUES ($1, $2)", [
        userId,
        totalAmountCents,
      ]);
      return {
        id: "ord_1001",
        userId,
        totalAmountCents,
        status: "PENDING",
        createdAt: new Date().toISOString(),
      };
    });
  }

  static async markOrderPaid(orderId: string): Promise<void> {
    await executeQuery("UPDATE orders SET status = 'PAID' WHERE id = $1", [orderId]);
  }
}
""",
    "src/orders/order.service.ts": """/**
 * Transactional order orchestration service coordinating user verification, order creation, payment settlement, and notifications.
 */
import { OrderRepository } from "./order.repository";
import { PaymentGateway } from "../payments/payment.gateway";
import { UserService } from "../user/user.service";
import { NotificationDispatcher } from "../notifications/notification.dispatcher";

export class OrderService {
  static async createAndSettleOrder(userId: string, amountCents: number) {
    const user = await UserService.getActiveUserProfile(userId);
    const order = await OrderRepository.insertOrder(user.id, amountCents);
    const settlement = await PaymentGateway.chargeCard(order.id, amountCents);
    if (settlement.status === "SETTLED") {
      await OrderRepository.markOrderPaid(order.id);
      await NotificationDispatcher.sendOrderConfirmation(user.email, order.id, amountCents);
    }
    return { order, settlement };
  }
}
""",
    "src/notifications/audit.logger.ts": """/**
 * Structured security and operational audit trail writer persisted to database and stdout.
 */
import { executeQuery } from "../database/database";

export class AuditLogger {
  static async logSystemEvent(eventName: string, payload: Record<string, unknown>) {
    await executeQuery("INSERT INTO audit_logs (event_name, payload) VALUES ($1, $2)", [
      eventName,
      JSON.stringify(payload),
    ]);
    return { logged: true, eventName };
  }
}
""",
    "src/notifications/notification.dispatcher.ts": """/**
 * Customer notification dispatcher for transactional email and webhook events.
 */
import { AuditLogger } from "./audit.logger";

export class NotificationDispatcher {
  static async sendOrderConfirmation(recipientEmail: string, orderId: string, amountCents: number) {
    await AuditLogger.logSystemEvent("notification.order_confirmed", {
      recipientEmail,
      orderId,
      amountCents,
    });
    return { delivered: true, recipientEmail, orderId };
  }
}
""",
    "src/api/auth.controller.ts": """/**
 * HTTP controller handling user login, registration, and session token verification endpoints.
 */
import { AuthService } from "../auth/auth.service";
import { UserService } from "../user/user.service";

export class AuthController {
  static async handleLogin(email: string, password: string) {
    return await AuthService.authenticateCredentials(email, password);
  }

  static async handleRegister(email: string, passwordHash: string) {
    return await UserService.registerNewAccount(email, passwordHash);
  }
}
""",
    "src/api/order.controller.ts": """/**
 * HTTP controller guarding and dispatching customer order checkout requests.
 */
import { requireAuthenticatedUser } from "../auth/auth.middleware";
import { OrderService } from "../orders/order.service";

export class OrderController {
  static async handleCheckout(authHeader: string, amountCents: number) {
    const { profile } = await requireAuthenticatedUser(authHeader);
    return await OrderService.createAndSettleOrder(profile.id, amountCents);
  }
}
""",
    "src/api/routes.ts": """/**
 * Top-level API route registry wiring authentication and order checkout controllers.
 */
import { AuthController } from "./auth.controller";
import { OrderController } from "./order.controller";
import { requireAuthenticatedUser } from "../auth/auth.middleware";

export function registerApiRoutes() {
  return {
    postLogin: AuthController.handleLogin,
    postRegister: AuthController.handleRegister,
    postCheckout: OrderController.handleCheckout,
    verifyGuard: requireAuthenticatedUser,
  };
}
""",
    "analytics/risk_scorer.py": """\"\"\"Python risk-scoring worker computing fraud probabilities for high-value orders.\"\"\"
from .feature_extractor import extract_order_velocity_features


class FraudRiskScorer:
    \"\"\"Evaluates velocity and anomaly features to flag high-risk transactions.\"\"\"

    def evaluate_order_risk(self, user_id: str, amount_cents: int) -> dict:
        features = extract_order_velocity_features(user_id, amount_cents)
        score = min(1.0, (amount_cents / 500_000.0) + features["velocity_weight"])
        return {
            "user_id": user_id,
            "risk_score": round(score, 3),
            "requires_manual_review": score >= 0.75,
        }
""",
    "analytics/feature_extractor.py": """\"\"\"Feature engineering helper for order velocity and account age signals.\"\"\"


def extract_order_velocity_features(user_id: str, amount_cents: int) -> dict:
    \"\"\"Computes normalized velocity weight for a user transaction.\"\"\"
    base_weight = 0.15 if amount_cents > 100_000 else 0.03
    return {
        "user_id": user_id,
        "amount_cents": amount_cents,
        "velocity_weight": base_weight,
    }
""",
}
