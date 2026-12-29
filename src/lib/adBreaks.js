// Banner ad breaks land after every 3, 4 then 5 rows of content, repeating.
export const AD_ROW_GAPS = [3, 4, 5];

/**
 * Returns the items with `null` markers where a banner ad break belongs: one
 * after every 3–5 rows (a row being `columns` items), never at the very end.
 */
export function withAdBreaks(items, columns = 1) {
  const cols = Math.max(1, columns);
  const out = [];
  let gapIndex = 0;
  let rowsUntilAd = AD_ROW_GAPS[0];

  items.forEach((item, index) => {
    out.push(item);
    const rowEnded = (index + 1) % cols === 0;
    if (!rowEnded || index >= items.length - 1) return;
    rowsUntilAd -= 1;
    if (rowsUntilAd === 0) {
      out.push(null);
      gapIndex = (gapIndex + 1) % AD_ROW_GAPS.length;
      rowsUntilAd = AD_ROW_GAPS[gapIndex];
    }
  });

  return out;
}