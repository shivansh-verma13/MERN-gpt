import { useState, useSyncExternalStore } from "react";

export type Scene = "reading" | "asking" | "marking";
const ALT =
  "A small robot interviewer in a red bow tie, at a desk covered by a long printout of code";
const NUMBER: Record<Scene, 0 | 1 | 2> = { reading: 0, asking: 1, marking: 2 };
// Where each loop sits over its still: left, top, width and height, in percent.
const BOXES = {
  d: [
    [51.8125, 10.7, 30.875, 45.8],
    [54.375, 18.3, 32.6875, 49],
    [52.9375, 9.2, 47.0625, 72.4],
  ],
  p: [
    [28.5556, 15.1042, 46.6667, 45.1042],
    [28.5556, 14.5833, 46.2222, 45.3125],
    [27.3333, 10.8333, 72.6667, 70.2083],
  ],
};

function useMedia(query: string) {
  return useSyncExternalStore(
    (changed) => {
      const media = window.matchMedia?.(query);
      media?.addEventListener("change", changed);
      return () => media?.removeEventListener("change", changed);
    },
    () => window.matchMedia?.(query).matches ?? false,
  );
}

export default function Robot({
  scene,
  talking = true,
}: {
  scene: Scene;
  // Only the asking scene stops for this: its loop is the robot talking.
  talking?: boolean;
}) {
  const shape = useMedia("(max-width: 599px)") ? "p" : "d";
  const still = useMedia("(prefers-reduced-motion: reduce)");
  const number = NUMBER[scene];
  const name = shape + number;
  const [shown, setShown] = useState("");
  const [playing, setPlaying] = useState("");
  const moves = !still && shown === name && (scene !== "asking" || talking);
  const [left, top, width, height] = BOXES[shape][number];
  return (
    <section
      className={"lab-robot lab-robot-" + shape}
      aria-label="The interviewer"
    >
      <img
        key={name}
        src={`/robot/${name}.jpg`}
        alt={ALT}
        onLoad={() => setShown(name)}
      />
      {moves && (
        <img
          className={"lab-loop" + (playing === name ? " lab-loop-on" : "")}
          src={`/robot/${name}-move.webp`}
          alt=""
          onLoad={() => setPlaying(name)}
          style={{
            left: left + "%",
            top: top + "%",
            width: width + "%",
            height: height + "%",
          }}
        />
      )}
    </section>
  );
}
