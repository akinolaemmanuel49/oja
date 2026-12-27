# SOP 01 — Auth, Tenants & RBAC

## 1. Purpose
Defines how merchant workspaces (tenants), staff accounts, and role-based permissions operate in `oja-backend` and `oja-app`.

## 2. Merchant Onboarding & Authentication
1. **Signup**: Creates a `tenants` record, an initial root user (`users.is_root = TRUE`), and seeds default roles/permissions.
2. **Sign-in**: `POST /auth/login` verifies credentials and issues HTTP-only session/JWT cookies scoped to the user and `tenant_id`.
3. **Password Reset**: `POST /auth/forgot-password` emails a 30-minute one-time reset code via `send_password_reset_email`.
4. **Tenant Isolation**: All merchant routes enforce `tenant_id` scoping and PostgreSQL RLS policies.

## 3. Team Members & Role-Based Access Control (RBAC)
1. **Permissions**: Endpoints use `require_permission("<resource>:<action>")` (e.g., `storefronts:update`, `orders:read`, `promotions:write`, `billing:manage`).
2. **Seat Quotas**: Adding a team member checks `enforce_tenant_quota(db, tenant_id, "team_members")` against the active subscription plan's `max_team_members` (`-1` = unlimited).
3. **Workspace Suspension**: If a Platform Admin sets `tenants.is_suspended = TRUE`, merchant access is blocked until unsuspended.
