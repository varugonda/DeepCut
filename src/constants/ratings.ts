/** Rating scale: 1–10 in 0.5 steps */
export const RATING_MIN = 1
export const RATING_MAX = 10
export const RATING_STEP = 0.5

/** All valid rating values for dropdown/slider (-1 for DNF, then 1, 1.5, 2, …, 10) */
export const RATING_OPTIONS: number[] = (() => {
  const options: number[] = [-1] // DNF option first
  for (let v = RATING_MIN; v <= RATING_MAX; v += RATING_STEP) {
    options.push(Number(v.toFixed(1)))
  }
  return options
})()

export function clampRating(value: number): number {
  const v = Math.round(value * 2) / 2
  return Math.max(RATING_MIN, Math.min(RATING_MAX, v))
}

export function isValidRating(value: number): boolean {
  return (
    value >= RATING_MIN &&
    value <= RATING_MAX &&
    Number.isFinite(value) &&
    (value * 2) % 1 === 0
  )
}
