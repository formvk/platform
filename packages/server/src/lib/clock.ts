export interface Clock {
  now(): Date
}

export const ClockSymbol = Symbol.for('Clock')

export const systemClock: Clock = {
  now: () => new Date(),
}
