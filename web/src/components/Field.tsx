import type { ReactNode } from "react";

export function Field({ label, hint, children, required = false }: {
  label: string;
  hint?: string;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <div className="field">
      <label className="field__label">
        {label} {required && <span aria-hidden="true">*</span>}
      </label>
      {hint && <p className="field__hint">{hint}</p>}
      {children}
    </div>
  );
}

export function ChoiceCards({ options, selected, onChange, multiple = false }: {
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  multiple?: boolean;
}) {
  const toggle = (option: string) => {
    if (!multiple) return onChange([option]);
    onChange(selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option]);
  };
  return (
    <div className="choice-grid">
      {options.map((option) => {
        const active = selected.includes(option);
        return (
          <button
            className={`choice-card ${active ? "choice-card--active" : ""}`}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(option)}
            key={option}
          >
            <span className="choice-card__mark" aria-hidden="true">{active ? "✓" : ""}</span>
            {option}
          </button>
        );
      })}
    </div>
  );
}
