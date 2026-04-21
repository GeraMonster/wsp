import { useRef, useEffect } from "react";
import { cn } from "@/app/components/ui/utils";

interface RepeatCarouselProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  label?: string;
}

const ITEM_HEIGHT = 40;

export function RepeatCarousel({ value, onChange, min, max, label }: RepeatCarouselProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isAdjustingScrollRef = useRef(false);
  const hasInitializedRef = useRef(false);

  // Create array of values
  const baseValues = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  
  // Replicate values 5 times for infinite effect
  const values = [...baseValues, ...baseValues, ...baseValues, ...baseValues, ...baseValues];
  
  const REPLICATIONS = 5;
  const VALUES_LENGTH = baseValues.length;

  // Initialize scroll position
  useEffect(() => {
    if (containerRef.current && !hasInitializedRef.current) {
      const middleReplication = Math.floor(REPLICATIONS / 2);
      const valueIndex = value - min;
      const scrollPos = (middleReplication * VALUES_LENGTH + valueIndex) * ITEM_HEIGHT;
      
      containerRef.current.scrollTop = scrollPos - ITEM_HEIGHT * 2;
      hasInitializedRef.current = true;
    }
  }, [value, min, VALUES_LENGTH]);

  // Handle scroll
  const handleScroll = () => {
    if (!containerRef.current || isAdjustingScrollRef.current) return;

    const container = containerRef.current;
    const scrollTop = container.scrollTop;
    
    // Get center item - calculate based on scroll position adjusting for the offset box (-40px)
    const centerIndex = Math.round((scrollTop + 56) / ITEM_HEIGHT) - 2;
    const centerValue = values[centerIndex];
    
    // Update selected value
    if (centerValue !== undefined && centerValue !== value) {
      onChange(centerValue);
    }

    // Handle infinite scroll repositioning
    const middleReplication = Math.floor(REPLICATIONS / 2);
    const middleStart = middleReplication * VALUES_LENGTH * ITEM_HEIGHT;
    const middleEnd = (middleReplication + 1) * VALUES_LENGTH * ITEM_HEIGHT;
    const threshold = VALUES_LENGTH * ITEM_HEIGHT * 0.5;

    // Reposition if scrolled too far
    if (scrollTop < middleStart - threshold || scrollTop > middleEnd + threshold) {
      isAdjustingScrollRef.current = true;
      const offset = scrollTop % (VALUES_LENGTH * ITEM_HEIGHT);
      container.scrollTop = middleStart + offset;
      setTimeout(() => {
        isAdjustingScrollRef.current = false;
      }, 10);
    }
  };

  return (
    <div className="flex-1 relative h-48 bg-white rounded-lg border border-gray-200">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="overflow-y-auto h-full hide-scrollbar relative"
        style={{
          scrollSnapType: "y mandatory",
          WebkitOverflowScrolling: "touch",
          touchAction: "pan-y"
        }}
      >
        <div className="py-20">
          {values.map((val, index) => {
            // Determine if this value matches the current selected value
            const isSelected = val === value;
            
            return (
              <div
                key={`${val}-${index}`}
                className={cn(
                  "h-10 flex items-center justify-center transition-all select-none gap-2",
                  isSelected
                    ? "text-gray-900 text-4xl font-semibold"
                    : "text-gray-300 text-2xl"
                )}
                style={{ scrollSnapAlign: "center" }}
              >
                <span>{val.toString().padStart(2, "0")}</span>
                {label && isSelected && (
                  <span className="text-base text-gray-600 font-normal">{label}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {/* Overlays con recuadro de selección central */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-0 right-0 h-20 bg-gradient-to-b from-white to-transparent" />
        {/* Recuadro de selección central invisible - desplazado un item arriba */}
        <div className="absolute top-1/2 left-0 right-0 h-10 -translate-y-1/2 -mt-10 border-y border-gray-300 opacity-0" />
        <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-white to-transparent" />
      </div>
    </div>
  );
}