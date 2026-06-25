import type { UserPermissionMap } from './permission-config.types';

/** Minimal user interface shared across all sites */
export interface IBaseUser {
  id: string;
  username: string;
  realName?: string | null;
  status: string;
  roles?: string[];
}

/** Summary of a membership for login responses */
export interface ILoginMembershipSummary {
  id: string;
  tenantId: string;
  sourceType: string;
  displayName?: string | null;
  status: string;
}

/** Response from IAM introspection endpoint */
export interface IntrospectResponse {
  valid: boolean;
  userId: string;
  username: string;
  membershipId: string;
  tenantId: string;
  roles: string[];
  departmentIds: string[];
  menuPerms: UserPermissionMap;
  apiResources: string[];
}

/** Opaque token session stored in IAM memory cache */
export interface OpaqueTokenSession {
  userId: string;
  username: string;
  membershipId: string;
  tenantId: string;
  roles: string[];
  departmentIds: string[];
  menuPerms: UserPermissionMap;
  apiResources: string[];
  expiresAt: number;
}

export interface LoginDto {
  username: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterDto {
  username: string;
  password: string;
  realName?: string;
  phone?: string;
  email?: string;
  tenantId: string;
}

export interface SelectIdentityDto {
  membershipId: string;
  preAuthToken: string;
}

export interface SwitchIdentityDto {
  membershipId: string;
}

/** Single membership — auto-selected, returns full auth */
export interface AuthResponseDirect {
  type: 'authenticated';
  accessToken: string;
  refreshToken: string;
  user: IBaseUser & { membership: ILoginMembershipSummary };
  menuPerms: UserPermissionMap;
  apiResources: string[];
}

/** Multiple memberships — user must choose */
export interface AuthResponseSelectIdentity {
  type: 'select-identity';
  preAuthToken: string;
  refreshToken?: string;
  user: Pick<IBaseUser, 'id' | 'username' | 'realName'>;
  memberships: ILoginMembershipSummary[];
}

export type AuthResponse = AuthResponseDirect | AuthResponseSelectIdentity;
