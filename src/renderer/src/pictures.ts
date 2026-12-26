import { api, unwrap } from './api'

export { shapes, type Shape } from '../../shared/crop'

/** Dosya seçtirir. Vazgeçilirse null. */
export async function pickPicture() {
  const name = await unwrap(api.images.pick())
  return name === null ? null : { name, crop: null }
}
