import Sprite from '@/components/agente/Sprite';
import { caja, rasterizar } from '@/lib/agente/pixel';

const CABEZA = rasterizar([caja(3, 3, 26, 26, 'currentColor', 9)]);

// La cara de Milo (el ayudante), en pixel art. No es el logo: el logo es <Marca />.
// Toma el color del texto que la rodea (amarillo de Milo en los estilos).
export default function CaraMilo({ size = 32, className = '' }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 32 32" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      <Sprite capa={CABEZA} />
      <path fill="#fff" d="M8 10h6v10H8zM18 10h6v10h-6z" />
      <path fill="#1d1a2b" d="M10 14h4v5h-4zM20 14h4v5h-4z" />
      <path fill="#fff" d="M12 14h2v2h-2zM22 14h2v2h-2z" />
      <path fill="#1d1a2b" d="M11 22h2v2h-2zM13 24h6v2h-6zM19 22h2v2h-2z" />
    </svg>
  );
}
