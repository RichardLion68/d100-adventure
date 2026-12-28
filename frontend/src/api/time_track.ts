import { get, post, patch } from "./client";

export interface TimeTrackEvent {
  type: "oil" | "food" | "monster" | "reset";
  slot: number;
  d10_threshold?: number;
}

export interface TimeTrackState {
  position: number;
  modifier: number;
  oil_penalty_active: boolean;
  /** A Glowing White Flower lights the way: oil checks cost nothing until the Quest ends. */
  glowing_flower?: boolean;
  events_triggered: TimeTrackEvent[];
}

const base = (id: string) => `/adventurers/${id}/time-track`;

export const timeTrackApi = {
  getState:    (id: string) => get<TimeTrackState>(base(id)),
  advance:     (id: string, amount: number) => post<TimeTrackState>(`${base(id)}/advance`, { amount }),
  setModifier: (id: string, modifier: number) => patch<TimeTrackState>(`${base(id)}/modifier`, { modifier }),
  oilSpent:    (id: string) => post<TimeTrackState>(`${base(id)}/oil-spent`),
  oilPenalty:  (id: string) => post<TimeTrackState>(`${base(id)}/oil-penalty`),
  foodSpent:   (id: string) => post<TimeTrackState>(`${base(id)}/food-spent`),
  foodSkip:    (id: string) => post<TimeTrackState>(`${base(id)}/food-skip`),
  reset:       (id: string) => post<TimeTrackState>(`${base(id)}/reset`),
};
