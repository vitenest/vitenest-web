import { Link, NavLink } from 'react-router-dom';
import { isSafeLink } from '../../../shared/content';

/** A link typed by an admin: pages of this site open in place, other websites in a new tab. */
export default function SmartLink({ to, isNav, children, className, ...props }) {
  if (!isSafeLink(to)) return children;
  if (to.startsWith('/')) {
    const Internal = isNav ? NavLink : Link;
    return <Internal to={to} className={className} {...props}>{children}</Internal>;
  }
  const external = /^https?:/i.test(to) && { target: '_blank', rel: 'noopener' };
  return (
    <a href={to} className={typeof className === 'function' ? className({ isActive: false }) : className} {...external} {...props}>
      {children}
    </a>
  );
}
