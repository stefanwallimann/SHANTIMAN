export interface AuthUser {
  userId: string;

  email: string;

  tenantId: string;

  roles: string[];

  permissions: string[];
}
