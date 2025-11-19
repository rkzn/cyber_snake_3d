import React, { useRef, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { Face, Position, GameState } from '../types';
import { GRID_SIZE, CUBE_SIZE, COLOR_BG, COLOR_GRID, COLOR_SNAKE_HEAD, COLOR_SNAKE_BODY, COLOR_FOOD, EMISSIVE_INTENSITY } from '../constants';

// Fix for missing JSX types for Three.js elements in the current environment
declare global {
  namespace JSX {
    interface IntrinsicElements {
      group: any;
      mesh: any;
      gridHelper: any;
      planeGeometry: any;
      meshStandardMaterial: any;
      octahedronGeometry: any;
      pointLight: any;
      ambientLight: any;
      color: any;
    }
  }
}

interface Game3DProps {
  gameState: GameState;
}

const CELL_SIZE = CUBE_SIZE / GRID_SIZE;
const HALF_CUBE = CUBE_SIZE / 2;

// Helper to convert Grid Coords (Face + U + V) to 3D World Coords
const getVectorFromPos = (pos: Position): THREE.Vector3 => {
  const { face, u, v } = pos;
  // Map U,V (0..GRID_SIZE-1) to World (-HALF..HALF)
  // We offset by 0.5 to center the cell
  const x = ((u + 0.5) / GRID_SIZE) * CUBE_SIZE - HALF_CUBE;
  const y = ((v + 0.5) / GRID_SIZE) * CUBE_SIZE - HALF_CUBE;
  const z = HALF_CUBE + CELL_SIZE * 0.5; // Slightly popped out

  const vec = new THREE.Vector3();

  switch (face) {
    case Face.FRONT:  vec.set(x, y, z - CELL_SIZE * 0.5); break;
    case Face.RIGHT:  vec.set(z - CELL_SIZE * 0.5, y, -x); break;
    case Face.BACK:   vec.set(-x, y, -(z - CELL_SIZE * 0.5)); break;
    case Face.LEFT:   vec.set(-(z - CELL_SIZE * 0.5), y, x); break;
    case Face.TOP:    vec.set(x, z - CELL_SIZE * 0.5, -y); break;
    case Face.BOTTOM: vec.set(x, -(z - CELL_SIZE * 0.5), y); break;
  }
  return vec;
};

// Helper to get rotation for a cell on a specific face
const getRotationFromFace = (face: Face): THREE.Euler => {
  switch (face) {
    case Face.FRONT: return new THREE.Euler(0, 0, 0);
    case Face.RIGHT: return new THREE.Euler(0, Math.PI / 2, 0);
    case Face.BACK: return new THREE.Euler(0, Math.PI, 0);
    case Face.LEFT: return new THREE.Euler(0, -Math.PI / 2, 0);
    case Face.TOP: return new THREE.Euler(-Math.PI / 2, 0, 0);
    case Face.BOTTOM: return new THREE.Euler(Math.PI / 2, 0, 0);
    default: return new THREE.Euler(0, 0, 0);
  }
};

const GridFace = ({ face, index }: { face: Face, index: number }) => {
    const rot = getRotationFromFace(face);
    let pos = new THREE.Vector3();
    
    if (face === Face.FRONT) pos.set(0,0,HALF_CUBE);
    if (face === Face.RIGHT) pos.set(HALF_CUBE,0,0);
    if (face === Face.BACK) pos.set(0,0,-HALF_CUBE);
    if (face === Face.LEFT) pos.set(-HALF_CUBE,0,0);
    if (face === Face.TOP) pos.set(0,HALF_CUBE,0);
    if (face === Face.BOTTOM) pos.set(0,-HALF_CUBE,0);

    return (
        <group position={pos} rotation={rot}>
            <gridHelper 
                args={[CUBE_SIZE, GRID_SIZE, COLOR_GRID, 0x222222]} 
                rotation={[Math.PI/2, 0, 0]} 
            />
            {/* Base Plane for background color */}
            <mesh rotation={[0, 0, 0]} position={[0, 0, -0.05]}>
                <planeGeometry args={[CUBE_SIZE, CUBE_SIZE]} />
                <meshStandardMaterial color="#0a0a0a" roughness={0.8} />
            </mesh>
        </group>
    );
}

const SnakeSegment = ({ pos, isHead }: { pos: Position, isHead: boolean }) => {
  const vec = getVectorFromPos(pos);
  const rot = getRotationFromFace(pos.face);
  const size = CELL_SIZE * (isHead ? 0.9 : 0.85);
  
  return (
    <group position={vec} rotation={rot}>
      <RoundedBox args={[size, size, CELL_SIZE * 0.5]} radius={0.05} smoothness={4}>
        <meshStandardMaterial 
            color={isHead ? COLOR_SNAKE_HEAD : COLOR_SNAKE_BODY} 
            emissive={isHead ? COLOR_SNAKE_HEAD : COLOR_SNAKE_BODY}
            emissiveIntensity={isHead ? EMISSIVE_INTENSITY : EMISSIVE_INTENSITY * 0.5}
        />
      </RoundedBox>
    </group>
  );
};

const Food = ({ pos }: { pos: Position }) => {
  const vec = getVectorFromPos(pos);
  const rot = getRotationFromFace(pos.face);
  
  return (
    <group position={vec} rotation={rot}>
      <mesh>
        <octahedronGeometry args={[CELL_SIZE * 0.4, 0]} />
        <meshStandardMaterial 
            color={COLOR_FOOD} 
            emissive={COLOR_FOOD} 
            emissiveIntensity={EMISSIVE_INTENSITY} 
            toneMapped={false}
        />
      </mesh>
      <pointLight color={COLOR_FOOD} intensity={1} distance={CUBE_SIZE/2} decay={2} />
    </group>
  );
};

// Main World Group that Rotates
const World = ({ gameState }: { gameState: GameState }) => {
  const groupRef = useRef<THREE.Group>(null);
  const targetRotation = useRef(new THREE.Quaternion());

  useFrame((state, delta) => {
    if (groupRef.current) {
      // Determine target rotation based on the Face the head is currently on
      // We want that face to point towards +Z (Camera)
      const headFace = gameState.snake[0].face;
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();

      // Inverse logic: If head is on Right (face 1), we want to rotate world -90 deg on Y.
      switch (headFace) {
        case Face.FRONT: e.set(0, 0, 0); break;
        case Face.RIGHT: e.set(0, -Math.PI/2, 0); break;
        case Face.BACK: e.set(0, -Math.PI, 0); break;
        case Face.LEFT: e.set(0, Math.PI/2, 0); break;
        case Face.TOP: e.set(Math.PI/2, 0, 0); break;
        case Face.BOTTOM: e.set(-Math.PI/2, 0, 0); break;
      }

      q.setFromEuler(e);
      targetRotation.current.copy(q);

      // Smoothly interpolate current rotation to target rotation
      groupRef.current.quaternion.slerp(targetRotation.current, 4 * delta);
    }
  });

  return (
    <group ref={groupRef}>
      {/* Draw Cube Faces */}
      {[0, 1, 2, 3, 4, 5].map(i => <GridFace key={i} face={i} index={i} />)}

      {/* Draw Snake */}
      {gameState.snake.map((s, i) => (
        <SnakeSegment key={`${i}-${s.face}-${s.u}-${s.v}`} pos={s} isHead={i === 0} />
      ))}

      {/* Draw Food */}
      <Food pos={gameState.food} />
    </group>
  );
};

export default function Game3D({ gameState }: Game3DProps) {
  return (
    <Canvas camera={{ position: [0, 0, CUBE_SIZE * 1.8], fov: 45 }}>
      <color attach="background" args={[COLOR_BG]} />
      <ambientLight intensity={0.2} />
      <pointLight position={[10, 10, 10]} intensity={1} />
      <pointLight position={[-10, -10, -10]} intensity={0.5} />
      <World gameState={gameState} />
    </Canvas>
  );
}