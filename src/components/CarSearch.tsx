/** A search box for cars: type a brand, a model, a tier ("hypercar") or a body style ("suv"). The browser adds its own clear button. */
export function CarSearch({ id, value, onChange }: { id: string; value: string; onChange: (q: string) => void }) {
  return (
    <div className="car-search">
      <label htmlFor={id} className="sr-only">
        Search cars
      </label>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search cars, like Jesko or BMW"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="search"
      />
    </div>
  );
}

/** What to say under the search box: how many cars match, or that none do. */
export function CarSearchCount({ n, query }: { n: number; query: string }) {
  return (
    <p className="muted small" role="status">
      {n === 0 ? `No car matches “${query.trim()}”. Try just the brand or the model.` : `${n} ${n === 1 ? 'car' : 'cars'} found`}
    </p>
  );
}
