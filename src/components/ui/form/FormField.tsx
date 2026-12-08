"use client";

import { ReactNode, createContext, useContext } from "react";
import { Label } from "./Label";
import { ErrorMessage } from "./ErrorMessage";

interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
  description?: string;
  className?: string;
}

// Field-level a11y wiring. The control inside a FormField needs to know which
// element describes its error state (aria-describedby) and whether the current
// value is invalid (aria-invalid) — otherwise a screen reader announces the
// field as valid and never associates the visible error message with it.
// Providing it here means every control inherits the behaviour without each
// call site repeating the ids.
export const FormFieldA11yContext = createContext<{
  describedBy?: string;
  invalid: boolean;
} | null>(null);

export function useFormFieldA11y() {
  return useContext(FormFieldA11yContext);
}

export function FormField({ id, label, required, error, children, description, className }: FormFieldProps) {
  const describedBy = error ? `${id}-error` : undefined;
  return (
    <div className={className}>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {description && <p className="mb-2 text-xs text-text-muted">{description}</p>}
      <FormFieldA11yContext.Provider value={{ describedBy, invalid: Boolean(error) }}>
        {children}
      </FormFieldA11yContext.Provider>
      <ErrorMessage id={`${id}-error`} message={error} />
    </div>
  );
}
