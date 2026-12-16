// Split a rectangular floor into bays with equal width, then sample its walls.
export function sampleLayout(bays: number, spacing = 0.25): Float32Array {
  if (!Number.isInteger(bays) || bays < 1 || bays > 8 || !Number.isFinite(spacing) || spacing < 0.1 || spacing > 1) {
    throw new RangeError('Choose 1–8 bays and a spacing between 0.1 and 1 metre.')
  }
  const points: number[] = []
  const seen = new Set<string>()
  function wall(x0:number,z0:number,x1:number,z1:number) {
    const segments = Math.ceil(Math.hypot(x1-x0,z1-z0) / spacing)
    const levels = Math.ceil(3 / spacing)
    for(let i=0;i<=segments;i++) {
      const x=x0+(x1-x0)*i/segments, z=z0+(z1-z0)*i/segments
      for(let j=0;j<=levels;j++) {
        const y=3*j/levels, key=[x,y,z].map(n=>n.toFixed(5)).join(',')
        if(!seen.has(key)){seen.add(key);points.push(x,y,z)}
      }
    }
  }
  for(let n=0;n<=bays;n++){const x=12*n/bays;wall(x,0,x,6)}
  wall(0,0,12,0);wall(0,6,12,6)
  return Float32Array.from(points)
}
export function clipAtHeight(points:Float32Array,height:number):Float32Array {
  if(points.length%3!==0 || !Number.isFinite(height)) {
    throw new RangeError("Expected complete XYZ points and a finite clipping height.")
  }
  const visible:number[]=[]
  for(let i=0;i<points.length;i+=3) {
    if(points[i+1]! <= height) visible.push(points[i]!,points[i+1]!,points[i+2]!)
  }
  return Float32Array.from(visible)
}
