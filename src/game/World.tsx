import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useGameStore, type Zone } from './store'

type Obstacle = { p: [number, number, number]; w: number }
type TowerData = Obstacle & { h: number; c: string; s: number }
type LookInput = React.MutableRefObject<{ x: number; y: number }>
type WorldProps = { input: React.MutableRefObject<{ x: number; y: number }>; look?: LookInput }
type PlayerProps = WorldProps & { obstacles: Obstacle[]; zone: Zone; look: LookInput }

function Tower({ position, height, width, color, seed = 0 }: { position: [number, number, number]; height: number; width: number; color: string; seed?: number }) {
  const windows = useMemo(() => Array.from({ length: Math.max(2, Math.floor(height / 0.8)) }, (_, i) => i), [height])
  return <group position={position}>
    <mesh position={[0, height / 2, 0]}><boxGeometry args={[width, height, width]} /><meshStandardMaterial color="#111d2d" metalness={0.48} roughness={0.42} /></mesh>
    <mesh position={[0, height / 2, width / 2 + .012]}><planeGeometry args={[width * .78, height * .9]} /><meshBasicMaterial color={color} transparent opacity={0.10} /></mesh>
    {windows.map((i) => <mesh key={i} position={[0, .45 + i * .8, width / 2 + .025]}><planeGeometry args={[width * .58, .025]} /><meshBasicMaterial color={i % 3 === seed % 3 ? '#61e7fa' : '#476780'} transparent opacity={i % 3 === seed % 3 ? .7 : .28} /></mesh>)}
    <mesh position={[0, height + .04, 0]}><boxGeometry args={[width * .25, .08, width * .25]} /><meshBasicMaterial color={color} /></mesh>
  </group>
}
function Beacon({ position, color = '#43d9eb' }: { position: [number, number, number]; color?: string }) {
  const ring = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => { if (ring.current) ring.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 2) * .09) })
  return <group position={position}>
    <mesh ref={ring} position={[0, .06, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[.35, .44, 32]} /><meshBasicMaterial color={color} transparent opacity={.9} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, .75, 0]}><cylinderGeometry args={[.008, .008, 1.35, 8]} /><meshBasicMaterial color={color} transparent opacity={.5} /></mesh>
    <mesh position={[0, 1.45, 0]}><octahedronGeometry args={[.16]} /><meshBasicMaterial color={color} wireframe /></mesh>
    <pointLight position={[0, .4, 0]} color={color} intensity={1.2} distance={3} />
  </group>
}
function HoloCore({ position }: { position: [number, number, number] }) {
  const rig = useRef<THREE.Group>(null)
  useFrame(({ clock }, delta) => { if (rig.current) { rig.current.rotation.y += delta * .28; rig.current.rotation.x = Math.sin(clock.elapsedTime * .45) * .08 } })
  return <group ref={rig} position={position}>
    <mesh><icosahedronGeometry args={[.34, 1]}/><meshBasicMaterial color="#6ceaf2" wireframe transparent opacity={.8}/></mesh>
    <mesh rotation={[Math.PI / 2, .2, 0]}><torusGeometry args={[.53, .018, 6, 48]}/><meshBasicMaterial color="#f2b865"/></mesh>
    <mesh rotation={[.2, 0, Math.PI / 2]}><torusGeometry args={[.68, .012, 6, 48]}/><meshBasicMaterial color="#60ddec" transparent opacity={.68}/></mesh>
    <mesh><sphereGeometry args={[.12, 12, 10]}/><meshBasicMaterial color="#f5d99c"/></mesh>
    <pointLight color="#42d9eb" intensity={1.7} distance={5}/>
  </group>
}
function Player({ input, obstacles, zone, look }: PlayerProps) {
  const group = useRef<THREE.Group>(null)
  const hero = useRef<THREE.Group>(null)
  const leftArm = useRef<THREE.Group>(null), rightArm = useRef<THREE.Group>(null)
  const leftLeg = useRef<THREE.Group>(null), rightLeg = useRef<THREE.Group>(null)
  const lastSave = useRef(0)
  const cameraMode = useGameStore((s) => s.camera)
  const currentZone = useGameStore((s) => s.zone), floor = useGameStore((s) => s.floor), initial = useGameStore((s) => s.position)
  const setPosition = useGameStore((s) => s.setPosition)
  const lastSavedPosition = useRef(initial)
  const lastLocation = useRef(`${currentZone}:${floor}`)
  useFrame((state, delta) => {
    const avatar = group.current
    if (!avatar) return
    const { x, y } = input.current
    const isMoving = Math.abs(x) + Math.abs(y) > .03
    const blocked = (px: number, pz: number) => {
      if (zone === 'headquarters' || zone === 'institute') return Math.abs(px) > 4.1 || Math.abs(pz) > 4.1
      if (Math.abs(px) > 8 || Math.abs(pz) > 8) return true
      return obstacles.some((building) => Math.abs(px - building.p[0]) < building.w / 2 + .28 && Math.abs(pz - building.p[2]) < building.w / 2 + .28)
    }
    if (isMoving) {
      const speed = 3.4
      const dx = x * speed * delta, dz = y * speed * delta
      const edge = zone === 'headquarters' || zone === 'institute' ? 3.85 : 7.75
      const nextX = THREE.MathUtils.clamp(avatar.position.x + dx, -edge, edge)
      const nextZ = THREE.MathUtils.clamp(avatar.position.z + dz, -edge, edge)
      if (!blocked(nextX, nextZ)) avatar.position.set(nextX, 0, nextZ)
      else {
        if (!blocked(nextX, avatar.position.z)) avatar.position.x = nextX
        if (!blocked(avatar.position.x, nextZ)) avatar.position.z = nextZ
      }
      avatar.rotation.y = THREE.MathUtils.damp(avatar.rotation.y, Math.atan2(x, y), 8, delta)
    }
    const elapsed = state.clock.elapsedTime
    if (hero.current) hero.current.position.y = isMoving ? Math.abs(Math.sin(elapsed * 9)) * .055 : Math.sin(elapsed * 1.7) * .018
    if (leftArm.current && rightArm.current && leftLeg.current && rightLeg.current) {
      const stride = isMoving ? Math.sin(elapsed * 9) * .34 : 0
      leftArm.current.rotation.x = -stride * .65; rightArm.current.rotation.x = stride * .65
      leftLeg.current.rotation.x = stride; rightLeg.current.rotation.x = -stride
    }
    const yaw = look.current.x
    const pitch = look.current.y
    const firstPerson = cameraMode === 'first'
    let distance = firstPerson ? .08 : 7.2
    if (!firstPerson) {
      for (let candidate = distance; candidate >= .75; candidate -= .25) {
        if (blocked(avatar.position.x + Math.sin(yaw) * candidate, avatar.position.z + Math.cos(yaw) * candidate)) {
          distance = Math.max(.55, candidate - .3)
          break
        }
      }
    }
    const target = new THREE.Vector3(avatar.position.x + Math.sin(yaw) * distance, firstPerson ? 1.65 - pitch * 2 : 3.7 - pitch * 2, avatar.position.z + Math.cos(yaw) * distance)
    const locationKey = `${currentZone}:${floor}`
    if (lastLocation.current !== locationKey) { state.camera.position.copy(target); lastLocation.current = locationKey }
    else state.camera.position.lerp(target, 1 - Math.exp(-5 * delta))
    const focusDistance = firstPerson ? 4 : .48
    state.camera.lookAt(new THREE.Vector3(avatar.position.x - Math.sin(yaw) * focusDistance, (firstPerson ? 1.64 : 1.3) - pitch * 2, avatar.position.z - Math.cos(yaw) * focusDistance))
    lastSave.current += delta
    if (lastSave.current > .35) {
      if (Math.hypot(avatar.position.x - lastSavedPosition.current.x, avatar.position.z - lastSavedPosition.current.z) > .08) {
        setPosition(avatar.position.x, avatar.position.z)
        lastSavedPosition.current = { x: avatar.position.x, z: avatar.position.z }
      }
      lastSave.current = 0
    }
  })
  useEffect(() => { if (group.current && Math.hypot(group.current.position.x - initial.x, group.current.position.z - initial.z) > .35) group.current.position.set(initial.x, 0, initial.z); lastSavedPosition.current = initial }, [currentZone, floor, initial])
  const steel = '#8e9ba7', graphite = '#26313e', armor = '#d85a46', gold = '#f0b75e', glow = '#65e8f1'
  return <group ref={group}>
    <group ref={hero} visible={cameraMode === 'third'}>
      {/* Original field exosuit: a readable human silhouette, layered plates, a powered chest core and lit helmet. */}
      <mesh position={[0, .98, 0]}><capsuleGeometry args={[.26, .62, 6, 12]} /><meshStandardMaterial color={graphite} metalness={.82} roughness={.27} /></mesh>
      <mesh position={[0, 1.24, .17]}><boxGeometry args={[.48, .53, .18]} /><meshStandardMaterial color={steel} metalness={.88} roughness={.2} /></mesh>
      <mesh position={[0, 1.31, .274]}><boxGeometry args={[.25, .3, .035]} /><meshStandardMaterial color={armor} metalness={.63} roughness={.24} /></mesh>
      <mesh position={[0, 1.33, .31]} rotation={[0, 0, 0]}><torusGeometry args={[.125, .025, 8, 24]} /><meshBasicMaterial color={gold} /></mesh>
      <mesh position={[0, 1.33, .32]}><sphereGeometry args={[.073, 16, 12]} /><meshBasicMaterial color={glow} /></mesh>
      <pointLight position={[0, 1.3, .48]} color={glow} intensity={.8} distance={1.4} />
      <group position={[0, 1.73, 0]}>
        <mesh><sphereGeometry args={[.225, 20, 16]} /><meshStandardMaterial color={steel} metalness={.9} roughness={.2} /></mesh>
        <mesh position={[0, -.025, .19]} scale={[1.42, .56, .18]}><sphereGeometry args={[.15, 16, 12]} /><meshBasicMaterial color={glow} /></mesh>
        <mesh position={[0, -.12, .105]}><boxGeometry args={[.27, .035, .17]} /><meshStandardMaterial color={armor} metalness={.7} roughness={.25} /></mesh>
      </group>
      {[-1, 1].map(side => <group key={side} position={[side * .35, 1.48, 0]}>
        <mesh rotation={[0, 0, side * -.14]}><icosahedronGeometry args={[.255, 1]} /><meshStandardMaterial color={armor} metalness={.68} roughness={.25} /></mesh>
        <mesh position={[side * .035, -.12, .12]}><boxGeometry args={[.1, .08, .06]} /><meshBasicMaterial color={gold} /></mesh>
      </group>)}
      <group ref={leftArm} position={[-.43, 1.12, 0]}>
        <mesh position={[0, -.16, 0]} rotation={[0, 0, -.08]}><capsuleGeometry args={[.105, .42, 4, 8]} /><meshStandardMaterial color={graphite} metalness={.7} roughness={.3} /></mesh>
        <mesh position={[-.03, -.28, .065]}><boxGeometry args={[.2, .18, .19]} /><meshStandardMaterial color={steel} metalness={.82} roughness={.24} /></mesh>
        <mesh position={[0, -.43, .02]}><sphereGeometry args={[.1, 12, 10]} /><meshStandardMaterial color={armor} metalness={.65} roughness={.25} /></mesh>
        <mesh position={[0, -.25, .135]}><boxGeometry args={[.13, .035, .025]} /><meshBasicMaterial color={glow} /></mesh>
      </group>
      <group ref={rightArm} position={[.43, 1.12, 0]}>
        <mesh position={[0, -.16, 0]} rotation={[0, 0, .08]}><capsuleGeometry args={[.105, .42, 4, 8]} /><meshStandardMaterial color={graphite} metalness={.7} roughness={.3} /></mesh>
        <mesh position={[.03, -.28, .065]}><boxGeometry args={[.2, .18, .19]} /><meshStandardMaterial color={steel} metalness={.82} roughness={.24} /></mesh>
        <mesh position={[0, -.43, .02]}><sphereGeometry args={[.1, 12, 10]} /><meshStandardMaterial color={armor} metalness={.65} roughness={.25} /></mesh>
        <mesh position={[0, -.25, .135]}><boxGeometry args={[.13, .035, .025]} /><meshBasicMaterial color={gold} /></mesh>
      </group>
      <group ref={leftLeg} position={[-.16, .56, 0]}>
        <mesh position={[0, -.16, 0]}><capsuleGeometry args={[.12, .37, 4, 8]} /><meshStandardMaterial color={graphite} metalness={.75} roughness={.3} /></mesh>
        <mesh position={[0, -.42, .065]}><boxGeometry args={[.24, .15, .38]} /><meshStandardMaterial color={steel} metalness={.72} roughness={.29} /></mesh>
        <mesh position={[0, -.27, .12]}><boxGeometry args={[.19, .035, .035]} /><meshBasicMaterial color={armor} /></mesh>
      </group>
      <group ref={rightLeg} position={[.16, .56, 0]}>
        <mesh position={[0, -.16, 0]}><capsuleGeometry args={[.12, .37, 4, 8]} /><meshStandardMaterial color={graphite} metalness={.75} roughness={.3} /></mesh>
        <mesh position={[0, -.42, .065]}><boxGeometry args={[.24, .15, .38]} /><meshStandardMaterial color={steel} metalness={.72} roughness={.29} /></mesh>
        <mesh position={[0, -.27, .12]}><boxGeometry args={[.19, .035, .035]} /><meshBasicMaterial color={armor} /></mesh>
      </group>
      <group position={[0, 1.17, -.22]}>
        <mesh><boxGeometry args={[.52, .5, .12]} /><meshStandardMaterial color="#202b37" metalness={.8} roughness={.3} /></mesh>
        <mesh position={[0, .11, -.075]}><boxGeometry args={[.34, .07, .035]} /><meshBasicMaterial color={glow} /></mesh>
        <mesh position={[-.17, -.12, -.08]}><sphereGeometry args={[.075, 12, 8]} /><meshBasicMaterial color={armor} /></mesh>
        <mesh position={[.17, -.12, -.08]}><sphereGeometry args={[.075, 12, 8]} /><meshBasicMaterial color={gold} /></mesh>
        <pointLight position={[0, -.05, -.3]} color="#ef704a" intensity={.55} distance={1.5} />
      </group>
    </group>
    <group visible={cameraMode === 'first'}>
      {[-1, 1].map(side => <group key={side} position={[side * .3, .93, -.28]} rotation={[0, 0, side * .18]}>
        <mesh position={[0, -.08, -.14]} rotation={[.32, 0, side * -.12]}><capsuleGeometry args={[.115, .42, 4, 8]}/><meshStandardMaterial color="#a6b2bd" metalness={.86} roughness={.2}/></mesh>
        <mesh position={[side * .03, -.22, -.34]}><boxGeometry args={[.21, .18, .24]}/><meshStandardMaterial color="#d85a46" metalness={.68} roughness={.24}/></mesh>
        <mesh position={[side * .03, -.2, -.47]}><sphereGeometry args={[.09, 12, 10]}/><meshBasicMaterial color="#65e8f1"/></mesh>
        <pointLight position={[side * .03, -.2, -.52]} color="#65e8f1" intensity={.25} distance={.75}/>
      </group>)}
    </group>
  </group>
}

