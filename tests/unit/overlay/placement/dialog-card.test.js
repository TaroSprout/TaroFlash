import { describe, test, expect } from 'vite-plus/test'
import { dialogCardPlacement, dialogCardSizeSpec } from '@/overlay/placement/dialog-card'

describe('dialogCardPlacement', () => {
  test('is a centred, full-bleed sheet form', () => {
    const placement = dialogCardPlacement('md')

    expect(placement.base).toBe('center')
    expect(placement.full_bleed).toBe(true)
  })

  test.each([
    ['sm', '160x160'],
    ['md', '160x160'],
    ['lg', '160x208'],
    ['xl', '240x208']
  ])('size %s sheets below %s', (size, point) => {
    expect(dialogCardPlacement(size).sheet_below).toBe(point)
  })

  test.each(['sm', 'md', 'lg', 'xl'])('a %s placement carries its dialog-card size', (size) => {
    expect(dialogCardPlacement(size).dialog_card_size).toBe(size)
  })
})

describe('dialogCardSizeSpec', () => {
  const MD_SPEC = {
    sheet_below: '160x160',
    card_class: 'w-150 h-160',
    content_max_width: '32.5rem',
    content_breakout_max_width: '37.5rem'
  }

  test.each([
    [
      'sm',
      {
        sheet_below: '160x160',
        card_class: 'w-140 h-110',
        content_max_width: '25rem',
        content_breakout_max_width: '35rem'
      }
    ],
    ['md', MD_SPEC],
    [
      'lg',
      {
        sheet_below: '160x208',
        card_class: 'w-160 h-170',
        content_max_width: '37rem',
        content_breakout_max_width: '40rem'
      }
    ],
    [
      'xl',
      {
        sheet_below: '240x208',
        card_class: 'w-220 h-160',
        content_max_width: '56rem',
        content_breakout_max_width: '58rem'
      }
    ]
  ])('an %s dialog-card placement resolves its size spec', (size, spec) => {
    expect(dialogCardSizeSpec(dialogCardPlacement(size))).toEqual(spec)
  })

  test('falls back to md for a plain center placement', () => {
    expect(dialogCardSizeSpec('center')).toEqual(MD_SPEC)
  })

  test('falls back to md for a sheet placement without a dialog-card size', () => {
    expect(dialogCardSizeSpec({ base: 'center', sheet_below: '240x208' })).toEqual(MD_SPEC)
  })
})
