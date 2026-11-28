export function echoT(key, params) {
  return params === undefined ? key : [key, JSON.stringify(params)].join(':')
}