function Interior({ zone, floor }: { zone: Zone; floor: number }) {
  const placedFurniture = useGameStore(s => s.furnitureItems).filter(item => item.floor === floor)
  const tint = zone === 'institute' ? '#51a8b9' : floor === 2 ? '#5cdec9' : floor === 4 ? '#eccb8d' : '#61dce9'
  return <group>
    <mesh position={[0, -.12, 0]}><boxGeometry args={[9, .25, 9]} /><meshStandardMaterial color={zone === 'institute' ? '#162b36' : '#152431'} metalness={.3} roughness={.57} /></mesh>
    <mesh position={[0, 2.8, -4.45]}><boxGeometry args={[9, 5.8, .16]} /><meshStandardMaterial color="#122330" metalness={.38} roughness={.45} /></mesh>
    <mesh position={[-4.4, 2.7, 0]}><boxGeometry args={[.16, 5.5, 9]} /><meshStandardMaterial color="#192d39" metalness={.32} /></mesh>
    <mesh position={[4.4, 2.7, 0]}><boxGeometry args={[.16, 5.5, 9]} /><meshStandardMaterial color="#192d39" metalness={.32} /></mesh>
    <mesh position={[0, 5.6, 0]}><boxGeometry args={[8.8, .12, 8.8]} /><meshStandardMaterial color="#172c38" /></mesh>
    <mesh position={[0, 3, -4.34]}><planeGeometry args={[6.8, 3.8]} /><meshBasicMaterial color="#173543" /></mesh>
    {[-2.3, 0, 2.3].map((x) => <group key={x} position={[x, 2.7, -4.22]}>
      <mesh><planeGeometry args={[1.95, 3.5]} /><meshBasicMaterial color={x === 0 ? '#29616d' : '#15323e'} transparent opacity={.83} /></mesh>
      <mesh position={[0, 0, .03]}><boxGeometry args={[.025, 3.75, .04]} /><meshBasicMaterial color={tint} transparent opacity={.5} /></mesh>
      <mesh position={[0, 0, .04]}><planeGeometry args={[1.7, .016]} /><meshBasicMaterial color={tint} transparent opacity={.5} /></mesh>
    </group>)}
    <mesh position={[0, 5.2, 0]}><boxGeometry args={[8.5, .025, 8.5]} /><meshBasicMaterial color="#31505b" /></mesh>
    <mesh position={[0, 5.2, 0]}><pointLight color={tint} intensity={zone === 'institute' ? 1.4 : 1.1} distance={14} /></mesh>
    <mesh position={[0, 4.9, -2.7]}><boxGeometry args={[3.2, .025, .025]} /><meshBasicMaterial color={tint} /></mesh>
    <mesh position={[0, .02, 0]}><gridHelper args={[8.8, 22, '#31505c', '#1c3542']} /></mesh>
    <group position={[0, 0, -1.65]}>
      <mesh position={[0, .7, 0]}><boxGeometry args={[zone === 'institute' ? 2.2 : 1.8, 1.2, .65]} /><meshStandardMaterial color={zone === 'institute' ? '#27414a' : '#253b48'} metalness={.66} roughness={.3} /></mesh>
      <mesh position={[0, 1.42, -.06]}><boxGeometry args={[1.66, .32, .08]} /><meshBasicMaterial color={zone === 'institute' ? '#65cce0' : tint} transparent opacity={.8} /></mesh>
      <mesh position={[0, 1.53, -.1]}><planeGeometry args={[1.2, .17]} /><meshBasicMaterial color="#dcf9fa" transparent opacity={.75} /></mesh>
      <mesh position={[0, .08, .4]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[.55, .7, 32]} /><meshBasicMaterial color={tint} transparent opacity={.7} side={THREE.DoubleSide} /></mesh>
      <pointLight position={[0, 1.8, .4]} color={tint} intensity={1.3} distance={4} />
    </group>
    {zone === 'headquarters' && floor === 3 && <group position={[-2.4, 1.3, -3.7]}><mesh><boxGeometry args={[1.7, 2.2, .12]} /><meshStandardMaterial color="#28414b" /></mesh>{[-.55, 0, .55].map(x => <mesh key={x} position={[x, .1, .08]}><planeGeometry args={[.38, 1.1]} /><meshBasicMaterial color="#57c9d6" transparent opacity={.55} /></mesh>)}</group>}
    {zone === 'headquarters' && floor === 2 && <group position={[-2.2, .55, -2.7]}><mesh><boxGeometry args={[1.3, .8, .7]} /><meshStandardMaterial color="#25414a" metalness={.45} /></mesh><mesh position={[0, .44, -.1]}><boxGeometry args={[1.12, .035, .5]} /><meshBasicMaterial color="#66dcca" /></mesh></group>}
    {zone === 'headquarters' && floor === 1 && <group position={[-2, 0, -2.5]}><mesh position={[0, .9, 0]}><cylinderGeometry args={[.45, .65, 1.8, 8]} /><meshStandardMaterial color="#223b4a" metalness={.75} /></mesh><mesh position={[0, 1.95, 0]}><octahedronGeometry args={[.52]} /><meshBasicMaterial color="#49d4e5" wireframe /></mesh><pointLight position={[0, 1.8, 0]} color="#38d9eb" intensity={1.4} distance={3}/></group>}
    {zone === 'headquarters' && floor === 3 && <group position={[2.1, .4, -2.8]}><mesh><boxGeometry args={[1.35, .8, .5]} /><meshStandardMaterial color="#253842" /></mesh><mesh position={[0, .5, -.12]}><boxGeometry args={[1.1, .035, .25]} /><meshBasicMaterial color="#b3dbdc" /></mesh></group>}
    {zone === 'headquarters' && floor === 4 && <group position={[-2.5, 0, -2.6]}><mesh position={[0, 1.35, 0]}><cylinderGeometry args={[.12, .18, 2.7, 12]} /><meshStandardMaterial color="#344d58" metalness={.7} /></mesh><mesh position={[0, 2.8, 0]}><torusGeometry args={[.75, .045, 8, 36]} /><meshBasicMaterial color="#e5cc91" /></mesh><mesh position={[0, 2.8, 0]}><sphereGeometry args={[.14, 16, 12]} /><meshBasicMaterial color="#e5cc91" /></mesh><pointLight position={[0, 2.7, 0]} color="#e8c983" intensity={2} distance={5}/></group>}
    {zone === 'institute' && <group position={[2.3, 1.1, -3.6]}><mesh><boxGeometry args={[1.45, 2, .12]} /><meshStandardMaterial color="#31444b" /></mesh>{[-.4, 0, .4].map(x => <mesh key={x} position={[x, 0, .08]}><planeGeometry args={[.24, 1.25]} /><meshBasicMaterial color="#9baf9e" transparent opacity={.6} /></mesh>)}</group>}
    {zone === 'institute' && <group>
      <group position={[0, 3.35, -4.25]}><mesh><boxGeometry args={[5.8, 2.35, .14]}/><meshStandardMaterial color="#101e29" metalness={.72} roughness={.24}/></mesh><mesh position={[0, 0, .085]}><planeGeometry args={[5.48, 2.05]}/><meshBasicMaterial color="#082d3b"/></mesh><mesh position={[0, .67, .1]}><planeGeometry args={[4.8, .025]}/><meshBasicMaterial color="#e4a75c"/></mesh>{[-1.8,-.9,0,.9,1.8].map((x,i)=><mesh key={x} position={[x, -.08 + (i%2)*.12, .11]}><planeGeometry args={[.42, .85 + (i%3)*.22]}/><meshBasicMaterial color={i===2?'#67e5e8':'#398b9a'} transparent opacity={.58}/></mesh>)}{[-2.2,2.2].map(x=><mesh key={x} position={[x, -.72, .12]}><planeGeometry args={[.85,.035]}/><meshBasicMaterial color="#7de4df" transparent opacity={.8}/></mesh>)}</group>
      <group position={[-3.55, 1.25, -2.4]}>{[0, .62, 1.24, 1.86].map(y=><mesh key={y} position={[0,y,0]}><boxGeometry args={[.55,.08,.75]}/><meshStandardMaterial color="#47616a"/></mesh>)}<mesh position={[0,.85,.05]}><boxGeometry args={[.62,1.85,.8]}/><meshBasicMaterial color="#e14f3c" transparent opacity={.16}/></mesh></group>
      <mesh position={[3.82, 2.4, -2.7]}><cylinderGeometry args={[.16,.16,4.2,12]}/><meshStandardMaterial color="#45545a" metalness={.78}/></mesh><mesh position={[3.81, 4.2, -2.7]}><sphereGeometry args={[.32,16,12]}/><meshBasicMaterial color="#f0b75e"/></mesh><pointLight position={[3.8,4.2,-2.7]} color="#ec9b58" intensity={.7} distance={3}/>
      <HoloCore position={[0, 1.84, -1.65]}/>
    </group>}
    <Beacon position={[0, 0, -1.65]} color={tint} />
    <mesh position={[0, .02, 3.2]}><boxGeometry args={[2.3, .03, .7]} /><meshStandardMaterial color="#243943" /></mesh>
    <group position={[0, 0, 3.15]}><mesh position={[0, 1.15, 0]}><cylinderGeometry args={[.12, .12, 2.3, 12]} /><meshStandardMaterial color="#516b73" metalness={.7}/></mesh><mesh position={[0, 2.2, 0]}><torusGeometry args={[.43, .04, 8, 24]}/><meshBasicMaterial color="#62dce4"/></mesh><pointLight position={[0, 1, 0]} color="#60dce7" intensity={.6} distance={3}/></group>
    <mesh position={[0, .35, -4.2]}><planeGeometry args={[6.6, 3.9]} /><meshBasicMaterial color="#87dddf" transparent opacity={.09} /></mesh>
    <mesh position={[0, 5.15, -4.18]}><planeGeometry args={[3.6, .22]} /><meshBasicMaterial color={tint} transparent opacity={.75} /></mesh>
    <mesh position={[-3.7, 4.4, -4.18]}><planeGeometry args={[.9, .13]} /><meshBasicMaterial color="#7fb8bd" transparent opacity={.7}/></mesh>
    <mesh position={[3.7, 4.4, -4.18]}><planeGeometry args={[.9, .13]} /><meshBasicMaterial color="#7fb8bd" transparent opacity={.7}/></mesh>
    {floor === 4 && zone === 'headquarters' && <><mesh position={[-4.22, .8, 0]}><boxGeometry args={[.18, 1.6, 8.4]}/><meshStandardMaterial color="#253c46"/></mesh><mesh position={[4.22, .8, 0]}><boxGeometry args={[.18, 1.6, 8.4]}/><meshStandardMaterial color="#253c46"/></mesh></>}
    <mesh position={[0, .035, 0]}><ringGeometry args={[.61, .68, 32]}/><meshBasicMaterial color={tint} transparent opacity={.4} side={THREE.DoubleSide}/></mesh>
    <mesh position={[0, 4.5, -4.12]}><planeGeometry args={[4.5, .3]}/><meshBasicMaterial color="#d6eced" transparent opacity={.7}/></mesh>
    <mesh position={[0, .03, 0]}><cylinderGeometry args={[.1, .1, .03, 12]}/><meshBasicMaterial color={tint}/></mesh>
    <mesh position={[0, 5.3, 0]}><sphereGeometry args={[.05, 8, 8]}/><meshBasicMaterial color="#edfafa"/></mesh>
    <mesh position={[0, .1, 2.6]}><boxGeometry args={[.04, .2, .04]}/><meshBasicMaterial color={tint}/></mesh>
    <mesh position={[0, .1, -3.7]}><boxGeometry args={[.04, .2, .04]}/><meshBasicMaterial color={tint}/></mesh>
    <mesh position={[0, .015, 0]}><boxGeometry args={[.06, .025, 2.6]}/><meshBasicMaterial color={tint} transparent opacity={.35}/></mesh>
    <mesh position={[0, 2.9, 0]}><pointLight color={tint} intensity={.5} distance={6}/></mesh>
    <mesh position={[0, 5.05, 0]}><boxGeometry args={[6.8, .018, .018]}/><meshBasicMaterial color={tint} transparent opacity={.75}/></mesh>
    <mesh position={[-4.25, 2.2, -4.25]}><boxGeometry args={[.15, 4.4, .15]}/><meshStandardMaterial color="#54707b"/></mesh>
    <mesh position={[4.25, 2.2, -4.25]}><boxGeometry args={[.15, 4.4, .15]}/><meshStandardMaterial color="#54707b"/></mesh>
    <mesh position={[-4.25, 2.2, 4.25]}><boxGeometry args={[.15, 4.4, .15]}/><meshStandardMaterial color="#54707b"/></mesh>
    <mesh position={[4.25, 2.2, 4.25]}><boxGeometry args={[.15, 4.4, .15]}/><meshStandardMaterial color="#54707b"/></mesh>
    {zone === 'headquarters' && placedFurniture.map(item => <group key={item.id} position={[item.x, 0, item.z]}>
      {item.kind === 'plant' && <><mesh position={[0, .18, 0]}><cylinderGeometry args={[.2, .25, .36, 10]}/><meshStandardMaterial color="#8f755d"/></mesh><mesh position={[0, .63, 0]}><coneGeometry args={[.32, .8, 7]}/><meshStandardMaterial color="#397365"/></mesh><mesh position={[0, 1.05, 0]}><coneGeometry args={[.22, .55, 7]}/><meshStandardMaterial color="#548b73"/></mesh></>}
      {item.kind === 'lamp' && <><mesh position={[0, .6, 0]}><cylinderGeometry args={[.035, .05, 1.2, 8]}/><meshStandardMaterial color="#b69b65" metalness={.65}/></mesh><mesh position={[0, 1.25, 0]}><sphereGeometry args={[.19, 12, 10]}/><meshBasicMaterial color="#f2dba7"/></mesh><pointLight position={[0, 1.2, 0]} color="#e7cc8e" intensity={.5} distance={2}/></>}
      {item.kind === 'chair' && <><mesh position={[0, .48, .05]}><boxGeometry args={[.62, .14, .58]}/><meshStandardMaterial color="#3c5863"/></mesh><mesh position={[0, .85, -.19]}><boxGeometry args={[.62, .65, .13]}/><meshStandardMaterial color="#314a54"/></mesh>{[-.22,.22].map(x=> <mesh key={x} position={[x,.22,.12]}><cylinderGeometry args={[.035,.035,.45,6]}/><meshStandardMaterial color="#70858a"/></mesh>)}</>}
      {item.kind === 'shelf' && <><mesh position={[0, .85, 0]}><boxGeometry args={[.95, 1.7, .3]}/><meshStandardMaterial color="#344b55"/></mesh>{[-.48,-.05,.38].map(y => <mesh key={y} position={[0,y, .17]}><boxGeometry args={[.8,.035,.2]}/><meshBasicMaterial color="#83b9be"/></mesh>)}</>}
    </group>)}
  </group>
}

