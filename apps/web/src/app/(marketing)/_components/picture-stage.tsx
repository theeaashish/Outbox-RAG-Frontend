import { useEffect, useRef, useState } from "react";
import { Stage, type StageProps } from "@/components/stageshow-kit";

// The feature grid and diagram reserve space in CSS. Wait until each picture
// approaches the viewport before mounting the scene and measuring its targets.
export function usePictureWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const resize = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.round(entry.contentRect.width));
    });
    const visibility = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        visibility.disconnect();
        resize.observe(node);
      },
      { rootMargin: "600px 0px" }
    );
    visibility.observe(node);
    return () => {
      visibility.disconnect();
      resize.disconnect();
    };
  }, []);

  return [ref, width] as const;
}

export function PictureStage<S extends object>(props: StageProps<S>) {
  return props.width > 0 ? <Stage {...props} /> : null;
}
