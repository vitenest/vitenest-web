import { createContext } from 'react';

/** Which bucket the uploads on a screen go to: assets, products or blog. Ads have their own upload address. */
export const MediaArea = createContext('assets');