function CentralDistrict({ towers }: { towers: TowerData[] }) {
  return <>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -.08, 0]}><planeGeometry args={[80, 80]} /><meshStandardMaterial color="#0b1523" roughness={.87} /></mesh>
    <gridHelper args={[80, 50, '#1c5265', '#182a3c']} position={[0, -.055, 0]} />
    <mesh position={[0, -.01, 0]}><boxGeometry args={[4.8, .14, 12]} /><meshStandardMaterial color="#101e2d" metalness={.4} /></mesh>
    <mesh position={[0, .07, -3.4]}><boxGeometry args={[2.5, .05, 4]} /><meshBasicMaterial color="#193047" /></mesh>
    {towers.map((t, i) => <Tower key={i} position={t.p} height={t.h} width={t.w} color={t.c} seed={t.s} />)}
    <group position={[0, 0, -5.9]}>
      <mesh position={[0, 2.5, 0]}><boxGeometry args={[3.4, 5, .45]} /><meshStandardMaterial color="#172b3c" metalness={.66} roughness={.28} /></mesh>
      <mesh position={[0, 2.55, .24]}><planeGeometry args={[2.8, 4.4]} /><meshBasicMaterial color="#2a8192" transparent opacity={.18} /></mesh>
      <mesh position={[0, 1.95, .29]}><planeGeometry args={[.95, 1.7]} /><meshBasicMaterial color="#091522" /></mesh>
      <mesh position={[0, 5.2, 0]}><boxGeometry args={[3.8, .13, .8]} /><meshStandardMaterial color="#294053" metalness={.7} /></mesh>
      <mesh position={[0, 4.6, .3]}><planeGeometry args={[1.8, .42]} /><meshBasicMaterial color="#69eaf3" transparent opacity={.8} /></mesh>
      <pointLight position={[0, 3, 1]} color="#37ddeb" intensity={2.5} distance={8} />
    </group>
    <Beacon position={[0, 0, -1.65]} />
    <group position={[-1.5, 0, -2]}><mesh position={[0, .8, 0]}><capsuleGeometry args={[.22, .75, 4, 8]}/><meshStandardMaterial color="#7a9ca1" metalness={.35}/></mesh><mesh position={[0, 1.45, 0]}><sphereGeometry args={[.17, 12, 10]}/><meshStandardMaterial color="#ccdbd7"/></mesh><mesh position={[0, 1.1, -.18]}><boxGeometry args={[.23, .18, .03]}/><meshBasicMaterial color="#d8b981"/></mesh></group>
  </>
}
function districtLayout(zone: Zone) {
  const blocks = Array.from({ length: 12 }, (_, index) => ({ x: (index % 4 - 1.5) * 4.4, z: (Math.floor(index / 4) - 1) * 5.6 - 2, h: 2.5 + (index * 7 % 5) * .55 }))
  return zone === 'old-quarter' ? blocks.filter(block => !(block.x > 1 && block.x < 3 && block.z > -3 && block.z < 0)) : blocks
}
function ExpandedDistrict({ zone }: { zone: Zone }) {
  const palette = zone === 'old-quarter' ? { ground: '#211c1b', accent: '#d69065', building: '#382b2a', glow: '#f2b875' }
    : zone === 'azure-coast' ? { ground: '#102832', accent: '#4bb9c8', building: '#173541', glow: '#7ce5e4' }
      : zone === 'sector-09' ? { ground: '#171e27', accent: '#e0a85f', building: '#28313a', glow: '#e5ba76' }
        : { ground: '#10251f', accent: '#65b995', building: '#1c332b', glow: '#8be3b3' }
  const isCoast = zone === 'azure-coast'
  const isVerdant = zone === 'verdant'
  const blocks = useMemo(() => districtLayout(zone), [zone])
  return <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -.1, 0]}><planeGeometry args={[70, 70]} /><meshStandardMaterial color={palette.ground} roughness={.88} /></mesh>
    <gridHelper args={[50, 36, palette.accent, '#172b36']} position={[0, -.07, 0]} />
    {!isCoast && <><mesh position={[0, -.015, 0]}><boxGeometry args={[4.2, .12, 24]} /><meshStandardMaterial color="#111923" roughness={.7} /></mesh><mesh position={[0, .052, 0]}><boxGeometry args={[.055, .015, 23]} /><meshBasicMaterial color={palette.accent} transparent opacity={.5} /></mesh></>}
    {isCoast && <><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -.025, -8]}><planeGeometry args={[38, 18]} /><meshStandardMaterial color="#0b4156" metalness={.2} roughness={.24} /></mesh>{[-13,-10,-7,-4].map((z, i) => <mesh key={z} position={[0, .01 + i * .004, z]}><boxGeometry args={[36, .018, .035]} /><meshBasicMaterial color="#58c9d5" transparent opacity={.24}/></mesh>)}<mesh position={[0, .06, -1.4]}><boxGeometry args={[7.4, .22, 8]} /><meshStandardMaterial color="#4f4035" /></mesh></>}
    {blocks.map((block, index) => <group key={index} position={[block.x, 0, block.z]}>
      {isVerdant ? <><mesh position={[0, block.h / 2, 0]}><cylinderGeometry args={[.18, .3, block.h, 7]}/><meshStandardMaterial color="#5b4935"/></mesh><mesh position={[0, block.h + .45, 0]}><icosahedronGeometry args={[1.2 + index % 3 * .22, 1]}/><meshStandardMaterial color={index % 2 ? '#346f54' : '#438260'} roughness={.88}/></mesh><pointLight position={[0, block.h + .4, 0]} color={palette.glow} intensity={.22} distance={4}/></>
      : <><mesh position={[0, block.h / 2, 0]}><boxGeometry args={[2.2, block.h, 2.3]} /><meshStandardMaterial color={palette.building} metalness={zone === 'sector-09' ? .55 : .2} roughness={.5} /></mesh><mesh position={[0, block.h * .55, 1.17]}><planeGeometry args={[1.5, .045]} /><meshBasicMaterial color={index % 3 === 0 ? palette.glow : palette.accent} transparent opacity={.62}/></mesh>{zone === 'old-quarter' && <mesh position={[0, 1.2, 1.3]}><boxGeometry args={[2.8, .12, .8]} /><meshStandardMaterial color="#785344" /></mesh>}{zone === 'sector-09' && <><mesh position={[0, block.h + .1, 0]}><boxGeometry args={[2.5, .08, 2.6]}/><meshBasicMaterial color={palette.accent}/></mesh><pointLight position={[0, block.h + .4, 0]} color={palette.glow} intensity={.3} distance={4}/></>}</>}
    </group>)}
    {zone === 'old-quarter' && <><mesh position={[-3.2, 1.35, -1.5]}><boxGeometry args={[.14, 2.7, .14]}/><meshStandardMaterial color="#9a7456"/></mesh><mesh position={[-3.2, 2.72, -1.5]}><boxGeometry args={[4.8, .08, .08]}/><meshStandardMaterial color="#9a7456"/></mesh><mesh position={[0, 2.2, 0]}><boxGeometry args={[5.2, .12, 3.8]}/><meshStandardMaterial color="#59443b"/></mesh></>}
    {isCoast && <><mesh position={[0, .13, -1.9]}><boxGeometry args={[.07, .26, 7.8]}/><meshStandardMaterial color="#b69b71"/></mesh>{[-3.2,0,3.2].map(x=><mesh key={x} position={[x,.05,-2]}><cylinderGeometry args={[.12,.12,.2,8]}/><meshStandardMaterial color="#c8b285"/></mesh>)}</>}
    {isVerdant && <><mesh position={[0, 2.5, -3.8]}><boxGeometry args={[9,.18,.18]}/><meshStandardMaterial color="#537e65"/></mesh>{[-3,0,3].map(x=><mesh key={x} position={[x,2.45,-3.7]}><cylinderGeometry args={[.04,.04,2.6,6]}/><meshStandardMaterial color="#547d61"/></mesh>)}</>}
    <Beacon position={[0, 0, -1.65]} color={palette.glow}/>
    {zone === 'old-quarter' && <Beacon position={[1.8,0,-2.2]} color="#e8a66e"/>}
  </group>
}

