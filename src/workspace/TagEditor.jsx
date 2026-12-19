import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, X } from 'lucide-react';
import { normalizeTag, useNotes } from '../notes/NotesProvider';
import { tagColor } from './tags';

const MAX = 12;

/** Tags under the note title: coloured chips, plus an inline input with suggestions. */
export function TagEditor({ note, readOnly }) {
  const { updateNote, allTags } = useNotes();
  const [adding, setAdding] = useState(false);
  const [value, setValue] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const tags = useMemo(() => note.tags || [], [note.tags]);

  const suggestions = useMemo(() => {
    const q = normalizeTag(value);
    return allTags
      .map((t) => t.name)
      .filter((t) => !tags.includes(t) && (!q || t.includes(q)))
      .slice(0, 6);
  }, [allTags, tags, value]);

  const add = (raw) => {
    const tag = normalizeTag(raw);
    if (!tag || tags.includes(tag) || tags.length >= MAX) {
      setValue('');
      return;
    }
    updateNote(note.id, { tags: [...tags, tag] });
    setValue('');
    setActive(0);
  };
  const remove = (tag) => updateNote(note.id, { tags: tags.filter((t) => t !== tag) });

  const onKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',' || (e.key === ' ' && value.trim())) {
      e.preventDefault();
      if (suggestions.length && active > 0) add(suggestions[active - 1]);
      else add(value);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, suggestions.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Backspace' && !value && tags.length) {
      remove(tags[tags.length - 1]);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setAdding(false);
      setValue('');
    }
  };

  if (readOnly && !tags.length) return null;

  return (
    <div className="tagbar">
      {tags.map((t) => (
        <span key={t} className="tagchip" style={{ '--tab': tagColor(t).paper }}>
          <Link to={`/app/tag/${encodeURIComponent(t)}`} className="tagchip__link">
            #{t}
          </Link>
          {!readOnly ? (
            <button type="button" className="tagchip__x" aria-label={`Remove tag ${t}`} onClick={() => remove(t)}>
              <X size={12} strokeWidth={2} />
            </button>
          ) : null}
        </span>
      ))}
      {!readOnly && tags.length < MAX ? (
        adding ? (
          <span className="tagbar__field">
            <input
              ref={inputRef}
              autoFocus
              value={value}
              maxLength={24}
              placeholder="tag name"
              aria-label="Add a tag"
              onChange={(e) => {
                setValue(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              onBlur={() => {
                window.setTimeout(() => {
                  if (value.trim()) add(value);
                  setAdding(false);
                }, 120);
              }}
            />
            {suggestions.length ? (
              <span className="tagbar__suggest" role="listbox">
                {suggestions.map((s, i) => (
                  <button
                    key={s}
                    type="button"
                    role="option"
                    aria-selected={active === i + 1}
                    className={active === i + 1 ? 'is-active' : ''}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      add(s);
                      inputRef.current?.focus();
                    }}
                  >
                    <span className="dot" style={{ background: tagColor(s).dot }} />#{s}
                  </button>
                ))}
              </span>
            ) : null}
          </span>
        ) : (
          <button type="button" className="tagbar__add" onClick={() => setAdding(true)}>
            <Plus size={12} strokeWidth={2} />
            {tags.length ? 'Tag' : 'Add tag'}
          </button>
        )
      ) : null}
    </div>
  );
}
