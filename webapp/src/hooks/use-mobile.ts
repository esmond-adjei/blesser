import { useCallback, useSyncExternalStore } from "react"

function useMedia(query: string) {
  const subscribe = useCallback((callback: () => void) => {
    const media = window.matchMedia(query)
    media.addEventListener("change", callback)
    return () => media.removeEventListener("change", callback)
  }, [query])
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
}

export const useIsMobile = () => useMedia("(max-width: 767px)")
/** Room for a second pane beside the sidebar and a readable main column. */
export const useRoomy = () => useMedia("(min-width: 1200px)")
export const useWide = () => useMedia("(min-width: 1024px)")
export const useTouch = () => useMedia("(pointer: coarse)")
