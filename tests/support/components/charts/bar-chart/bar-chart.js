import BarChartComponent from '@/components/charts/bar-chart.vue'
import { Section } from '@tests/support/vtu/section'
import { BAR_CHART, BAR_CHART_BAR } from './selectors.js'

export class BarChartBar extends Section {
  static map = BAR_CHART_BAR

  get fill() {
    return this.root.find('div')
  }

  get labels() {
    return this.root.findAll('span')
  }
}

export class BarChart extends Section {
  static map = BAR_CHART
  static component = BarChartComponent

  get bar() {
    return this.el('bar')
  }

  get bars() {
    return this.all('bar')
  }

  get bar_items() {
    return this.each('bar', BarChartBar)
  }
}