function City({ input, look }: WorldProps) {
  const stationaryLook = useMemo(() => ({ current: { x: 0, y: 0 } }), [])
  const camera = useGameStore((s) => s.camera)
  const zone = useGameStore((s) => s.zone)
  const floor = useGameStore((s) => s.floor)
  const graphics = useGameStore((s) => s.graphics)
  const towers = useMemo(() => {
    const items: TowerData[] = []
    for (let x = -5; x <= 5; x += 2.5) for (let z = -5; z <= 6; z += 2.8) {
      if (Math.abs(x) < 2 && z > -2 && z < 3) continue
      if (Math.abs(x) < 3 && z > 3) continue
      const n = Math.abs(Math.sin(x * 12.31 + z * 7.17))
      items.push({ p: [x, 0, z], h: 2.2 + n * 5.2, w: .8 + n * .45, c: n > .72 ? '#38d4e8' : '#50718b', s: Math.floor(n * 9) })
    }
    return items
  }, [])
  const districtObstacles = useMemo(() => districtLayout(zone).map(block => ({ p: [block.x, 0, block.z] as [number, number, number], w: zone === 'verdant' ? 1.4 : 2.2 })), [zone])
  const obstacles = zone === 'central' ? towers : ['old-quarter', 'azure-coast', 'sector-09', 'verdant'].includes(zone) ? districtObstacles : []
  return <>
    <color attach="background" args={[zone === 'headquarters' || zone === 'institute' ? '#09131e' : '#07101c']} />
    <fog attach="fog" args={[zone === 'headquarters' || zone === 'institute' ? '#09131e' : '#07101c', 15, 35]} />
    <ambientLight intensity={.85} color="#7891b0" />
    <directionalLight position={[-7, 12, 7]} intensity={1.2} color="#b8d9ff" />
    <pointLight position={[0, 6, -5]} intensity={10} color="#123c70" distance={18} />
    {zone === 'central' ? <CentralDistrict towers={towers} /> : zone === 'headquarters' || zone === 'institute' ? <Interior zone={zone} floor={floor} /> : <ExpandedDistrict zone={zone} />}
    <Player input={input} look={look ?? stationaryLook} obstacles={obstacles} zone={zone} />
    {graphics !== 'battery' && <mesh position={[0, 16, -12]}><sphereGeometry args={[.04]} /><meshBasicMaterial color="#b0deff" /></mesh>}
    {camera === 'first' && <></>}
  </>
}
class SceneErrorBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onError() }
  render() { return this.state.failed ? null : this.props.children }
}

