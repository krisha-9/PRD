/**
 * Validates a password's strength according to corporate policy:
 * - Minimum 8 characters in length
 * - At least one uppercase letter (A-Z)
 * - At least one lowercase letter (a-z)
 * - At least one numerical digit (0-9)
 * - At least one special character (e.g., !@#$%^&*(),.?":{}|<>)
 */
export function validatePasswordStrength(password: string): boolean {
    if (!password || password.length < 8) {
        return false;
    }

    const hasUppercase = /[A-Z]/.test(password);
    const hasLowercase = /[a-z]/.test(password);
    const hasDigit = /[0-9]/.test(password);
    const hasSpecialChar = /[^A-Za-z0-9]/.test(password);

    return hasUppercase && hasLowercase && hasDigit && hasSpecialChar;
}