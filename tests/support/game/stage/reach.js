const ROUNDING = 0.001

export function reachOf(width, height) {
  return [{ left: -width / 2, right: width / 2, top: -height / 2, bottom: height / 2 }]
}

export function clearsCorner({ left, bottom }, look, parts) {
  return parts.every((part) => {
    const right = look.x + part.right * look.scale
    const top = look.y + part.top * look.scale

    return right <= left + ROUNDING || top >= bottom - ROUNDING
  })
}
