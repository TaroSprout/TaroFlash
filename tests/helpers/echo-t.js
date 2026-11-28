export function echoT(key, params) {
  return params ? `${key}:${JSON.stringify(params)}` : key
}
