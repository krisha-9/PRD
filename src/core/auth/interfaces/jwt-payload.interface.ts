export interface JwtPayload {
    sub: string;
    email: string;
    roles: string[];
    sessionId: string;
    userType: string;
}

export interface RefreshTokenPayload {
    sub: string;
    sessionId: string;
    jti: string;
    type: 'refresh';
}
