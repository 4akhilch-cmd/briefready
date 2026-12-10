/**
 * @module components/ItemEditor
 * Inline editor for one item. Upgrading to Confirmed asks for a note.
 */
import { useId, useState, type ReactElement, type SubmitEvent } from 'react';
import type { ItemEdit } from '../core/edit';
import type { Label, ReviewItem } from '../core/types';
import { LABEL_ORDER, LABEL_TEXT } from './labels';
import { TextField } from './TextField';

/** Props for {@link ItemEditor}. */
export interface ItemEditorProps {
  readonly item: ReviewItem;
  readonly onSave: (edit: ItemEdit) => boolean;
  readonly onCancel: () => void;
}

function LabelSelect({
  value,
  onChange,
}: {
  readonly value: Label;
  readonly onChange: (l: Label) => void;
}): ReactElement {
  const id = useId();
  return (
    <>
      <label htmlFor={id}>Label</label>
      <select
        id={id}
        value={value}
        onChange={(e) => {
          onChange(e.target.value as Label);
        }}
      >
        {LABEL_ORDER.map((l) => (
          <option key={l} value={l}>
            {LABEL_TEXT[l]}
          </option>
        ))}
      </select>
    </>
  );
}

/**
 * Renders value, label and note fields.
 * @param props See {@link ItemEditorProps}.
 * @returns The editor form.
 */
export function ItemEditor({ item, onSave, onCancel }: ItemEditorProps): ReactElement {
  const [value, setValue] = useState(item.value);
  const [label, setLabel] = useState<Label>(item.label);
  const [note, setNote] = useState(item.userNote ?? '');
  const [error, setError] = useState(false);
  const handleSubmit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    setError(!onSave({ value, label, note }));
  };
  return (
    <form className="item-editor" onSubmit={handleSubmit}>
      <TextField label="Text" value={value} onChange={setValue} />
      <LabelSelect value={label} onChange={setLabel} />
      {label === 'confirmed' && item.label !== 'confirmed' ? (
        <TextField
          label="Note: how was this confirmed?"
          value={note}
          onChange={setNote}
          placeholder="e.g. agreed on call, 12 Dec"
        />
      ) : null}
      {error ? (
        <p role="alert" className="error">
          Add a note saying how this was confirmed. It will show as [User-noted].
        </p>
      ) : null}
      <div className="row">
        <button type="submit">Save</button>
        <button type="button" className="secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
