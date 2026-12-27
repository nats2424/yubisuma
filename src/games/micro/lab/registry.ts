import type { ComponentType } from 'react';
import { Brush, Fold, Fridge, Key, Sort, Vacuum } from './chore-swipe';
import { Change, Elevator, Flip, Stack } from './chore-tap';
import { Daruma, Grow, Pour } from './hold';
import type { LabProps } from './hooks';
import { Bigger, Memory, Order, Ring, Shadow, Shoot } from './tap';
import type { LabId } from './tuning';
import { Wipe } from './wipe';

// 部品の受け渡しは本番の MicroProps に任意の項目を足したもの（LabProps）。採用したものは本番の registry.ts へそのまま移せる
export const LAB_COMPONENTS: Record<LabId, ComponentType<LabProps>> = {
  pour: Pour,
  grow: Grow,
  daruma: Daruma,
  order: Order,
  memory: Memory,
  ring: Ring,
  bigger: Bigger,
  shadow: Shadow,
  shoot: Shoot,
  wipe: Wipe,
  fold: Fold,
  stack: Stack,
  sort: Sort,
  vacuum: Vacuum,
  brush: Brush,
  key: Key,
  elevator: Elevator,
  change: Change,
  fridge: Fridge,
  flip: Flip,
};
