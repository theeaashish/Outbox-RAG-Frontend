"use client";

import { DirectionProvider } from "@base-ui/react/direction-provider";
import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import * as React from "react";

import { cn } from "../../lib/utils";

type SliderDirection = "ltr" | "rtl";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

function readElementDirection(element: HTMLElement | null): SliderDirection {
  if (!element || typeof window === "undefined") return "ltr";
  return window.getComputedStyle(element).direction === "rtl" ? "rtl" : "ltr";
}

function useComputedDirection(
  ref: React.RefObject<HTMLDivElement | null>
): SliderDirection {
  const [direction, setDirection] = React.useState<SliderDirection>("ltr");

  useIsomorphicLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const sync = () => {
      const next = readElementDirection(element);
      setDirection((prev) => (prev === next ? prev : next));
    };

    sync();

    if (typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(sync);
    let node: HTMLElement | null = element;
    while (node) {
      observer.observe(node, { attributes: true, attributeFilter: ["dir"] });
      node = node.parentElement;
    }

    return () => observer.disconnect();
  }, [ref]);

  return direction;
}

function Slider({
  className,
  controlClassName,
  trackClassName,
  indicatorClassName,
  thumbClassName,
  hideIndicator = false,
  getAriaLabel,
  getAriaValueText,
  children,
  defaultValue,
  value,
  min = 0,
  max = 100,
  ...props
}: SliderPrimitive.Root.Props &
  Pick<SliderPrimitive.Thumb.Props, "getAriaLabel" | "getAriaValueText"> & {
    controlClassName?: string;
    trackClassName?: string;
    indicatorClassName?: string;
    thumbClassName?: string;
    hideIndicator?: boolean;
  }): React.ReactElement {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const direction = useComputedDirection(containerRef);

  const _values = React.useMemo(() => {
    if (value !== undefined) {
      return Array.isArray(value) ? value : [value];
    }
    if (defaultValue !== undefined) {
      return Array.isArray(defaultValue) ? defaultValue : [defaultValue];
    }
    return [min];
  }, [value, defaultValue, min]);

  return (
    <div ref={containerRef} className="w-full min-w-0">
      <DirectionProvider direction={direction}>
        <SliderPrimitive.Root
          className={cn("data-[orientation=horizontal]:w-full", className)}
          defaultValue={defaultValue}
          max={max}
          min={min}
          thumbAlignment="edge"
          value={value}
          {...props}
        >
          {children}
          <SliderPrimitive.Control
            className={
              controlClassName ??
              "flex min-w-0 touch-none select-none data-disabled:pointer-events-none data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-44 data-[orientation=horizontal]:w-full data-[orientation=vertical]:flex-col data-disabled:opacity-64"
            }
            data-slot="slider-control"
          >
            <SliderPrimitive.Track
              className={
                trackClassName ??
                "relative grow select-none before:absolute before:rounded-full before:bg-input data-[orientation=horizontal]:h-1 data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-1 data-[orientation=horizontal]:before:inset-x-0.5 data-[orientation=vertical]:before:inset-x-0 data-[orientation=horizontal]:before:inset-y-0 data-[orientation=vertical]:before:inset-y-0.5"
              }
              data-slot="slider-track"
            >
              {hideIndicator ? null : (
                <SliderPrimitive.Indicator
                  className={
                    indicatorClassName ??
                    "select-none rounded-full bg-primary data-[orientation=horizontal]:ms-0.5 data-[orientation=vertical]:mb-0.5"
                  }
                  data-slot="slider-indicator"
                />
              )}
              {Array.from({ length: _values.length }, (_, index) => (
                <SliderPrimitive.Thumb
                  className={
                    thumbClassName ??
                    "block size-5 shrink-0 select-none rounded-full border border-input bg-white not-dark:bg-clip-padding shadow-xs/5 outline-none transition-[box-shadow,scale] duration-150 ease-out before:absolute before:inset-0 before:rounded-full before:shadow-[0_1px_--theme(--color-black/4%)] has-focus-visible:ring-[3px] has-focus-visible:ring-ring/24 data-dragging:scale-120 motion-reduce:transition-none motion-reduce:data-dragging:scale-100 sm:size-4 dark:border-background dark:has-focus-visible:ring-ring/48 [:has(*:focus-visible),[data-dragging]]:shadow-none"
                  }
                  data-slot="slider-thumb"
                  getAriaLabel={getAriaLabel}
                  getAriaValueText={getAriaValueText}
                  index={index}
                  key={String(index)}
                />
              ))}
            </SliderPrimitive.Track>
          </SliderPrimitive.Control>
        </SliderPrimitive.Root>
      </DirectionProvider>
    </div>
  );
}

function SliderValue({
  className,
  ...props
}: SliderPrimitive.Value.Props): React.ReactElement {
  return (
    <SliderPrimitive.Value
      className={cn("flex justify-end text-sm", className)}
      data-slot="slider-value"
      {...props}
    />
  );
}

export { Slider, SliderPrimitive, SliderValue };
