import React from "react";
import { Composition, Still } from "remotion";
import { Cover, Episode } from "./Episode";
import { EPISODES } from "./episodes";
import type { BgEffect, Timeline } from "./types";

const SPATIAL_PREVIEWS: Record<string, { suffix: string; bgEffect: BgEffect }[]> = {
  "pai-dui-bei-lun": [
    { suffix: "space", bgEffect: "dot-grid" },
    { suffix: "orb", bgEffect: "orb" },
    { suffix: "constellation", bgEffect: "constellation" },
    { suffix: "aurora", bgEffect: "aurora" },
    { suffix: "iridescence", bgEffect: "iridescence" },
    { suffix: "beams", bgEffect: "beams" },
  ],
  "zhu-yi-li": [
    { suffix: "space", bgEffect: "threads" },
    { suffix: "aurora", bgEffect: "aurora" },
  ],
};

export const Root: React.FC = () => (
  <>
    {EPISODES.map(({ timeline }) => {
      const t = timeline as Timeline;
      const previews = SPATIAL_PREVIEWS[t.slug] ?? [];
      return (
        <React.Fragment key={t.slug}>
          <Composition
            id={t.slug}
            component={Episode}
            durationInFrames={t.durationInFrames}
            fps={t.fps}
            width={t.width}
            height={t.height}
            defaultProps={{ timeline: t }}
          />
          {previews.map(({ suffix, bgEffect }) => (
            <Composition
              key={suffix}
              id={`${t.slug}-${suffix}`}
              component={Episode}
              durationInFrames={t.durationInFrames}
              fps={t.fps}
              width={t.width}
              height={t.height}
              defaultProps={{ timeline: { ...t, theme: "space", camera: "spatial", bgEffect } }}
            />
          ))}
          <Still id={`${t.slug}-cover`} component={Cover} width={t.width} height={t.height} defaultProps={{ timeline: t }} />
        </React.Fragment>
      );
    })}
  </>
);
