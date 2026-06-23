import {
    ValidatorConstraint,
    ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({
    name: 'passwordStrength',
    async: false,
})
export class PasswordStrengthValidator
    implements ValidatorConstraintInterface {
    validate(password: string): boolean {
        return (
            /[A-Z]/.test(password) &&
            /[a-z]/.test(password) &&
            /\d/.test(password) &&
            /[^A-Za-z0-9]/.test(password) &&
            password.length >= 8
        );
    }

    defaultMessage(): string {
        return (
            'Password must contain uppercase, lowercase, number and special character'
        );
    }
}