export default function World({ input, look }: WorldProps) {
  const profile = useGameStore(s => s.graphics)
  const [canvasGeneration, setCanvasGeneration] = useState(0)
  const [contextLost, setContextLost] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const dpr: [number, number] = profile === 'battery' ? [1, 1] : profile === 'performance' ? [1, 1.5] : [1, 1.25]
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const handleLost = (event: Event) => { event.preventDefault(); setContextLost(true) }
    const handleRestored = () => { setContextLost(false); setCanvasGeneration(value => value + 1) }
    canvas.addEventListener('webglcontextlost', handleLost)
    canvas.addEventListener('webglcontextrestored', handleRestored)
    return () => { canvas.removeEventListener('webglcontextlost', handleLost); canvas.removeEventListener('webglcontextrestored', handleRestored) }
  }, [canvasGeneration])
  return <div className="world-canvas-shell"><SceneErrorBoundary key={canvasGeneration} onError={() => setContextLost(true)}><Canvas dpr={dpr} camera={{ position: [0, 3, 5], fov: 55, near: .1, far: 90 }} gl={{ antialias: profile === 'performance', powerPreference: profile === 'battery' ? 'low-power' : 'default', failIfMajorPerformanceCaveat: false }} onCreated={({ gl }) => { canvasRef.current = gl.domElement }}>
    <City input={input} look={look} />
  </Canvas></SceneErrorBoundary>{contextLost && <div className="webgl-recovery" role="alert"><div><span>GRAPHICS PAUSED</span><p>The 3D view could not render. Your local progress is safe.</p><button onClick={() => { setContextLost(false); setCanvasGeneration(value => value + 1) }}>RESTART 3D VIEW</button></div></div>}</div>
}
