import type React from "react";
import { OutroScene, NumberScene, PersonScene, StatementScene, TimelineScene, TitleScene } from "./text";
import { BarsScene, CompareScene, FormulaScene, PlotScene, StepsScene } from "./diagrams";
import { DotsScene, ImageScene, NetworkScene, WaveScene } from "./fx";
import { ChoiceScene } from "./choice";
import { SlamScene } from "./slam";

// visual.type → 组件。字段说明见 SCENES.md。
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SCENE_LIBRARY: Record<string, React.FC<any>> = {
  title: TitleScene,
  statement: StatementScene,
  person: PersonScene,
  number: NumberScene,
  timeline: TimelineScene,
  outro: OutroScene,
  steps: StepsScene,
  compare: CompareScene,
  bars: BarsScene,
  plot: PlotScene,
  formula: FormulaScene,
  network: NetworkScene,
  dots: DotsScene,
  wave: WaveScene,
  image: ImageScene,
  choice: ChoiceScene,
  slam: SlamScene,
};
