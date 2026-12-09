import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {sampleLayout,clipAtHeight} from './geometry'
const canvas=document.querySelector('canvas')!
const rooms=document.querySelector<HTMLInputElement>('#rooms')!
const height=document.querySelector<HTMLInputElement>('#height')!
const renderer=new T.WebGLRenderer({canvas,antialias:true})
renderer.setClearColor(0x111d2c)
const scene=new T.Scene(), camera=new T.PerspectiveCamera(42,1,0.1,100)
camera.position.set(16,12,17)
const controls=new OrbitControls(camera,canvas)
controls.target.set(6,1.5,3);controls.update()
const geometry=new T.BufferGeometry()
const cloud=new T.Points(geometry,new T.PointsMaterial({color:0x6ae3de,size:0.095}))
scene.add(cloud)
let source=sampleLayout(rooms.valueAsNumber)
function redraw(){
 const points=clipAtHeight(source,height.valueAsNumber)
 geometry.dispose()
 geometry.setAttribute('position', new T.BufferAttribute(points,3))
 geometry.computeBoundingSphere()
 document.querySelector('#count')!.textContent=points.length/3+' visible points'
 document.querySelector('#pick')!.textContent=''
 renderer.render(scene,camera)
}
rooms.addEventListener('input',()=>{if(rooms.validity.valid && Number.isInteger(rooms.valueAsNumber)){source=sampleLayout(rooms.valueAsNumber);redraw()}})
height.addEventListener('input',redraw)
controls.addEventListener('change',()=>renderer.render(scene,camera))
new ResizeObserver(()=>{const {width,height}=canvas.getBoundingClientRect();if(!height)return;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();renderer.render(scene,camera)}).observe(canvas)
const ray=new T.Raycaster();ray.params.Points.threshold=0.16
let start=new T.Vector2()
canvas.addEventListener('pointerdown',e=>start.set(e.clientX,e.clientY))
canvas.addEventListener('click',e=>{
 if(start.distanceTo(new T.Vector2(e.clientX,e.clientY))>4)return
 const r=canvas.getBoundingClientRect()
 ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera)
 const hit=ray.intersectObject(cloud)[0]
 const position=geometry.getAttribute('position')
 document.querySelector('#pick')!.textContent=hit?.index===undefined?'No point selected':[position.getX(hit.index),position.getY(hit.index),position.getZ(hit.index)].map(n=>n.toFixed(2)).join(', ')+' m'
})
redraw()