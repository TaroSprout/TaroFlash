import { Section } from './section.js'

export class View extends Section {
  constructor(wrapper, options) {
    super(wrapper, options)
    this.wrapper = wrapper
  }
}
