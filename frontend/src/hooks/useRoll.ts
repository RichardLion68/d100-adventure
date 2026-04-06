import { useMutation } from '@tanstack/react-query'
import { post } from '@/api/client'
import type { RollRequest, RollResult } from '@/types'

export function useRoll() {
  return useMutation<RollResult, Error, RollRequest>({
    mutationFn: (payload: RollRequest) => post<RollResult>('/rolls', payload),
  })
}
