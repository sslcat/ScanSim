"use client";
import {useRef,useEffect,useState} from "react";
import * as T from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {type Label, type Scene,letters} from "../lib/program.ts";
import {points} from "../lib/samples.ts";

type Props={scene:Scene;active:Label;onPick:(id:Label)=>void};
export const colors={A:"#148579",B:"#ce6c38",C:"#6161b7"};

function create(canvas:HTMLCanvasElement,pins:HTMLDivElement,props:Props) {
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true});
  if(!gl)return;
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  const world=new T.Scene();
  const camera=new T.OrthographicCamera(-8,8,5,-5,.1,100);
  const controls=new OrbitControls(camera,canvas);
  controls.target.set(6,1.3,3);camera.position.set(10.4,12,18);
  controls.enablePan=false;controls.minZoom=.72;controls.maxZoom=1.9;
  controls.minPolarAngle=.12;controls.maxPolarAngle=1.51;
  controls.update();controls.saveState();
  const sun=new T.DirectionalLight(0xffffff,2.25);
  sun.position.set(1,6,4);
  world.add(sun,new T.HemisphereLight(0xf8fdff,0xdce5ef,1.85));
  const floor=new T.Mesh(new T.BoxGeometry(12.25,.13,6.25),
    new T.MeshStandardMaterial({color:0xe6eef1,roughness:1}));
  floor.position.set(6,-.08,3);
  world.add(floor);
  const grid:number[]=[];
  for(let x=0;x<=12;x++)grid.push(x,0,0,x,0,6);
  for(let z=0;z<=6;z++)grid.push(0,0,z,12,0,z);
  const gridGeo=new T.BufferGeometry();
  gridGeo.setAttribute("position",new T.Float32BufferAttribute(grid,3));
  world.add(new T.LineSegments(gridGeo,new T.LineBasicMaterial({color:0xb8cbd0})));

  const plane=new T.Mesh(new T.BoxGeometry(12.26,.012,6.26),
    new T.MeshBasicMaterial({color:0x35c6c4,transparent:true,opacity:.22,depthWrite:false}));
  const border=new T.LineSegments(new T.EdgesGeometry(plane.geometry),
    new T.LineBasicMaterial({color:0x008789}));
  plane.add(border);world.add(plane);
  const walls=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({
    color:0x496683,size:.035,sizeAttenuation:true,transparent:true,opacity:.56}));
  // Orthographic point size is in pixels.
  walls.material.size=1.65;world.add(walls);
  const cube=new T.BoxGeometry(1,1,1);
  const blocks=letters.map(id=>{
    const mesh=new T.Mesh(cube,new T.MeshStandardMaterial({color:colors[id],roughness:.72}));
    mesh.userData.id=id;
    const edge=new T.LineSegments(new T.EdgesGeometry(cube),
      new T.LineBasicMaterial({color:0x1c3d50}));
    mesh.add(edge);world.add(mesh);
    const band=new T.Mesh(cube,new T.MeshBasicMaterial({color:0xfff7ba}));
    world.add(band);
    return {id,mesh,edge,band};
  });
  let current=props;
  const projection=new T.Vector3();
  function draw(){
    renderer.render(world,camera);
    const {clientWidth:w,clientHeight:h}=canvas;
    for(const {mesh,id} of blocks){
      const tag=pins.querySelector<HTMLElement>('[data-label="'+id+'"]')!;
      projection.copy(mesh.position);
      projection.y+=mesh.scale.y/2+.37;
      projection.project(camera);
      tag.style.left=(projection.x+1)*w/2+"px";
      tag.style.top=(1-projection.y)*h/2+"px";
    }
  }
  let lastKey="";
  function display(next:Props){
    current=next;
    const {scene,active}=next;
    plane.position.set(6,scene.height/100,3);
    const key=scene.bays+"-"+scene.height;
    if(lastKey!==key){
      walls.geometry.dispose();
      walls.geometry=new T.BufferGeometry();
      walls.geometry.setAttribute("position",new T.BufferAttribute(points(scene.bays,scene.height),3));
      lastKey=key;
    }
    for(const {mesh,id,edge,band} of blocks){
      const b=scene.blocks.find(x=>x.id===id)!;
      mesh.position.set(b.x/100,(b.high+b.low)/200,b.z/100);
      mesh.scale.set(2,(b.high-b.low)/100,2);
      edge.material.color.set(id===active?0x132b40:colors[id]);
      mesh.material.emissive.set(id===active?0x081814:0x000000);
      band.scale.set(2.03,.046,2.03);
      band.position.set(b.x/100,scene.height/100,b.z/100);
      band.visible=scene.height>=b.low&&scene.height<b.high;
    }
    draw();
  }
  function resize(){
    const {clientWidth:w,clientHeight:h}=canvas;
    if(!w||!h)return;
    const extent=Math.max(14.8*h/w,9.5)/2;
    camera.top=extent;camera.bottom=-extent;
    camera.left=-extent*w/h;camera.right=extent*w/h;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);draw();
  }
  const observer=new ResizeObserver(resize);
  const ray=new T.Raycaster(),ndc=new T.Vector2(),start=new T.Vector2(-99,-99);
  function down(e:PointerEvent){start.set(e.clientX,e.clientY)}
  function click(e:MouseEvent){
    if(Math.hypot(start.x-e.clientX,start.y-e.clientY)>5)return;
    const r=canvas.getBoundingClientRect();
    ndc.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
    ray.setFromCamera(ndc,camera);
    const item=ray.intersectObjects(blocks.map(b=>b.mesh),false)[0];
    if(item)current.onPick(item.object.userData.id as Label);
  }
  display(props);resize();
  observer.observe(canvas);controls.addEventListener("change",draw);
  canvas.addEventListener("pointerdown",down);canvas.addEventListener("click",click);
  return {
    display,reset:()=>{controls.reset();draw()},
    close:()=>{
      observer.disconnect();controls.removeEventListener("change",draw);controls.dispose();
      canvas.removeEventListener("pointerdown",down);canvas.removeEventListener("click",click);
      const resources=new Set<T.BufferGeometry|T.Material>();
      world.traverse(o=>{
        if(o instanceof T.Mesh||o instanceof T.LineSegments||o instanceof T.Points){
          resources.add(o.geometry);
          if(Array.isArray(o.material))o.material.forEach(m=>resources.add(m));
          else resources.add(o.material);
        }
      });
      resources.forEach(r=>r.dispose());
      renderer.dispose();
    }
  };
}

