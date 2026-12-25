/** O círculo e o traço se desenham quando o ícone entra na tela. */
export function DrawnCheck() {
  return (
    <svg className="drawn-check" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" pathLength="1" transform="rotate(-90 12 12)" />
      <path d="m7.5 12.5 3 3 6-6.5" pathLength="1" />
    </svg>
  );
}
