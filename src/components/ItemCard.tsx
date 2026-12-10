/**
 * @module components/ItemCard
 * One review item: label word, decision, value, the client's quote, and
 * actions (show in request, edit, delete).
 */
import { useState, type ReactElement } from 'react';
import { DECISIONS } from '../core/checklist';
import type { ItemEdit } from '../core/edit';
import type { ReviewItem, Span } from '../core/types';
import { ItemEditor } from './ItemEditor';
import { LABEL_TEXT } from './labels';

/** Props for {@link ItemCard}. */
export interface ItemCardProps {
  readonly item: ReviewItem;
  readonly onShow: (span: Span) => void;
  readonly onEdit: (id: string, edit: ItemEdit) => boolean;
  readonly onRemove: (id: string) => void;
}

interface ItemViewProps extends Omit<ItemCardProps, 'onEdit'> {
  readonly onStartEdit: () => void;
}

function ItemActions({ item, onShow, onRemove, onStartEdit }: ItemViewProps): ReactElement {
  const name = `${DECISIONS[item.decision].title}: ${item.value}`;
  const { span } = item;
  return (
    <div className="row">
      {span ? (
        <button
          type="button"
          className="link"
          onClick={() => {
            onShow(span);
          }}
        >
          Show in request
        </button>
      ) : null}
      <button type="button" className="link" onClick={onStartEdit} aria-label={`Edit ${name}`}>
        Edit
      </button>
      <button
        type="button"
        className="link"
        onClick={() => {
          onRemove(item.id);
        }}
        aria-label={`Delete ${name}`}
      >
        Delete
      </button>
    </div>
  );
}

function ItemView({ item, onShow, onRemove, onStartEdit }: ItemViewProps): ReactElement {
  const title = DECISIONS[item.decision].title;
  return (
    <li className={`item label-${item.label}`}>
      <p>
        <span className="badge">{LABEL_TEXT[item.label]}</span> <strong>{title}:</strong>{' '}
        {item.value}
      </p>
      {item.quote ? <p className="quote">“{item.quote}”</p> : null}
      {item.reason ? <p className="hint">{item.reason}</p> : null}
      {item.userNote ? <p className="hint">[User-noted] {item.userNote}</p> : null}
      <ItemActions item={item} onShow={onShow} onRemove={onRemove} onStartEdit={onStartEdit} />
    </li>
  );
}

/**
 * Renders one item, or its editor while editing.
 * @param props See {@link ItemCardProps}.
 * @returns A list item.
 */
export function ItemCard({ onEdit, ...props }: ItemCardProps): ReactElement {
  const [editing, setEditing] = useState(false);
  if (!editing)
    return (
      <ItemView
        {...props}
        onStartEdit={() => {
          setEditing(true);
        }}
      />
    );
  const save = (edit: ItemEdit): boolean => {
    const ok = onEdit(props.item.id, edit);
    if (ok) setEditing(false);
    return ok;
  };
  return (
    <li className="item">
      <ItemEditor
        item={props.item}
        onSave={save}
        onCancel={() => {
          setEditing(false);
        }}
      />
    </li>
  );
}
