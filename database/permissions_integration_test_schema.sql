-- SHANTIMAN isolated permission integration test schema
-- Target database: shantiman_permissions_it
-- Never execute against shantiman_dev.

BEGIN;

DO $$
BEGIN
  IF current_database() <> 'shantiman_permissions_it' THEN
    RAISE EXCEPTION 'Unsafe database target';
  END IF;
END
$$;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE tenants (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug varchar(100) NOT NULL UNIQUE,
  name varchar(255) NOT NULL,
  timezone varchar(100) NOT NULL DEFAULT 'Europe/Zurich',
  is_active boolean NOT NULL DEFAULT false,
  onboarding_status varchar(32) NOT NULL DEFAULT 'INVITED',
  CONSTRAINT chk_tenant_activation_approval
    CHECK (onboarding_status = 'APPROVED' OR is_active = false)
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  email varchar NOT NULL UNIQUE,
  "passwordHash" varchar NOT NULL,
  "firstName" varchar(100) NOT NULL,
  "lastName" varchar(100) NOT NULL,
  "isActive" boolean NOT NULL DEFAULT true
);

CREATE TABLE roles (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name varchar NOT NULL,
  description text,
  tenant_id uuid,
  is_system_role boolean NOT NULL DEFAULT true,
  CONSTRAINT chk_roles_scope CHECK (
    (is_system_role = true AND tenant_id IS NULL)
    OR
    (is_system_role = false AND tenant_id IS NOT NULL)
  ),
  CONSTRAINT fk_roles_tenant
    FOREIGN KEY (tenant_id)
    REFERENCES tenants(id)
    ON DELETE RESTRICT
);

CREATE UNIQUE INDEX uq_roles_system_name
ON roles(name)
WHERE is_system_role = true;

CREATE UNIQUE INDEX uq_roles_tenant_name
ON roles(tenant_id, name)
WHERE is_system_role = false;

CREATE TABLE permissions (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name varchar NOT NULL UNIQUE,
  description text,
  is_studio_delegable boolean NOT NULL DEFAULT false
);

CREATE TABLE tenant_user_roles (
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role_id uuid NOT NULL,
  created_at timestamp NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id, role_id),
  CONSTRAINT fk_tenant_user_roles_tenant
    FOREIGN KEY (tenant_id)
    REFERENCES tenants(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_tenant_user_roles_user
    FOREIGN KEY (user_id)
    REFERENCES users(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_tenant_user_roles_role
    FOREIGN KEY (role_id)
    REFERENCES roles(id)
    ON DELETE RESTRICT
);

CREATE TABLE role_permissions (
  role_id uuid NOT NULL,
  permission_id uuid NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  FOREIGN KEY (role_id)
    REFERENCES roles(id)
    ON DELETE CASCADE,
  FOREIGN KEY (permission_id)
    REFERENCES permissions(id)
    ON DELETE CASCADE
);

CREATE INDEX idx_role_permissions_role
ON role_permissions(role_id);

CREATE INDEX idx_role_permissions_permission
ON role_permissions(permission_id);

COMMIT;
