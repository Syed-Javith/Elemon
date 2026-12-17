/**
 * THE SEASONAL THEME SWITCH.
 *
 *   'christmas'  snow, lights, presents and winter music (becomes a New Year theme on 27 December)
 *   'off'        the normal game, exactly as it was
 *
 * To end the theme: set this to 'off', commit and deploy. Nothing else needs to change.
 */
export const SEASON = 'christmas' as 'christmas' | 'off';

/** Names the save slot that remembers opened presents. Change it to hand out presents again next year. */
export const SEASON_ID = '2026';
