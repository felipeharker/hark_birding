/**
 * A line of small capitals naming the orders a list can be read in, the one
 * in force bracketed — the same object as the standard's design switch
 * (hark.css section 12), for a list rather than a page. One click reorders;
 * there is no menu to open first.
 *
 * Styling: section 4 of src/app/styles_primary.css (.sort-switch).
 */

interface SortSwitchProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function SortSwitch<T extends string>({ label, options, value, onChange }: SortSwitchProps<T>) {
  return (
    <div className="sort-switch" role="group" aria-label={label}>
      <span className="sort-switch-label" aria-hidden="true">
        {label}
      </span>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
