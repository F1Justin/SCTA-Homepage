import type { SVGProps } from 'react';

const marks = '/icons/scta-vis.svg';

export default function SctaLogo({ tone = 'masthead', ...props }: SVGProps<SVGSVGElement> & {
  tone?: 'masthead' | 'colophon';
}) {
  const light = marks + '#' + tone + '-light';
  const dark = marks + '#' + tone + '-dark';
  return (
    <svg viewBox="0 0 318.46 106.48" aria-hidden="true" focusable="false" {...props}>
      <use href={light} xlinkHref={light} className="scta-logo-light" />
      <use href={dark} xlinkHref={dark} className="scta-logo-dark" />
    </svg>
  );
}
