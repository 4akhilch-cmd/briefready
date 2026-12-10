/**
 * @module components/TextField
 * A labelled one-line text input.
 */
import { useId, type ReactElement } from 'react';

/** Props for {@link TextField}. */
export interface TextFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
}

/**
 * Renders a label and input bound to `value`.
 * @param props See {@link TextFieldProps}.
 * @returns The field.
 */
export function TextField({ label, value, onChange, placeholder }: TextFieldProps): ReactElement {
  const id = useId();
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      />
    </>
  );
}
