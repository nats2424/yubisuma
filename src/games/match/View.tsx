// 仮の View（型を通すためだけのもの）。Client の版で置き換える
import type { GameViewProps } from '../types';
import type { MatchAction, MatchState } from './logic';

export default function MatchView(_: GameViewProps<MatchState, MatchAction>) {
  return null;
}
