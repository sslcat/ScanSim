// Isolated legacy fixture. The production bundle imports only Vue 3.
module.exports = {
  props: ['value'],
  render(h) {
    return h('input', { attrs: {type:'range',min:-16,max:16},
      domProps: {value:this.value},
      on: {input:event => this.$emit('input', Number(event.target.value))}
    })
  }
}