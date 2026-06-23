export interface JwtPayload {
    sub: string;
    email: string;
    roleIds: string[];
}

export interface AuthenticatedUser {
    id: string;
    email: string;
    roles: string[];
}

export interface DeviceInformation {
    ipAddress: string;
    userAgent: string;
    deviceName?: string;
}