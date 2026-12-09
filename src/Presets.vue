<script setup lang="ts">
import {onMounted,ref} from 'vue'
import {useStore} from 'vuex'
import {useI18n} from 'vue-i18n'
type Preset={id:number,name:string,axis:string,index:number}
const store=useStore(), {t}=useI18n()
const presets=ref<Preset[]>([]), name=ref(''), failed=ref(false), saving=ref(false)
async function read(){
 try{
  const response=await fetch('/api/presets')
  if(!response.ok) throw Error()
  presets.value=await response.json(); failed.value=false
 } catch {failed.value=true}
}
async function save(){
 if(saving.value || !name.value.trim()) return
 saving.value=true
 try{
  const response=await fetch('/api/presets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:name.value,axis:store.state.axis,index:store.state.slice+16})})
  if(!response.ok) throw Error()
  const preset=await response.json();presets.value.push(preset);name.value='';failed.value=false
 }catch{failed.value=true}finally{saving.value=false}
}
function apply(p:Preset){store.commit('axis',p.axis);store.commit('slice',p.index-16)}
onMounted(read)
</script>
<template><section><hr><h3>{{t('saved')}}</h3><v-text-field v-model="name" :label="t('preset')" maxlength="80" density="compact" hide-details/><v-btn :disabled="saving||!name.trim()" @click="save">{{t('save')}}</v-btn>
<ul><li v-for="p in presets" :key="p.id"><button @click="apply(p)">{{p.name}}</button></li></ul>
<p v-if="failed" role="alert">{{t('failed')}}</p></section></template>
<style scoped>hr{margin:20px 0;border-color:#35475c}h3,.v-btn{margin:10px 0}ul{list-style:none;max-height:9rem;overflow:auto}li button{color:#7cdccd;text-decoration:underline}</style>