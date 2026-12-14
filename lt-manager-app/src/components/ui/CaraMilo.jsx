// La cara de Milo (el ayudante). No es el logo: el logo es <Marca />.
// Toma el color del texto que la rodea (amarillo de Milo en los estilos).
export default function CaraMilo({ size = 32, className = '' }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="11" fill="currentColor" />
      <circle cx="11.5" cy="14" r="4.4" fill="#fff" />
      <circle cx="20.5" cy="14" r="4.4" fill="#fff" />
      <circle cx="12.1" cy="14.7" r="2" fill="#14241f" />
      <circle cx="21.1" cy="14.7" r="2" fill="#14241f" />
      <path d="M12 22q4 3.4 8 0" fill="none" stroke="#14241f" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
