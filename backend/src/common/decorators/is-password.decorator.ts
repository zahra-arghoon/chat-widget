import { applyDecorators } from '@nestjs/common';
import { IsString, IsStrongPassword, MinLength } from 'class-validator';

export const PASSWORD_MIN_LENGTH = 8;

const STRONG_PASSWORD_OPTIONS = {
  minLength: PASSWORD_MIN_LENGTH,
  minLowercase: 1,
  minUppercase: 1,
  minNumbers: 1,
  minSymbols: 0,
} as const;

/** Validates password strength when creating or updating credentials. */
export function IsPassword() {
  return applyDecorators(
    IsString(),
    MinLength(PASSWORD_MIN_LENGTH, {
      message: `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
    }),
    IsStrongPassword(STRONG_PASSWORD_OPTIONS, {
      message:
        'Password must contain at least one uppercase letter, one lowercase letter, and one number',
    }),
  );
}

/** Validates login password format without enforcing creation-time strength rules. */
export function IsLoginPassword() {
  return applyDecorators(
    IsString(),
    MinLength(PASSWORD_MIN_LENGTH, {
      message: `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
    }),
  );
}
