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

export function ManaIcon({ color }: { color: string }) {
  const backgrounds: Record<string, string> = { White: "#f6efcf", Blue: "#a7d9ee", Black: "#bcb0bd", Red: "#ef9b85", Green: "#a4c99c", Colorless: "#d2d4d6" };
  return <svg className="mana-icon" viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="15" fill={backgrounds[color] ?? "#d2d4d6"} stroke="#21191d" />
    <g fill="#21191d">
      {color === "White" && <><circle cx="16" cy="16" r="6"/>{Array.from({ length: 8 }, (_, i) => <path key={i} d="M14 7 L16 2 L18 7Z" transform={`rotate(${i * 45} 16 16)`}/>)}</>}
      {color === "Blue" && <path d="M16 3 C13 10 7 14 7 20 A9 9 0 0 0 25 20 C25 14 19 10 16 3Z"/>}
      {color === "Black" && <><path d="M16 5 C5 5 3 20 11 23 L11 27 H21 V23 C29 20 27 5 16 5Z"/><circle cx="11.5" cy="16" r="3" fill={backgrounds.Black}/><circle cx="20.5" cy="16" r="3" fill={backgrounds.Black}/><path d="M16 19 L13.5 23 H18.5Z" fill={backgrounds.Black}/></>}
      {color === "Red" && <path d="M17 3 C22 13 12 13 19 19 C22 16 24 13 25 10 C32 25 21 29 15 28 C3 27 4 16 13 9 C12 15 15 15 17 3Z"/>}
      {color === "Green" && <path d="M16 3 L23 12 H20 L27 19 H21 L28 24 H18 V29 H14 V24 H4 L11 19 H5 L12 12 H9Z"/>}
      {color === "Colorless" && <path fill="none" stroke="#21191d" strokeWidth="3" strokeLinejoin="round" d="M16 4 L27 16 L16 28 L5 16Z"/>}
    </g>
  </svg>;
}

export function ChoiceCards({ options, selected, onChange, multiple = false, maxSelections, manaIcons = false }: {
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  multiple?: boolean;
  maxSelections?: number;
  manaIcons?: boolean;
}) {
  const toggle = (option: string) => {
    if (!multiple) return onChange([option]);
    if (!selected.includes(option) && maxSelections !== undefined && selected.length >= maxSelections) return;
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
            disabled={!active && maxSelections !== undefined && selected.length >= maxSelections}
            onClick={() => toggle(option)}
            key={option}
          >
            <span className="choice-card__mark" aria-hidden="true">{active ? "✓" : ""}</span>
            <span className="choice-card__label">{manaIcons && <ManaIcon color={option} />}{option}</span>
          </button>
        );
      })}
    </div>
  );
}
