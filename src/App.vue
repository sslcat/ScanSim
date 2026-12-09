<script setup lang="ts">
import {computed,onMounted,onUnmounted,ref,watch} from 'vue'
import {useStore} from 'vuex'
import {useI18n} from 'vue-i18n'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import SliceOffset from './SliceOffset.vue'
import Presets from './Presets.vue'
const {t,locale} = useI18n()
watch(locale,value=>{document.documentElement.lang=value},{immediate:true})
const store = useStore()
const viewport = ref<HTMLDivElement>()
const axis = computed({get:()=>store.state.axis,set:v=>store.commit('axis',v)})
const slice = computed({get:()=>store.state.slice,set:v=>store.commit('slice',Number(v))})
const offline = ref(false)
const scanner = new T.Group()
const plane = new T.Mesh(new T.PlaneGeometry(33/16,33/16),new T.MeshBasicMaterial({
  color:0x40e2c8, transparent:true, opacity:0.52, side:T.DoubleSide, depthWrite:false
}))
scanner.add(plane)
function reposition(){
 plane.position.set(0,0,0); plane.rotation.set(0,0,0)
 const offset = slice.value/16
 if(axis.value==='sagittal'){plane.position.x=offset;plane.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0,1,0),new T.Vector3(0,0,1),new T.Vector3(1,0,0)))}
 else if(axis.value==='coronal'){plane.position.y=offset;plane.rotation.x=Math.PI/2}
 else plane.position.z=offset
}
let sliceRequest: AbortController | undefined
const status=ref('')
async function loadSlice(){
 sliceRequest?.abort()
 const request=new AbortController()
 sliceRequest=request
 try {
  const response=await fetch('/api/slices/'+axis.value+'/'+(slice.value+16),{signal:request.signal})
  if(!response.ok) throw Error('Slice unavailable')
  const data=await response.json()
  if(request.signal.aborted)return
  const pixels=new Uint8Array(data.width*data.height*4)
  data.pixels.flat().forEach((value:number,i:number)=>{
   pixels.set([value,value,value,255],i*4)
  })
  const texture=new T.DataTexture(pixels,data.width,data.height)
  texture.needsUpdate=true
  plane.material.map?.dispose()
  plane.material.map=texture
  plane.material.color.setHex(0xffffff)
  plane.material.needsUpdate=true
  status.value='ready'
 } catch {
  if(request.signal.aborted)return
  plane.material.map?.dispose()
  plane.material.map=null
  plane.material.color.setHex(0x40e2c8)
  plane.material.needsUpdate=true
  status.value='missing'
 }
}
watch([axis,slice],()=>{reposition();void loadSlice()})
let cleanup = ()=>{}
onMounted(()=>{
 const host=viewport.value!
 let renderer:T.WebGLRenderer
 try {renderer=new T.WebGLRenderer({antialias:true})} catch {offline.value=true;return}
 const scene=new T.Scene()
 scene.background=new T.Color(0x101b30)
 scene.add(scanner)
 scanner.rotation.y=Math.PI/10
 const ring=new T.Mesh(new T.TorusGeometry(1.48,0.18,18,64),new T.MeshNormalMaterial())
 const table=new T.Mesh(new T.BoxGeometry(1.15,0.18,5),new T.MeshBasicMaterial({color:0x647e9e}))
 table.position.y=-0.95
 const phantom=new T.Mesh(new T.SphereGeometry(0.75,32,16),new T.MeshBasicMaterial({wireframe:true,color:0xbbcbea}))
 phantom.scale.z=1.65
 scanner.add(ring,table,phantom)
 const camera=new T.PerspectiveCamera(45,1,0.1,100)
 camera.position.set(5,3,6)
 host.appendChild(renderer.domElement)
 const controls=new OrbitControls(camera,renderer.domElement)
 const resize=()=>{renderer.setSize(host.clientWidth,host.clientHeight);camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix()}
 const observer=new ResizeObserver(resize)
 observer.observe(host);resize();reposition();void loadSlice()
 renderer.setAnimationLoop(()=>{controls.update();renderer.render(scene,camera)})
 cleanup=()=>{sliceRequest?.abort();plane.material.map?.dispose();observer.disconnect();controls.dispose();renderer.setAnimationLoop(null)
 scene.traverse(object=>{if(object instanceof T.Mesh){object.geometry.dispose();object.material.dispose()}})
 renderer.dispose()}
})
onUnmounted(()=>cleanup())
</script>
<template>
<v-app theme="dark"><v-main><v-container>
<header><div><h1>ScanSim</h1><p>{{t('caption')}}</p></div><v-btn @click="locale=locale==='en'?'es':'en'">{{locale==='en'?'Español':'English'}}</v-btn></header>
<div class="layout"><div ref="viewport" class="viewport" :aria-label="t('view')"><p v-if="offline">{{t('offline')}}</p></div>
<v-card class="pa-5"><v-select v-model="axis" :label="t('axis')" :items="['axial','coronal','sagittal'].map(value=>({title:t(value),value}))"/><SliceOffset v-model="slice" :label="t('position')"/><p>{{t('orbit')}}</p><p v-if="status" role="status" :data-axis="axis" :data-index="slice+16">{{t(status)}}</p><Presets/></v-card></div>
</v-container></v-main></v-app>
</template>
<style scoped>
header{display:flex;justify-content:space-between;align-items:center;padding:24px 0}
h1{font-size:2.5rem}.layout{display:grid;grid-template-columns:minmax(0,3fr) minmax(240px,1fr);gap:20px}
.viewport{height:480px;overflow:hidden;border-radius:12px;background:#101b30}
@media(max-width:700px){.layout{grid-template-columns:1fr}.viewport{height:360px}}
</style>
