import { useContent } from '../../common/context/useContent';
import Logo from '../../common/components/Logo';
import SmartLink from '../../common/components/SmartLink';
import styles from './Footer.module.css';

export default function Footer() {
  const brand = useContent('brand');
  const { footer } = useContent('menus');
  const columns = [...new Set(footer.map((item) => item.column))];

  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.grid}`}>
        <p className={styles.lead}><Logo onDark /><small>{brand.tagline}</small></p>
        {columns.map((column) => (
          <nav key={column} aria-label={column}>
            <h2>{column}</h2>
            {footer.filter((item) => item.column === column).map((item, index) => (
              <SmartLink key={index} to={item.link}>{item.label}</SmartLink>
            ))}
          </nav>
        ))}
      </div>
      <p className={`container ${styles.copyright}`}>
        <span>&copy; {new Date().getFullYear()} {brand.copyright}</span>
        {brand.creditName && (
          <span>{brand.creditText} {brand.creditLink ? <SmartLink to={brand.creditLink}>{brand.creditName}</SmartLink> : brand.creditName}</span>
        )}
      </p>
    </footer>
  );
}
