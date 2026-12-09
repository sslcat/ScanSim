import {createApp} from 'vue'
import {createStore} from 'vuex'
import {createVuetify} from 'vuetify'
import * as components from 'vuetify/components'
import 'vuetify/styles'
import {createI18n} from 'vue-i18n'
import App from './App.vue'
const store = createStore({state: {axis: 'axial', slice: 0}, mutations: {
  axis(state, axis) {state.axis = axis},
  slice(state, slice) {state.slice = slice}
}})
import messages from './messages'
const i18n=createI18n({legacy:false,locale:'en',fallbackLocale:'en',messages})
createApp(App).use(store).use(createVuetify({components})).use(i18n).mount('#app')
