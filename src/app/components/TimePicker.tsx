import { useState, useRef, useEffect } from "react";
import { Clock } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/app/components/ui/popover";
import { Button } from "@/app/components/ui/button";
import { cn } from "@/app/components/ui/utils";

interface TimePickerProps {
  value: string;
  onChange: (time: string) => void;
  error?: boolean;
  date?: Date;
  onDateChange?: (date: Date) => void;
}

export function TimePicker({ value, onChange, error, date, onDateChange }: TimePickerProps) {
  const [open, setOpen] = useState(false);
  
  // Get current time as default
  const getCurrentTime = () => {
    const now = new Date();
    return {
      hour: now.getHours(),
      minute: now.getMinutes()
    };
  };

  // Parse initial values for 24-hour format
  const parseTime = (timeStr: string) => {
    if (!timeStr) {
      const current = getCurrentTime();
      return current;
    }
    const [h, m] = timeStr.split(":");
    return {
      hour: parseInt(h),
      minute: parseInt(m)
    };
  };

  const initialTime = parseTime(value);
  const [selectedHour, setSelectedHour] = useState<number>(initialTime.hour);
  const [selectedMinute, setSelectedMinute] = useState<number>(initialTime.minute);

  const hourRef = useRef<HTMLDivElement>(null);
  const minuteRef = useRef<HTMLDivElement>(null);
  const isAdjustingScrollRef = useRef(false);
  const hasInitializedRef = useRef(false);

  // Create arrays for infinite scroll
  const baseHours = Array.from({ length: 24 }, (_, i) => i);
  const baseMinutes = Array.from({ length: 60 }, (_, i) => i);

  // Replicate hours and minutes 5 times for infinite effect
  const hours = [...baseHours, ...baseHours, ...baseHours, ...baseHours, ...baseHours];
  const minutes = [...baseMinutes, ...baseMinutes, ...baseMinutes, ...baseMinutes, ...baseMinutes];

  const ITEM_HEIGHT = 40;
  const REPLICATIONS = 5;
  const HOURS_LENGTH = 24;
  const MINUTES_LENGTH = 60;

  // Initialize scroll position ONLY when opening - once
  useEffect(() => {
    if (open && !hasInitializedRef.current && hourRef.current && minuteRef.current) {
      // Position at middle replication
      const middleReplication = Math.floor(REPLICATIONS / 2);
      const hourScrollPos = (middleReplication * HOURS_LENGTH + selectedHour) * ITEM_HEIGHT;
      const minuteScrollPos = (middleReplication * MINUTES_LENGTH + selectedMinute) * ITEM_HEIGHT;
      
      // Set scroll position without triggering any events
      hourRef.current.scrollTop = hourScrollPos - ITEM_HEIGHT * 2;
      minuteRef.current.scrollTop = minuteScrollPos - ITEM_HEIGHT * 2;
      
      hasInitializedRef.current = true;
    }
    
    if (!open) {
      hasInitializedRef.current = false;
    }
  }, [open, selectedHour, selectedMinute]);

  // Handle infinite scroll for hours
  const handleHourScroll = () => {
    if (!hourRef.current || isAdjustingScrollRef.current) return;

    const container = hourRef.current;
    const scrollTop = container.scrollTop;
    
    // Get center item - calculate based on scroll position adjusting for the offset box (-40px)
    const centerIndex = Math.round((scrollTop + 56) / ITEM_HEIGHT) - 2;
    const centerHour = hours[centerIndex] ?? 0;
    
    // Update selected hour
    if (centerHour !== selectedHour) {
      setSelectedHour(centerHour);
      // Update parent immediately
      const timeString = `${centerHour.toString().padStart(2, "0")}:${selectedMinute.toString().padStart(2, "0")}`;
      onChange(timeString);
    }

    // Handle infinite scroll repositioning
    const middleReplication = Math.floor(REPLICATIONS / 2);
    const middleStart = middleReplication * HOURS_LENGTH * ITEM_HEIGHT;
    const middleEnd = (middleReplication + 1) * HOURS_LENGTH * ITEM_HEIGHT;
    const threshold = HOURS_LENGTH * ITEM_HEIGHT * 0.5;

    // Reposition if scrolled too far
    if (scrollTop < middleStart - threshold || scrollTop > middleEnd + threshold) {
      isAdjustingScrollRef.current = true;
      const offset = scrollTop % (HOURS_LENGTH * ITEM_HEIGHT);
      container.scrollTop = middleStart + offset;
      setTimeout(() => {
        isAdjustingScrollRef.current = false;
      }, 10);
    }
  };

  // Handle infinite scroll for minutes
  const handleMinuteScroll = () => {
    if (!minuteRef.current || isAdjustingScrollRef.current) return;

    const container = minuteRef.current;
    const scrollTop = container.scrollTop;
    
    // Get center item - calculate based on scroll position adjusting for the offset box (-40px)
    const centerIndex = Math.round((scrollTop + 56) / ITEM_HEIGHT) - 2;
    const centerMinute = minutes[centerIndex] ?? 0;
    
    // Update selected minute
    if (centerMinute !== selectedMinute) {
      setSelectedMinute(centerMinute);
      // Update parent immediately
      const timeString = `${selectedHour.toString().padStart(2, "0")}:${centerMinute.toString().padStart(2, "0")}`;
      onChange(timeString);
    }

    // Handle infinite scroll repositioning
    const middleReplication = Math.floor(REPLICATIONS / 2);
    const middleStart = middleReplication * MINUTES_LENGTH * ITEM_HEIGHT;
    const middleEnd = (middleReplication + 1) * MINUTES_LENGTH * ITEM_HEIGHT;
    const threshold = MINUTES_LENGTH * ITEM_HEIGHT * 0.5;

    if (scrollTop < middleStart - threshold || scrollTop > middleEnd + threshold) {
      isAdjustingScrollRef.current = true;
      const offset = scrollTop % (MINUTES_LENGTH * ITEM_HEIGHT);
      container.scrollTop = middleStart + offset;
      setTimeout(() => {
        isAdjustingScrollRef.current = false;
      }, 10);
    }
  };

  // Add 1 hour
  const add1Hour = () => {
    const newHour = (selectedHour + 1) % 24;
    
    setSelectedHour(newHour);
    
    const timeString = `${newHour.toString().padStart(2, "0")}:${selectedMinute.toString().padStart(2, "0")}`;
    onChange(timeString);

    // Scroll to new position
    if (hourRef.current) {
      const middleReplication = Math.floor(REPLICATIONS / 2);
      const hourScrollPos = (middleReplication * HOURS_LENGTH + newHour) * ITEM_HEIGHT;
      
      hourRef.current.scrollTo({ 
        top: hourScrollPos - ITEM_HEIGHT * 2, 
        behavior: 'smooth' 
      });
    }
  };

  // Add 1 day
  const add1Day = () => {
    if (date && onDateChange) {
      const newDate = new Date(date);
      newDate.setDate(newDate.getDate() + 1);
      onDateChange(newDate);
    }
  };

  // Add 1 week
  const add1Week = () => {
    if (date && onDateChange) {
      const newDate = new Date(date);
      newDate.setDate(newDate.getDate() + 7);
      onDateChange(newDate);
    }
  };

  const display24Hour = value
    ? (() => {
        const [h, m] = value.split(":");
        return `${h}:${m}`;
      })()
    : "Seleccionar hora";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "w-full h-9 justify-start text-left text-sm font-normal",
            !value && "text-gray-500",
            error && "border-red-300"
          )}
        >
          <Clock className="mr-2 h-4 w-4" />
          {display24Hour}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <div className="bg-white rounded-lg overflow-hidden border shadow-lg">
          {/* Time Display */}
          <div className="px-4 py-3 border-b bg-gray-50">
            <div className="flex items-center justify-center gap-1">
              <span className="text-3xl font-light text-gray-900">
                {selectedHour.toString().padStart(2, "0")}
              </span>
              <span className="text-3xl font-light text-gray-400">:</span>
              <span className="text-3xl font-light text-gray-900">
                {selectedMinute.toString().padStart(2, "0")}
              </span>
            </div>
          </div>

          {/* Scrollable Time Pickers */}
          <div className="flex items-center gap-0 p-4 relative">
            {/* Hour Picker (24-hour format) */}
            <div className="flex-1 relative h-48">
              <div
                ref={hourRef}
                onScroll={handleHourScroll}
                className="overflow-y-auto h-full hide-scrollbar relative"
                style={{ 
                  scrollSnapType: "y mandatory",
                  WebkitOverflowScrolling: "touch",
                  touchAction: "pan-y"
                }}
              >
                <div className="py-20">
                  {hours.map((hour, index) => {
                    // Determine if this hour matches the current selected hour
                    const isSelected = hour === selectedHour;
                    
                    return (
                      <div
                        key={`hour-${index}`}
                        className={cn(
                          "h-10 flex items-center justify-center transition-all select-none",
                          isSelected
                            ? "text-gray-900 text-4xl font-semibold"
                            : "text-gray-300 text-2xl"
                        )}
                        style={{ scrollSnapAlign: "center" }}
                      >
                        {hour.toString().padStart(2, "0")}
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

            {/* Divider */}
            <div className="text-2xl text-gray-400 font-light px-1">:</div>

            {/* Minute Picker */}
            <div className="flex-1 relative h-48">
              <div
                ref={minuteRef}
                onScroll={handleMinuteScroll}
                className="overflow-y-auto h-full hide-scrollbar relative"
                style={{ 
                  scrollSnapType: "y mandatory",
                  WebkitOverflowScrolling: "touch",
                  touchAction: "pan-y"
                }}
              >
                <div className="py-20">
                  {minutes.map((minute, index) => {
                    // Determine if this minute matches the current selected minute
                    const isSelected = minute === selectedMinute;
                    
                    return (
                      <div
                        key={`minute-${index}`}
                        className={cn(
                          "h-10 flex items-center justify-center transition-all select-none",
                          isSelected
                            ? "text-gray-900 text-4xl font-semibold"
                            : "text-gray-300 text-2xl"
                        )}
                        style={{ scrollSnapAlign: "center" }}
                      >
                        {minute.toString().padStart(2, "0")}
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
          </div>

          {/* Action Buttons */}
          <div className="px-4 pb-4 space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <Button
                onClick={add1Hour}
                className="bg-blue-600 hover:bg-blue-700 text-white h-9 text-xs"
              >
                +1 hrs
              </Button>
              <Button
                onClick={add1Day}
                className="bg-blue-600 hover:bg-blue-700 text-white h-9 text-xs"
              >
                +1 día
              </Button>
              <Button
                onClick={add1Week}
                className="bg-blue-600 hover:bg-blue-700 text-white h-9 text-xs"
              >
                +1 sem
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}