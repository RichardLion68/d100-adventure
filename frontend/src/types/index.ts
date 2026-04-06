export interface RollRequest {
  label?: string
  target?: number
}

export interface RollResult {
  label: string
  roll: number
  target: number | null
  success: boolean | null
}

export interface ApiError {
  status: number
  message: string
  detail?: string
}
