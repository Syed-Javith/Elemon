// The outdoor layout currently being rendered. Scene components read it here instead of importing a region.
import { createContext, useContext } from 'react';
import { MEADOW } from '../meadow';
import type { RegionLayout } from '../types';

export const RegionCtx = createContext<RegionLayout>(MEADOW);
export const useRegion = () => useContext(RegionCtx);
