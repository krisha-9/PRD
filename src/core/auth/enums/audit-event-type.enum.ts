export enum AuditEventType {
    CREATE = 'CREATE',
    UPDATE = 'UPDATE',
    DELETE = 'DELETE',

    LOGIN = 'LOGIN',
    LOGOUT = 'LOGOUT',

    PASSWORD_RESET = 'PASSWORD_RESET',

    APPROVE = 'APPROVE',
    REJECT = 'REJECT',

    ASSIGN = 'ASSIGN',
    EXPORT = 'EXPORT',

    VIEW = 'VIEW',

    SECURITY = 'SECURITY',
    CRM_EVENT = 'CRM_EVENT',
}