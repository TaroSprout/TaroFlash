import { describe, test, expect } from 'vite-plus/test'
import { gsap } from 'gsap'
import { registerMotionEases } from '@/utils/motion/eases'
import { EASINGS } from '@/utils/motion/vocabulary'

describe('registerMotionEases', () => {
  test('registers every vocabulary easing with GSAP under its token name', () => {
    registerMotionEases()

    for (const [name, { gsap: curve }] of Object.entries(EASINGS)) {
      const registered = gsap.parseEase(name)
      const source = gsap.parseEase(curve)

      expect(registered(0.37)).toBeCloseTo(source(0.37))
    }
  })
})
