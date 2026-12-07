import { describe, expect, it } from 'vitest'
import { parseEnv } from './env'

describe('parseEnv', () => {
  it('usa defaults quando PORT e JWT_SECRET estão vazios', () => {
    const parsed = parseEnv({ PORT: '', JWT_SECRET: '' })

    expect(parsed.PORT).toBe(4000)
    expect(parsed.JWT_SECRET).toBe('dev-secret')
  })
})
