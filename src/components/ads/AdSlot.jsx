import { useEffect, useState } from "react";
import { isKidsMode } from "@/lib/profiles";
import { AD_SLOTS_EVENT, isAdSlotOn } from "@/lib/adSlots";
import { useAdFrame } from "@/hooks/useAdFrame";

// Adsterra 468x60 banner placement.
const BANNER_KEY = "8623f0138dc61b9eb1200ec653cfc59c";
const BANNER_SRC = `https://bancadeltempoidea.org/22/${BANNER_KEY}`;

const BASE_CSS =
  "html,body{margin:0;padding:0;width:100%;height:100%;background:transparent;overflow:hidden;display:flex;align-items:center;justify-content:center}iframe,img{max-width:100%}";

const bannerDoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head><body><script>atOptions=${JSON.stringify({
  key: BANNER_KEY,
  format: "iframe",
  height: 60,
  width: 468,
  params: {},
})}</script><script async data-cfasync="false" src="${BANNER_SRC}"></script></body></html>`;

const FRAME_STYLE = "width:468px;max-width:100%;height:60px;border:0;display:block";

/**
 * One banner ad slot. Each slot renders in its own frame so that many
 * instances on a page can't collide, and it only loads once it nears the viewport.
 * `slot` is one of AD_SLOTS — the Ads settings section can switch it off.
 */
export default function AdSlot({ className = "", label = "Advertisement", slot }) {
  const [enabled, setEnabled] = useState(() => isAdSlotOn(slot));
  const kids = isKidsMode();
  const { holderRef, visible, empty } = useAdFrame(bannerDoc, FRAME_STYLE);

  useEffect(() => {
    if (!slot) return undefined;
    const sync = () => setEnabled(isAdSlotOn(slot));
    window.addEventListener(AD_SLOTS_EVENT, sync);
    return () => window.removeEventListener(AD_SLOTS_EVENT, sync);
  }, [slot]);

  // Kids profiles stay completely ad-free, and an unfilled slot leaves no gap.
  if (kids || !enabled || empty) return null;

  return (
    <div
      ref={holderRef}
      className={`flex w-full items-center justify-center py-3 ${className}`}
      data-ad-slot={slot || "banner"}
      aria-label={label}
    >
      {!visible && <div style={{ width: "468px", maxWidth: "100%", height: "60px", opacity: 0 }} aria-hidden="true" />}
    </div>
  );
}