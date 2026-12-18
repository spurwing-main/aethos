import { initTiquoProfile } from './tiquo-profile.js';
import { initTiquoListings } from './tiquo-listings.js';
import { initLegacySite } from './legacy-site.js';

export const modules = [
  { name: 'tiquoProfile', init: initTiquoProfile },
  { name: 'tiquoListings', init: initTiquoListings },
  { name: 'legacySite', init: initLegacySite },
];
