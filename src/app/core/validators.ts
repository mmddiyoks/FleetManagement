import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const mobilePattern = /^09\d{9}$/;
const usernamePattern = /^[A-Za-z0-9_.-]{3,30}$/;

export function strongPasswordValidator(required = false): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = `${control.value ?? ''}`.trim();
    if (!value) {
      return required ? { required: true } : null;
    }
    return passwordPattern.test(value) ? null : { strongPassword: true };
  };
}

export function iranMobileValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = `${control.value ?? ''}`.trim();
    if (!value) {
      return { required: true };
    }
    return mobilePattern.test(value) ? null : { iranMobile: true };
  };
}

export function usernameValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = `${control.value ?? ''}`.trim();
    if (!value) {
      return { required: true };
    }
    return usernamePattern.test(value) ? null : { username: true };
  };
}