export function World(props:Props){
  const canvas=useRef<HTMLCanvasElement>(null),pins=useRef<HTMLDivElement>(null);
  const engine=useRef<ReturnType<typeof create>>(undefined);
  const [flat,setFlat]=useState(false);
  const {scene:s,active,onPick}=props;
  useEffect(()=>{
    const element=canvas.current!;
    function lost(e:Event){e.preventDefault();setFlat(true)}
    element.addEventListener("webglcontextlost",lost);
    try{engine.current=create(element,pins.current!,props);if(!engine.current)setFlat(true)}
    catch{setFlat(true)}
    return ()=>{element.removeEventListener("webglcontextlost",lost);engine.current?.close();engine.current=undefined};
  },[]);
  useEffect(()=>{if(!flat)engine.current?.display(props)},[props,flat]);
  return <div className="world">
    <canvas ref={canvas} hidden={flat} aria-label="Rotate model or select a block. Equivalent letter controls follow."/>
    <div className="pins" ref={pins} hidden={flat}>
      {letters.map(id=><button data-label={id} key={id} aria-pressed={active===id}
        aria-label={"Pick "+id} onClick={()=>onPick(id)}>{id}</button>)}
    </div>
    {flat&&<div className="flat">
      <svg viewBox="0 0 1300 480" role="img" aria-label="Front elevation in centimetres">
        {s.blocks.map(b=><g key={b.id} onClick={()=>onPick(b.id)}>
          <rect x={b.x-50} y={380-b.high} width={200} height={b.high-b.low}
            fill={colors[b.id]} stroke={active===b.id?"#132b40":"none"} strokeWidth="7"/>
          <text x={b.x+50} y={360-b.high} textAnchor="middle" fontSize="40">{b.id}</text>
        </g>)}
        <path d={"M 20 "+(380-s.height)+" h 1260"} stroke="#0d393c" strokeWidth="6" strokeDasharray="14 10"/>
        <path d="M 20 380 h 1260" stroke="#76929c" strokeWidth="4"/>
      </svg>
    </div>}
    <span className="projection">{flat?"2D elevation · WebGL unavailable":"3D model · Drag to rotate"}</span>
    {!flat&&<button className="resetCam" onClick={()=>engine.current?.reset()}>Reset view</button>}
  </div>;
}
