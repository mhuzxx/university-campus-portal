import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

/** Original two-card composition: details are typography, not nested cards. */
export default function FeatureCard({to,Icon,title,subtitle,eyebrow,detail,actionLabel}) {
  return <Link to={to} className="feature-card">
    <span className="feature-icon"><Icon aria-hidden="true" size={26}/></span>
    <span className="feature-copy"><strong>{title}</strong><small>{subtitle}</small></span>
    {detail && <span className="feature-detail" aria-label={eyebrow + ': ' + detail}>
      <span className="feature-detail-label">{eyebrow}</span><span className="feature-detail-value">{detail}</span>
    </span>}
    <span className="feature-action" aria-hidden="true">{actionLabel || 'Open workspace'} <ArrowUpRight size={17}/></span>
  </Link>;
}
