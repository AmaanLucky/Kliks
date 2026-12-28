const MAX_STRETCH = 0.35;

/**
 * Places cards in columns, always filling the shortest one first. A two-column card would leave a hole
 * above its shorter side, so the card there grows to meet it (the photo is cropped slightly, not distorted).
 * @param {{ span: 1 | 2, rows: number }[]} cards
 * @returns {{ column: number, row: number, span: number, rows: number }[]} zero-based positions
 */
export const packGrid = (cards, columns) => {
  const heights = Array(columns).fill(0);
  const last = Array(columns).fill(null);

  return cards.map(({ span, rows }) => {
    let column = 0;
    let best = Infinity;
    for (let c = 0; c + span <= columns; c += 1) {
      const covered = heights.slice(c, c + span);
      const top = Math.max(...covered);
      const score = top + (top - Math.min(...covered));
      if (score < best) {
        best = score;
        column = c;
      }
    }

    const row = Math.max(...heights.slice(column, column + span));
    const placed = { column, row, span, rows };
    for (let c = column; c < column + span; c += 1) {
      const above = last[c];
      const hole = row - heights[c];
      if (hole > 0 && above?.span === 1 && hole <= above.rows * MAX_STRETCH) above.rows += hole;
      heights[c] = row + rows;
      last[c] = placed;
    }
    return placed;
  });
};
