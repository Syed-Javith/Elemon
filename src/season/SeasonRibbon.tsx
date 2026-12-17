import { greetingYear, season } from './index';
import './season.css';

/** The greeting on the title logo. */
export function SeasonRibbon() {
  if (!season) return null;
  return <div className="season-ribbon">{season === 'christmas' ? 'Merry Christmas' : `Happy New Year ${greetingYear()}`}</div>;
}
