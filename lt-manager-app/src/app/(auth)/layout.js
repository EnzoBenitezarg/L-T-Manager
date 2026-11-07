import styles from './layout.module.css';

export const dynamic = 'force-dynamic';

// Mismo arranque de tema que la landing: claro por defecto, oscuro si se eligió.
const TEMA_INICIAL = `(()=>{try{var t=localStorage.getItem('bt-landing-tema');document.documentElement.dataset.landing=t==='oscuro'?'oscuro':'claro';}catch(e){document.documentElement.dataset.landing='claro';}})()`;

export default function AuthLayout({ children }) {
  return (
    <div className={styles.shell}>
      <script dangerouslySetInnerHTML={{ __html: TEMA_INICIAL }} />
      {children}
    </div>
  );
}
