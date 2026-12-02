import React from "react";
import { Composition, Still } from "remotion";
import { Cover, Episode } from "./Episode";
import { EPISODES } from "./episodes";
import type { BgEffect, Timeline } from "./types";

const SPATIAL_PREVIEWS: Record<string, { suffix: string; theme?: string; bgEffect: BgEffect }[]> = {
  "pai-dui-bei-lun": [
    { suffix: "space", theme: "space", bgEffect: "dot-grid" },
    { suffix: "gallery", theme: "gallery", bgEffect: "threads" },
    { suffix: "orb", theme: "space", bgEffect: "orb" },
    { suffix: "constellation", theme: "space", bgEffect: "constellation" },
    { suffix: "aurora", theme: "space", bgEffect: "aurora" },
    { suffix: "iridescence", theme: "space", bgEffect: "iridescence" },
    { suffix: "beams", theme: "space", bgEffect: "beams" },
  ],
  "fei-ji": [{ suffix: "spatial", bgEffect: "dot-grid" }],
  "zhu-yi-li": [
    { suffix: "space", theme: "space", bgEffect: "threads" },
    { suffix: "aurora", theme: "space", bgEffect: "aurora" },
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
          {previews.map(({ suffix, theme, bgEffect }) => (
            <Composition
              key={suffix}
              id={`${t.slug}-${suffix}`}
              component={Episode}
              durationInFrames={t.durationInFrames}
              fps={t.fps}
              width={t.width}
              height={t.height}
              defaultProps={{ timeline: { ...t, ...(theme ? { theme } : {}), camera: "spatial", bgEffect } }}
            />
          ))}
          <Still id={`${t.slug}-cover`} component={Cover} width={t.width} height={t.height} defaultProps={{ timeline: t }} />
        </React.Fragment>
      );
    })}
  </>
);
